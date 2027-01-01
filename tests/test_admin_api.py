"""Tests for Instructor Admin Console API (/api/admin/*), RBAC, and live game/pause gates."""
from __future__ import annotations

import csv
import io
from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from src.platform_api.app import create_app
from src.platform_api.store import MemoryStore


def _make_local_app(monkeypatch: pytest.MonkeyPatch, store: MemoryStore | None = None) -> tuple[TestClient, MemoryStore]:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    monkeypatch.delenv("ADMIN_UIDS", raising=False)
    backing = store or MemoryStore()
    app = create_app(store=backing, workflow_starter=lambda _s: None)
    return TestClient(app), backing


def test_admin_rbac_is_fail_closed_in_firebase_and_local_modes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from google.oauth2 import id_token

    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "rpg-auth-proj")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    monkeypatch.delenv("ADMIN_UIDS", raising=False)

    def fake_verify(token, request, audience=None, clock_skew_in_seconds=0):
        if token == "student-tok":
            return {"sub": "stu-1", "email": "student@school.edu"}
        if token == "teacher-tok":
            return {"sub": "tch-1", "email": "Teacher@School.edu", "email_verified": True}
        if token in {"unverified", "missing", "not-boolean"}:
            claims = {"sub": "other-uid", "email": "Teacher@School.edu"}
            if token != "missing":
                claims["email_verified"] = False if token == "unverified" else "true"
            return claims
        if token == "claim-admin-tok":
            return {"sub": "tch-2", "email": "other@school.edu", "admin": True}
        raise ValueError("invalid")

    monkeypatch.setattr(id_token, "verify_firebase_token", fake_verify)
    store = MemoryStore()
    client = TestClient(create_app(store=store, workflow_starter=lambda _s: None))

    # Empty ADMIN_EMAILS -> fail-closed 403 for both student and teacher
    assert client.get("/api/admin/overview").status_code == 401
    assert (
        client.get("/api/admin/overview", headers={"Authorization": "Bearer student-tok"}).status_code
        == 403
    )
    assert (
        client.get("/api/admin/overview", headers={"Authorization": "Bearer teacher-tok"}).status_code
        == 403
    )

    # Custom claim admin=True is authorized even without ADMIN_EMAILS
    claim_me = client.get("/api/auth/me", headers={"Authorization": "Bearer claim-admin-tok"})
    assert claim_me.status_code == 200
    assert claim_me.json()["is_admin"] is True

    # Configure ADMIN_EMAILS -> case-insensitive email match works; student stays 403
    monkeypatch.setenv("ADMIN_EMAILS", "teacher@school.edu, co-admin@school.edu")
    for token in ("unverified", "missing", "not-boolean"):
        assert client.get("/api/admin/overview", headers={"Authorization": f"Bearer {token}"}).status_code == 403
    stu_me = client.get("/api/auth/me", headers={"Authorization": "Bearer student-tok"})
    assert stu_me.status_code == 200
    assert stu_me.json()["is_admin"] is False
    assert store.get_trainer_profile("stu-1")["email"] == "student@school.edu"

    tch_me = client.get("/api/auth/me", headers={"Authorization": "Bearer teacher-tok"})
    assert tch_me.status_code == 200
    assert tch_me.json()["is_admin"] is True

    ov = client.get("/api/admin/overview", headers={"Authorization": "Bearer teacher-tok"})
    assert ov.status_code == 200
    assert ov.json()["admin"]["email"] == "teacher@school.edu"

    monkeypatch.setenv("ADMIN_UIDS", "other-uid")
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer missing"}).json()["is_admin"] is True

    assert (
        client.get("/api/admin/grades", headers={"Authorization": "Bearer student-tok"}).status_code
        == 403
    )
    assert (
        client.put(
            "/api/admin/config",
            headers={"Authorization": "Bearer student-tok"},
            json={"exam_mode": True},
        ).status_code
        == 403
    )


def test_admin_enable_disable_game_and_pause_submissions_live(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, store = _make_local_app(monkeypatch)
    admin_hdr = {"X-Dev-User": "admin-local"}
    student_hdr = {"X-Dev-User": "trainer-demo"}

    # Student connects a GCP project
    assert (
        client.post(
            "/api/gcpaccount",
            headers=student_hdr,
            json={"project_id": "student-gcp-sandbox-01"},
        ).status_code
        == 200
    )

    # Initially both game01 and game02 are visible to student
    games_before = client.get("/api/games", headers=student_hdr).json()
    assert [g["game"] for g in games_before["games"]] == ["game01", "game02"]

    # Admin disables game02 and renames game01
    upd = client.put(
        "/api/admin/config",
        headers=admin_hdr,
        json={
            "games": {
                "game01": {"enabled": True, "title": "Game 01 · Week 1 Quiz"},
                "game02": {"enabled": False},
            },
            "default_game": "game01",
            "exam_mode": False,
            "allow_student_reset": True,
        },
    )
    assert upd.status_code == 200
    cfg = upd.json()
    by_id = {g["game"]: g for g in cfg["games"]}
    assert by_id["game02"]["enabled"] is False
    assert by_id["game01"]["title"] == "Game 01 · Week 1 Quiz"
    assert cfg["exam_mode"] is False
    assert cfg["allow_student_reset"] is True

    # Student /api/games hides disabled game02 and reflects custom title
    games_after = client.get("/api/games", headers=student_hdr).json()
    assert [g["game"] for g in games_after["games"]] == ["game01"]
    assert games_after["games"][0]["title"] == "Game 01 · Week 1 Quiz"

    # Direct student requests to disabled game02 return 403
    assert client.get("/api/dex?game=game02", headers=student_hdr).status_code == 403
    assert (
        client.get("/api/overworld/spawns?game=game02&scene=cloudstarter", headers=student_hdr).status_code
        == 403
    )
    assert (
        client.get(
            "/api/mission/brief?game=game02&task_id=164_uptime_check_create", headers=student_hdr
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/mission/start",
            headers=student_hdr,
            json={"game": "game02", "task_id": "164_uptime_check_create"},
        ).status_code
        == 403
    )

    # Admin pauses new submissions -> /api/mission/start returns 403 even on enabled game01
    assert (
        client.put(
            "/api/admin/config",
            headers=admin_hdr,
            json={"exam_mode": True, "submissions_paused": True},
        ).status_code
        == 200
    )
    assert client.get("/api/auth/config").json()["submissions_paused"] is True
    paused_res = client.post(
        "/api/mission/start",
        headers=student_hdr,
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    )
    assert paused_res.status_code == 403
    assert "paused" in paused_res.json()["detail"].lower()

    # Re-enabling game02 + unpausing restores access immediately
    assert (
        client.put(
            "/api/admin/config",
            headers=admin_hdr,
            json={"games": {"game02": {"enabled": True}}, "submissions_paused": False},
        ).status_code
        == 200
    )
    assert client.get("/api/dex?game=game02", headers=student_hdr).status_code == 200
    assert (
        client.post(
            "/api/mission/start",
            headers=student_hdr,
            json={"game": "game02", "task_id": "164_uptime_check_create"},
        ).status_code
        == 200
    )

    # Audit log captured all 3 config updates
    audit = client.get("/api/admin/audit", headers=admin_hdr).json()
    assert audit["count"] == 3
    assert all(item["action"] == "update_config" for item in audit["items"])


def test_admin_grades_export_and_student_recovery_actions(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, store = _make_local_app(monkeypatch)
    admin_hdr = {"X-Dev-User": "admin-local"}

    # Seed two students with profiles, accounts, marks, hint, and active lock
    store.save_trainer_profile("u1", {"email": "alice@school.edu"})
    store.save_trainer_profile("u2", {"email": "=formula@school.edu"})
    store.save_account("u1", {"project_id": "alice-lab-01", "region": "us-central1"})
    store.save_account("u2", {"project_id": "bob-lab-02", "region": "us-central1"})
    store.save_mark(
        "u1",
        "game01",
        "188_gcs_baseline_beginner",
        {
            "passed": True,
            "mark": 20,
            "full_marks": 20,
            "hint_used": False,
            "trials_used": 1,
            "solve_duration_sec": 35.0,
            "anomaly_flags": [],
        },
    )
    store.mark_hint_used("u2", "game01", "188_gcs_baseline_beginner")
    store.save_mark(
        "u2",
        "game01",
        "188_gcs_baseline_beginner",
        {
            "passed": True,
            "mark": 10,
            "full_marks": 20,
            "hint_used": True,
            "trials_used": 1,
            "solve_duration_sec": 4.0,
            "anomaly_flags": ["ultra_fast_solve"],
        },
    )
    store.save_session(
        "sess-stuck-1",
        {
            "user_id": "u2",
            "game": "game01",
            "task_id": "191_pubsub_pull_subscription_create",
            "target_project_id": "bob-lab-02",
            "status": "setting_up",
        },
    )
    store.claim_active_session_lock("u2", "sess-stuck-1", "191_pubsub_pull_subscription_create")

    # 1. JSON gradebook + anomalies filter + CSV export with formula neutralization
    grades = client.get("/api/admin/grades?game=game01&refresh=true", headers=admin_hdr).json()
    assert grades["count"] == 2
    by_uid = {r["user_id"]: r for r in grades["rows"]}
    assert by_uid["u1"]["xp_earned"] == 20
    assert by_uid["u1"]["player_level"] == 2
    assert by_uid["u2"]["anomaly_count"] == 1

    anom_only = client.get(
        "/api/admin/grades?game=game01&anomalies_only=true", headers=admin_hdr
    ).json()
    assert [r["user_id"] for r in anom_only["rows"]] == ["u2"]

    csv_resp = client.get(
        "/api/admin/grades?game=game01&format=csv", headers=admin_hdr
    )
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    csv_rows = list(csv.DictReader(io.StringIO(csv_resp.text)))
    bob_csv = next(r for r in csv_rows if r["user_id"] == "u2")
    assert bob_csv["trainer_email"] == "'=formula@school.edu"

    # 2. List students + inspect sessions
    students = client.get("/api/admin/students?refresh=true", headers=admin_hdr).json()
    stu_u2 = next(s for s in students["students"] if s["user_id"] == "u2")
    assert stu_u2["active_lock"]["session_id"] == "sess-stuck-1"

    sessions_u2 = client.get("/api/admin/students/u2/sessions", headers=admin_hdr).json()
    assert sessions_u2["count"] == 1
    assert "callback_url" not in sessions_u2["sessions"][0]

    # 3. Unlock project change for u1
    unlock_res = client.post("/api/admin/students/u1/unlock-project", headers=admin_hdr)
    assert unlock_res.status_code == 200
    assert store.get_account("u1")["unlocked_for_change"] is True

    # 4. Force-release stuck lock for u2
    rel_res = client.post("/api/admin/students/u2/release-lock", headers=admin_hdr)
    assert rel_res.status_code == 200
    assert rel_res.json()["released"] is True
    assert store.get_active_session_lock("u2") is None
    assert store.get_session("sess-stuck-1")["status"] == "failed"
    assert store.get_session("sess-stuck-1")["failed_phase"] == "admin_released"

    # 5. Reset marks for u2 requires confirm='RESET'
    assert (
        client.post(
            "/api/admin/students/u2/reset-marks",
            headers=admin_hdr,
            json={"game": "game01", "confirm": "NO"},
        ).status_code
        == 400
    )
    reset_res = client.post(
        "/api/admin/students/u2/reset-marks",
        headers=admin_hdr,
        json={"game": "game01", "confirm": "RESET"},
    )
    assert reset_res.status_code == 200
    assert reset_res.json()["deleted"] == 1
    assert store.list_marks("u2") == []
    # Hints remain permanently recorded
    assert store.is_hint_used("u2", "game01", "188_gcs_baseline_beginner") is True

    # 6. Audit trail records all 3 student recovery actions
    audit = client.get("/api/admin/audit", headers=admin_hdr).json()
    actions = [a["action"] for a in audit["items"]]
    assert "unlock_project_change" in actions
    assert "release_active_lock" in actions
    assert "reset_student_marks" in actions


def test_admin_tracks_every_failed_and_passed_trial_across_retries_and_exports_csv(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    monkeypatch.delenv("ADMIN_UIDS", raising=False)

    store = MemoryStore()
    app = create_app(
        store=store,
        workflow_starter=lambda _s: None,
        workflow_resumer=lambda _u, _p: None,
        signed_url_generator=lambda _b, obj: f"https://signed.example/{obj}",
    )
    client = TestClient(app)
    admin_hdr = {"X-Dev-User": "admin-local"}
    stu1_hdr = {"X-Dev-User": "student-alice"}
    stu2_hdr = {"X-Dev-User": "student-bob"}

    store.save_trainer_profile("student-alice", {"email": "alice@school.edu"})
    store.save_trainer_profile("student-bob", {"email": "bob@school.edu"})
    assert client.post("/api/gcpaccount", headers=stu1_hdr, json={"project_id": "alice-proj-01"}).status_code == 200
    assert client.post("/api/gcpaccount", headers=stu2_hdr, json={"project_id": "bob-proj-02"}).status_code == 200

    # Alice starts mission, fails Trial #1, fails Trial #2, then passes Trial #3
    sid1 = client.post(
        "/api/mission/start",
        headers=stu1_hdr,
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    ).json()["session"]["session_id"]

    # Initial ready callback (no failure_detail -> NOT a trial log)
    assert client.post(
        "/api/mission/callback",
        json={"session_id": sid1, "callback_url": "http://localhost/cb/0", "status": "ready"},
    ).status_code == 200
    assert len(store.list_all_trial_logs()) == 0

    # Trial #1 submit -> fails -> workflow sends retry callback with failure_detail + report_object
    assert client.post("/api/mission/submit", headers=stu1_hdr, json={"session_id": sid1}).status_code == 200
    assert client.post(
        "/api/mission/callback",
        json={
            "session_id": sid1,
            "callback_url": "http://localhost/cb/1",
            "status": "ready",
            "failure_detail": "AssertionError: Bucket missing",
            "report_object": "reports/s1/188_check_t1.html",
        },
    ).status_code == 200

    # Trial #2 submit -> fails -> retry callback
    assert client.post("/api/mission/submit", headers=stu1_hdr, json={"session_id": sid1}).status_code == 200
    assert client.post(
        "/api/mission/callback",
        json={
            "session_id": sid1,
            "callback_url": "http://localhost/cb/2",
            "status": "ready",
            "failure_detail": "AssertionError: Uniform access disabled",
            "report_object": "reports/s1/188_check_t2.html",
        },
    ).status_code == 200

    # Trial #3 submit -> passes -> mission complete
    assert client.post("/api/mission/submit", headers=stu1_hdr, json={"session_id": sid1}).status_code == 200
    assert client.post(
        "/api/mission/complete",
        json={
            "session_id": sid1,
            "passed": True,
            "report_object": "reports/s1/188_check_t3.html",
        },
    ).status_code == 200

    # Bob starts mission, fails Trial #1, then skips
    sid2 = client.post(
        "/api/mission/start",
        headers=stu2_hdr,
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    ).json()["session"]["session_id"]
    assert client.post(
        "/api/mission/callback",
        json={"session_id": sid2, "callback_url": "http://localhost/cb/b0", "status": "ready"},
    ).status_code == 200
    assert client.post("/api/mission/submit", headers=stu2_hdr, json={"session_id": sid2}).status_code == 200
    assert client.post(
        "/api/mission/callback",
        json={
            "session_id": sid2,
            "callback_url": "http://localhost/cb/b1",
            "status": "ready",
            "failure_detail": "AssertionError: Wrong region",
            "report_object": "reports/s2/188_check_t1.html",
        },
    ).status_code == 200
    assert client.post(
        "/api/mission/complete",
        json={"session_id": sid2, "passed": False, "failed_phase": "skipped"},
    ).status_code == 200

    # Admin overview reflects 1 passed check + 3 failed checks across both students
    ov = client.get("/api/admin/overview?refresh=true", headers=admin_hdr).json()
    assert ov["counts"]["passed_trials"] == 1
    assert ov["counts"]["failed_trials"] == 3
    assert ov["counts"]["total_trials"] == 4

    # Admin gradebook includes pass/fail trial stats per student
    grades = client.get("/api/admin/grades?game=game01&refresh=true", headers=admin_hdr).json()
    by_email = {r["trainer_email"]: r for r in grades["rows"]}
    assert by_email["alice@school.edu"]["total_trials"] == 3
    assert by_email["alice@school.edu"]["passed_trials"] == 1
    assert by_email["alice@school.edu"]["failed_trials"] == 2
    assert by_email["alice@school.edu"]["pass_rate_pct"] == 33.3
    assert by_email["bob@school.edu"]["caught_count"] == 0
    assert by_email["bob@school.edu"]["failed_trials"] == 1

    # Admin /api/admin/trials lists all 5 events (2 alice fails + 1 alice pass + 1 bob fail + 1 bob skip)
    all_trials = client.get("/api/admin/trials?refresh=true", headers=admin_hdr).json()
    assert all_trials["total"] == 5
    assert all_trials["passed_count"] == 1
    assert all_trials["failed_count"] == 3
    # Every report_object gets a signed report_url
    alice_t1 = next(
        r for r in all_trials["rows"] if r["trainer_email"] == "alice@school.edu" and r["trial_number"] == 1
    )
    assert alice_t1["outcome"] == "failed"
    assert "Bucket missing" in alice_t1["error_summary"]
    assert alice_t1["report_url"] == "https://signed.example/reports/s1/188_check_t1.html"

    # Outcome filter works
    failed_only = client.get("/api/admin/trials?outcome=failed", headers=admin_hdr).json()
    assert failed_only["count"] == 3
    assert all(r["outcome"] == "failed" for r in failed_only["rows"])

    # CSV export includes every trial row
    csv_resp = client.get("/api/admin/trials?format=csv", headers=admin_hdr)
    assert csv_resp.status_code == 200
    parsed = list(csv.DictReader(io.StringIO(csv_resp.text)))
    assert len(parsed) == 5
    assert {"passed", "failed", "skipped"} == {r["outcome"] for r in parsed}


def test_admin_completion_time_ranking_gcs_trial_logs_forensics_and_xlsx_export(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import xml.etree.ElementTree as ET
    import zipfile
    from src.platform_api import app as app_mod

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("EXAM_MODE", "true")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(Path(__file__).resolve().parents[2] / "gcp-game-rule-sample" / "tests"))
    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    monkeypatch.delenv("ADMIN_UIDS", raising=False)

    uploaded_logs: list[tuple[str, int, str, str]] = []

    def fake_upload_log(session_id: str, trial_num: int, phase: str, raw_text: str) -> str:
        uploaded_logs.append((session_id, trial_num, phase, raw_text))
        return f"reports/{session_id}/trial_t{trial_num}_{phase}_20261229T100000.log"

    monkeypatch.setattr(app_mod, "_upload_trial_log_to_gcs", fake_upload_log)

    store = MemoryStore()
    app = create_app(
        store=store,
        workflow_starter=lambda _s: None,
        workflow_resumer=lambda _u, _p: None,
        signed_url_generator=lambda _b, obj: f"https://signed.example/{obj}",
    )
    client = TestClient(app)
    admin_hdr = {"X-Dev-User": "admin-local"}
    shared_ua = "Mozilla/5.0 SharedLabMachine/1.0"
    stu1_hdr = {
        "X-Dev-User": "student-alice",
        "X-Forwarded-For": "203.0.113.42",
        "User-Agent": shared_ua,
    }
    stu2_hdr = {
        "X-Dev-User": "student-bob",
        "X-Forwarded-For": "203.0.113.42",
        "User-Agent": shared_ua,
    }

    store.save_trainer_profile("student-alice", {"email": "alice@school.edu"})
    store.save_trainer_profile("student-bob", {"email": "=bob@school.edu"})
    assert client.post("/api/gcpaccount", headers=stu1_hdr, json={"project_id": "alice-proj-11"}).status_code == 200
    assert client.post("/api/gcpaccount", headers=stu2_hdr, json={"project_id": "bob-proj-22"}).status_code == 200

    # Alice starts, fails Trial #1 with a huge raw pytest log (must go to GCS, NOT Firestore!), then passes
    sid1 = client.post(
        "/api/mission/start",
        headers=stu1_hdr,
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    ).json()["session"]["session_id"]
    assert client.post(
        "/api/mission/callback",
        json={"session_id": sid1, "callback_url": "http://localhost/cb/a0", "status": "ready"},
    ).status_code == 200

    huge_fail_log_a = (
        "============================= test session starts ==============================\n"
        + ("DEBUG setup detail line\n" * 80)
        + "FAILED test_check.py::test_bucket\n"
        + "AssertionError: Bucket gcp-game-aaaa1111 missing uniform bucket-level access\n"
    )
    assert client.post(
        "/api/mission/submit",
        headers=stu1_hdr,
        json={
            "session_id": sid1,
            "telemetry": {
                "brief_copy_count": 2,
                "brief_copy_chars": 420,
                "tab_switches": 3,
                "focus_away_sec": 18.5,
                "console_link_clicks": 0,
                "ai_tutor_asks": 1,
            },
        },
    ).status_code == 200
    assert client.post(
        "/api/mission/callback",
        json={
            "session_id": sid1,
            "callback_url": "http://localhost/cb/a1",
            "status": "ready",
            "failure_detail": huge_fail_log_a,
            "report_object": f"reports/{sid1}/188_check_t1.html",
        },
    ).status_code == 200

    # Verify full pytest log was uploaded to GCS and NEVER stored as full_test_log in Firestore
    assert len(uploaded_logs) == 1
    assert uploaded_logs[0][3] == huge_fail_log_a
    raw_trial_docs = store.list_all_trial_logs()
    assert len(raw_trial_docs) == 1
    assert "full_test_log" not in raw_trial_docs[0]
    assert len(raw_trial_docs[0]["error_summary"]) <= 240
    assert raw_trial_docs[0]["log_object"].endswith(".log")

    # Alice passes Trial #2
    assert client.post(
        "/api/mission/submit",
        headers=stu1_hdr,
        json={
            "session_id": sid1,
            "telemetry": {
                "brief_copy_count": 2,
                "brief_copy_chars": 420,
                "tab_switches": 4,
                "focus_away_sec": 22.0,
                "console_link_clicks": 0,
                "ai_tutor_asks": 1,
            },
        },
    ).status_code == 200
    assert client.post(
        "/api/mission/complete",
        json={
            "session_id": sid1,
            "passed": True,
            "report_object": f"reports/{sid1}/188_check_t2.html",
            "failure_detail": "2 passed in 3.12s",
        },
    ).status_code == 200

    # Bob fails with normalized-identical error (different bucket ID) and then passes right after Alice
    sid2 = client.post(
        "/api/mission/start",
        headers=stu2_hdr,
        json={"game": "game01", "task_id": "188_gcs_baseline_beginner"},
    ).json()["session"]["session_id"]
    assert client.post(
        "/api/mission/callback",
        json={"session_id": sid2, "callback_url": "http://localhost/cb/b0", "status": "ready"},
    ).status_code == 200
    huge_fail_log_b = (
        "FAILED test_check.py::test_bucket\n"
        "AssertionError: Bucket gcp-game-zzzz9999 missing uniform bucket-level access\n"
    )
    assert client.post("/api/mission/submit", headers=stu2_hdr, json={"session_id": sid2}).status_code == 200
    assert client.post(
        "/api/mission/callback",
        json={
            "session_id": sid2,
            "callback_url": "http://localhost/cb/b1",
            "status": "ready",
            "failure_detail": huge_fail_log_b,
            "report_object": f"reports/{sid2}/188_check_t1.html",
        },
    ).status_code == 200
    assert client.post("/api/mission/submit", headers=stu2_hdr, json={"session_id": sid2}).status_code == 200
    assert client.post(
        "/api/mission/complete",
        json={
            "session_id": sid2,
            "passed": True,
            "report_object": f"reports/{sid2}/188_check_t2.html",
        },
    ).status_code == 200

    # Ensure Alice's mark timestamp is strictly earlier than Bob's for deterministic rank order
    m_alice = store.get_mark("student-alice", "game01", "188_gcs_baseline_beginner")
    m_bob = store.get_mark("student-bob", "game01", "188_gcs_baseline_beginner")
    store.save_mark(
        "student-alice",
        "game01",
        "188_gcs_baseline_beginner",
        {**m_alice, "completed_at": "2026-12-29T10:00:00+00:00"},
    )
    store.save_mark(
        "student-bob",
        "game01",
        "188_gcs_baseline_beginner",
        {**m_bob, "completed_at": "2026-12-29T10:00:25+00:00"},
    )

    # 1. Completion-time ranked marks: both earned 20 base XP, Alice finished 1st -> +5.0 bonus (25.0 vs 20.0)
    grades = client.get(
        "/api/admin/grades?game=game01&time_bonus_weight=0.25&refresh=true", headers=admin_hdr
    ).json()
    assert [r["trainer_email"] for r in grades["rows"]] == ["alice@school.edu", "=bob@school.edu"]
    alice_g, bob_g = grades["rows"][0], grades["rows"][1]
    assert alice_g["game_rank"] == 1
    assert alice_g["xp_earned"] == 20
    assert alice_g["time_bonus_marks"] == 5.0
    assert alice_g["final_ranked_score"] == 25.0
    assert alice_g["first_to_complete_count"] == 1
    assert alice_g["avg_task_rank"] == 1.0

    assert bob_g["game_rank"] == 2
    assert bob_g["xp_earned"] == 20
    assert bob_g["time_bonus_marks"] == 0.0
    assert bob_g["final_ranked_score"] == 20.0
    assert bob_g["avg_task_rank"] == 2.0

    # 2. Forensic trial flags & dual GCS signed URLs (report_url + log_url)
    trials = client.get("/api/admin/trials?refresh=true", headers=admin_hdr).json()
    assert trials["total"] == 4
    alice_pass = next(
        r for r in trials["rows"] if r["trainer_email"] == "alice@school.edu" and r["outcome"] == "passed"
    )
    alice_fail = next(
        r for r in trials["rows"] if r["trainer_email"] == "alice@school.edu" and r["outcome"] == "failed"
    )
    assert "brief_copied_full" in alice_pass["forensic_flags"]
    assert "burst_peer_pass" in alice_pass["forensic_flags"]
    assert "same_device_fingerprint" in alice_pass["forensic_flags"]
    assert "shared_error_signature" in alice_fail["forensic_flags"]
    assert alice_fail["log_url"].startswith("https://signed.example/reports/")
    assert alice_fail["log_url"].endswith(".log")
    assert alice_fail["report_url"].endswith(".html")
    assert alice_pass["brief_copy_chars"] == 420
    assert alice_pass["ai_tutor_asks"] == 1

    # 3. Native 3-sheet Excel (.xlsx) gradebook export + single-sheet trials .xlsx export
    xlsx_resp = client.get(
        "/api/admin/grades?game=game01&time_bonus_weight=0.25&format=xlsx", headers=admin_hdr
    )
    assert xlsx_resp.status_code == 200
    assert "spreadsheetml.sheet" in xlsx_resp.headers["content-type"]
    assert ".xlsx" in xlsx_resp.headers["content-disposition"]

    with zipfile.ZipFile(io.BytesIO(xlsx_resp.content)) as zf:
        names = set(zf.namelist())
        assert {
            "[Content_Types].xml",
            "_rels/.rels",
            "xl/workbook.xml",
            "xl/styles.xml",
            "xl/worksheets/sheet1.xml",
            "xl/worksheets/sheet2.xml",
            "xl/worksheets/sheet3.xml",
        }.issubset(names)
        # Every XML part parses cleanly
        for member in names:
            if member.endswith(".xml") or member.endswith(".rels"):
                ET.fromstring(zf.read(member))
        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        sheet_titles = [el.attrib["name"] for el in wb_root.iter() if el.tag.endswith("sheet")]
        assert sheet_titles == ["Final Grades", "Per-Task Marks", "All Trials & Forensics"]
        sheet1_xml = zf.read("xl/worksheets/sheet1.xml").decode("utf-8")
        assert "'=bob@school.edu" in sheet1_xml  # Formula injection neutralized!
        assert '<v>25.0</v>' in sheet1_xml  # Numeric final_ranked_score cell

    trials_xlsx = client.get(
        "/api/admin/trials?format=xlsx&flagged_only=true", headers=admin_hdr
    )
    assert trials_xlsx.status_code == 200
    with zipfile.ZipFile(io.BytesIO(trials_xlsx.content)) as zf:
        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        assert [el.attrib["name"] for el in wb_root.iter() if el.tag.endswith("sheet")] == [
            "All Trials & Forensics"
        ]


def test_admin_endpoints_never_expose_student_account_control_fields(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Even a legitimate (or compromised) admin must never see fields that can control student GCP/Auth accounts."""
    client, store = _make_local_app(monkeypatch)
    admin_hdr = {"X-Dev-User": "admin-local"}

    store.save_trainer_profile("stu-sec", {"email": "victim@school.edu"})
    store.save_account(
        "stu-sec",
        {
            "project_id": "victim-lab-99",
            "region": "us-central1",
            "impersonate_sa": "secret-grader@victim-lab-99.iam.gserviceaccount.com",
            "verified_permissions": ["resourcemanager.projects.setIamPolicy", "storage.buckets.create"],
        },
    )
    store.save_session(
        "sess-sec-1",
        {
            "user_id": "stu-sec",
            "game": "game01",
            "task_id": "188_gcs_baseline_beginner",
            "target_project_id": "victim-lab-99",
            "status": "ready",
            "impersonate_sa": "secret-grader@victim-lab-99.iam.gserviceaccount.com",
            "callback_url": "https://workflowexecutions.googleapis.com/v1/secret-cb",
            "workflow_execution": "projects/p/locations/us-central1/workflows/w/executions/e1",
            "session_json": {"secret_value": "SUPER_SECRET_LAB_TOKEN", "session_seed": "seed-xyz"},
        },
    )
    store.save_trial_log(
        {
            "user_id": "stu-sec",
            "game": "game01",
            "task_id": "188_gcs_baseline_beginner",
            "session_id": "sess-sec-1",
            "trial_number": 1,
            "outcome": "failed",
            "passed": False,
            "phase": "check",
            "log_object": "tfstate/sess-sec-1/default.tfstate",
            "report_object": "tfstate/sess-sec-1/default.tfstate",
        }
    )

    forbidden_keys = {
        "impersonate_sa",
        "verified_permissions",
        "callback_url",
        "workflow_execution",
        "session_json",
    }

    students_res = client.get("/api/admin/students?refresh=true", headers=admin_hdr).json()
    for s in students_res["students"]:
        assert forbidden_keys.isdisjoint(s.keys())
        assert "secret-grader@" not in str(s)

    unlock_res = client.post("/api/admin/students/stu-sec/unlock-project", headers=admin_hdr).json()
    assert forbidden_keys.isdisjoint(unlock_res.keys())
    assert "account" not in unlock_res
    assert "secret-grader@" not in str(unlock_res)

    sessions_res = client.get("/api/admin/students/stu-sec/sessions", headers=admin_hdr).json()
    assert sessions_res["count"] == 1
    for sess in sessions_res["sessions"]:
        assert forbidden_keys.isdisjoint(sess.keys())
        assert "SUPER_SECRET_LAB_TOKEN" not in str(sess)
        assert "secret-grader@" not in str(sess)
        assert "secret-cb" not in str(sess)

    # tfstate/ paths must NEVER be signed into URLs even if stored in a trial record
    trials_res = client.get("/api/admin/trials?refresh=true", headers=admin_hdr).json()
    row = trials_res["rows"][0]
    assert row["log_url"] is None
    assert row["report_url"] is None



