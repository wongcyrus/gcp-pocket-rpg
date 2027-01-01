"""Zero-npm Firebase Hosting REST API uploader for HKIIT Cloud Guardians."""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time
from typing import Any, Callable
import urllib.error
import urllib.parse
import urllib.request

FIREBASE_HOSTING_BASE = "https://firebasehosting.googleapis.com/v1beta1"


def room_origin(room_url: str) -> str:
    if not room_url:
        return ""
    match = re.fullmatch(r"(wss://(?:[a-z0-9-]+\.)+run\.app)/room", room_url)
    if not match:
        raise ValueError("Expected the exact wss://<Cloud Run host>/room URL")
    return match[1]


def get_access_token() -> str:
    """Return a Google OAuth2 access token from env or gcloud CLI (never logged)."""
    env_token = os.getenv("CLOUDSDK_AUTH_ACCESS_TOKEN", "").strip()
    if env_token:
        return env_token
    gcloud_exe = shutil.which("gcloud") or shutil.which("gcloud.cmd") or "gcloud"
    proc = subprocess.run(
        [gcloud_exe, "auth", "print-access-token"],
        capture_output=True,
        text=True,
        check=True,
    )
    token = proc.stdout.strip()
    if not token:
        raise RuntimeError("Empty access token from gcloud auth print-access-token")
    return token


def build_manifest(
    web_dir: Path, api_base: str, room_url: str = ""
) -> tuple[dict[str, str], dict[str, bytes]]:
    """Walk web_dir, override /config.js in memory, gzip with mtime=0, and hash."""
    if not web_dir.is_dir():
        raise FileNotFoundError(f"Web directory not found: {web_dir}")

    path_to_hash: dict[str, str] = {}
    hash_to_gz: dict[str, bytes] = {}
    clean_api_base = str(api_base or "").strip().rstrip("/")
    config = f"window.POCKET_RPG_API_BASE = {json.dumps(clean_api_base)};\n"
    if room_origin(room_url):
        config += f"window.POCKET_RPG_ROOM_URL = {json.dumps(room_url)};\n"
    config_bytes = config.encode("utf-8")

    for file_path in sorted(web_dir.rglob("*")):
        if not file_path.is_file():
            continue
        rel_posix = "/" + file_path.relative_to(web_dir).as_posix().lstrip("/")
        raw = config_bytes if rel_posix == "/config.js" else file_path.read_bytes()
        gz_bytes = gzip.compress(raw, mtime=0)
        digest = hashlib.sha256(gz_bytes).hexdigest()
        path_to_hash[rel_posix] = digest
        hash_to_gz[digest] = gz_bytes

    if "/config.js" not in path_to_hash:
        gz_bytes = gzip.compress(config_bytes, mtime=0)
        digest = hashlib.sha256(gz_bytes).hexdigest()
        path_to_hash["/config.js"] = digest
        hash_to_gz[digest] = gz_bytes

    return path_to_hash, hash_to_gz


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _default_request(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
    timeout: int = 30,
) -> tuple[int, bytes]:
    req = urllib.request.Request(url, data=body, headers=headers or {}, method=method)
    try:
        with urllib.request.build_opener(_NoRedirect).open(req, timeout=timeout) as resp:
            return int(resp.status), resp.read()
    except urllib.error.HTTPError as exc:
        return int(exc.code), exc.read()


def _request_json(
    request_fn: Callable[..., tuple[int, bytes]],
    url: str,
    *,
    method: str,
    headers: dict[str, str],
    payload: dict[str, Any] | None = None,
) -> dict[str, Any]:
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    req_headers = {**headers, "Content-Type": "application/json"}
    status, resp_bytes = request_fn(
        url, method=method, headers=req_headers, body=body, timeout=30
    )
    if not 200 <= status < 300:
        detail = resp_bytes.decode("utf-8", errors="replace")[:400]
        raise RuntimeError(f"Firebase Hosting API {method} {url} failed ({status}): {detail}")
    return json.loads(resp_bytes.decode("utf-8")) if resp_bytes else {}


def _upload_blob_with_retry(
    request_fn: Callable[..., tuple[int, bytes]],
    upload_url: str,
    sha256_hash: str,
    gz_bytes: bytes,
    token: str,
    max_attempts: int = 4,
) -> None:
    parsed = urllib.parse.urlsplit(upload_url)
    if (
        parsed.scheme != "https"
        or parsed.netloc != "upload-firebasehosting.googleapis.com"
        or not parsed.path.startswith("/upload/")
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("Unexpected Firebase Hosting upload URL; no files sent")
    target = f"{upload_url.rstrip('/')}/{sha256_hash}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/octet-stream",
    }
    for attempt in range(1, max_attempts + 1):
        status, resp_bytes = request_fn(
            target, method="POST", headers=headers, body=gz_bytes, timeout=60
        )
        if 200 <= status < 300:
            return
        if status in {429, 500, 502, 503, 504} and attempt < max_attempts:
            time.sleep(0.5 * (2 ** (attempt - 1)))
            continue
        detail = resp_bytes.decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"Upload failed for {sha256_hash} ({status}): {detail}")


def build_csp_header(api_base: str, room_url: str = "") -> str:
    """Return a strict Content-Security-Policy header scoped to the deployed API origin."""
    parsed = urllib.parse.urlparse(str(api_base or "").strip())
    api_origin = (
        f"{parsed.scheme}://{parsed.netloc}"
        if parsed.scheme in {"http", "https"} and parsed.netloc
        else ""
    )
    connect_sources = [
        "'self'",
        *([api_origin] if api_origin else []),
        *([room_origin(room_url)] if room_url else []),
        "https://identitytoolkit.googleapis.com",
        "https://securetoken.googleapis.com",
        "https://huggingface.co",
        "https://*.huggingface.co",
        "https://*.hf.co",
        "https://cdn.jsdelivr.net",
    ]
    directives = [
        "default-src 'self'",
        "script-src 'self' https://cdn.jsdelivr.net 'wasm-unsafe-eval'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: blob:",
        f"connect-src {' '.join(connect_sources)}",
        "worker-src 'self' blob:",
        "frame-src 'self' https://hkiit.edu.hk",
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
    ]
    return "; ".join(directives)


def deploy_site(
    *,
    project: str,
    site_id: str,
    web_dir: Path,
    api_base: str,
    room_url: str = "",
    token: str | None = None,
    request_fn: Callable[..., tuple[int, bytes]] = _default_request,
    max_workers: int = 16,
) -> dict[str, Any]:
    """Deploy static web_dir to Firebase Hosting via REST API."""
    auth_token = token or get_access_token()
    api_headers = {
        "Authorization": f"Bearer {auth_token}",
        "X-Goog-User-Project": project,
    }

    path_to_hash, hash_to_gz = build_manifest(web_dir, api_base, room_url)

    # 1. Create version with security & caching headers
    doc_security_headers = {
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        "Content-Security-Policy": build_csp_header(api_base, room_url),
    }
    version_payload = {
        "config": {
            "headers": [
                {
                    "glob": "/assets/**",
                    "headers": {
                        "Cache-Control": "public, max-age=86400",
                        "X-Content-Type-Options": "nosniff",
                    },
                },
                {
                    "glob": "/*.{html,js,css}",
                    "headers": doc_security_headers,
                },
                {
                    "glob": "/",
                    "headers": doc_security_headers,
                },
            ]
        }
    }
    version_res = _request_json(
        request_fn,
        f"{FIREBASE_HOSTING_BASE}/sites/{site_id}/versions",
        method="POST",
        headers=api_headers,
        payload=version_payload,
    )
    version_name = str(version_res["name"])

    # 2. Populate files (chunked by 1000)
    items = list(path_to_hash.items())
    required_hashes: list[str] = []
    upload_url = ""
    for start in range(0, len(items), 1000):
        chunk = dict(items[start : start + 1000])
        pop_res = _request_json(
            request_fn,
            f"{FIREBASE_HOSTING_BASE}/{version_name}:populateFiles",
            method="POST",
            headers=api_headers,
            payload={"files": chunk},
        )
        if pop_res.get("uploadUrl"):
            upload_url = str(pop_res["uploadUrl"])
        required_hashes.extend(pop_res.get("uploadRequiredHashes") or [])

    unique_required = list(dict.fromkeys(required_hashes))

    # 3. Upload required gzipped blobs concurrently
    if unique_required:
        if not upload_url:
            raise RuntimeError("Firebase Hosting populateFiles did not return uploadUrl")
        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            futures = [
                pool.submit(
                    _upload_blob_with_retry,
                    request_fn,
                    upload_url,
                    h,
                    hash_to_gz[h],
                    auth_token,
                )
                for h in unique_required
            ]
            for fut in as_completed(futures):
                fut.result()

    # 4. Finalize version
    _request_json(
        request_fn,
        f"{FIREBASE_HOSTING_BASE}/{version_name}?update_mask=status",
        method="PATCH",
        headers=api_headers,
        payload={"status": "FINALIZED"},
    )

    # 5. Release version
    encoded_version = urllib.parse.quote(version_name, safe="/")
    _request_json(
        request_fn,
        f"{FIREBASE_HOSTING_BASE}/sites/{site_id}/releases?versionName={encoded_version}",
        method="POST",
        headers=api_headers,
        payload={},
    )

    live_url = f"https://{site_id}.web.app"
    return {
        "site_id": site_id,
        "version": version_name,
        "total_files": len(path_to_hash),
        "uploaded_files": len(unique_required),
        "live_url": live_url,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Deploy static web-game/ to Firebase Hosting via REST API."
    )
    parser.add_argument("--project", required=True, help="Host GCP project ID.")
    parser.add_argument("--site-id", required=True, help="Firebase Hosting site ID.")
    parser.add_argument("--web-dir", required=True, help="Path to web-game directory.")
    parser.add_argument("--api-base", required=True, help="Deployed Platform API URL.")
    parser.add_argument("--room-url", default="", help="Optional deployed campus WebSocket URL.")
    args = parser.parse_args(argv)

    summary = deploy_site(
        project=args.project,
        site_id=args.site_id,
        web_dir=Path(args.web_dir),
        api_base=args.api_base,
        room_url=args.room_url,
    )
    print(
        f"Firebase Hosting deployed: total_files={summary['total_files']} "
        f"uploaded={summary['uploaded_files']} live_url={summary['live_url']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
