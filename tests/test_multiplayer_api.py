"""Unit tests for strictly 2-state (Open / Close) campus multiplayer API."""
from __future__ import annotations

from pathlib import Path
import sys
import time

from fastapi.testclient import TestClient
from google.oauth2 import id_token
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.platform_api.app import create_app
from src.platform_api.routes.multiplayer import MAX_WINDOW_MINUTES, campus_mode, window_from_settings
from src.platform_api.store import MemoryStore


ADMIN = {"Authorization": "Bearer instructor"}


@pytest.fixture
def client_and_store(monkeypatch, tmp_path):
    monkeypatch.setenv("AUTH_MODE", "firebase")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "campus-fixture")
    monkeypatch.setenv("EXAM_MODE", "false")
    monkeypatch.setenv("ADMIN_UIDS", "instructor")
    monkeypatch.setenv("MULTIPLAYER_ENABLED", "true")
    (tmp_path / "game01").mkdir()
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(tmp_path))

    def verify(token, request, audience):
        if token == "instructor":
            return {"sub": "instructor", "email": "instructor@example.test", "email_verified": True}
        raise ValueError("Invalid token")

    monkeypatch.setattr(id_token, "verify_firebase_token", verify)
    store = MemoryStore()
    return TestClient(create_app(store=store)), store


def test_campus_mode_and_window_from_settings_are_strictly_two_state():
    assert campus_mode({}) == "always"
    assert campus_mode({"multiplayer_mode": "always"}) == "always"
    assert campus_mode({"multiplayer_mode": "scheduled"}) == "always"
    assert campus_mode({"multiplayer_mode": "closed"}) == "closed"

    now = 1_700_000_000
    closed_win = window_from_settings({"multiplayer_mode": "closed"}, now=now)
    assert closed_win == {"open": False, "ends_at": 0, "session_key": "", "mode": "closed"}

    exam_win = window_from_settings({"multiplayer_mode": "always", "exam_mode": True}, now=now)
    assert exam_win == {"open": False, "ends_at": 0, "session_key": "", "mode": "closed"}

    open_win = window_from_settings({"multiplayer_mode": "always"}, now=now)
    assert open_win["open"] is True
    assert open_win["mode"] == "always"
    assert open_win["ends_at"] == now + 60 * MAX_WINDOW_MINUTES
    assert len(open_win["session_key"]) == 32


def test_admin_open_resume_and_close_routes(client_and_store):
    client, store = client_and_store

    # Default is open ("always")
    st0 = client.get("/api/admin/multiplayer/status", headers=ADMIN).json()
    assert st0["open"] is True
    assert st0["mode"] == "always"
    assert st0["ends_at"] > int(time.time())

    # Close sets closed mode, ends_at=0, session_key=""
    closed = client.post("/api/admin/multiplayer/close", headers=ADMIN).json()
    assert closed == {"open": False, "ends_at": 0}
    st_closed = client.get("/api/admin/multiplayer/status", headers=ADMIN).json()
    assert st_closed == {"open": False, "ends_at": 0, "mode": "closed"}
    settings = store.get_platform_settings()
    assert settings["multiplayer_mode"] == "closed"
    assert settings["multiplayer_ends_at"] == 0
    assert settings["multiplayer_session_key"] == ""

    # Open without body sets "always" mode for 180 minutes
    before = int(time.time())
    opened = client.post("/api/admin/multiplayer/open", headers=ADMIN).json()
    assert opened["open"] is True
    assert before + 60 * MAX_WINDOW_MINUTES <= opened["ends_at"] <= int(time.time()) + 60 * MAX_WINDOW_MINUTES
    st_open = client.get("/api/admin/multiplayer/status", headers=ADMIN).json()
    assert st_open["open"] is True
    assert st_open["mode"] == "always"

    # Close then resume also sets "always" mode
    client.post("/api/admin/multiplayer/close", headers=ADMIN).raise_for_status()
    resumed = client.post("/api/admin/multiplayer/resume", headers=ADMIN).json()
    assert resumed["open"] is True
    assert client.get("/api/admin/multiplayer/status", headers=ADMIN).json()["mode"] == "always"
