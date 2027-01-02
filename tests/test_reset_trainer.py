"""Unit tests for scripts/reset_trainer.py."""
from __future__ import annotations

from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import reset_trainer


def test_reset_trainer_wipes_firestore_and_preserves_auth(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[tuple[str, str]] = []

    def fake_http_json(url: str, *, token: str, project_id: str, method: str = "GET", payload=None):
        calls.append((method, url))
        if url.endswith("/accounts:lookup"):
            return 200, {"users": [{"localId": "uid-tester-001", "email": "demo-trainer@student.invalid"}]}
        if method == "GET" and url.endswith("/documents/accounts/uid-tester-001"):
            return 200, {"name": "projects/proj-1/databases/(default)/documents/accounts/uid-tester-001"}
        if method == "GET" and url.endswith("/documents/trainer_profiles/uid-tester-001"):
            return 404, {}
        if url.endswith(":runQuery"):
            col = payload["structuredQuery"]["from"][0]["collectionId"]
            if col == "discovered":
                return 200, [
                    {
                        "document": {
                            "name": "projects/proj-1/databases/(default)/documents/discovered/uid-tester-001__sample__01"
                        }
                    }
                ]
            return 200, [{"readTime": "2026-12-28T00:00:00Z"}]
        if method == "DELETE":
            return 200, {}
        raise AssertionError(f"Unexpected call: {method} {url}")

    monkeypatch.setattr(reset_trainer, "_http_json", fake_http_json)

    res = reset_trainer.reset_trainer(
        project_id="proj-1",
        email="demo-trainer@student.invalid",
        token="fake-token",
    )

    assert res["uid"] == "uid-tester-001"
    assert res["deleted"] == {
        "accounts": 1,
        "marks": 0,
        "sessions": 0,
        "hints_used": 0,
        "discovered": 1,
        "project_history": 0,
    }
    assert res["auth_deleted"] is False
    delete_urls = [u for m, u in calls if m == "DELETE"]
    assert len(delete_urls) == 2
    assert any(u.endswith("/accounts/uid-tester-001") for u in delete_urls)
    assert any(u.endswith("/discovered/uid-tester-001__sample__01") for u in delete_urls)
    assert not any(u.endswith("/accounts:delete") for _, u in calls)


def test_reset_trainer_dry_run_makes_no_deletes(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[tuple[str, str]] = []

    def fake_http_json(url: str, *, token: str, project_id: str, method: str = "GET", payload=None):
        calls.append((method, url))
        if method == "GET" and url.endswith("/documents/accounts/uid-1"):
            return 200, {"name": "projects/proj-1/databases/(default)/documents/accounts/uid-1"}
        if method == "GET" and url.endswith("/documents/trainer_profiles/uid-1"):
            return 404, {}
        if url.endswith(":runQuery"):
            return 200, []
        raise AssertionError(f"Unexpected call during dry-run: {method} {url}")

    monkeypatch.setattr(reset_trainer, "_http_json", fake_http_json)

    res = reset_trainer.reset_trainer(
        project_id="proj-1",
        uid="uid-1",
        dry_run=True,
        token="fake-token",
    )

    assert res["deleted"]["accounts"] == 1
    assert not any(m == "DELETE" for m, _ in calls)
