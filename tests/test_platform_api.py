"""API-first tests for HKIIT Cloud Guardians Platform API."""
from __future__ import annotations

from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from src.platform_api.app import _trainer_project_label, create_app
from src.platform_api.store import MemoryStore


@pytest.fixture()
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    started_sessions: list[dict] = []
    app = create_app(
        store=MemoryStore(),
        workflow_starter=lambda sess: started_sessions.append(sess),
    )
    app.state.started_sessions = started_sessions
    return TestClient(app)


def test_health_and_account_registration(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}

    status_before = client.get("/api/gcpaccount/status").json()
    assert status_before["connected"] is False

    bad = client.post("/api/gcpaccount", json={"project_id": "INVALID_PROJECT!"})
    assert bad.status_code == 400

    ok = client.post(
        "/api/gcpaccount",
        json={"project_id": "student-gcp-sandbox-01", "region": "us-central1"},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["connected"] is True
    assert body["account"]["auth_mode"] == "cross_project_iam"


def test_cloudmon_dex_lists_sample_tasks(client: TestClient) -> None:
    res = client.get("/api/dex?game=game02")
    assert res.status_code == 200
    data = res.json()
    assert data["count"] >= 3
    task_ids = {m["task_id"] for m in data["cloudmons"]}
    assert "164_uptime_check_create" in task_ids


def test_mission_lifecycle_hint_penalty_and_reset(client: TestClient) -> None:
    # Cannot start without connecting a GCP project
    no_acct = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    )
    assert no_acct.status_code == 400

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})

    start_res = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    )
    assert start_res.status_code == 200
    session_id = start_res.json()["session"]["session_id"]
    assert len(client.app.state.started_sessions) == 1

    # Unlock detailed guide (-50% marks penalty, permanently persisted)
    unlock = client.post(
        "/api/mission/unlock-guide",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    )
    assert unlock.status_code == 200
    assert unlock.json()["multiplier"] == 0.5

    submit = client.post(
        "/api/mission/submit",
        json={"session_id": session_id, "passed": True, "report_object": "reports/r1.html"},
    )
    assert submit.status_code == 200
    assert submit.json()["caught"] is True
    assert submit.json()["mark"]["mark"] == 10  # 20 * 50% due to hint_used
    assert submit.json()["mark"]["hint_used"] is True

    # Reset all marks requires confirm="RESET"
    bad_reset = client.post("/api/reset", json={"game": "game02"})
    assert bad_reset.status_code == 400

    ok_reset = client.post("/api/reset", json={"game": "game02", "confirm": "RESET"})
    assert ok_reset.status_code == 200
    assert ok_reset.json()["deleted"] == 1

    # Hint flag persists even after reset
    dex = client.get("/api/dex?game=game02").json()
    m164 = next(m for m in dex["cloudmons"] if m["task_id"] == "164_uptime_check_create")
    assert m164["caught"] is False
    assert m164["hint_used"] is True


def test_cloud_workflow_execution_trigger_on_mission_start(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import json
    from types import SimpleNamespace
    from unittest.mock import MagicMock
    from google.cloud.workflows import executions_v1

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "host-rpg-proj-01")
    monkeypatch.setenv("GCP_HOST_REGION", "us-central1")
    monkeypatch.setenv("GRADER_WORKFLOW_NAME", "grader-state-machine")
    monkeypatch.setenv("PLATFORM_API_URL", "https://platform-api.example.run.app")

    mock_client = MagicMock()
    mock_client.workflow_path.return_value = (
        "projects/host-rpg-proj-01/locations/us-central1/workflows/grader-state-machine"
    )
    mock_client.create_execution.return_value = SimpleNamespace(
        name="projects/host-rpg-proj-01/locations/us-central1/workflows/grader-state-machine/executions/exec-123"
    )
    monkeypatch.setattr(executions_v1, "ExecutionsClient", lambda: mock_client)

    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)

    client.post(
        "/api/gcpaccount",
        json={
            "project_id": "student-gcp-sandbox-01",
            "region": "us-east1",
        },
    )
    res = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    )
    assert res.status_code == 200
    sess = res.json()["session"]
    assert "workflow_execution" not in sess
    assert "impersonate_sa" not in sess
    assert "callback_url" not in sess
    stored = store.get_session(sess["session_id"])
    assert stored is not None
    assert stored["workflow_execution"].endswith("/executions/exec-123")
    assert "impersonate_sa" not in stored

    mock_client.workflow_path.assert_called_once_with(
        "host-rpg-proj-01", "us-central1", "grader-state-machine"
    )
    call_kwargs = mock_client.create_execution.call_args.kwargs
    arg_payload = json.loads(call_kwargs["execution"].argument)
    assert arg_payload["session_id"] == sess["session_id"]
    assert arg_payload["target_project_id"] == "student-gcp-sandbox-01"
    assert arg_payload["target_region"] == "us-east1"
    assert "impersonate_sa" not in arg_payload
    assert arg_payload["platform_api_url"] == "https://platform-api.example.run.app"
    assert "seed" in arg_payload["session_json"]


def test_callback_storage_send_http_callback_and_complete(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from unittest.mock import MagicMock
    import google.auth
    import google.auth.transport.requests as auth_requests

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("WORKFLOW_MODE", "disabled")

    posted_callbacks: list[tuple[str, dict]] = []

    class FakeAuthedSession:
        def __init__(self, creds):
            self.creds = creds

        def post(self, url, json=None, timeout=15):
            posted_callbacks.append((url, json))
            resp = MagicMock()
            resp.status_code = 200
            resp.text = "{}"
            return resp

    monkeypatch.setattr(google.auth, "default", lambda scopes=None: (MagicMock(), "host-proj"))
    monkeypatch.setattr(auth_requests, "AuthorizedSession", FakeAuthedSession)

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sess = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]
    session_id = sess["session_id"]

    # Reject non-HTTP(S) callback URL
    bad_cb = client.post(
        "/api/mission/callback",
        json={"session_id": session_id, "callback_url": "ftp://invalid.example/cb"},
    )
    assert bad_cb.status_code == 400

    cb_url = "https://workflowexecutions.googleapis.com/v1/projects/p/locations/l/workflows/w/executions/e/callbacks/c1"
    ok_cb = client.post(
        "/api/mission/callback",
        json={"session_id": session_id, "callback_url": cb_url},
    )
    assert ok_cb.status_code == 200
    assert store.get_session(session_id)["callback_url"] == cb_url

    # Cannot submit before status is 'ready' (even if callback_url is registered)
    early_sub = client.post("/api/mission/submit", json={"session_id": session_id})
    assert early_sub.status_code == 409

    # Once ready, student submits without passed -> resumes workflow via SendHttpCallback
    store.update_session(session_id, {"status": "ready"})
    sub = client.post("/api/mission/submit", json={"session_id": session_id})
    assert sub.status_code == 200
    sub_body = sub.json()
    assert sub_body["callback_sent"] is True
    assert sub_body["status"] == "checking"
    assert len(posted_callbacks) == 1
    assert posted_callbacks[0][0] == cb_url
    assert posted_callbacks[0][1]["session_id"] == session_id

    # Workflow reports check completion
    comp = client.post(
        "/api/mission/complete",
        json={
            "session_id": session_id,
            "passed": True,
            "report_object": "reports/sess-1/164_check.html",
        },
    )
    assert comp.status_code == 200
    assert comp.json()["caught"] is True
    assert comp.json()["mark"]["mark"] == 20


def test_marks_v4_signed_url_generation(monkeypatch: pytest.MonkeyPatch) -> None:
    from unittest.mock import MagicMock
    from google.cloud import storage

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("GRADER_REPORTS_BUCKET", "rpg-reports-bucket")

    mock_blob = MagicMock()
    mock_blob.generate_signed_url.return_value = "https://storage.googleapis.com/rpg-reports-bucket/reports/r1.html?X-Goog-Signature=abc"
    mock_bucket = MagicMock()
    mock_bucket.blob.return_value = mock_blob
    mock_storage = MagicMock()
    mock_storage._credentials = MagicMock(spec=["sign_bytes"])
    mock_storage.bucket.return_value = mock_bucket
    monkeypatch.setattr(storage, "Client", lambda: mock_storage)

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]
    client.post(
        "/api/mission/submit",
        json={"session_id": sid, "passed": True, "report_object": "reports/r1.html"},
    )

    marks = client.get("/api/marks").json()
    assert marks["total_marks"] == 20
    assert len(marks["items"]) == 1
    assert marks["items"][0]["report_url"].startswith("https://storage.googleapis.com/rpg-reports-bucket/")
    sign_kwargs = mock_blob.generate_signed_url.call_args.kwargs
    assert sign_kwargs["version"] == "v4"
    assert sign_kwargs["method"] == "GET"


def test_report_signing_uses_an_iam_token_not_the_storage_token(monkeypatch) -> None:
    from unittest.mock import MagicMock
    from google.auth.compute_engine import Credentials
    from src.platform_api.app import _generate_report_signed_url

    storage_token = Credentials(scopes=["https://www.googleapis.com/auth/devstorage.read_only"])
    storage_token.token = "storage-only"
    client = MagicMock()
    client._credentials = storage_token
    blob = client.bucket.return_value.blob.return_value
    blob.generate_signed_url.return_value = "https://signed.example/report"

    def refresh_scoped(scoped, _request):
        assert scoped.scopes == ["https://www.googleapis.com/auth/iam"]
        scoped.token = "iam-only"
        scoped._service_account_email = "api@example.iam.gserviceaccount.com"

    monkeypatch.setattr(Credentials, "refresh", refresh_scoped)
    _generate_report_signed_url("reports/scoped.html", "reports-bucket", storage_client=client)
    assert blob.generate_signed_url.call_args.kwargs["access_token"] == "iam-only"
    assert storage_token.token == "storage-only"


def test_firebase_identity_platform_jwt_verification(monkeypatch: pytest.MonkeyPatch) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "rpg-auth-proj")

    def fake_verify_firebase(token, request, audience=None, clock_skew_in_seconds=0):
        assert audience == "rpg-auth-proj"
        if token == "valid-jwt":
            return {"sub": "firebase-user-42", "user_id": "firebase-user-42"}
        raise ValueError("bad token")

    monkeypatch.setattr(id_token, "verify_firebase_token", fake_verify_firebase)

    app = create_app(
        store=MemoryStore(),
        workflow_starter=lambda _s: None,
        project_verifier=lambda pid: {"verified": True, "project_id": pid, "owner_label": _trainer_project_label("firebase-user-42")},
    )
    client = TestClient(app)

    assert client.get("/api/gcpaccount/status").status_code == 401
    assert (
        client.get(
            "/api/gcpaccount/status",
            headers={"Authorization": "Bearer invalid-jwt"},
        ).status_code
        == 401
    )

    ok = client.post(
        "/api/gcpaccount",
        headers={"Authorization": "Bearer valid-jwt"},
        json={"project_id": "student-gcp-sandbox-01"},
    )
    assert ok.status_code == 200
    assert ok.json()["account"]["user_id"] == "firebase-user-42"


def test_grader_workflow_yaml_contract() -> None:
    import yaml

    wf_path = _ROOT / "src" / "workflows" / "grader_workflow.yaml"
    data = yaml.safe_load(wf_path.read_text(encoding="utf-8"))
    steps = data["main"]["steps"]
    step_names = [next(iter(s.keys())) for s in steps]
    assert "init_vars" in step_names
    assert "create_callback" in step_names
    assert "run_with_cleanup" in step_names

    try_block = next(s["run_with_cleanup"] for s in steps if "run_with_cleanup" in s)
    try_steps = {next(iter(s.keys())): s[next(iter(s.keys()))] for s in try_block["try"]["steps"]}
    assert "except" in try_block
    cleanup_block = next(s["run_cleanup_safely"] for s in steps if "run_cleanup_safely" in s)
    assert "except" in cleanup_block
    cleanup_step = next(s["phase_cleanup"] for s in cleanup_block["try"]["steps"] if "phase_cleanup" in s)

    assert list(try_steps.keys()) == [
        "phase_setup",
        "check_setup_ok",
        "phase_ready",
        "check_ready_ok",
        "await_student_submit",
        "check_skip_action",
        "phase_check",
        "record_check",
        "check_failed_phase",
        "maybe_retry_check",
    ]
    assert "maybe_report_complete" in step_names
    assert any("record_cleanup" in s for s in cleanup_block["try"]["steps"])

    required_fields = {
        "session_id",
        "user_id",
        "game",
        "task_id",
        "target_project_id",
        "target_region",
        "phase",
        "session_json",
    }
    for phase_step in (
        try_steps["phase_setup"],
        try_steps["phase_ready"],
        try_steps["phase_check"],
        cleanup_step,
    ):
        body_keys = set(phase_step["args"]["body"].keys())
        assert body_keys == required_fields


def test_mission_brief_and_web_game_static_mount(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    web_dir = tmp_path / "web-game"
    web_dir.mkdir()
    (web_dir / "index.html").write_text("<html><body>Pocket RPG</body></html>", encoding="utf-8")
    monkeypatch.setenv("WEB_GAME_DIR", str(web_dir))

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    # Static root serves web-game/index.html while /health and /api/* remain active
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert "Pocket RPG" in root_res.text
    assert client.get("/health").json() == {"status": "ok"}

    # Before unlock-guide: challenge_md returned, instruction_md locked
    brief_locked = client.get("/api/mission/brief?game=game02&task_id=164_uptime_check_create")
    assert brief_locked.status_code == 200
    locked_data = brief_locked.json()
    assert locked_data["locked"] is True
    assert locked_data["hint_used"] is False
    assert len(locked_data["challenge_md"]) > 0
    assert locked_data["instruction_md"] is None

    # After unlock-guide: instruction_md unlocked
    client.post(
        "/api/mission/unlock-guide",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    )
    brief_unlocked = client.get("/api/mission/brief?game=game02&task_id=164_uptime_check_create")
    assert brief_unlocked.status_code == 200
    unlocked_data = brief_unlocked.json()
    assert unlocked_data["locked"] is False
    assert unlocked_data["hint_used"] is True
    assert len(unlocked_data["instruction_md"]) > 0

    # Unknown task returns 404
    assert client.get("/api/mission/brief?game=game02&task_id=does_not_exist").status_code == 404


def test_auth_config_and_me_endpoints(monkeypatch: pytest.MonkeyPatch) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "host-proj-123")
    monkeypatch.delenv("FIREBASE_WEB_API_KEY", raising=False)

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    cfg_local = client.get("/api/auth/config").json()
    suggestions = cfg_local.pop("trainer_name_suggestions")
    assert "Jade Otter" in suggestions
    assert cfg_local == {
        "auth_mode": "local",
        "api_key": "",
        "auth_domain": "host-proj-123.firebaseapp.com",
        "default_region": "asia-east2",
        "allow_self_signup": False,
        "exam_mode": False,
        "allow_student_reset": False,
        "submissions_paused": False,
    }
    assert "project_id" not in cfg_local
    me_local = client.get("/api/auth/me").json()
    assert me_local == {
        "uid": "trainer-demo",
        "email": "",
        "auth_mode": "local",
        "is_admin": False,
        "trainer_avatar": None,
        "trainer_name": None,
    }

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_WEB_API_KEY", "AIzaFakeKeyForTest")
    monkeypatch.setattr(
        id_token,
        "verify_firebase_token",
        lambda token, req, audience=None, clock_skew_in_seconds=0: {"sub": "student-001"},
    )

    cfg_fb = client.get("/api/auth/config").json()
    assert cfg_fb.pop("trainer_name_suggestions") == suggestions
    assert cfg_fb == {
        "auth_mode": "firebase",
        "api_key": "AIzaFakeKeyForTest",
        "auth_domain": "host-proj-123.firebaseapp.com",
        "default_region": "asia-east2",
        "allow_self_signup": False,
        "exam_mode": False,
        "allow_student_reset": False,
        "submissions_paused": False,
    }
    assert "project_id" not in cfg_fb

    # Invalid / non-"true" values remain fail-closed False
    monkeypatch.setenv("ALLOW_SELF_SIGNUP", "yes")
    monkeypatch.setenv("EXAM_MODE", "yes")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "yes")
    cfg_invalid = client.get("/api/auth/config").json()
    assert cfg_invalid["allow_self_signup"] is False
    assert cfg_invalid["exam_mode"] is False
    assert cfg_invalid["allow_student_reset"] is False

    # Only explicit "true" enables flags
    monkeypatch.setenv("ALLOW_SELF_SIGNUP", "true")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    cfg_enabled = client.get("/api/auth/config").json()
    assert cfg_enabled["allow_self_signup"] is True
    assert cfg_enabled["exam_mode"] is True
    assert cfg_enabled["allow_student_reset"] is True

    assert client.get("/api/auth/me").status_code == 401
    me_fb = client.get(
        "/api/auth/me", headers={"Authorization": "Bearer valid-fb-jwt"}
    ).json()
    assert me_fb == {
        "uid": "student-001",
        "email": "",
        "auth_mode": "firebase",
        "is_admin": False,
        "trainer_avatar": None,
        "trainer_name": None,
    }


def test_trainer_name_is_editable_independently_of_appearance(monkeypatch) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "name-fixture")
    monkeypatch.setattr(id_token, "verify_firebase_token", lambda token, *a, **kw: {"sub": token})
    client = TestClient(create_app(store=MemoryStore()))
    alice, bob = ({"Authorization": "Bearer " + uid} for uid in ("alice", "bob"))
    url = "/api/trainer/name"
    assert client.put(url, json={"name": "Jade Otter"}).status_code == 401
    assert client.put(url, headers=alice, json={"name": "Cloud-Wren"}).json() == {"name": "Cloud-Wren"}
    assert client.get("/api/auth/me", headers=alice).json()["trainer_avatar"] is None
    client.put("/api/trainer/appearance", headers=alice, json={"avatar": "rose"}).raise_for_status()
    for invalid in ("Teacher", "name@example.test", " ", "A" * 21, " Raven", None, 12):
        assert client.put(url, headers=alice, json={"name": invalid}).status_code == 422
    assert client.put(url, headers=alice, json={"name": "Swift", "uid": "bob"}).status_code == 422
    assert client.get("/api/auth/me", headers=alice).json()["trainer_name"] == "Cloud-Wren"
    assert client.put(url, headers=alice, json={"name": "Jade Otter"}).json() == {"name": "Jade Otter"}
    me = client.get("/api/auth/me", headers=alice).json()
    assert (me["trainer_name"], me["trainer_avatar"]) == ("Jade Otter", "rose")
    assert client.get("/api/auth/me", headers=bob).json()["trainer_name"] is None
    # Bob sees Alice's name in /api/trainer/names taken list and gets 409 Conflict on duplicate (case-insensitive)
    assert "jade otter" in client.get("/api/trainer/names", headers=bob).json()["taken"]
    assert client.put(url, headers=bob, json={"name": "jade otter"}).status_code == 409
    # Alice can re-save her own name without 409
    assert client.put(url, headers=alice, json={"name": "Jade Otter"}).status_code == 200
    # Bob can save a different style-matched name
    assert client.put(url, headers=bob, json={"name": "Cobalt Circuit"}).json() == {"name": "Cobalt Circuit"}


def test_trainer_appearance_first_choice_is_bound_to_uid(monkeypatch) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "appearance-fixture")
    monkeypatch.setattr(id_token, "verify_firebase_token", lambda token, *a, **kw: {
        "sub": token, "email": "shared@example.test",
    })
    store = MemoryStore()
    store.save_trainer_profile("alice", {"email": "previous@example.test", "legacy": "keep"})
    mark = store.save_mark("alice", "game01", "task", {"mark": 17})
    client = TestClient(create_app(store=store))
    url = "/api/trainer/appearance"
    alice, bob = ({"Authorization": "Bearer " + uid} for uid in ("alice", "bob"))

    assert client.put(url, json={"avatar": "rose"}).status_code == 401
    custom = "emerald.0adbe1.2d3969.5.8.11.10"
    for invalid in ({}, {"avatar": "teal"}, {"avatar": None}, {"avatar": "rose", "uid": "bob"},
                    {"avatar": custom + "\n"}, {"avatar": custom[:-2] + "11"}, {"avatar": custom + ".2"},
                    {"avatar": custom.replace("0adbe1", "#0adbe1")}, {"avatar": custom.replace(".8.11.", ".9.11.")},
                    {"avatar": custom.replace(".8.11.", ".8.12.")}, {"avatar": custom.replace(".5.8.", ".6.8.")}):
        assert client.put(url, headers=alice, json=invalid).status_code == 422
    assert "trainer_avatar" not in store.get_trainer_profile("alice")
    for requested in (custom, custom, "indigo"):
        response = client.put(url, headers=alice, json={"avatar": requested})
        assert response.status_code == 200 and response.json() == {"avatar": custom}
    assert store.get_trainer_profile("alice")["email"] == "previous@example.test"
    assert client.get("/api/auth/me", headers=alice).json()["trainer_avatar"] == custom
    profile = store.get_trainer_profile("alice")
    assert profile["legacy"] == "keep" and profile["email"] == "shared@example.test"
    assert profile["trainer_avatar"] == custom
    assert client.get("/api/auth/me", headers=bob).json()["trainer_avatar"] is None
    assert client.put(url, headers=bob, json={"avatar": "emerald"}).json() == {"avatar": "emerald"}
    assert client.get("/api/auth/me", headers=bob).json()["trainer_avatar"] == "emerald"
    assert client.get("/api/auth/me", headers=alice).json()["trainer_avatar"] == custom
    assert store.get_mark("alice", "game01", "task") == mark


def test_memory_concurrent_appearance_choices_and_email_sync() -> None:
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    store = MemoryStore()
    choices = ["cyan", "amber", "rose", "emerald", "indigo", "coral"]
    start = Barrier(len(choices) + 1)

    def choose(avatar):
        start.wait(timeout=5)
        return store.choose_trainer_avatar("alice", avatar)

    with ThreadPoolExecutor(max_workers=len(choices)) as pool:
        pending = [pool.submit(choose, avatar) for avatar in choices]
        start.wait(timeout=5)
        store.save_trainer_profile("alice", {"email": "alice@example.test"})
        winners = {future.result() for future in pending}
    saved = store.get_trainer_profile("alice")
    assert winners == {saved["trainer_avatar"]} and saved["email"] == "alice@example.test"


def test_provision_students_script(tmp_path: Path) -> None:
    from types import SimpleNamespace
    from scripts.provision_students import build_student_records, export_csv, provision_accounts

    records = build_student_records(3, prefix="student", domain="student.invalid", start=1)
    assert [r["email"] for r in records] == [
        "student001@student.invalid",
        "student002@student.invalid",
        "student003@student.invalid",
    ]
    assert all(len(r["password"]) >= 16 for r in records)

    posted: list[tuple[str, dict]] = []

    class FakeSession:
        def post(self, url, json=None, timeout=15):
            posted.append((url, json))
            return SimpleNamespace(
                status_code=200,
                text="{}",
                json=lambda: {"localId": f"uid-{json['displayName']}"},
            )

    results = provision_accounts("host-proj-123", records, session=FakeSession())
    assert len(results) == 3
    assert all(r["status"] == "created" and r["uid"].startswith("uid-student") for r in results)
    assert "identitytoolkit.googleapis.com/v1/projects/host-proj-123/accounts" in posted[0][0]

    csv_path = tmp_path / "students.csv"
    export_csv(results, csv_path)
    content = csv_path.read_text(encoding="utf-8")
    assert "student001@student.invalid" in content
    assert "uid-student001" in content


def test_npc_chat_endpoint_removed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("STORE_MODE", "memory")

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    res = client.post(
        "/api/npc/chat",
        json={
            "npc_name": "Prof. Cloud",
            "zone": "Cloudlands Town",
            "message": "Hello?",
        },
    )
    assert res.status_code == 404


def test_mission_status_polling_endpoint(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]

    res1 = client.get(f"/api/mission/status/{sid}")
    assert res1.status_code == 200
    assert res1.json()["session"]["status"] == "setting_up"

    store.update_session(sid, {"status": "ready"})
    res2 = client.get(f"/api/mission/status/{sid}")
    assert res2.status_code == 200
    assert res2.json()["session"]["status"] == "ready"

    # Cross-user access returns 404
    assert (
        client.get(f"/api/mission/status/{sid}", headers={"X-Dev-User": "other-user"}).status_code
        == 404
    )
    assert client.get("/api/mission/status/sess-missing").status_code == 404


def test_mission_brief_renders_jinja_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post(
        "/api/gcpaccount",
        json={"project_id": "student-gcp-sandbox-01", "region": "us-central1"},
    )
    sid = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]

    client.post(
        "/api/mission/unlock-guide",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    )
    brief = client.get(
        f"/api/mission/brief?game=game02&task_id=164_uptime_check_create&session_id={sid}"
    )
    assert brief.status_code == 200
    data = brief.json()
    assert "student-gcp-sandbox-01" in data["challenge_md"]
    assert "{{project_id}}" not in data["challenge_md"]
    assert "{{uptime_check_name}}" not in data["challenge_md"]
    assert "gcp-game-" in data["challenge_md"]
    assert "student-gcp-sandbox-01" in data["instruction_md"]
    assert "{{uptime_check_name}}" not in data["instruction_md"]


def test_submit_mission_requires_ready_status(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]

    # status == "setting_up" without callback_url -> 409
    res_setting_up = client.post("/api/mission/submit", json={"session_id": sid})
    assert res_setting_up.status_code == 409

    # status == "ready" without callback_url -> 409
    store.update_session(sid, {"status": "ready"})
    res_no_cb = client.post("/api/mission/submit", json={"session_id": sid})
    assert res_no_cb.status_code == 409


def test_mission_complete_handles_setup_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]

    comp = client.post(
        "/api/mission/complete",
        json={
            "session_id": sid,
            "passed": False,
            "failed_phase": "setup",
            "failure_detail": "PermissionDenied: Monitoring API not enabled",
            "cleanup_passed": True,
            "report_object": "reports/sess-1/164_setup.html",
        },
    )
    assert comp.status_code == 200
    assert comp.json()["caught"] is False

    status_res = client.get(f"/api/mission/status/{sid}")
    assert status_res.status_code == 200
    sess = status_res.json()["session"]
    assert sess["status"] == "failed"
    assert sess["failed_phase"] == "setup"
    assert sess["failure_detail"] == "PermissionDenied: Monitoring API not enabled"
    assert sess["cleanup_passed"] is True
    assert sess["report_object"] == "reports/sess-1/164_setup.html"


@pytest.mark.parametrize("previous_pass", [False, True])
def test_ungraded_check_preserves_marks_and_releases_lab(
    monkeypatch: pytest.MonkeyPatch, previous_pass: bool
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.delenv("GAME_PACKS_BUCKET", raising=False)
    monkeypatch.delenv("GRADER_REPORTS_BUCKET", raising=False)
    store = MemoryStore()
    client = TestClient(create_app(store=store))
    user, game, task, sid = "trainer-demo", "sample", "001_demo", "sess-ungraded"
    if previous_pass:
        store.save_mark(user, game, task, {"passed": True, "mark": 20})
    before = store.list_marks(user)
    store.claim_active_session_lock(user, sid, task)
    store.save_session(
        sid, {"user_id": user, "game": game, "task_id": task, "trials_used": 1, "status": "checking"}
    )
    response = client.post(
        "/api/mission/complete",
        json={
            "session_id": sid,
            "passed": False,
            "failed_phase": "no_checks",
            "failure_detail": "Lab ungraded: all checks skipped",
            "cleanup_passed": True,
        },
    )
    assert response.json() == {"caught": False, "mark": None}
    assert store.list_marks(user) == before
    assert store.get_active_session_lock(user) is None
    assert store.get_session(sid)["status"] == "failed"
    assert store.get_session(sid)["cleanup_passed"] is True
    trial, = store.list_all_trial_logs()
    assert trial["outcome"] == "ungraded"
    assert trial["phase"] == "check"
    assert trial["mark_awarded"] == 0
    assert client.get("/api/mission/active").json()["cooldown_remaining_sec"] == 0


def test_mission_skip_marks_session_skipped(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]

    # Cross-user skip is 404
    assert (
        client.post(
            "/api/mission/skip",
            json={"session_id": sid},
            headers={"X-Dev-User": "other-user"},
        ).status_code
        == 404
    )

    # Skipping during setting_up is rejected with 409 to prevent orphaned TF runs
    assert client.post("/api/mission/skip", json={"session_id": sid}).status_code == 409

    # Once ready (no callback URL in local unit test), skip succeeds and releases lock
    store.update_session(sid, {"status": "ready"})
    skip_res = client.post("/api/mission/skip", json={"session_id": sid})
    assert skip_res.status_code == 200
    assert skip_res.json()["session_id"] == sid
    assert skip_res.json()["status"] == "skipped"
    assert store.get_session(sid)["status"] == "skipped"
    assert store.get_active_session_lock("trainer-demo") is None


def test_failed_trial_callback_shares_log_and_signed_report_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("GRADER_REPORTS_BUCKET", "rpg-reports-bucket")

    store = MemoryStore()
    app = create_app(
        store=store,
        workflow_starter=lambda _s: None,
        signed_url_generator=lambda bucket, obj: f"https://signed.example/{bucket}/{obj}?v=4",
    )
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]

    cb_res = client.post(
        "/api/mission/callback",
        json={
            "session_id": sid,
            "callback_url": "https://workflowexecutions.googleapis.com/v1/projects/p/locations/l/workflows/w/executions/e/callbacks/c2",
            "status": "ready",
            "failure_detail": "AssertionError: Uptime check not found",
            "report_object": "reports/sess-1/164_check.html",
        },
    )
    assert cb_res.status_code == 200

    status_res = client.get(f"/api/mission/status/{sid}")
    assert status_res.status_code == 200
    sess = status_res.json()["session"]
    assert sess["status"] == "ready"
    assert sess["failure_detail"] == "AssertionError: Uptime check not found"
    assert sess["last_test_log"] == "AssertionError: Uptime check not found"
    assert sess["report_object"] == "reports/sess-1/164_check.html"
    assert sess["report_url"] == "https://signed.example/rpg-reports-bucket/reports/sess-1/164_check.html?v=4"


def test_security_hardening_guards(monkeypatch: pytest.MonkeyPatch) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "host-rpg-proj-01")

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    # 1. Host project rejection (403)
    host_res = client.post(
        "/api/gcpaccount",
        json={"project_id": "host-rpg-proj-01", "region": "us-central1"},
    )
    assert host_res.status_code == 403

    # 2. Invalid region rejection (400)
    bad_region = client.post(
        "/api/gcpaccount",
        json={"project_id": "student-gcp-sandbox-01", "region": "us-central1; rm -rf"},
    )
    assert bad_region.status_code == 400

    # 3. Cross-student project hijacking rejection (409)
    ok_a = client.post(
        "/api/gcpaccount",
        headers={"X-Dev-User": "student-a"},
        json={"project_id": "student-gcp-sandbox-01", "region": "us-central1"},
    )
    assert ok_a.status_code == 200
    hijack_b = client.post(
        "/api/gcpaccount",
        headers={"X-Dev-User": "student-b"},
        json={"project_id": "student-gcp-sandbox-01", "region": "us-central1"},
    )
    assert hijack_b.status_code == 409

    # Non-local production guards (SSRF, direct score cheat, workflow caller OIDC)
    store.accounts["student-a"]["ownership_verified"] = True
    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "host-rpg-proj-01")
    monkeypatch.setenv("WORKFLOW_CALLER_SA", "gcp-pocket-api@host-rpg-proj-01.iam.gserviceaccount.com")

    monkeypatch.setattr(
        id_token,
        "verify_firebase_token",
        lambda token, req, audience=None, clock_skew_in_seconds=0: {"sub": "student-a"},
    )
    monkeypatch.setattr(
        id_token,
        "verify_oauth2_token",
        lambda token, req, audience=None: (
            {"email": "gcp-pocket-api@host-rpg-proj-01.iam.gserviceaccount.com", "email_verified": True}
            if token == "wf-oidc"
            else {"email": "attacker@evil.example", "email_verified": True}
        ),
    )

    sid = client.post(
        "/api/mission/start",
        headers={"Authorization": "Bearer student-jwt"},
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    ).json()["session"]["session_id"]

    # 4. SSRF callback_url rejection (400) and untrusted OIDC caller rejection (401)
    assert (
        client.post(
            "/api/mission/callback",
            headers={"Authorization": "Bearer evil-oidc"},
            json={
                "session_id": sid,
                "callback_url": "https://workflowexecutions.googleapis.com/v1/projects/host-rpg-proj-01/locations/us-central1/workflows/w/executions/e/callbacks/c1",
            },
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/mission/callback",
            headers={"Authorization": "Bearer wf-oidc"},
            json={"session_id": sid, "callback_url": "https://evil.example/steal-token"},
        ).status_code
        == 400
    )

    # 5. Direct passed=True cheat rejection (403)
    cheat_res = client.post(
        "/api/mission/submit",
        headers={"Authorization": "Bearer student-jwt"},
        json={"session_id": sid, "passed": True},
    )
    assert cheat_res.status_code == 403


def test_second_pass_security_and_correctness(monkeypatch: pytest.MonkeyPatch) -> None:
    import json
    from types import SimpleNamespace
    from unittest.mock import MagicMock
    from google.cloud.workflows import executions_v1
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "host-rpg-proj-01")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "host-rpg-proj-01")
    monkeypatch.setenv("WORKFLOW_CALLER_SA", "gcp-pocket-api@host-rpg-proj-01.iam.gserviceaccount.com")
    monkeypatch.setenv("GRADER_REPORTS_BUCKET", "rpg-reports-bucket")
    monkeypatch.delenv("PLATFORM_API_URL", raising=False)

    monkeypatch.setattr(
        id_token,
        "verify_firebase_token",
        lambda token, req, audience=None, clock_skew_in_seconds=0: {"sub": "student-lock-1"},
    )
    monkeypatch.setattr(
        id_token,
        "verify_oauth2_token",
        lambda token, req, audience=None: {
            "email": "gcp-pocket-api@host-rpg-proj-01.iam.gserviceaccount.com",
            "email_verified": True,
            "aud": audience,
        },
    )

    mock_client = MagicMock()
    mock_client.workflow_path.return_value = "projects/host-rpg-proj-01/locations/us-central1/workflows/w"
    mock_client.create_execution.return_value = SimpleNamespace(name="exec-sec-1")
    monkeypatch.setattr(executions_v1, "ExecutionsClient", lambda: mock_client)

    store = MemoryStore()
    app = create_app(
        store=store,
        signed_url_generator=lambda bucket, obj: f"https://signed.example/{bucket}/{obj}",
        project_verifier=lambda pid: {"verified": True, "project_id": pid, "owner_label": _trainer_project_label("student-lock-1")},
    )
    client = TestClient(app, base_url="http://platform-api-abc.a.run.app")

    # 1. Security headers on /health
    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.headers.get("x-content-type-options") == "nosniff"
    assert health_res.headers.get("x-frame-options") == "DENY"
    assert health_res.headers.get("referrer-policy") == "no-referrer"

    # 2. Bind project + verify 423 Locked when switching project, while same-project region update works
    auth_hdr = {"Authorization": "Bearer student-jwt"}
    assert (
        client.post(
            "/api/gcpaccount",
            headers=auth_hdr,
            json={"project_id": "student-sandbox-a", "region": "us-central1"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/gcpaccount",
            headers=auth_hdr,
            json={"project_id": "student-sandbox-a", "region": "us-east1"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/gcpaccount",
            headers=auth_hdr,
            json={"project_id": "student-sandbox-b", "region": "us-central1"},
        ).status_code
        == 423
    )

    # 3. Unknown task returns 404
    assert (
        client.post(
            "/api/mission/start",
            headers=auth_hdr,
            json={"game": "game02", "task_id": "999_does_not_exist"},
        ).status_code
        == 404
    )

    # 4. .run.app derived platform_api_url forces https:// even when uvicorn sees http://
    start_res = client.post(
        "/api/mission/start",
        headers=auth_hdr,
        json={"game": "game02", "task_id": "164_uptime_check_create"},
    )
    assert start_res.status_code == 200
    sid = start_res.json()["session"]["session_id"]
    wf_arg = json.loads(mock_client.create_execution.call_args.kwargs["execution"].argument)
    assert wf_arg["platform_api_url"] == "https://platform-api-abc.a.run.app"

    # 5. tfstate/ signed-URL rejection on /api/mission/complete and status/marks
    bad_complete = client.post(
        "/api/mission/complete",
        headers={"Authorization": "Bearer wf-oidc"},
        json={"session_id": sid, "passed": False, "report_object": "tfstate/sess-1/terraform.tfstate"},
    )
    assert bad_complete.status_code == 400

    store.update_session(sid, {"report_object": "tfstate/sess-1/terraform.tfstate"})
    status_res = client.get(f"/api/mission/status/{sid}", headers=auth_hdr).json()
    assert status_res["session"]["report_url"] is None


def test_cors_pinned_allowed_origin(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv(
        "ALLOWED_ORIGIN",
        "https://gcp-pocket-host-abcd1234-web.web.app,https://gcp-pocket-host-abcd1234-web.firebaseapp.com",
    )
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "host-rpg-proj-01")

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    for allowed in (
        "https://gcp-pocket-host-abcd1234-web.web.app",
        "https://gcp-pocket-host-abcd1234-web.firebaseapp.com",
    ):
        preflight_ok = client.options(
            "/api/auth/config",
            headers={
                "Origin": allowed,
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "Authorization,Content-Type",
            },
        )
        assert preflight_ok.status_code == 200
        assert preflight_ok.headers.get("access-control-allow-origin") == allowed

        get_ok = client.get(
            "/api/auth/config",
            headers={"Origin": allowed},
        )
        assert get_ok.status_code == 200
        assert get_ok.headers.get("access-control-allow-origin") == allowed

    preflight_evil = client.options(
        "/api/auth/config",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in preflight_evil.headers

    get_evil = client.get(
        "/api/auth/config",
        headers={"Origin": "https://evil.example"},
    )
    assert get_evil.status_code == 200
    assert "access-control-allow-origin" not in get_evil.headers


def test_fail_closed_auth_and_cloud_run_guard(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AUTH_MODE", raising=False)
    monkeypatch.delenv("ALLOW_INSECURE_LOCAL_AUTH", raising=False)
    monkeypatch.delenv("K_SERVICE", raising=False)
    monkeypatch.delenv("K_REVISION", raising=False)

    # 1. Unset AUTH_MODE defaults to "firebase" and rejects unauthenticated requests (401)
    app_default = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client_default = TestClient(app_default)
    assert client_default.get("/api/auth/config").json()["auth_mode"] == "firebase"
    assert client_default.get("/api/gcpaccount/status").status_code == 401

    # 2. AUTH_MODE=local WITHOUT ALLOW_INSECURE_LOCAL_AUTH=1 fails closed
    monkeypatch.setenv("AUTH_MODE", "local")
    with pytest.raises(RuntimeError, match="ALLOW_INSECURE_LOCAL_AUTH=1"):
        create_app(store=MemoryStore(), workflow_starter=lambda _s: None)

    # Even if app was created under firebase, switching env to local without ALLOW_INSECURE_LOCAL_AUTH=1 fails closed (500)
    assert client_default.get("/api/gcpaccount/status").status_code == 500

    # 3. Cloud Run K_SERVICE rejects AUTH_MODE=local even with ALLOW_INSECURE_LOCAL_AUTH=1
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("K_SERVICE", "platform-api")
    with pytest.raises(RuntimeError, match="Cloud Run"):
        create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    assert client_default.get("/api/gcpaccount/status").status_code == 500


def test_create_firebase_trainer_password_strength() -> None:
    from scripts.create_firebase_trainer import (
        generate_strong_password,
        validate_password_strength,
    )

    for weak in ("password", "12345678", "Trainer123!", "admin123456!", "Short1!"):
        with pytest.raises(ValueError):
            validate_password_strength(weak, email="alice@example.com")

    with pytest.raises(ValueError):
        validate_password_strength("X9#alice_Strong!", email="alice@example.com")

    strong = generate_strong_password(16)
    assert len(strong) == 16
    validate_password_strength(strong, email="alice@example.com")


def test_grader_service_account_exposed_only_when_authenticated(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "host-rpg-proj-01")
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "host-rpg-proj-01")
    monkeypatch.setenv("GCP_SANDBOX_PROJECT_ID", "class-sandbox")
    monkeypatch.setenv("BLOCKED_TARGET_PROJECTS", "internal-ops")
    monkeypatch.setenv(
        "GRADER_SERVICE_ACCOUNT_EMAIL",
        "gcp-pocket-grader@host-rpg-proj-01.iam.gserviceaccount.com",
    )
    monkeypatch.setattr(
        id_token,
        "verify_firebase_token",
        lambda token, req, audience=None, clock_skew_in_seconds=0: {"sub": "student-007"},
    )

    app = create_app(
        store=MemoryStore(),
        workflow_starter=lambda _s: None,
        project_verifier=lambda pid: {"verified": True, "project_id": pid, "owner_label": _trainer_project_label("student-007")},
    )
    client = TestClient(app)

    # Unauthenticated /api/auth/config must NOT leak grader_service_account or project_id
    auth_cfg = client.get("/api/auth/config").json()
    assert "grader_service_account" not in auth_cfg
    assert "setup_policy" not in auth_cfg
    assert "project_id" not in auth_cfg

    # Unauthenticated /api/gcpaccount/status returns 401
    assert client.get("/api/gcpaccount/status").status_code == 401

    # Authenticated /api/gcpaccount/status returns grader_service_account (both disconnected and connected)
    auth_hdr = {"Authorization": "Bearer valid-fb-jwt"}
    status_response = client.get("/api/gcpaccount/status", headers=auth_hdr)
    assert "no-store" in status_response.headers["Cache-Control"]
    status_before = status_response.json()
    assert status_before["setup_policy"] == {
        "blocked_project_ids": ["class-sandbox", "host-rpg-proj-01", "internal-ops"],
    }
    candidate = {"project_id": "student-gcp-sandbox-07"}
    for identity in ("runner@student-gcp-sandbox-07.iam.gserviceaccount.com", None):
        assert client.post("/api/gcpaccount", headers=auth_hdr, json={**candidate, "impersonate_sa": identity}).status_code == 422
    assert status_before["connected"] is False
    assert (
        status_before["grader_service_account"]
        == "gcp-pocket-grader@host-rpg-proj-01.iam.gserviceaccount.com"
    )

    assert client.post("/api/gcpaccount", headers=auth_hdr, json=candidate).status_code == 200
    status_after = client.get("/api/gcpaccount/status", headers=auth_hdr).json()
    assert status_after["account"]["auth_mode"] == "cross_project_iam"
    assert status_after["connected"] is True
    assert (
        status_after["grader_service_account"]
        == "gcp-pocket-grader@host-rpg-proj-01.iam.gserviceaccount.com"
    )


def test_fog_of_war_dex_redaction_and_exam_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.delenv("EXAM_MODE", raising=False)

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    dex_res = client.get("/api/dex?game=game02")
    assert dex_res.status_code == 200
    data = dex_res.json()
    assert data["progression"]["required_per_tier"] == 3
    assert data["progression"]["beginner_caught"] == 0
    assert data["progression"]["intermediate_unlocked"] is False
    assert all(m["discovered"] is False for m in data["cloudmons"])
    assert all(m["task_id"] is None and m["name"] == "???" for m in data["cloudmons"])

    # Discovering one reveals only that CloudMon
    store.mark_discovered("trainer-demo", "game02", "164_uptime_check_create")
    dex_after = client.get("/api/dex?game=game02").json()
    revealed = [m for m in dex_after["cloudmons"] if m["discovered"] is True]
    assert len(revealed) == 1
    assert revealed[0]["task_id"] == "164_uptime_check_create"
    assert revealed[0]["name"] != "???"

    # Exam Mode reveals all CloudMon
    monkeypatch.setenv("EXAM_MODE", "true")
    dex_exam = client.get("/api/dex?game=game02").json()
    assert all(m["discovered"] is True and m["task_id"] is not None for m in dex_exam["cloudmons"])


def test_overworld_spawns_and_signed_encounter_tokens(monkeypatch: pytest.MonkeyPatch) -> None:
    from src.platform_api.app import _sign_encounter_token

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("ENCOUNTER_TOKEN_SECRET", "test-encounter-secret-32-chars!!")
    monkeypatch.delenv("EXAM_MODE", raising=False)

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})

    # Invalid scene -> 400
    assert client.get("/api/overworld/spawns?game=game02&scene=invalid_zone").status_code == 400

    spawns_res = client.get("/api/overworld/spawns?game=game02&scene=sanctuary")
    assert spawns_res.status_code == 200
    spawns = spawns_res.json()["spawns"]
    assert 1 <= len(spawns) <= 8
    target = spawns[0]
    tid = target["task_id"]
    token = target["encounter_token"]

    # Missing, tampered, wrong-user, and expired tokens are rejected with 403
    assert client.get(f"/api/mission/brief?game=game02&task_id={tid}").status_code == 403
    assert (
        client.post("/api/mission/start", json={"game": "game02", "task_id": tid}).status_code
        == 403
    )
    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": tid, "encounter_token": token + "tamper"},
        ).status_code
        == 403
    )
    other_user_tok = _sign_encounter_token("other-trainer", "game02", tid, "sanctuary")
    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": tid, "encounter_token": other_user_tok},
        ).status_code
        == 403
    )
    expired_tok = _sign_encounter_token(
        "trainer-demo", "game02", tid, "sanctuary", ttl_seconds=-10
    )
    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": tid, "encounter_token": expired_tok},
        ).status_code
        == 403
    )

    # Valid token unlocks brief + start and marks discovered
    brief_ok = client.get(
        f"/api/mission/brief?game=game02&task_id={tid}&encounter_token={token}"
    )
    assert brief_ok.status_code == 200
    assert tid in store.list_discovered("trainer-demo", "game02")

    start_ok = client.post(
        "/api/mission/start",
        json={
            "game": "game02",
            "task_id": tid,
            "encounter_token": token,
            "encounter_source": "overworld_sprite",
        },
    )
    assert start_ok.status_code == 200


def test_selected_monster_can_be_found_beyond_the_eight_default_spawns(monkeypatch, tmp_path):
    import json

    for i in range(11):
        task = tmp_path / "game02" / f"{i:03d}_bucket"
        task.mkdir(parents=True)
        (task / "metadata.json").write_text(json.dumps({
            "title": task.name, "difficulty": "advanced" if i == 10 else "beginner", "services": ["storage"],
        }), encoding="utf-8")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(tmp_path))
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    client = TestClient(create_app(store=MemoryStore()))
    url = "/api/overworld/spawns?game=game02&scene=cloudstarter"
    ordinary = client.get(url).json()["spawns"]
    assert len(ordinary) == 8
    target = next(f"{i:03d}_bucket" for i in range(10) if all(m["task_id"] != f"{i:03d}_bucket" for m in ordinary))
    selected = client.get(url + "&task_id=" + target).json()["spawns"]
    assert len(selected) == 8 and selected[0]["task_id"] == target and selected[0]["encounter_token"]
    assert all(m["task_id"] != "010_bucket" for m in client.get(url + "&task_id=010_bucket").json()["spawns"])


def test_server_side_difficulty_progression_gate(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    import json
    from src.platform_api.app import _sign_encounter_token

    pack_dir = tmp_path / "game02"
    tasks = [
        ("001_b1", "beginner"),
        ("002_b2", "beginner"),
        ("003_b3", "beginner"),
        ("004_i1", "intermediate"),
        ("005_a1", "advanced"),
    ]
    for tid, diff in tasks:
        tdir = pack_dir / tid
        tdir.mkdir(parents=True)
        (tdir / "metadata.json").write_text(
            json.dumps({"title": tid, "difficulty": diff, "services": ["storage"]}),
            encoding="utf-8",
        )

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(tmp_path))
    monkeypatch.delenv("EXAM_MODE", raising=False)

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)
    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})

    # Spawns must only include beginner tasks while beginner_caught < 3
    spawns = client.get("/api/overworld/spawns?game=game02&scene=harbor").json()["spawns"]
    assert {s["task_id"] for s in spawns} == {"001_b1", "002_b2", "003_b3"}

    # Starting intermediate/advanced directly even with a signed token is blocked (403)
    inter_tok = _sign_encounter_token("trainer-demo", "game02", "004_i1", "harbor")
    adv_tok = _sign_encounter_token("trainer-demo", "game02", "005_a1", "harbor")
    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": "004_i1", "encounter_token": inter_tok},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": "005_a1", "encounter_token": adv_tok},
        ).status_code
        == 403
    )

    # Catch 3 beginner tasks -> intermediate unlocks (advanced still locked)
    for b_tid in ("001_b1", "002_b2", "003_b3"):
        store.save_mark("trainer-demo", "game02", b_tid, {"passed": True, "mark": 20})

    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": "004_i1", "encounter_token": inter_tok},
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": "005_a1", "encounter_token": adv_tok},
        ).status_code
        == 403
    )

    # Release the previous mission lock before testing EXAM_MODE bypass on a different task
    store.release_active_session_lock("trainer-demo")
    # EXAM_MODE=true bypasses progression gate
    monkeypatch.setenv("EXAM_MODE", "true")
    assert (
        client.post(
            "/api/mission/start",
            json={"game": "game02", "task_id": "005_a1", "encounter_source": "exam_dex"},
        ).status_code
        == 200
    )


def test_student_reset_disabled_by_default_and_solve_telemetry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.delenv("ALLOW_STUDENT_RESET", raising=False)

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={
            "game": "game02",
            "task_id": "164_uptime_check_create",
            "encounter_source": "tall_grass",
        },
    ).json()["session"]["session_id"]

    # Callback sets ready_at
    client.post(
        "/api/mission/callback",
        json={
            "session_id": sid,
            "callback_url": "https://workflowexecutions.googleapis.com/v1/projects/p/locations/l/workflows/w/executions/e/callbacks/c1",
            "status": "ready",
        },
    )
    sub = client.post("/api/mission/submit", json={"session_id": sid, "passed": True}).json()
    mark = sub["mark"]
    assert mark["encounter_source"] == "tall_grass"
    assert mark["trials_used"] == 1
    assert mark["started_at"] is not None
    assert mark["ready_at"] is not None
    assert mark["completed_at"] is not None
    assert mark["solve_duration_sec"] < 10.0
    assert "ultra_fast_solve" in mark["anomaly_flags"]

    # Reset is 403 by default
    assert client.post("/api/reset", json={"game": "game02", "confirm": "RESET"}).status_code == 403

    # Reset succeeds only when ALLOW_STUDENT_RESET=true
    monkeypatch.setenv("ALLOW_STUDENT_RESET", "true")
    ok_reset = client.post("/api/reset", json={"game": "game02", "confirm": "RESET"})
    assert ok_reset.status_code == 200
    assert ok_reset.json()["deleted"] == 1


def test_gcpaccount_live_verification_blocks_saving_on_missing_roles(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    store = MemoryStore()
    verify_calls: list[str] = []

    def fake_verifier(project_id: str) -> dict:
        verify_calls.append(project_id)
        if project_id == "student-missing-iam-01":
            return {
                "verified": False,
                "project_id": project_id,
                "missing_roles": ["roles/resourcemanager.projectIamAdmin"],
                "error": "Missing roles/resourcemanager.projectIamAdmin on student-missing-iam-01",
            }
        return {
            "verified": True,
            "project_id": project_id,
            "granted_permissions": [
                "resourcemanager.projects.get",
                "serviceusage.services.enable",
                "resourcemanager.projects.setIamPolicy",
            ],
        }

    app = create_app(
        store=store,
        workflow_starter=lambda _s: None,
        project_verifier=fake_verifier,
    )
    client = TestClient(app)

    # 1. Missing IAM role -> 422 and NOT saved/locked in store
    bad = client.post(
        "/api/gcpaccount",
        json={"project_id": "student-missing-iam-01", "region": "us-central1"},
    )
    assert bad.status_code == 422
    assert "projectIamAdmin" in bad.json()["detail"]
    assert store.get_account("trainer-demo") is None

    # 2. Valid project with all roles -> 200 and saved with verified=True
    ok = client.post(
        "/api/gcpaccount",
        json={"project_id": "student-valid-lab-01", "region": "us-central1"},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["connected"] is True
    assert body["verified"] is True
    assert body["account"]["verified"] is True
    assert body["account"]["verified_at"]
    assert len(verify_calls) == 2


def test_gcpaccount_verification_fails_closed_when_worker_url_missing_in_firebase_mode(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.delenv("GRADER_WORKER_URL", raising=False)
    from src.platform_api import app as api_mod

    with pytest.raises(api_mod.HTTPException) as exc_info:
        api_mod._verify_target_project_via_worker("student-valid-lab-01")
    assert exc_info.value.status_code == 503


def test_historical_project_ids_tracked_and_blocked_from_reuse_by_other_students(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "host-rpg-proj-01")
    monkeypatch.setattr(
        id_token,
        "verify_firebase_token",
        lambda token, req, audience=None, clock_skew_in_seconds=0: {"sub": token},
    )

    store = MemoryStore()
    app = create_app(
        store=store,
        workflow_starter=lambda _s: None,
        project_verifier=lambda pid: {
            "verified": True,
            "project_id": pid,
            "owner_label": _trainer_project_label("student-alice"),
            "granted_permissions": ["resourcemanager.projects.get"],
        },
    )
    client = TestClient(app)

    hdr_a = {"Authorization": "Bearer student-alice"}
    hdr_b = {"Authorization": "Bearer student-bob"}

    # 1. Alice binds proj-alpha-01
    r1 = client.post(
        "/api/gcpaccount",
        headers=hdr_a,
        json={"project_id": "proj-alpha-01", "region": "us-central1"},
    )
    assert r1.status_code == 200
    assert r1.json()["account"]["historical_project_ids"] == ["proj-alpha-01"]

    # 2. Teacher unlocks Alice so she switches to proj-alpha-02
    store.accounts["student-alice"]["unlocked_for_change"] = True
    r2 = client.post(
        "/api/gcpaccount",
        headers=hdr_a,
        json={"project_id": "proj-alpha-02", "region": "us-central1"},
    )
    assert r2.status_code == 200
    assert r2.json()["account"]["historical_project_ids"] == ["proj-alpha-01", "proj-alpha-02"]
    assert r2.json()["account"]["unlocked_for_change"] is False

    # Check status exposes full historical_project_ids
    st_a = client.get("/api/gcpaccount/status", headers=hdr_a).json()
    assert st_a["historical_project_ids"] == ["proj-alpha-01", "proj-alpha-02"]

    # 3. Bob tries to reuse Alice's OLD historical project proj-alpha-01 -> 409 Conflict!
    r_bob_old = client.post(
        "/api/gcpaccount",
        headers=hdr_b,
        json={"project_id": "proj-alpha-01", "region": "us-central1"},
    )
    assert r_bob_old.status_code == 409
    assert "previously used by another trainer" in r_bob_old.json()["detail"].lower()

    # 4. Even if Alice's current account doc is deleted (reset), Bob STILL cannot reuse proj-alpha-01 or proj-alpha-02!
    del store.accounts["student-alice"]
    r_bob_after_reset = client.post(
        "/api/gcpaccount",
        headers=hdr_b,
        json={"project_id": "proj-alpha-02", "region": "us-central1"},
    )
    assert r_bob_after_reset.status_code == 409
    assert "previously used by another trainer" in r_bob_after_reset.json()["detail"].lower()

    # 5. Alice herself CAN re-connect her own historical project proj-alpha-01 after reset
    r_alice_reconnect = client.post(
        "/api/gcpaccount",
        headers=hdr_a,
        json={"project_id": "proj-alpha-01", "region": "us-central1"},
    )
    assert r_alice_reconnect.status_code == 200
    assert set(r_alice_reconnect.json()["account"]["historical_project_ids"]) == {
        "proj-alpha-01",
        "proj-alpha-02",
    }


def test_project_control_required_before_claim_or_legacy_grading(monkeypatch) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "classroom-example")
    monkeypatch.setattr(id_token, "verify_firebase_token", lambda token, *a, **kw: {"sub": token})
    store = MemoryStore()
    project = "student-lab-example"
    verified = {"verified": True, "project_id": project}
    client = TestClient(create_app(store=store, project_verifier=lambda *args: verified))
    student = {"Authorization": "Bearer student-one"}
    other = {"Authorization": "Bearer student-two"}
    url = "/api/gcpaccount"
    status = lambda who: client.get(url + "/status", headers=who).json()
    my_label = status(student)["ownership_label"]["cloud-guardians-trainer"]
    assert "ownership_label" not in client.get("/api/auth/config").json()
    assert client.post(url, headers=student, json={"project_id": project, "owner_label": my_label}).status_code == 422
    for label in (None, status(other)["ownership_label"]["cloud-guardians-trainer"]):
        verified["owner_label"] = label
        response = client.post(url, headers=student, json={"project_id": project})
        assert response.status_code == 403
        assert store.get_project_history(project) is None and store.get_account("student-one") is None

    store.save_account("student-one", {"project_id": project, "verified": True})
    assert status(student)["connected"] is False
    start = client.post("/api/mission/start", headers=student, json={"game": "game01", "task_id": "task"})
    assert start.status_code == 403 and "ownership" in start.json()["detail"]
    verified["owner_label"] = my_label
    assert client.post(url, headers=student, json={"project_id": project}).status_code == 200
    assert status(student)["account"]["ownership_verified"] is True


def test_cloudstarter_places_101_starter_tasks_first(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    res = client.get("/api/overworld/spawns?game=game01&scene=cloudstarter")
    assert res.status_code == 200
    spawns = res.json()["spawns"]
    top4 = [s["task_id"] for s in spawns[:4]]
    assert top4 == [
        "188_gcs_baseline_beginner",
        "197_artifact_container_catalog_create",
        "191_pubsub_pull_subscription_create",
        "194_secret_baseline_basic",
    ]
    assert [s["starter_rank"] for s in spawns[:4]] == [0, 1, 2, 3]


def test_callback_url_accepts_host_project_number_and_renders_session_json(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from src.platform_api import app as api_mod

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "gcp-pocket-host-demo1234")
    monkeypatch.setenv("GCP_HOST_PROJECT_NUMBER", "123456789012")

    valid_num_url = (
        "https://workflowexecutions.googleapis.com/v1/projects/123456789012/"
        "locations/us-central1/workflows/grader-state-machine/executions/e1/callbacks/c1"
    )
    assert api_mod._validate_callback_url(valid_num_url) == valid_num_url

    # Also accepted via expected_execution even if GCP_HOST_PROJECT_NUMBER env is unset
    monkeypatch.delenv("GCP_HOST_PROJECT_NUMBER", raising=False)
    monkeypatch.setattr(api_mod, "_CACHED_HOST_PROJECT_NUMBER", None)
    assert (
        api_mod._validate_callback_url(
            valid_num_url,
            expected_execution="projects/123456789012/locations/us-central1/workflows/grader-state-machine/executions/e1",
        )
        == valid_num_url
    )

    # Foreign project number MUST be rejected
    bad_num_url = (
        "https://workflowexecutions.googleapis.com/v1/projects/999999999999/"
        "locations/us-central1/workflows/grader-state-machine/executions/e1/callbacks/c1"
    )
    with pytest.raises(ValueError, match="project mismatch"):
        api_mod._validate_callback_url(bad_num_url)

    # Verify POST /api/mission/start renders exact session.json variables matching GET /api/mission/brief
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)
    client.post("/api/gcpaccount", json={"project_id": "student-lab-101", "region": "us-central1"})

    started = client.post(
        "/api/mission/start",
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    )
    assert started.status_code == 200
    sess = started.json()["session"]
    bucket_name = sess["session_json"].get("bucket_name", "")
    assert bucket_name and "{{" not in bucket_name

    brief = client.get(
        f"/api/mission/brief?game=game01&task_id=188_gcs_baseline_beginner&session_id={sess['session_id']}"
    )
    assert brief.status_code == 200
    assert bucket_name in brief.json()["challenge_md"]


def test_active_mission_resume_idempotent_start_and_backend_combat_state(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    started_calls: list[str] = []
    store = MemoryStore()
    app = create_app(
        store=store,
        workflow_starter=lambda s: started_calls.append(s["session_id"]),
        workflow_resumer=lambda _url, _payload: None,
    )
    client = TestClient(app)
    client.post("/api/gcpaccount", json={"project_id": "student-lab-101", "region": "us-central1"})

    # No active mission initially
    assert client.get("/api/mission/active").json() == {
        "active": False,
        "session": None,
        "mon": None,
        "cooldown_remaining_sec": 0,
        "cooldown_reason": "",
    }

    # Start mission
    s1 = client.post(
        "/api/mission/start",
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    ).json()
    assert s1["resumed"] is False
    sid = s1["session"]["session_id"]
    assert s1["session"]["trials_used"] == 0
    assert s1["session"]["buddy_hp"] == 100
    assert s1["session"]["check_failed"] is False
    assert len(started_calls) == 1

    # Re-calling POST /api/mission/start for same task resumes existing session (zero duplicate workflow!)
    s2 = client.post(
        "/api/mission/start",
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    ).json()
    assert s2["resumed"] is True
    assert s2["session"]["session_id"] == sid
    assert len(started_calls) == 1

    # Ready callback -> check_failed MUST stay False
    client.post(
        "/api/mission/callback",
        json={
            "session_id": sid,
            "callback_url": "http://localhost/cb/1",
            "status": "ready",
        },
    )
    active_ready = client.get("/api/mission/active").json()
    assert active_ready["active"] is True
    assert active_ready["session"]["status"] == "ready"
    assert active_ready["session"]["check_failed"] is False
    assert active_ready["session"]["buddy_hp"] == 100
    assert active_ready["mon"]["task_id"] == "188_gcs_baseline_beginner"

    # Submit check -> trials_used=1, buddy_hp=75, status=checking
    sub = client.post("/api/mission/submit", json={"session_id": sid}).json()
    assert sub["status"] == "checking"
    assert sub["session"]["trials_used"] == 1
    assert sub["session"]["buddy_hp"] == 75

    # Failed check retry callback -> check_failed=True, buddy_hp=75 persisted across refresh!
    client.post(
        "/api/mission/callback",
        json={
            "session_id": sid,
            "callback_url": "http://localhost/cb/2",
            "status": "ready",
            "failure_detail": "AssertionError: bucket not found",
        },
    )
    active_after_fail = client.get("/api/mission/active").json()
    assert active_after_fail["session"]["status"] == "ready"
    assert active_after_fail["session"]["check_failed"] is True
    assert active_after_fail["session"]["trials_used"] == 1
    assert active_after_fail["session"]["buddy_hp"] == 75
    assert "bucket not found" in active_after_fail["session"]["failure_detail"]

    # Per-session sanitized execution timeline exposed to the current player
    timeline = active_after_fail["session"]["timeline"]
    steps = [(e["step"], e["status"]) for e in timeline]
    assert steps == [
        ("session_started", "info"),
        ("awaiting_player", "waiting"),
        ("check", "running"),
        ("awaiting_player", "waiting"),
    ]
    for ev in timeline:
        assert "callback_url" not in ev
        assert "workflow_execution" not in ev


def test_atomic_session_lock_safe_skip_and_rate_limits(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("ENFORCE_RATE_LIMITS", "1")
    monkeypatch.setenv("MISSION_START_MAX_PER_10M", "3")
    monkeypatch.setenv("MISSION_SKIP_COOLDOWN_SEC", "60")
    monkeypatch.setenv("MISSION_SUBMIT_COOLDOWN_SEC", "15")
    monkeypatch.setenv("ACCOUNT_VERIFY_MAX_PER_10M", "5")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    resumed_payloads: list[dict[str, Any]] = []
    store = MemoryStore()
    app = create_app(
        store=store,
        workflow_starter=lambda _s: None,
        workflow_resumer=lambda _url, payload: resumed_payloads.append(payload),
    )
    client = TestClient(app)

    assert client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"}).status_code == 200

    # Start task A -> acquires atomic active_locks/{user_id}
    s1 = client.post("/api/mission/start", json={"game": "game01", "task_id": "188_gcs_baseline_beginner"})
    assert s1.status_code == 200
    sid1 = s1.json()["session"]["session_id"]
    assert store.get_active_session_lock("trainer-demo")["session_id"] == sid1

    # Starting a DIFFERENT task while locked -> 409 Conflict
    s_other = client.post("/api/mission/start", json={"game": "game01", "task_id": "191_pubsub_pull_subscription_create"})
    assert s_other.status_code == 409

    # Skipping while setting_up -> 409 Conflict
    assert client.post("/api/mission/skip", json={"session_id": sid1}).status_code == 409

    # Move to ready -> register callback
    assert (
        client.post(
            "/api/mission/callback",
            json={"session_id": sid1, "callback_url": "http://localhost/cb/skip1", "status": "ready"},
        ).status_code
        == 200
    )

    # First submit -> ok; immediate second submit -> 429 cooldown
    assert client.post("/api/mission/submit", json={"session_id": sid1}).status_code == 200
    store.update_session(sid1, {"status": "ready", "callback_url": "http://localhost/cb/skip2"})
    sub2 = client.post("/api/mission/submit", json={"session_id": sid1})
    assert sub2.status_code == 429
    assert "Retry-After" in sub2.headers

    # Safe skip from ready -> sends action='skip' to workflow, moves to cleaning_up, keeps lock
    skip_res = client.post("/api/mission/skip", json={"session_id": sid1})
    assert skip_res.status_code == 200
    assert skip_res.json()["status"] == "cleaning_up"
    assert resumed_payloads[-1]["action"] == "skip"
    assert store.get_active_session_lock("trainer-demo")["session_id"] == sid1

    # Complete with failed_phase='skipped' -> sets status='skipped' and releases lock
    comp = client.post(
        "/api/mission/complete",
        json={"session_id": sid1, "passed": False, "failed_phase": "skipped", "cleanup_passed": True},
    )
    assert comp.status_code == 200
    assert store.get_session(sid1)["status"] == "skipped"
    assert store.get_active_session_lock("trainer-demo") is None

    # Starting immediately after skip -> 429 skip cooldown
    after_skip = client.post("/api/mission/start", json={"game": "game01", "task_id": "191_pubsub_pull_subscription_create"})
    assert after_skip.status_code == 429
    assert "Cooldown active" in after_skip.json()["detail"]

    # Active mission endpoint reports remaining cooldown for UI countdown
    act = client.get("/api/mission/active").json()
    assert act["active"] is False
    assert act["cooldown_remaining_sec"] > 0
    assert act["cooldown_reason"] == "skip"

    # Clear cooldown and verify 10-min start rate limit (max 3)
    import time

    store.save_rate_limit_state("trainer-demo", {"start_timestamps": [time.time(), time.time(), time.time()]})
    over_quota = client.post("/api/mission/start", json={"game": "game01", "task_id": "191_pubsub_pull_subscription_create"})
    assert over_quota.status_code == 429
    assert "max 3 lab starts" in over_quota.json()["detail"]

    # Verify /api/gcpaccount rate limit (max 5 / 10m)
    store.save_rate_limit_state(
        "trainer-demo", {"verify_timestamps": [time.time() for _ in range(5)]}
    )
    over_verify = client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    assert over_verify.status_code == 429


def test_stale_callback_404_self_heals_submit_and_skip(monkeypatch: pytest.MonkeyPatch) -> None:
    from src.platform_api.app import WorkflowCallbackNotFoundError

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    def _always_404(_url: str, _payload: dict[str, Any]) -> None:
        raise WorkflowCallbackNotFoundError("SendHttpCallback failed (404): no callback registered")

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None, workflow_resumer=_always_404)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})

    # Case 1: submit on dead callback -> 410 Gone, marks failed, releases lock
    sid1 = client.post(
        "/api/mission/start", json={"game": "game01", "task_id": "188_gcs_baseline_beginner"}
    ).json()["session"]["session_id"]
    client.post(
        "/api/mission/callback",
        json={"session_id": sid1, "callback_url": "http://localhost/cb/dead1", "status": "ready"},
    )
    res_sub = client.post("/api/mission/submit", json={"session_id": sid1})
    assert res_sub.status_code == 410
    assert store.get_session(sid1)["status"] == "failed"
    assert store.get_session(sid1)["failed_phase"] == "callback_expired"
    assert store.get_active_session_lock("trainer-demo") is None

    # Case 2: skip on dead callback -> 200 skipped, callback_expired=True, releases lock
    sid2 = client.post(
        "/api/mission/start", json={"game": "game01", "task_id": "191_pubsub_pull_subscription_create"}
    ).json()["session"]["session_id"]
    client.post(
        "/api/mission/callback",
        json={"session_id": sid2, "callback_url": "http://localhost/cb/dead2", "status": "ready"},
    )
    res_skip = client.post("/api/mission/skip", json={"session_id": sid2})
    assert res_skip.status_code == 200
    assert res_skip.json()["status"] == "skipped"
    assert res_skip.json()["callback_expired"] is True
    assert store.get_session(sid2)["status"] == "skipped"
    assert store.get_active_session_lock("trainer-demo") is None







def test_list_games_returns_numbered_packs(client: TestClient) -> None:
    res = client.get("/api/games")
    assert res.status_code == 200
    data = res.json()
    assert data["default_game"] == "game01"
    ids = [g["game"] for g in data["games"]]
    assert ids == ["game01", "game02"]
    counts = {g["game"]: g["task_count"] for g in data["games"]}
    assert counts["game01"] == 4
    assert counts["game02"] == 26


def test_security_blocks_sandbox_and_blocked_target_projects(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.setenv("GCP_HOST_PROJECT_ID", "host-proj-1111")
    monkeypatch.setenv("GCP_SANDBOX_PROJECT_ID", "lab-sandbox-2222")
    monkeypatch.setenv("BLOCKED_TARGET_PROJECTS", "internal-ops-3333, prod-billing-4444")

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None)
    client = TestClient(app)

    for blocked in ("host-proj-1111", "lab-sandbox-2222", "internal-ops-3333", "prod-billing-4444"):
        res = client.post("/api/gcpaccount", json={"project_id": blocked})
        assert res.status_code == 403, f"expected 403 for {blocked}, got {res.status_code}"

    # Even if an account record somehow held a blocked project, /api/mission/start refuses it
    store.save_account(
        "trainer-demo",
        {"project_id": "lab-sandbox-2222", "region": "us-central1"},
    )
    start_res = client.post(
        "/api/mission/start",
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    )
    assert start_res.status_code == 403


def test_security_atomic_submit_and_transient_rollback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    attempts = {"count": 0}

    def flaky_resumer(_url: str, _payload: dict) -> None:
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise RuntimeError("transient 503")

    store = MemoryStore()
    app = create_app(store=store, workflow_starter=lambda _s: None, workflow_resumer=flaky_resumer)
    client = TestClient(app)

    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start",
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    ).json()["session"]["session_id"]

    client.post(
        "/api/mission/callback",
        json={"session_id": sid, "callback_url": "http://localhost/cb/atomic", "status": "ready"},
    )
    # Internal fields must not leak via /api/mission/status or /api/mission/active
    st = client.get(f"/api/mission/status/{sid}").json()
    assert "callback_url" not in st
    assert "workflow_execution" not in st
    assert "impersonate_sa" not in st

    # First submit hits transient 502 -> rolls status back to 'ready'
    first = client.post("/api/mission/submit", json={"session_id": sid})
    assert first.status_code == 502
    assert store.get_session(sid)["status"] == "ready"

    # Second submit succeeds and transitions status to 'checking'
    second = client.post("/api/mission/submit", json={"session_id": sid})
    assert second.status_code == 200
    assert second.json()["status"] == "checking"

    # Third duplicate submit is rejected atomically with 409
    third = client.post("/api/mission/submit", json={"session_id": sid})
    assert third.status_code == 409


def test_security_mission_start_rejects_unknown_game_and_task(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(tmp_path))

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)
    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})

    res = client.post(
        "/api/mission/start",
        json={"game": "nonexistent-pack", "task_id": "999_fake_task"},
    )
    assert res.status_code == 404


def test_firestore_read_write_amplification_guards(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "false")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))

    class CountingStore(MemoryStore):
        def __init__(self) -> None:
            super().__init__()
            self.counts: dict[str, int] = {}

        def _bump(self, name: str) -> None:
            self.counts[name] = self.counts.get(name, 0) + 1

        def is_hint_used(self, user_id: str, game: str, task_id: str) -> bool:
            self._bump("is_hint_used")
            return super().is_hint_used(user_id, game, task_id)

        def list_hints_used(self, user_id: str, game: str) -> set[str]:
            self._bump("list_hints_used")
            return super().list_hints_used(user_id, game)

        def get_mark(self, user_id: str, game: str, task_id: str):
            self._bump("get_mark")
            return super().get_mark(user_id, game, task_id)

        def list_marks(self, user_id: str):
            self._bump("list_marks")
            return super().list_marks(user_id)

        def is_discovered(self, user_id: str, game: str, task_id: str) -> bool:
            self._bump("is_discovered")
            return super().is_discovered(user_id, game, task_id)

        def append_session_timeline(self, session_id: str, event: dict):
            self._bump("append_session_timeline")
            return super().append_session_timeline(session_id, event)

    store = CountingStore()
    app = create_app(store=store, workflow_starter=lambda _s: None, workflow_resumer=lambda _u, _p: None)
    client = TestClient(app)

    # 1. GET /api/dex on 26-task game02 must use 1 batch list_hints_used, NEVER 26 is_hint_used calls
    dex_res = client.get("/api/dex?game=game02")
    assert dex_res.status_code == 200
    assert dex_res.json()["count"] == 26
    assert store.counts.get("list_hints_used") == 1
    assert store.counts.get("is_hint_used", 0) == 0

    # 2. GET /api/mission/brief uses O(1) get_mark + is_discovered instead of list_marks scan
    store.counts.clear()
    store.mark_discovered("trainer-demo", "game01", "188_gcs_baseline_beginner")
    brief_res = client.get("/api/mission/brief?game=game01&task_id=188_gcs_baseline_beginner")
    assert brief_res.status_code == 200
    assert store.counts.get("get_mark") == 1
    assert store.counts.get("is_discovered") == 1
    assert store.counts.get("list_marks", 0) == 0

    # 3. Mission callback + submit + complete fold timeline into primary write (0 extra append_session_timeline calls)
    monkeypatch.setenv("EXAM_MODE", "true")
    client.post("/api/gcpaccount", json={"project_id": "student-gcp-sandbox-01"})
    sid = client.post(
        "/api/mission/start", json={"game": "game01", "task_id": "188_gcs_baseline_beginner"}
    ).json()["session"]["session_id"]
    store.counts.clear()
    assert client.post(
        "/api/mission/callback",
        json={"session_id": sid, "callback_url": "http://localhost/cb/1", "status": "ready"},
    ).status_code == 200
    assert client.post("/api/mission/submit", json={"session_id": sid}).status_code == 200
    assert client.post(
        "/api/mission/complete", json={"session_id": sid, "passed": True}
    ).status_code == 200
    assert store.counts.get("append_session_timeline", 0) == 0
    tl_steps = [e["step"] for e in (store.get_session(sid) or {}).get("timeline", [])]
    assert tl_steps == ["session_started", "awaiting_player", "check", "completed"]


def test_verify_worker_oidc_signed_url_cache_and_pack_zip_slip(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import zipfile
    from fastapi import HTTPException
    from src.platform_api import app as api_mod

    # 1. _verify_target_project_via_worker: 502 on network error, 502 on 500, 502 on invalid JSON, 422 on 400
    monkeypatch.setenv("GRADER_WORKER_URL", "https://worker.example.run.app")
    import google.oauth2.id_token as id_tok_mod
    import httpx

    monkeypatch.setattr(id_tok_mod, "fetch_id_token", lambda _req, _aud: "oidc-tok")

    def raise_net(*_a, **_k):
        raise RuntimeError("boom")

    monkeypatch.setattr(httpx, "post", raise_net)
    with pytest.raises(HTTPException) as exc_net:
        api_mod._verify_target_project_via_worker("student-lab-101")
    assert exc_net.value.status_code == 502

    class _FakeResp:
        def __init__(self, status_code: int, payload: Any, bad_json: bool = False) -> None:
            self.status_code = status_code
            self._payload = payload
            self._bad_json = bad_json

        def json(self):
            if self._bad_json:
                raise ValueError("not json")
            return self._payload

    monkeypatch.setattr(httpx, "post", lambda *_a, **_k: _FakeResp(503, {}))
    with pytest.raises(HTTPException) as exc_503:
        api_mod._verify_target_project_via_worker("student-lab-101")
    assert exc_503.value.status_code == 502

    monkeypatch.setattr(httpx, "post", lambda *_a, **_k: _FakeResp(200, {}, bad_json=True))
    with pytest.raises(HTTPException) as exc_bad:
        api_mod._verify_target_project_via_worker("student-lab-101")
    assert exc_bad.value.status_code == 502

    monkeypatch.setattr(httpx, "post", lambda *_a, **_k: _FakeResp(400, {"detail": "bad proj"}))
    with pytest.raises(HTTPException) as exc_422:
        api_mod._verify_target_project_via_worker("student-lab-101")
    assert exc_422.value.status_code == 422

    monkeypatch.setattr(httpx, "post", lambda *_a, **_k: _FakeResp(200, {"verified": True}))
    assert api_mod._verify_target_project_via_worker("student-lab-101") == {"verified": True}

    # 2. _generate_report_signed_url caches results and uses SA token signing when sign_bytes absent
    api_mod._SIGNED_URL_CACHE.clear()
    calls = {"n": 0}

    class _FakeCreds:
        service_account_email = "api@proj.iam.gserviceaccount.com"
        token = "access-tok"
        valid = True

    class _FakeSignBlob:
        def generate_signed_url(self, **kwargs):
            calls["n"] += 1
            assert kwargs["service_account_email"] == "api@proj.iam.gserviceaccount.com"
            return f"https://signed.example/call-{calls['n']}"

    class _FakeSignBucket:
        def blob(self, _obj):
            return _FakeSignBlob()

    class _FakeSignClient:
        _credentials = _FakeCreds()

        def bucket(self, _b):
            return _FakeSignBucket()

    import google.cloud.storage as gcs_mod

    monkeypatch.setattr(gcs_mod, "Client", lambda: _FakeSignClient())
    u1 = api_mod._generate_report_signed_url("reports/s1/r.html", "bkt-1")
    u2 = api_mod._generate_report_signed_url("reports/s1/r.html", "bkt-1")
    assert u1 == u2 == "https://signed.example/call-1"
    assert calls["n"] == 1

    # 3. _resolve_game_dir rejects zip-slip in GCS pack zip
    monkeypatch.delenv("LOCAL_PACKS_ROOT", raising=False)
    monkeypatch.setenv("GAME_PACKS_BUCKET", "bkt-packs")
    monkeypatch.setattr(api_mod.tempfile, "gettempdir", lambda: str(tmp_path))

    class _EvilZipBlob:
        def download_to_filename(self, dest: str) -> None:
            with zipfile.ZipFile(dest, "w") as zf:
                zf.writestr("../../evil.txt", "nope")

    class _EvilBucket:
        def blob(self, _name: str):
            return _EvilZipBlob()

    class _EvilClient:
        def bucket(self, _name: str):
            return _EvilBucket()

    monkeypatch.setattr(gcs_mod, "Client", lambda: _EvilClient())
    with pytest.raises(ValueError, match="Unsafe zip path"):
        api_mod._resolve_game_dir("evilpack")


