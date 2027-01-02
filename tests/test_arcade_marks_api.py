"""Unit & API tests for Real DB Marks on the 16 Graded GCP Concept Mini-Games & Easter Egg Exclusion."""
from __future__ import annotations

import io
import zipfile

from fastapi.testclient import TestClient
import pytest

from src.platform_api.app import create_app
from src.platform_api.routes.arcade import (
    GRADED_GCP_ARCADE_GAMES,
    TOTAL_GRADED_ARCADE_GAMES,
)
from src.platform_api.store import MemoryStore


@pytest.fixture(autouse=True)
def _local_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("ADMIN_UIDS", "admin-local")
    monkeypatch.delenv("GCP_HOST_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_CLOUD_PROJECT", raising=False)


def test_all_16_graded_gcp_arcade_games_persist_real_marks_and_admin_exports() -> None:
    assert len(GRADED_GCP_ARCADE_GAMES) == 16
    assert TOTAL_GRADED_ARCADE_GAMES == 16

    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)

    student_headers = {"X-Dev-User": "student1@hkiit.edu.hk"}
    admin_headers = {"X-Dev-User": "admin-local"}

    # 1. Rank C records attempt but does NOT pass or award +1 mark
    r_c = client.post(
        "/api/arcade/complete",
        headers=student_headers,
        json={"game_id": "vpc_firewall", "score": 120, "rank": "C"},
    )
    assert r_c.status_code == 200
    body_c = r_c.json()
    assert body_c["passed"] is False
    assert body_c["first_pass"] is False
    assert body_c["arcade_mark"] == 0
    assert body_c["mark_awarded"] == 0
    assert body_c["best_rank"] == "C"
    assert body_c["best_score"] == 120
    assert body_c["passed_count"] == 0

    # 2. Rank B passes, awards +1 mark, updates best_score & best_rank
    r_b = client.post(
        "/api/arcade/complete",
        headers=student_headers,
        json={"game_id": "vpc_firewall", "score": 400, "rank": "B"},
    )
    assert r_b.status_code == 200
    body_b = r_b.json()
    assert body_b["passed"] is True
    assert body_b["first_pass"] is True
    assert body_b["arcade_mark"] == 1
    assert body_b["mark_awarded"] == 1
    assert body_b["best_rank"] == "B"
    assert body_b["best_score"] == 400
    assert body_b["plays"] == 2
    assert body_b["passed_count"] == 1

    # 3. Replay with Rank S improves best_rank & best_score (clamped to 50000), does not double-award mark
    r_s = client.post(
        "/api/arcade/complete",
        headers=student_headers,
        json={"game_id": "vpc_firewall", "score": 999999, "rank": "S"},
    )
    assert r_s.status_code == 200
    body_s = r_s.json()
    assert body_s["passed"] is True
    assert body_s["first_pass"] is False
    assert body_s["arcade_mark"] == 1
    assert body_s["mark_awarded"] == 0
    assert body_s["score"] == 50000
    assert body_s["best_score"] == 50000
    assert body_s["best_rank"] == "S"
    assert body_s["plays"] == 3

    # 4. Lower replay after Rank S preserves passed=True, best_rank="S", best_score=50000
    r_low = client.post(
        "/api/arcade/complete",
        headers=student_headers,
        json={"game_id": "vpc_firewall", "score": -50, "rank": "C"},
    )
    assert r_low.status_code == 200
    body_low = r_low.json()
    assert body_low["score"] == 0
    assert body_low["passed"] is True
    assert body_low["best_rank"] == "S"
    assert body_low["best_score"] == 50000

    # 5. Complete all remaining 15 graded GCP Concept Mini-Games
    for idx, gid in enumerate(GRADED_GCP_ARCADE_GAMES[1:], start=2):
        r = client.post(
            "/api/arcade/complete",
            headers=student_headers,
            json={"game_id": gid, "score": 800 + idx * 10, "rank": "A"},
        )
        assert r.status_code == 200, gid
        data = r.json()
        assert data["passed"] is True
        assert data["first_pass"] is True
        assert data["mark_awarded"] == 1
        assert data["passed_count"] == idx
        assert data["total_graded"] == 16

    # 6. GET /api/arcade/progress returns 16 / 16
    r_prog = client.get("/api/arcade/progress", headers=student_headers)
    assert r_prog.status_code == 200
    prog = r_prog.json()
    assert prog["user_id"] == "student1@hkiit.edu.hk"
    assert prog["passed_count"] == 16
    assert prog["total_graded"] == 16
    assert len(prog["completions"]) == 16

    # 7. Admin overview, grades, arcade-marks (JSON/CSV/XLSX), and gradebook XLSX worksheet
    r_ov = client.get("/api/admin/overview?refresh=true", headers=admin_headers)
    assert r_ov.status_code == 200
    assert r_ov.json()["counts"]["total_arcade_passed"] == 16

    r_grades = client.get("/api/admin/grades?overall=true&refresh=true", headers=admin_headers)
    assert r_grades.status_code == 200
    student_row = next(r for r in r_grades.json()["rows"] if r["user_id"] == "student1@hkiit.edu.hk")
    assert student_row["arcade_passed_count"] == 16

    r_am = client.get("/api/admin/arcade-marks?refresh=true", headers=admin_headers)
    assert r_am.status_code == 200
    am_body = r_am.json()
    assert am_body["count"] == 16
    assert am_body["passed_count"] == 16
    assert am_body["total_marks"] == 16

    r_am_csv = client.get("/api/admin/arcade-marks?format=csv&refresh=true", headers=admin_headers)
    assert r_am_csv.status_code == 200
    assert "game_id" in r_am_csv.text
    assert "vpc_firewall" in r_am_csv.text
    assert "cdn_cache" in r_am_csv.text

    r_am_xlsx = client.get("/api/admin/arcade-marks?format=xlsx&refresh=true", headers=admin_headers)
    assert r_am_xlsx.status_code == 200
    with zipfile.ZipFile(io.BytesIO(r_am_xlsx.content)) as zf:
        assert "GCP Arcade Marks" in zf.read("xl/workbook.xml").decode("utf-8")

    r_gb_xlsx = client.get("/api/admin/grades?overall=true&format=xlsx&refresh=true", headers=admin_headers)
    assert r_gb_xlsx.status_code == 200
    with zipfile.ZipFile(io.BytesIO(r_gb_xlsx.content)) as zf:
        wb_xml = zf.read("xl/workbook.xml").decode("utf-8")
        assert "GCP Arcade Marks" in wb_xml

    # 8. Full admin mark reset clears arcade_completions
    r_reset = client.post(
        "/api/admin/students/student1@hkiit.edu.hk/reset-marks",
        headers=admin_headers,
        json={"confirm": "RESET"},
    )
    assert r_reset.status_code == 200
    r_prog_after = client.get("/api/arcade/progress", headers=student_headers)
    assert r_prog_after.json()["passed_count"] == 0
    assert r_prog_after.json()["completions"] == {}


@pytest.mark.parametrize("easter_egg_id", ["rooftop_hoops", "swim_sprint", "canteen_rush", "unknown_game"])
def test_non_gcp_campus_easter_eggs_are_strictly_rejected_from_marks(easter_egg_id: str) -> None:
    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)

    student_headers = {"X-Dev-User": "student2@hkiit.edu.hk"}
    admin_headers = {"X-Dev-User": "admin-local"}

    resp = client.post(
        "/api/arcade/complete",
        headers=student_headers,
        json={"game_id": easter_egg_id, "score": 1200, "rank": "S"},
    )
    assert resp.status_code == 400
    assert store.list_arcade_completions("student2@hkiit.edu.hk") == {}

    r_prog = client.get("/api/arcade/progress", headers=student_headers)
    assert r_prog.status_code == 200
    assert r_prog.json()["passed_count"] == 0

    r_am = client.get("/api/admin/arcade-marks?refresh=true", headers=admin_headers)
    assert r_am.status_code == 200
    assert r_am.json()["count"] == 0


def test_arcade_complete_rejects_extra_fields_and_invalid_rank() -> None:
    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)
    headers = {"X-Dev-User": "student3@hkiit.edu.hk"}

    r_extra = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "vpc_firewall", "score": 900, "rank": "S", "cheat": True},
    )
    assert r_extra.status_code == 422

    r_rank = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "vpc_firewall", "score": 900, "rank": "SS"},
    )
    assert r_rank.status_code == 422


def test_arcade_signed_run_token_duration_and_single_use_replay(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import time

    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)
    headers = {"X-Dev-User": "runner1@hkiit.edu.hk"}

    # 1. Start a real-time arcade game (min_duration_sec == 15)
    t0 = 1_750_000_000.0
    monkeypatch.setattr("src.platform_api.routes.arcade.time.time", lambda: t0)
    r_start = client.post("/api/arcade/start", headers=headers, json={"game_id": "vpc_firewall"})
    assert r_start.status_code == 200
    start_body = r_start.json()
    run_token = start_body["run_token"]
    assert start_body["min_duration_sec"] == 15
    assert start_body["nonce"]

    # 2. Completing too quickly (3s < 15s) -> 400 Bad Request
    monkeypatch.setattr("src.platform_api.routes.arcade.time.time", lambda: t0 + 3.0)
    r_fast = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "vpc_firewall", "score": 1200, "rank": "S", "run_token": run_token},
    )
    assert r_fast.status_code == 400
    assert "too quickly" in r_fast.json()["detail"].lower()

    # 3. Completing after >= 15s succeeds -> 200
    monkeypatch.setattr("src.platform_api.routes.arcade.time.time", lambda: t0 + 16.0)
    r_ok = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "vpc_firewall", "score": 1200, "rank": "S", "run_token": run_token},
    )
    assert r_ok.status_code == 200
    assert r_ok.json()["passed"] is True

    # 4. Replaying the exact same single-use run_token -> 409 Conflict
    r_replay = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "vpc_firewall", "score": 1500, "rank": "S", "run_token": run_token},
    )
    assert r_replay.status_code == 409
    assert "already been used" in r_replay.json()["detail"].lower()

    # 5. Parallel session protection: starting game B supersedes game A's active run token -> 409
    monkeypatch.setattr("src.platform_api.routes.arcade.time.time", lambda: t0 + 20.0)
    r_a = client.post("/api/arcade/start", headers=headers, json={"game_id": "iam_inspector"})
    assert r_a.status_code == 200 and r_a.json()["min_duration_sec"] == 10
    tok_a = r_a.json()["run_token"]

    r_b = client.post("/api/arcade/start", headers=headers, json={"game_id": "bq_optimizer"})
    assert r_b.status_code == 200
    tok_b = r_b.json()["run_token"]

    monkeypatch.setattr("src.platform_api.routes.arcade.time.time", lambda: t0 + 35.0)
    r_superseded = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "iam_inspector", "score": 800, "rank": "A", "run_token": tok_a},
    )
    assert r_superseded.status_code == 409

    # Active game B completes cleanly
    r_b_ok = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "bq_optimizer", "score": 900, "rank": "A", "run_token": tok_b},
    )
    assert r_b_ok.status_code == 200

    # 6. Tampered signature or wrong user rejected with 400
    r_tampered = client.post(
        "/api/arcade/complete",
        headers=headers,
        json={"game_id": "bq_optimizer", "score": 900, "rank": "A", "run_token": tok_b + "tamper"},
    )
    assert r_tampered.status_code == 400

    # 7. Non-local (production firebase) auth strictly requires run_token
    from fastapi import FastAPI
    from src.platform_api.routes.arcade import build_arcade_router

    prod_app = FastAPI()
    prod_app.include_router(
        build_arcade_router(
            backing_store=store,
            resolve_user_identity=lambda: {
                "uid": "prod-student",
                "email": "prod@hkiit.edu.hk",
                "auth_mode": "firebase",
                "is_admin": False,
            },
        )
    )
    prod_client = TestClient(prod_app)
    r_missing = prod_client.post(
        "/api/arcade/complete",
        json={"game_id": "vpc_firewall", "score": 1000, "rank": "S"},
    )
    assert r_missing.status_code == 400
    assert "missing arcade run_token" in r_missing.json()["detail"].lower()

