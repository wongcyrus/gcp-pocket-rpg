"""Offline unit tests for scripts/export_grades.py (Firestore + Identity Platform grade export)."""
from __future__ import annotations

import csv
import io
import json
from pathlib import Path
import sys
from typing import Any

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from scripts import export_grades as mod


def _fs_str(v: str) -> dict[str, Any]:
    return {"stringValue": v}


def _fs_int(v: int) -> dict[str, Any]:
    return {"integerValue": str(v)}


def _fs_bool(v: bool) -> dict[str, Any]:
    return {"booleanValue": v}


def _fs_double(v: float) -> dict[str, Any]:
    return {"doubleValue": v}


def _fs_arr(vals: list[dict[str, Any]]) -> dict[str, Any]:
    return {"arrayValue": {"values": vals}}


def test_decode_firestore_doc_handles_all_scalar_and_nested_types() -> None:
    doc = {
        "name": "projects/p/databases/(default)/documents/marks/u1__game01__188_gcs",
        "fields": {
            "user_id": _fs_str("u1"),
            "mark": _fs_int(20),
            "passed": _fs_bool(True),
            "solve_duration_sec": _fs_double(42.5),
            "anomaly_flags": _fs_arr([_fs_str("ultra_fast_solve")]),
            "extra": {"mapValue": {"fields": {"k": _fs_str("v")}}},
            "empty": {"nullValue": None},
        },
    }
    decoded = mod.decode_firestore_doc(doc)
    assert decoded["_doc_id"] == "u1__game01__188_gcs"
    assert decoded["user_id"] == "u1"
    assert decoded["mark"] == 20
    assert decoded["passed"] is True
    assert decoded["solve_duration_sec"] == 42.5
    assert decoded["anomaly_flags"] == ["ultra_fast_solve"]
    assert decoded["extra"] == {"k": "v"}
    assert decoded["empty"] is None


def test_export_grades_per_game_overall_detailed_and_csv_safety(tmp_path: Path) -> None:
    # Build a small fake pack directory for game01 (2 tasks = 40 max XP)
    for tid in ("01_alpha", "02_beta"):
        tdir = tmp_path / "game01" / tid
        tdir.mkdir(parents=True)
        (tdir / "metadata.json").write_text(
            json.dumps({"difficulty": "beginner", "full_marks": 20}),
            encoding="utf-8",
        )

    def fake_http(url: str, *, token: str, project_id: str, method: str = "GET", payload=None):
        assert token == "fake-tok"
        assert project_id == "host-proj-1"
        if "accounts:batchGet" in url:
            return 200, {
                "users": [
                    {"localId": "u1", "email": "alice@example.edu"},
                    {"localId": "u2", "email": "=evil@example.edu"},
                    {"localId": "u3", "email": "carol@example.edu"},
                ]
            }
        if "/documents/accounts?" in url:
            return 200, {
                "documents": [
                    {
                        "name": ".../accounts/u1",
                        "fields": {"user_id": _fs_str("u1"), "project_id": _fs_str("alice-lab-01")},
                    },
                    {
                        "name": ".../accounts/u2",
                        "fields": {"user_id": _fs_str("u2"), "project_id": _fs_str("bob-lab-02")},
                    },
                ]
            }
        if "/documents/project_history?" in url:
            return 200, {
                "documents": [
                    {
                        "name": ".../project_history/alice-lab-00",
                        "fields": {
                            "owner_user_id": _fs_str("u1"),
                            "project_id": _fs_str("alice-lab-00"),
                        },
                    }
                ]
            }
        if "/documents/hints_used?" in url:
            return 200, {
                "documents": [
                    {
                        "name": ".../hints_used/u2__game01__01_alpha",
                        "fields": {
                            "user_id": _fs_str("u2"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("01_alpha"),
                        },
                    }
                ]
            }
        if "/documents/marks?" in url:
            return 200, {
                "documents": [
                    {
                        "name": ".../marks/u1__game01__01_alpha",
                        "fields": {
                            "user_id": _fs_str("u1"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("01_alpha"),
                            "passed": _fs_bool(True),
                            "mark": _fs_int(20),
                            "full_marks": _fs_int(20),
                            "hint_used": _fs_bool(False),
                            "trials_used": _fs_int(1),
                            "solve_duration_sec": _fs_double(30.0),
                            "anomaly_flags": _fs_arr([]),
                            "completed_at": _fs_str("2026-12-28T10:00:00+00:00"),
                        },
                    },
                    {
                        "name": ".../marks/u1__game01__02_beta",
                        "fields": {
                            "user_id": _fs_str("u1"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("02_beta"),
                            "passed": _fs_bool(True),
                            "mark": _fs_int(20),
                            "full_marks": _fs_int(20),
                            "hint_used": _fs_bool(False),
                            "trials_used": _fs_int(2),
                            "solve_duration_sec": _fs_double(50.0),
                            "anomaly_flags": _fs_arr([]),
                            "completed_at": _fs_str("2026-12-28T10:05:00+00:00"),
                        },
                    },
                    {
                        "name": ".../marks/u2__game01__01_alpha",
                        "fields": {
                            "user_id": _fs_str("u2"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("01_alpha"),
                            "passed": _fs_bool(True),
                            "mark": _fs_int(10),
                            "full_marks": _fs_int(20),
                            "hint_used": _fs_bool(True),
                            "trials_used": _fs_int(1),
                            "solve_duration_sec": _fs_double(5.0),
                            "anomaly_flags": _fs_arr([_fs_str("ultra_fast_solve")]),
                            "completed_at": _fs_str("2026-12-28T10:10:00+00:00"),
                        },
                    },
                ]
            }
        return 404, {}

    # 1. Per-game summary
    rows = mod.export_grades(
        project_id="host-proj-1",
        packs_dirs=[tmp_path],
        token="fake-tok",
        http_json=fake_http,
    )
    by_email = {r["trainer_email"]: r for r in rows}
    alice = by_email["alice@example.edu"]
    assert alice["caught_count"] == 2
    assert alice["total_tasks"] == 2
    assert alice["completion_pct"] == 100.0
    assert alice["xp_earned"] == 40
    assert alice["player_level"] == 3  # 1 + 40 // 20
    assert alice["trainer_rank"] == "Cloud Champion"
    assert alice["first_try_aces"] == 1
    assert alice["avg_solve_sec"] == 40.0
    assert alice["historical_projects"] == "alice-lab-00;alice-lab-01"

    bob = by_email["=evil@example.edu"]
    assert bob["caught_count"] == 1
    assert bob["xp_earned"] == 10
    assert bob["player_level"] == 1
    assert bob["hints_used"] == 1
    assert bob["anomaly_count"] == 1
    assert "01_alpha:ultra_fast_solve" in bob["anomaly_flags"]

    carol = by_email["carol@example.edu"]
    assert carol["caught_count"] == 0
    assert carol["trainer_rank"] == "Rookie"

    # CSV formula injection neutralization
    csv_text = mod.format_rows(rows, fmt="csv")
    parsed_csv = list(csv.DictReader(io.StringIO(csv_text)))
    bob_csv = next(r for r in parsed_csv if r["user_id"] == "u2")
    assert bob_csv["trainer_email"] == "'=evil@example.edu"

    # Markdown output renders cleanly
    md_text = mod.format_rows(rows, fmt="markdown")
    assert "| trainer_email |" in md_text
    assert "alice@example.edu" in md_text

    # 2. Detailed per-task mode
    detailed = mod.export_grades(
        project_id="host-proj-1",
        detailed=True,
        packs_dirs=[tmp_path],
        token="fake-tok",
        http_json=fake_http,
    )
    assert len(detailed) == 3
    assert detailed[0]["difficulty"] == "beginner"

    # 3. Overall cross-game mode with active_only=True omits carol
    overall_rows = mod.export_grades(
        project_id="host-proj-1",
        overall=True,
        include_empty=False,
        packs_dirs=[tmp_path],
        token="fake-tok",
        http_json=fake_http,
    )
    assert [r["user_id"] for r in overall_rows] == ["u1", "u2"]
    assert all(r["game"] == "ALL" for r in overall_rows)


def test_list_identity_users_falls_back_gracefully_on_403() -> None:
    users = mod.list_identity_users(
        project_id="host-proj-1",
        token="fake-tok",
        http_json=lambda *a, **k: (403, {"error": "forbidden"}),
    )
    assert users == {}


def test_export_grades_trials_mode_tracks_pass_and_fail() -> None:
    def fake_http(url: str, *, token: str, project_id: str, method: str = "GET", payload=None):
        if "accounts:batchGet" in url:
            return 200, {"users": [{"localId": "u1", "email": "alice@example.edu"}]}
        if "/documents/accounts?" in url:
            return 200, {
                "documents": [
                    {
                        "name": ".../accounts/u1",
                        "fields": {"user_id": _fs_str("u1"), "project_id": _fs_str("alice-lab-01")},
                    }
                ]
            }
        if "/documents/trial_logs?" in url:
            return 200, {
                "documents": [
                    {
                        "name": ".../trial_logs/t1",
                        "fields": {
                            "user_id": _fs_str("u1"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("01_alpha"),
                            "session_id": _fs_str("sess-1"),
                            "trial_number": _fs_int(1),
                            "outcome": _fs_str("failed"),
                            "passed": _fs_bool(False),
                            "phase": _fs_str("check"),
                            "mark_awarded": _fs_int(0),
                            "full_marks": _fs_int(20),
                            "hint_used": _fs_bool(False),
                            "error_summary": _fs_str("Bucket not found"),
                            "recorded_at": _fs_str("2026-12-29T01:00:00+00:00"),
                        },
                    },
                    {
                        "name": ".../trial_logs/t2",
                        "fields": {
                            "user_id": _fs_str("u1"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("01_alpha"),
                            "session_id": _fs_str("sess-1"),
                            "trial_number": _fs_int(2),
                            "outcome": _fs_str("passed"),
                            "passed": _fs_bool(True),
                            "phase": _fs_str("check"),
                            "mark_awarded": _fs_int(20),
                            "full_marks": _fs_int(20),
                            "hint_used": _fs_bool(False),
                            "error_summary": _fs_str(""),
                            "recorded_at": _fs_str("2026-12-29T01:02:00+00:00"),
                        },
                    },
                ]
            }
        return 404, {}

    all_rows = mod.export_grades(
        project_id="host-proj-1",
        trials=True,
        token="fake-tok",
        http_json=fake_http,
    )
    assert len(all_rows) == 2
    assert [r["outcome"] for r in all_rows] == ["passed", "failed"]

    failed_rows = mod.export_grades(
        project_id="host-proj-1",
        trials=True,
        outcome="failed",
        token="fake-tok",
        http_json=fake_http,
    )
    assert len(failed_rows) == 1
    assert failed_rows[0]["error_summary"] == "Bucket not found"
    csv_out = mod.format_rows(all_rows, fmt="csv", trials=True)
    assert "trial_number,outcome,passed" in csv_out


def test_export_grades_time_ranking_and_xlsx_workbook(tmp_path: Path) -> None:
    import xml.etree.ElementTree as ET
    import zipfile

    for tid in ("01_alpha",):
        tdir = tmp_path / "game01" / tid
        tdir.mkdir(parents=True)
        (tdir / "metadata.json").write_text(
            json.dumps({"difficulty": "beginner", "full_marks": 20}),
            encoding="utf-8",
        )

    def fake_http(url: str, *, token: str, project_id: str, method: str = "GET", payload=None):
        if "accounts:batchGet" in url:
            return 200, {
                "users": [
                    {"localId": "u1", "email": "alice@example.edu"},
                    {"localId": "u2", "email": "=bob@example.edu"},
                ]
            }
        if "/documents/accounts?" in url:
            return 200, {"documents": []}
        if "/documents/project_history?" in url:
            return 200, {"documents": []}
        if "/documents/hints_used?" in url:
            return 200, {"documents": []}
        if "/documents/trial_logs?" in url:
            return 200, {"documents": []}
        if "/documents/marks?" in url:
            return 200, {
                "documents": [
                    {
                        "name": ".../marks/u1__game01__01_alpha",
                        "fields": {
                            "user_id": _fs_str("u1"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("01_alpha"),
                            "passed": _fs_bool(True),
                            "mark": _fs_int(20),
                            "full_marks": _fs_int(20),
                            "hint_used": _fs_bool(False),
                            "trials_used": _fs_int(1),
                            "completed_at": _fs_str("2026-12-28T09:00:00+00:00"),
                        },
                    },
                    {
                        "name": ".../marks/u2__game01__01_alpha",
                        "fields": {
                            "user_id": _fs_str("u2"),
                            "game": _fs_str("game01"),
                            "task_id": _fs_str("01_alpha"),
                            "passed": _fs_bool(True),
                            "mark": _fs_int(20),
                            "full_marks": _fs_int(20),
                            "hint_used": _fs_bool(False),
                            "trials_used": _fs_int(1),
                            "completed_at": _fs_str("2026-12-28T09:10:00+00:00"),
                        },
                    },
                ]
            }
        return 404, {}

    rows = mod.export_grades(
        project_id="host-proj-1",
        game="game01",
        time_bonus_weight=0.25,
        packs_dirs=[tmp_path],
        token="fake-tok",
        http_json=fake_http,
    )
    assert [r["user_id"] for r in rows] == ["u1", "u2"]
    assert rows[0]["game_rank"] == 1
    assert rows[0]["time_bonus_marks"] == 5.0
    assert rows[0]["final_ranked_score"] == 25.0
    assert rows[1]["game_rank"] == 2
    assert rows[1]["time_bonus_marks"] == 0.0
    assert rows[1]["final_ranked_score"] == 20.0

    xlsx_bytes, count = mod.export_grades_xlsx(
        project_id="host-proj-1",
        game="game01",
        time_bonus_weight=0.25,
        packs_dirs=[tmp_path],
        token="fake-tok",
        http_json=fake_http,
    )
    assert count == 2
    with zipfile.ZipFile(io.BytesIO(xlsx_bytes)) as zf:
        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        sheet_names = [el.attrib["name"] for el in wb_root.iter() if el.tag.endswith("sheet")]
        assert sheet_names == ["Final Grades", "Per-Task Marks", "All Trials & Forensics"]
        s1 = zf.read("xl/worksheets/sheet1.xml").decode("utf-8")
        assert "'=bob@example.edu" in s1
        assert "<v>25.0</v>" in s1


