"""Tests for Cloud Run Grader Worker phases, Firestore status, impersonation, and cleanup."""
from __future__ import annotations

from pathlib import Path
import subprocess
import sys
from types import SimpleNamespace
from typing import Any

from fastapi.testclient import TestClient
import pytest

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from src.grader_worker import app as worker_mod


class _FakeDocumentRef:
    def __init__(self, store: dict[str, dict[str, Any]], doc_id: str) -> None:
        self._store = store
        self._doc_id = doc_id

    def set(self, data: dict[str, Any], merge: bool = False) -> None:
        if merge and self._doc_id in self._store:
            self._store[self._doc_id].update(data)
        else:
            self._store[self._doc_id] = dict(data)


class _FakeCollectionRef:
    def __init__(self, store: dict[str, dict[str, Any]]) -> None:
        self._store = store

    def document(self, doc_id: str) -> _FakeDocumentRef:
        return _FakeDocumentRef(self._store, doc_id)


class _FakeFirestoreClient:
    def __init__(self) -> None:
        self.collections: dict[str, dict[str, dict[str, Any]]] = {}
        self.history: list[tuple[str, str, dict[str, Any]]] = []

    def collection(self, name: str) -> _FakeCollectionRef:
        bucket = self.collections.setdefault(name, {})
        parent = self

        class _RecordingCollection(_FakeCollectionRef):
            def document(self, doc_id: str) -> _FakeDocumentRef:
                doc_ref = super().document(doc_id)
                orig_set = doc_ref.set

                def _recording_set(data: dict[str, Any], merge: bool = False) -> None:
                    orig_set(data, merge=merge)
                    parent.history.append((name, doc_id, dict(data)))

                doc_ref.set = _recording_set  # type: ignore[method-assign]
                return doc_ref

        return _RecordingCollection(bucket)


def _setup_pack(tmp_path: Path) -> Path:
    pack_dir = tmp_path / "pack"
    task_dir = pack_dir / "tests" / "sample" / "001_demo"
    task_dir.mkdir(parents=True)
    for filename in (
        "test_01_setup.py",
        "test_02_ready.py",
        "test_05_check.py",
        "test_06_cleanup.py",
    ):
        (task_dir / filename).write_text("def test_ok(): pass\n", encoding="utf-8")
    return pack_dir


def test_grader_worker_executes_isolated_phase(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack_dir = _setup_pack(tmp_path)
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))
    monkeypatch.setenv("STORE_MODE", "memory")

    captured: dict[str, Any] = {}

    def fake_run(cmd, *, cwd, env, capture_output, text, timeout):
        captured["cmd"] = cmd
        captured["cwd"] = cwd
        captured["env"] = env
        return SimpleNamespace(returncode=0, stdout="1 passed in 0.05s", stderr="")

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_run)

    client = TestClient(worker_mod.app)
    res = client.post(
        "/phase",
        json={
            "session_id": "sess-abc123",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "check",
            "target_project_id": "student-gcp-sandbox-01",
            "target_region": "us-central1",
            "session_json": {"seed": "trainer-1:sample:001_demo", "bucket_name": "gcp-game-demo-bkt-123"},
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["passed"] is True
    assert body["exit_code"] == 0
    assert "1 passed" in body["stdout_tail"]
    assert "--tb=short" in captured["cmd"]
    assert captured["env"]["GCP_TARGET_PROJECT_ID"] == "student-gcp-sandbox-01"
    assert '"seed": "trainer-1:sample:001_demo"' in captured["env"]["GCP_GAME_SESSION_JSON"]


@pytest.mark.parametrize(
    ("checks", "exit_code"),
    [
        ("", 5),
        ("def test_bucket(): pytest.skip('GCP unavailable')", 5),
        ("def test_bucket(): pytest.xfail('not implemented')", 5),
        ("@pytest.mark.xfail(strict=False)\ndef test_bucket(): pass", 5),
        ("def test_bucket(): pass\ndef test_optional(): pytest.skip()", 0),
        ("def test_bucket(): pass\ndef test_policy(): assert False", 1),
    ],
)
def test_practical_grade_requires_a_real_passing_check(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, checks: str, exit_code: int
) -> None:
    pack = _setup_pack(tmp_path)
    check = pack / "tests" / "sample" / "001_demo" / "test_05_check.py"
    check.write_text(f"import pytest\n{checks}\n", encoding="utf-8")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))
    monkeypatch.setenv("STORE_MODE", "memory")
    monkeypatch.delenv("GRADER_REPORTS_BUCKET", raising=False)

    result = worker_mod.run_phase_in_workspace(
        worker_mod.PhaseRequest(
            session_id="sess-practical",
            user_id="trainer-1",
            task_id="001_demo",
            phase="check",
            target_project_id="student-gcp-sandbox-01",
        )
    )
    assert result.exit_code == exit_code, result.stdout_tail
    assert result.passed is (exit_code == 0)
    assert ("Lab ungraded" in result.stdout_tail) is (exit_code == 5)


@pytest.mark.parametrize(
    ("phase", "expected_file", "expected_status"),
    [
        ("setup", "test_01_setup.py", "setting_up"),
        ("ready", "test_02_ready.py", "ready"),
        ("check", "test_05_check.py", "checking"),
        ("cleanup", "test_06_cleanup.py", "cleaning_up"),
    ],
)
def test_grader_worker_phases_update_firestore_status(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    phase: str,
    expected_file: str,
    expected_status: str,
) -> None:
    pack_dir = _setup_pack(tmp_path)
    work_root = tmp_path / "work"
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(work_root))
    monkeypatch.setenv("STORE_MODE", "firestore")

    fake_db = _FakeFirestoreClient()
    monkeypatch.setattr(worker_mod, "_get_firestore_client", lambda: fake_db)

    seen_cmds: list[list[str]] = []

    def fake_run(cmd, *, cwd, env, capture_output, text, timeout):
        seen_cmds.append(list(cmd))
        return SimpleNamespace(returncode=0, stdout=f"{phase} passed", stderr="")

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_run)

    client = TestClient(worker_mod.app)
    res = client.post(
        "/phase",
        json={
            "session_id": "sess-lifecycle-01",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": phase,
            "target_project_id": "student-gcp-sandbox-01",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["phase"] == phase
    assert body["passed"] is True
    assert any(expected_file in arg for arg in seen_cmds[0])

    doc = fake_db.collections["sessions"]["sess-lifecycle-01"]
    assert doc["status"] == expected_status
    assert doc["phase"] == phase
    assert doc["last_phase"] == phase
    assert doc["last_passed"] is True
    if phase == "check":
        assert f"{phase} passed" in doc["last_test_log"]
        assert doc["failure_detail"] is None
    elif phase in ("setup", "ready"):
        assert doc["last_test_log"] is None
        assert doc["failure_detail"] is None

    session_dir = work_root / "gcp-pocket-rpg" / "sess-lifecycle-01"
    if phase == "cleanup":
        assert not session_dir.exists()
    else:
        assert session_dir.exists()


def test_grader_worker_impersonate_sa_env_and_validation(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack_dir = _setup_pack(tmp_path)
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))
    monkeypatch.setenv("STORE_MODE", "memory")
    monkeypatch.setenv("GCP_TARGET_IMPERSONATE_SA", "stale@example.iam.gserviceaccount.com")
    monkeypatch.setenv("GOOGLE_IMPERSONATE_SERVICE_ACCOUNT", "stale@example.iam.gserviceaccount.com")

    captured_envs: list[dict[str, str]] = []

    def fake_run(cmd, *, cwd, env, capture_output, text, timeout):
        captured_envs.append(dict(env))
        return SimpleNamespace(returncode=0, stdout="ok", stderr="")

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_run)
    client = TestClient(worker_mod.app)

    res_with_sa = client.post(
        "/phase",
        json={
            "session_id": "sess-sa-1",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "student-gcp-sandbox-01",
            "impersonate_sa": " grader@student-gcp-sandbox-01.iam.gserviceaccount.com ",
        },
    )
    assert res_with_sa.status_code == 200
    assert (
        captured_envs[0]["GCP_TARGET_IMPERSONATE_SA"]
        == "grader@student-gcp-sandbox-01.iam.gserviceaccount.com"
    )
    assert (
        captured_envs[0]["GOOGLE_IMPERSONATE_SERVICE_ACCOUNT"]
        == "grader@student-gcp-sandbox-01.iam.gserviceaccount.com"
    )

    res_without_sa = client.post(
        "/phase",
        json={
            "session_id": "sess-sa-2",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "student-gcp-sandbox-01",
            "impersonate_sa": "",
        },
    )
    assert res_without_sa.status_code == 200
    assert "GCP_TARGET_IMPERSONATE_SA" not in captured_envs[1]
    assert "GOOGLE_IMPERSONATE_SERVICE_ACCOUNT" not in captured_envs[1]

    res_bad_sa = client.post(
        "/phase",
        json={
            "session_id": "sess-sa-3",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "student-gcp-sandbox-01",
            "impersonate_sa": "not-an-email;rm -rf /",
        },
    )
    assert res_bad_sa.status_code == 400


def test_grader_worker_failure_and_cleanup_on_timeout(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack_dir = _setup_pack(tmp_path)
    work_root = tmp_path / "work"
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(work_root))
    monkeypatch.setenv("STORE_MODE", "firestore")

    fake_db = _FakeFirestoreClient()
    monkeypatch.setattr(worker_mod, "_get_firestore_client", lambda: fake_db)

    def fake_fail(cmd, *, cwd, env, capture_output, text, timeout):
        return SimpleNamespace(returncode=1, stdout="1 failed", stderr="AssertionError")

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_fail)
    client = TestClient(worker_mod.app)

    fail_res = client.post(
        "/phase",
        json={
            "session_id": "sess-err-01",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "check",
            "target_project_id": "student-gcp-sandbox-01",
        },
    )
    assert fail_res.status_code == 200
    assert fail_res.json()["passed"] is False
    assert fail_res.json()["exit_code"] == 1
    fail_doc = fake_db.collections["sessions"]["sess-err-01"]
    assert fail_doc["last_passed"] is False
    assert "AssertionError" in fail_doc["last_test_log"]
    assert "AssertionError" in fail_doc["failure_detail"]

    def fake_timeout(cmd, *, cwd, env, capture_output, text, timeout):
        raise subprocess.TimeoutExpired(cmd=cmd, timeout=timeout)

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_timeout)
    timeout_res = client.post(
        "/phase",
        json={
            "session_id": "sess-err-01",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "cleanup",
            "target_project_id": "student-gcp-sandbox-01",
            "timeout_seconds": 10,
        },
    )
    assert timeout_res.status_code == 504
    assert not (work_root / "gcp-pocket-rpg" / "sess-err-01").exists()
    assert fake_db.collections["sessions"]["sess-err-01"]["status"] == "cleaning_up"


def test_grader_worker_missing_phase_file_returns_404(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack_dir = tmp_path / "pack"
    task_dir = pack_dir / "tests" / "sample" / "001_demo"
    task_dir.mkdir(parents=True)
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))

    client = TestClient(worker_mod.app)
    res = client.post(
        "/phase",
        json={
            "session_id": "sess-missing-01",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "student-gcp-sandbox-01",
        },
    )
    assert res.status_code == 404


def test_grader_worker_rejects_path_traversal() -> None:
    client = TestClient(worker_mod.app)
    res = client.post(
        "/phase",
        json={
            "session_id": "../evil",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "check",
            "target_project_id": "student-gcp-sandbox-01",
        },
    )
    assert res.status_code == 400


def test_grader_worker_persists_and_restores_tfstate_across_containers(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import shutil
    import tempfile

    pack_dir = _setup_pack(tmp_path)
    fake_temp = tmp_path / "container_tmp"
    fake_temp.mkdir()
    monkeypatch.setattr(tempfile, "gettempdir", lambda: str(fake_temp))
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))
    monkeypatch.setenv("GRADER_REPORTS_BUCKET", "test-reports-bucket")
    monkeypatch.setenv("STORE_MODE", "memory")

    gcs_objects: dict[str, bytes] = {}

    class _FakeBlob:
        def __init__(self, name: str) -> None:
            self.name = name

        def upload_from_filename(self, filename: str, content_type: str | None = None) -> None:
            gcs_objects[self.name] = Path(filename).read_bytes()

        def download_to_filename(self, filename: str) -> None:
            Path(filename).write_bytes(gcs_objects[self.name])

        def delete(self) -> None:
            gcs_objects.pop(self.name, None)

    class _FakeBucket:
        def blob(self, name: str) -> _FakeBlob:
            return _FakeBlob(name)

        def list_blobs(self, prefix: str = "") -> list[_FakeBlob]:
            return [_FakeBlob(k) for k in sorted(gcs_objects) if k.startswith(prefix)]

    class _FakeStorageClient:
        def bucket(self, name: str) -> _FakeBucket:
            assert name == "test-reports-bucket"
            return _FakeBucket()

    monkeypatch.setattr(worker_mod, "_get_storage_client", lambda: _FakeStorageClient())

    observed_state_in_cleanup: dict[str, bool] = {}

    def fake_run(cmd, *, cwd, env, capture_output, text, timeout):
        import re

        safe_seed = re.sub(r"[^a-zA-Z0-9_-]", "_", env["GCP_GAME_SESSION_SEED"])
        tf_root = fake_temp / "gcp-game-tf" / safe_seed / "setup"
        if "test_01_setup.py" in cmd[3]:
            tf_root.mkdir(parents=True, exist_ok=True)
            (tf_root / "main.tf").write_text('resource "null_resource" "x" {}\n', encoding="utf-8")
            (tf_root / "terraform.tfstate").write_text('{"version": 4}', encoding="utf-8")
            # .terraform provider binaries must NOT be uploaded
            (tf_root / ".terraform" / "providers").mkdir(parents=True, exist_ok=True)
            (tf_root / ".terraform" / "providers" / "bin").write_bytes(b"huge-binary")
        elif "test_06_cleanup.py" in cmd[3]:
            observed_state_in_cleanup["has_tfstate"] = (tf_root / "terraform.tfstate").exists()
            observed_state_in_cleanup["has_main_tf"] = (tf_root / "main.tf").exists()
        return SimpleNamespace(returncode=0, stdout="ok", stderr="")

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_run)
    client = TestClient(worker_mod.app)

    # Container 1: setup creates local terraform.tfstate and uploads it to GCS
    res_setup = client.post(
        "/phase",
        json={
            "session_id": "sess-tfstate-01",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "student-gcp-sandbox-01",
            "session_json": {"seed": "trainer-1:sample:001_demo", "bucket_name": "gcp-game-demo-bkt-123"},
        },
    )
    assert res_setup.status_code == 200
    assert "tfstate/sess-tfstate-01/setup/terraform.tfstate" in gcs_objects
    assert "tfstate/sess-tfstate-01/setup/main.tf" in gcs_objects
    assert not any(".terraform/" in k for k in gcs_objects)

    # Simulate cold container 2: wipe local /tmp/gcp-game-tf completely
    shutil.rmtree(fake_temp / "gcp-game-tf")
    assert not (fake_temp / "gcp-game-tf").exists()

    # Container 2: cleanup restores tfstate from GCS before running test_06_cleanup.py,
    # then deletes GCS tfstate/sess-tfstate-01/* after cleanup succeeds.
    res_cleanup = client.post(
        "/phase",
        json={
            "session_id": "sess-tfstate-01",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "cleanup",
            "target_project_id": "student-gcp-sandbox-01",
            "session_json": {"seed": "trainer-1:sample:001_demo", "bucket_name": "gcp-game-demo-bkt-123"},
        },
    )
    assert res_cleanup.status_code == 200
    assert observed_state_in_cleanup == {"has_tfstate": True, "has_main_tf": True}
    assert not any(k.startswith("tfstate/sess-tfstate-01/") for k in gcs_objects)
    assert not (fake_temp / "gcp-game-tf" / "trainer-1_sample_001_demo").exists()


def test_grader_worker_rejects_host_project_host_sa_and_invalid_region(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack_dir = _setup_pack(tmp_path)
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "platform-host-2026")

    client = TestClient(worker_mod.app)

    res_host_proj = client.post(
        "/phase",
        json={
            "session_id": "sess-sec-1",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "platform-host-2026",
            "target_region": "us-central1",
        },
    )
    assert res_host_proj.status_code == 400
    assert "platform-managed project" in res_host_proj.json()["detail"].lower()

    res_host_sa = client.post(
        "/phase",
        json={
            "session_id": "sess-sec-2",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "student-gcp-sandbox-01",
            "target_region": "us-central1",
            "impersonate_sa": "gcp-pocket-grader@platform-host-2026.iam.gserviceaccount.com",
        },
    )
    assert res_host_sa.status_code == 400
    assert "platform-managed project service account" in res_host_sa.json()["detail"].lower()

    res_bad_region = client.post(
        "/phase",
        json={
            "session_id": "sess-sec-3",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "setup",
            "target_project_id": "student-gcp-sandbox-01",
            "target_region": "us-central1; rm -rf /",
        },
    )
    assert res_bad_region.status_code == 400
    assert "invalid target_region" in res_bad_region.json()["detail"].lower()


def test_grader_worker_failed_ready_writes_failed_status(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack_dir = _setup_pack(tmp_path)
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))
    monkeypatch.setenv("STORE_MODE", "firestore")

    fake_db = _FakeFirestoreClient()
    monkeypatch.setattr(worker_mod, "_get_firestore_client", lambda: fake_db)

    def fake_fail(cmd, *, cwd, env, capture_output, text, timeout):
        return SimpleNamespace(returncode=1, stdout="1 failed", stderr="Timeout waiting for API")

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_fail)
    client = TestClient(worker_mod.app)

    res = client.post(
        "/phase",
        json={
            "session_id": "sess-ready-fail-01",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "ready",
            "target_project_id": "student-gcp-sandbox-01",
        },
    )
    assert res.status_code == 200
    assert res.json()["passed"] is False
    doc = fake_db.collections["sessions"]["sess-ready-fail-01"]
    assert doc["status"] == "failed"
    assert doc["last_passed"] is False
    assert "Timeout waiting for API" in doc["failure_detail"]


def test_verify_target_project_checks_project_and_iam_roles(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "platform-host-2026")

    class _FakeResp:
        def __init__(self, status_code: int, payload: dict) -> None:
            self.status_code = status_code
            self._payload = payload
            self.content = b"{}"

        def json(self) -> dict:
            return self._payload

    class _FakeHttp:
        def __init__(self, get_resp: _FakeResp, post_resp: _FakeResp | None = None) -> None:
            self._get = get_resp
            self._post = post_resp

        def get(self, url: str, *, headers: dict, timeout: float) -> _FakeResp:
            assert headers["Authorization"] == "Bearer fake-token"
            return self._get

        def post(self, url: str, *, headers: dict, json: dict, timeout: float) -> _FakeResp:
            assert url.endswith(":testIamPermissions")
            assert self._post is not None
            return self._post

    # 1. All required Editor + Project IAM Admin permissions granted -> verified=True
    ok_res = worker_mod.verify_target_project(
        worker_mod.VerifyProjectRequest(target_project_id="student-gcp-sandbox-01"),
        http_client=_FakeHttp(
            _FakeResp(200, {"projectId": "student-gcp-sandbox-01", "state": "ACTIVE",
                            "labels": {"cloud-guardians-trainer": "fixture-trainer", "unrelated": "private"}}),
            _FakeResp(200, {"permissions": list(worker_mod._ALL_VERIFY_PERMS)}),
        ),
        token_getter=lambda _sa: "fake-token",
    )
    assert ok_res.verified is True
    assert ok_res.owner_label == "fixture-trainer"
    assert "unrelated" not in ok_res.model_dump_json()
    assert ok_res.missing_roles == []
    assert ok_res.missing_permissions == []

    # 2. Missing Project IAM Admin (setIamPolicy) -> fails with missing_roles=["roles/resourcemanager.projectIamAdmin"]
    editor_only_res = worker_mod.verify_target_project(
        worker_mod.VerifyProjectRequest(target_project_id="student-gcp-sandbox-01"),
        http_client=_FakeHttp(
            _FakeResp(200, {"projectId": "student-gcp-sandbox-01", "state": "ACTIVE"}),
            _FakeResp(200, {"permissions": list(worker_mod._EDITOR_VERIFY_PERMS)}),
        ),
        token_getter=lambda _sa: "fake-token",
    )
    assert editor_only_res.verified is False
    assert editor_only_res.missing_roles == ["roles/resourcemanager.projectIamAdmin"]
    assert "resourcemanager.projects.setIamPolicy" in editor_only_res.missing_permissions

    # 3. 403 on project GET -> fails with both missing roles
    forbidden_res = worker_mod.verify_target_project(
        worker_mod.VerifyProjectRequest(target_project_id="student-gcp-sandbox-02"),
        http_client=_FakeHttp(_FakeResp(403, {"error": {"message": "Permission denied"}})),
        token_getter=lambda _sa: "fake-token",
    )
    assert forbidden_res.verified is False
    assert "roles/editor" in forbidden_res.missing_roles
    assert "roles/resourcemanager.projectIamAdmin" in forbidden_res.missing_roles

    # 4. Endpoint rejects host project as student target (400)
    client = TestClient(worker_mod.app)
    host_res = client.post(
        "/verify-project",
        json={"target_project_id": "platform-host-2026"},
    )
    assert host_res.status_code == 400
    assert "platform-managed project" in host_res.json()["detail"].lower() or "host project" in host_res.json()["detail"].lower()


def test_grader_worker_blocks_sandbox_project_and_scrubs_host_env(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack_dir = _setup_pack(tmp_path)
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(pack_dir / "tests"))
    monkeypatch.setenv("STATEFUL_TMP_ROOT", str(tmp_path / "work"))
    monkeypatch.setenv("STORE_MODE", "memory")
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "platform-host-2026")
    monkeypatch.setenv("GCP_SANDBOX_PROJECT_ID", "platform-sandbox-9999")
    monkeypatch.setenv("BLOCKED_TARGET_PROJECTS", "ops-internal-7777")
    monkeypatch.setenv("FIREBASE_WEB_API_KEY", "secret-firebase-key")
    monkeypatch.setenv("GRADER_REPORTS_BUCKET", "host-reports-bucket")
    monkeypatch.setenv("GAME_PACKS_BUCKET", "host-packs-bucket")
    monkeypatch.setenv("PLATFORM_API_URL", "https://platform-api.internal")

    client = TestClient(worker_mod.app)

    for blocked in ("platform-sandbox-9999", "ops-internal-7777"):
        v_res = client.post("/verify-project", json={"target_project_id": blocked})
        assert v_res.status_code == 400
        p_res = client.post(
            "/phase",
            json={
                "session_id": "sess-blocked-1",
                "user_id": "trainer-1",
                "game": "sample",
                "task_id": "001_demo",
                "phase": "setup",
                "target_project_id": blocked,
            },
        )
        assert p_res.status_code == 400

    captured_env: dict[str, str] = {}

    class _NoopBlob:
        def upload_from_filename(self, *_a, **_k) -> None:
            return None

        def download_to_filename(self, *_a, **_k) -> None:
            raise FileNotFoundError("no blob")

    class _NoopBucket:
        def blob(self, _name: str) -> _NoopBlob:
            return _NoopBlob()

        def list_blobs(self, prefix: str = "") -> list[Any]:
            return []

    class _NoopStorage:
        def bucket(self, _name: str) -> _NoopBucket:
            return _NoopBucket()

    monkeypatch.setattr(worker_mod, "_get_storage_client", lambda: _NoopStorage())

    def fake_run(cmd, *, cwd, env, capture_output, text, timeout):
        captured_env.update(env)
        return SimpleNamespace(returncode=0, stdout="1 passed", stderr="")

    monkeypatch.setattr(worker_mod.subprocess, "run", fake_run)
    ok = client.post(
        "/phase",
        json={
            "session_id": "sess-scrub-1",
            "user_id": "trainer-1",
            "game": "sample",
            "task_id": "001_demo",
            "phase": "ready",
            "target_project_id": "student-gcp-sandbox-01",
        },
    )
    assert ok.status_code == 200
    for forbidden_key in (
        "FIREBASE_WEB_API_KEY",
        "GRADER_REPORTS_BUCKET",
        "GAME_PACKS_BUCKET",
        "PLATFORM_API_URL",
        "GCP_SANDBOX_PROJECT_ID",
        "BLOCKED_TARGET_PROJECTS",
    ):
        assert forbidden_key not in captured_env


def test_grader_worker_gcs_pack_zip_slip_upload_report_and_verify_errors(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import zipfile

    # 1. _upload_report_if_configured uses timestamped filename for check phase
    html_file = tmp_path / "r.html"
    html_file.write_text("<html>ok</html>", encoding="utf-8")
    uploaded_objs: list[str] = []

    class _FakeBlob:
        def __init__(self, name: str) -> None:
            self.name = name

        def upload_from_filename(self, *_a, **_k) -> None:
            uploaded_objs.append(self.name)

        def download_to_filename(self, dest: str) -> None:
            if self.name == "evil.zip":
                with zipfile.ZipFile(dest, "w") as zf:
                    zf.writestr("../../escape.txt", "pwned")
            else:
                with zipfile.ZipFile(dest, "w") as zf:
                    zf.writestr("tests/good/001/test_01_setup.py", "# ok")

    class _FakeBucket:
        def blob(self, name: str) -> _FakeBlob:
            return _FakeBlob(name)

    class _FakeStorage:
        def bucket(self, _name: str) -> _FakeBucket:
            return _FakeBucket()

    monkeypatch.setenv("GRADER_REPORTS_BUCKET", "test-reports")
    monkeypatch.setattr(worker_mod, "_get_storage_client", lambda: _FakeStorage())
    obj_check = worker_mod._upload_report_if_configured(html_file, "s1", "t1", "check", ts="20261229T010203")
    obj_setup = worker_mod._upload_report_if_configured(html_file, "s1", "t1", "setup")
    assert obj_check == "reports/s1/t1_check_20261229T010203.html"
    assert obj_setup == "reports/s1/t1_setup.html"
    assert uploaded_objs == [obj_check, obj_setup]

    # 2. _resolve_pack_root rejects zip-slip traversal paths
    monkeypatch.delenv("LOCAL_PACKS_ROOT", raising=False)
    monkeypatch.setenv("GAME_PACKS_BUCKET", "test-packs")
    import google.cloud.storage as gcs_mod

    monkeypatch.setattr(gcs_mod, "Client", lambda: _FakeStorage())
    evil_work = tmp_path / "evil_work"
    evil_work.mkdir(parents=True, exist_ok=True)
    with pytest.raises(ValueError, match="Unsafe zip path"):
        worker_mod._resolve_pack_root("evil", evil_work)

    # 3. _resolve_pack_root downloads and unpacks valid zip
    good_work = tmp_path / "good_work"
    good_work.mkdir(parents=True, exist_ok=True)
    extracted = worker_mod._resolve_pack_root("good", good_work)
    assert (extracted / "tests" / "good" / "001" / "test_01_setup.py").exists()

    # 4. verify_target_project error paths (token failure, non-ACTIVE state, network error)
    tok_fail = worker_mod.verify_target_project(
        worker_mod.VerifyProjectRequest(target_project_id="student-gcp-sandbox-05"),
        token_getter=lambda _sa: (_ for _ in ()).throw(RuntimeError("no adc")),
    )
    assert tok_fail.verified is False

    class _FakeResp:
        def __init__(self, status_code: int, payload: dict[str, Any]) -> None:
            self.status_code = status_code
            self._payload = payload
            self.content = b"{}"

        def json(self) -> dict[str, Any]:
            return self._payload

    class _FakeHttp:
        def __init__(self, resp: Any) -> None:
            self._resp = resp

        def get(self, *_a, **_k):
            if isinstance(self._resp, Exception):
                raise self._resp
            return self._resp

        def post(self, *_a, **_k):
            return self._resp

    inactive = worker_mod.verify_target_project(
        worker_mod.VerifyProjectRequest(target_project_id="student-gcp-sandbox-05"),
        http_client=_FakeHttp(_FakeResp(200, {"state": "DELETE_REQUESTED"})),
        token_getter=lambda _sa: "tok",
    )
    assert inactive.verified is False
    assert "DELETE_REQUESTED" in (inactive.error or "")

    http_500 = worker_mod.verify_target_project(
        worker_mod.VerifyProjectRequest(target_project_id="student-gcp-sandbox-05"),
        http_client=_FakeHttp(_FakeResp(500, {})),
        token_getter=lambda _sa: "tok",
    )
    assert http_500.verified is False
    assert "500" in (http_500.error or "")

    net_err = worker_mod.verify_target_project(
        worker_mod.VerifyProjectRequest(target_project_id="student-gcp-sandbox-05"),
        http_client=_FakeHttp(RuntimeError("connection reset")),
        token_getter=lambda _sa: "tok",
    )
    assert net_err.verified is False
    assert "network error" in (net_err.error or "").lower()


