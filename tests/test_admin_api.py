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
    monkeypatch.setenv("LOCAL_PACKS_ROOT", "e:/working/gcp-game-rule-sample/tests")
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
    monkeypatch.setenv("LOCAL_PACKS_ROOT", "e:/working/gcp-game-rule-sample/tests")
    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    monkeypatch.delenv("ADMIN_UIDS", raising=False)

    def fake_verify(token, request, audience=None, clock_skew_in_seconds=0):
        if token == "student-tok":
            return {"sub": "stu-1", "email": "student@school.edu"}
        if token == "teacher-tok":
            return {"sub": "tch-1", "email": "Teacher@School.edu"}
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
