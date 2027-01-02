"""Offline unit tests for zero-npm Firebase Hosting REST API uploader."""
from __future__ import annotations

import gzip
import hashlib
import json
from pathlib import Path
import sys
import pytest

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from scripts.deploy_firebase_hosting import (
    _upload_blob_with_retry,
    build_csp_header,
    build_manifest,
    deploy_site,
    main,
    resolve_local_tfstate_outputs,
)


@pytest.mark.parametrize("url", [
    "https://example.invalid/upload/files",
    "http://upload-firebasehosting.googleapis.com/upload/files",
])
def test_upload_rejects_untrusted_destination_before_sending(url: str) -> None:
    with pytest.raises(ValueError, match="Unexpected Firebase Hosting upload URL"):
        _upload_blob_with_retry(lambda *a, **kw: pytest.fail("unexpected upload"),
                                url, "hash", b"test", "test-token")


def test_upload_does_not_treat_a_redirect_as_success() -> None:
    with pytest.raises(RuntimeError, match=r"\(302\)"):
        _upload_blob_with_retry(lambda *a, **kw: (302, b""),
                                "https://upload-firebasehosting.googleapis.com/upload/files",
                                "hash", b"test", "test-token")


def test_multiplayer_config_and_csp_enable_only_the_deployed_room(tmp_path: Path) -> None:
    api = "https://platform-api-abc.a.run.app"
    url = "wss://campus-room-123.asia-east2.run.app/room"
    files, blobs = build_manifest(tmp_path, api, url)
    assert json.dumps(url).encode() in gzip.decompress(blobs[files["/config.js"]])
    connect = next(d for d in build_csp_header(api, url).split("; ") if d.startswith("connect-src "))
    assert [x for x in connect.split() if x.startswith("wss:")] == [url.removesuffix("/room")]
    assert "wss:" not in build_csp_header(api)
    with pytest.raises(ValueError):
        build_manifest(tmp_path, api, "wss://*.run.app/room")


def test_build_manifest_overrides_config_in_memory_without_touching_disk(
    tmp_path: Path,
) -> None:
    web_dir = tmp_path / "web-game"
    (web_dir / "assets" / "monsters").mkdir(parents=True)
    (web_dir / "index.html").write_text("<html><body>RPG</body></html>", encoding="utf-8")
    (web_dir / "config.js").write_text(
        'window.POCKET_RPG_API_BASE = window.POCKET_RPG_API_BASE || "";\n',
        encoding="utf-8",
    )
    (web_dir / "assets" / "monsters" / "25.png").write_bytes(b"\x89PNG\r\n\x1a\n")

    path_to_hash, hash_to_gz = build_manifest(
        web_dir, "https://platform-api-abc.a.run.app/"
    )

    assert set(path_to_hash.keys()) == {
        "/index.html",
        "/config.js",
        "/assets/monsters/25.png",
    }
    cfg_hash = path_to_hash["/config.js"]
    cfg_raw = gzip.decompress(hash_to_gz[cfg_hash]).decode("utf-8")
    assert cfg_raw == 'window.POCKET_RPG_API_BASE = "https://platform-api-abc.a.run.app";\n'
    assert hashlib.sha256(hash_to_gz[cfg_hash]).hexdigest() == cfg_hash

    # Local disk file remains untouched
    disk_cfg = (web_dir / "config.js").read_text(encoding="utf-8")
    assert 'window.POCKET_RPG_API_BASE || ""' in disk_cfg


def test_deploy_site_rest_flow_and_headers(tmp_path: Path) -> None:
    web_dir = tmp_path / "web-game"
    web_dir.mkdir()
    (web_dir / "index.html").write_text("<html></html>", encoding="utf-8")
    (web_dir / "app.js").write_text("console.log('ok');", encoding="utf-8")

    path_to_hash, _ = build_manifest(web_dir, "https://platform-api-abc.a.run.app")
    required_hashes = [path_to_hash["/index.html"], path_to_hash["/config.js"]]

    calls: list[dict] = []

    def fake_request(url, *, method="GET", headers=None, body=None, timeout=30):
        calls.append(
            {
                "url": url,
                "method": method,
                "headers": dict(headers or {}),
                "body": body,
            }
        )
        if url.endswith("/sites/my-site/versions") and method == "POST":
            return 200, json.dumps({"name": "sites/my-site/versions/ver-1"}).encode("utf-8")
        if url.endswith("/sites/my-site/versions/ver-1:populateFiles"):
            return 200, json.dumps(
                {
                    "uploadUrl": "https://upload-firebasehosting.googleapis.com/upload/sites/my-site/versions/ver-1/files",
                    "uploadRequiredHashes": required_hashes,
                }
            ).encode("utf-8")
        if url.startswith("https://upload-firebasehosting.googleapis.com/upload/"):
            return 200, b""
        if "update_mask=status" in url and method == "PATCH":
            return 200, json.dumps({"status": "FINALIZED"}).encode("utf-8")
        if "/sites/my-site/releases?versionName=" in url and method == "POST":
            return 200, json.dumps({"name": "sites/my-site/releases/rel-1"}).encode("utf-8")
        return 404, b"unexpected call"

    summary = deploy_site(
        project="host-proj-01",
        site_id="my-site",
        web_dir=web_dir,
        api_base="https://platform-api-abc.a.run.app",
        token="fake-access-token",
        request_fn=fake_request,
    )

    assert summary == {
        "site_id": "my-site",
        "version": "sites/my-site/versions/ver-1",
        "total_files": 3,
        "uploaded_files": 2,
        "live_url": "https://my-site.web.app",
    }

    version_call = calls[0]
    assert version_call["headers"]["X-Goog-User-Project"] == "host-proj-01"
    assert version_call["headers"]["Authorization"] == "Bearer fake-access-token"
    cfg_headers = json.loads(version_call["body"].decode("utf-8"))["config"]["headers"]
    assert cfg_headers[0]["glob"] == "/assets/**"
    assert cfg_headers[0]["headers"]["Cache-Control"] == "public, max-age=86400"
    assert cfg_headers[0]["headers"]["X-Content-Type-Options"] == "nosniff"
    assert cfg_headers[1]["glob"] == "/*.{html,js,css}"
    assert cfg_headers[1]["headers"]["Cache-Control"] == "no-cache"
    assert cfg_headers[1]["headers"]["Permissions-Policy"] == "camera=(), microphone=(self), geolocation=()"
    csp = cfg_headers[1]["headers"]["Content-Security-Policy"]
    assert "https://platform-api-abc.a.run.app" in csp
    assert "frame-src 'self' https://hkiit.edu.hk" in csp
    assert "frame-ancestors 'none'" in csp
    assert "object-src 'none'" in csp
    script_directive = next(p for p in csp.split("; ") if p.startswith("script-src "))
    assert "'unsafe-inline'" not in script_directive
    assert cfg_headers[2]["glob"] == "/"
    assert cfg_headers[2]["headers"]["Content-Security-Policy"] == csp
    assert cfg_headers[2]["headers"]["X-Frame-Options"] == "DENY"

    upload_calls = [c for c in calls if "upload-firebasehosting.googleapis.com" in c["url"]]
    assert len(upload_calls) == 2
    assert all(c["headers"]["Authorization"] == "Bearer fake-access-token" for c in upload_calls)
    assert all(c["headers"]["Content-Type"] == "application/octet-stream" for c in upload_calls)

    patch_call = next(c for c in calls if c["method"] == "PATCH")
    assert json.loads(patch_call["body"].decode("utf-8")) == {"status": "FINALIZED"}

    release_call = calls[-1]
    assert "versionName=sites/my-site/versions/ver-1" in release_call["url"]


def test_resolve_local_tfstate_outputs_and_cli_validation(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    for env_var in ("GCP_PROJECT_ID", "FIREBASE_SITE_ID", "PLATFORM_API_URL", "ROOM_WS_URL"):
        monkeypatch.delenv(env_var, raising=False)

    # Empty repo_root has no tfstate -> returns {} and main() exits on missing flags
    assert resolve_local_tfstate_outputs(tmp_path) == {}
    with pytest.raises(SystemExit):
        main([], repo_root=tmp_path)

    # Active workspace state in terraform/terraform.tfstate.d/dev/terraform.tfstate
    tf_dir = tmp_path / "terraform"
    (tf_dir / ".terraform").mkdir(parents=True)
    (tf_dir / ".terraform" / "environment").write_text("dev\n", encoding="utf-8")
    ws_dir = tf_dir / "terraform.tfstate.d" / "dev"
    ws_dir.mkdir(parents=True)
    (ws_dir / "terraform.tfstate").write_text(
        json.dumps(
            {
                "outputs": {
                    "host_project_id": {"value": "fixture-proj"},
                    "firebase_hosting_site_id": {"value": "fixture-site"},
                    "platform_api_url": {"value": "https://api.example.run.app"},
                    "multiplayer_room_url": {"value": "wss://room.example.run.app/room"},
                }
            }
        ),
        encoding="utf-8",
    )
    resolved = resolve_local_tfstate_outputs(tmp_path)
    assert resolved == {
        "project": "fixture-proj",
        "site_id": "fixture-site",
        "api_base": "https://api.example.run.app",
        "room_url": "wss://room.example.run.app/room",
    }
