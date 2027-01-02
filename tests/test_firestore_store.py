"""Unit tests for FirestoreStore using a lightweight in-memory Firestore client mock.

Covers transaction locking, project_history anti-reuse, trial_logs ordering,
platform_config/settings persistence, hints/marks helpers, and O(1) active session lookup
without needing a live GCP project.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
from typing import Any

import pytest

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from src.platform_api.store import (
    FirestoreStore,
    ProjectAlreadyClaimedError,
    SessionLockBusyError,
)


class _FakeSnap:
    def __init__(self, doc_id: str, data: dict[str, Any] | None, ref: _FakeDocRef) -> None:
        self.id = doc_id
        self._data = dict(data) if data is not None else None
        self.exists = data is not None
        self.reference = ref

    def to_dict(self) -> dict[str, Any] | None:
        return dict(self._data) if self._data is not None else None


class _FakeDocRef:
    def __init__(self, col: _FakeCollection, doc_id: str) -> None:
        self._col = col
        self.id = doc_id

    def get(self, transaction: Any | None = None) -> _FakeSnap:
        del transaction
        return _FakeSnap(self.id, self._col._docs.get(self.id), self)

    def set(self, data: dict[str, Any], merge: bool = False) -> None:
        if merge and self.id in self._col._docs:
            merged = dict(self._col._docs[self.id])
            for k, v in data.items():
                if isinstance(v, _ArrayUnionSentinel):
                    cur = list(merged.get(k) or [])
                    cur.extend(v.values)
                    merged[k] = cur
                else:
                    merged[k] = v
            self._col._docs[self.id] = merged
        else:
            cleaned = {
                k: (list(v.values) if isinstance(v, _ArrayUnionSentinel) else v)
                for k, v in data.items()
            }
            self._col._docs[self.id] = cleaned

    def update(self, data: dict[str, Any]) -> None:
        if self.id not in self._col._docs:
            raise KeyError(f"Document {self.id} does not exist")
        self.set(data, merge=True)

    def delete(self) -> None:
        self._col._docs.pop(self.id, None)


class _FakeQuery:
    def __init__(self, col: _FakeCollection, field: str, op: str, value: Any) -> None:
        self._col = col
        self._field = field
        self._op = op
        self._value = value
        self._limit: int | None = None

    def limit(self, n: int) -> "_FakeQuery":
        self._limit = int(n)
        return self

    def stream(self) -> list[_FakeSnap]:
        out: list[_FakeSnap] = []
        for doc_id, data in list(self._col._docs.items()):
            if self._op == "==" and data.get(self._field) == self._value:
                out.append(_FakeSnap(doc_id, data, _FakeDocRef(self._col, doc_id)))
                if self._limit is not None and len(out) >= self._limit:
                    break
        return out


class _FakeCollection:
    def __init__(self) -> None:
        self._docs: dict[str, dict[str, Any]] = {}

    def document(self, doc_id: str) -> _FakeDocRef:
        return _FakeDocRef(self, doc_id)

    def where(self, field: str, op: str, value: Any) -> _FakeQuery:
        return _FakeQuery(self, field, op, value)

    def stream(self) -> list[_FakeSnap]:
        return [
            _FakeSnap(doc_id, data, _FakeDocRef(self, doc_id))
            for doc_id, data in list(self._docs.items())
        ]


class _FakeTransaction:
    def set(self, doc_ref: _FakeDocRef, data: dict[str, Any], merge: bool = False) -> None:
        doc_ref.set(data, merge=merge)

    def delete(self, doc_ref: _FakeDocRef) -> None:
        doc_ref.delete()


class _FakeDB:
    def __init__(self) -> None:
        self._cols: dict[str, _FakeCollection] = {}

    def collection(self, name: str) -> _FakeCollection:
        return self._cols.setdefault(name, _FakeCollection())

    def transaction(self) -> _FakeTransaction:
        return _FakeTransaction()


class _ArrayUnionSentinel:
    def __init__(self, values: list[Any]) -> None:
        self.values = values


class _FakeFirestoreModule:
    ArrayUnion = _ArrayUnionSentinel

    @staticmethod
    def transactional(fn: Any) -> Any:
        def _wrapper(txn: Any, *args: Any, **kwargs: Any) -> Any:
            return fn(txn, *args, **kwargs)

        return _wrapper


def _make_store(monkeypatch: pytest.MonkeyPatch) -> FirestoreStore:
    import google.cloud.firestore as real_fs

    monkeypatch.setattr(real_fs, "transactional", _FakeFirestoreModule.transactional)
    monkeypatch.setattr(real_fs, "ArrayUnion", _FakeFirestoreModule.ArrayUnion)
    store = FirestoreStore.__new__(FirestoreStore)
    store.db = _FakeDB()
    return store


def test_firestore_store_trial_logs_save_and_sorted_listing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = _make_store(monkeypatch)
    store.save_trial_log(
        {
            "user_id": "u1",
            "game": "game01",
            "task_id": "t1",
            "session_id": "s1",
            "trial_number": 1,
            "outcome": "failed",
            "passed": False,
            "recorded_at": "2026-12-29T01:00:00+00:00",
        }
    )
    store.save_trial_log(
        {
            "user_id": "u2",
            "game": "game01",
            "task_id": "t1",
            "session_id": "s2",
            "trial_number": 1,
            "outcome": "passed",
            "passed": True,
            "recorded_at": "2026-12-29T01:05:00+00:00",
        }
    )
    all_logs = store.list_all_trial_logs()
    assert [r["user_id"] for r in all_logs] == ["u2", "u1"]
    u1_logs = store.list_user_trial_logs("u1")
    assert len(u1_logs) == 1
    assert u1_logs[0]["outcome"] == "failed"


def test_firestore_store_active_lock_and_o1_active_sessions(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = _make_store(monkeypatch)

    store.save_session("s1", {"user_id": "u1", "status": "ready", "callback_url": "https://cb"})
    rec = store.claim_active_session_lock("u1", "s1", "task_a")
    assert rec["session_id"] == "s1"

    # Competing session blocked while lock is fresh
    with pytest.raises(SessionLockBusyError):
        store.claim_active_session_lock("u1", "s2", "task_b")

    # O(1) lookup returns active session
    active = store.list_active_sessions("u1")
    assert [s["session_id"] for s in active] == ["s1"]

    # Wrong session_id cannot release another session's lock
    assert store.release_active_session_lock("u1", "s-other") is False
    assert store.release_active_session_lock("u1", "s1") is True
    assert store.get_active_session_lock("u1") is None

    # Stale session auto-releases lock
    stale_ts = (datetime.now(timezone.utc) - timedelta(hours=3)).isoformat()
    store.db.collection("sessions").document("s-stale").set(
        {"session_id": "s-stale", "user_id": "u1", "status": "ready", "updated_at": stale_ts}
    )
    store.claim_active_session_lock("u1", "s-stale", "task_c")
    assert store.list_active_sessions("u1") == []
    assert store.get_active_session_lock("u1") is None


def test_firestore_store_project_history_and_atomic_submit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = _make_store(monkeypatch)

    h1 = store.claim_project_history("proj-101", "u1", region="us-central1", active=True)
    assert h1["bind_count"] == 1
    with pytest.raises(ProjectAlreadyClaimedError):
        store.claim_project_history("proj-101", "u2", region="us-central1", active=True)

    # Same user re-binding increments bind_count
    h2 = store.claim_project_history("proj-101", "u1", region="us-central1", active=True)
    assert h2["bind_count"] == 2
    assert len(store.list_user_project_history("u1")) == 1

    # Atomic submit claim
    store.save_session(
        "s-sub",
        {"user_id": "u1", "status": "ready", "callback_url": "https://cb/1"},
    )
    claimed, cb_url = store.claim_session_for_submit("s-sub", "u1")
    assert claimed["status"] == "checking"
    assert cb_url == "https://cb/1"
    # Second submit while checking raises ValueError
    with pytest.raises(ValueError):
        store.claim_session_for_submit("s-sub", "u1")
    # Wrong owner raises KeyError
    with pytest.raises(KeyError):
        store.claim_session_for_submit("s-sub", "u2")


def test_firestore_store_settings_hints_marks_and_timeline(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = _make_store(monkeypatch)

    assert store.get_platform_settings() == {}
    saved = store.save_platform_settings({"exam_mode": True, "submissions_paused": False})
    assert saved["exam_mode"] is True
    assert store.get_platform_settings()["exam_mode"] is True

    store.mark_hint_used("u1", "game01", "t1")
    store.mark_hint_used("u1", "game02", "t2")
    assert store.list_hints_used("u1", "game01") == {"t1"}
    assert store.is_hint_used("u1", "game01", "t1") is True

    store.save_mark("u1", "game01", "t1", {"passed": True, "mark": 20})
    store.save_mark("u1", "game02", "t2", {"passed": True, "mark": 40})
    assert store.reset_marks("u1", game="game01") == 1
    assert [m["game"] for m in store.list_marks("u1")] == ["game02"]

    store.save_session("s-tl", {"user_id": "u1", "status": "setting_up", "timeline": []})
    updated = store.update_session("s-tl", {"status": "ready"}, timeline_event={"step": "ready"})
    assert updated is not None
    assert updated["status"] == "ready"
    assert updated["timeline"] == [{"step": "ready"}]


def test_campus_initialization_does_not_overwrite_a_concurrent_pause(monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient
    from src.platform_api.app import create_app

    store = _make_store(monkeypatch)
    monkeypatch.setenv("MULTIPLAYER_ENABLED", "true")
    monkeypatch.setenv("EXAM_MODE", "false")
    client = TestClient(create_app(store=store))
    get_settings = store.get_platform_settings
    store.save_platform_settings({"submissions_paused": True})

    def pause_after_first_read():
        snapshot = get_settings()
        store.save_platform_settings({"multiplayer_mode": "closed"})
        return snapshot

    with monkeypatch.context() as patch:
        patch.setattr(store, "get_platform_settings", pause_after_first_read)
        assert client.get("/api/multiplayer/status").json() == {"open": False, "ends_at": 0}
    saved = get_settings()
    assert saved["multiplayer_mode"] == "closed" and "multiplayer_session_key" not in saved
    store.save_platform_settings({"multiplayer_mode": "always"})
    opened = client.get("/api/multiplayer/status")
    assert opened.json()["open"] is True and get_settings()["submissions_paused"] is True
    assert client.get("/api/multiplayer/status").headers["etag"] == opened.headers["etag"]

    audit = store.append_admin_audit({"actor_email": "t@school.edu", "action": "update_config"})
    assert store.list_admin_audit()[0]["id"] == audit["id"]


def test_firestore_store_remaining_account_discovery_and_admin_list_helpers(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = _make_store(monkeypatch)

    # Accounts CRUD & find_account_owner_by_project (both fallback & project_history hit)
    assert store.get_account("u1") is None
    assert store.find_account_owner_by_project("proj-x") is None
    store.save_account("u1", {"project_id": "proj-x", "region": "us-central1"})
    assert store.get_account("u1")["project_id"] == "proj-x"

    assert store.find_account_owner_by_project("proj-x") == "u1"
    store.claim_project_history("proj-x", "u1", region="us-central1", active=True)
    assert store.find_account_owner_by_project("proj-x") == "u1"

    # Admin bulk listings
    store.save_trainer_profile("u1", {"email": "a@school.edu"})
    store.save_mark("u1", "game01", "t1", {"passed": True, "mark": 20})
    store.mark_hint_used("u1", "game01", "t1")
    store.claim_active_session_lock("u1", "s-1", "t1")
    store.save_session("s-1", {"user_id": "u1", "status": "ready", "started_at": "2026-12-29T01:00:00+00:00"})
    store.save_session("s-2", {"user_id": "u1", "status": "caught", "started_at": "2026-12-29T02:00:00+00:00"})

    assert len(store.list_trainer_profiles()) == 1
    assert len(store.list_all_accounts()) == 1
    assert len(store.list_all_marks()) == 1
    assert len(store.list_all_hints_used()) == 1
    assert len(store.list_all_project_history()) == 1
    assert len(store.list_all_active_locks()) == 1
    assert [s["session_id"] for s in store.list_user_sessions("u1", limit=1)] == ["s-2"]
    assert store.count_active_sessions("u1") == 1

    # Discovered, rate limits, mark lookup, and append_session_timeline
    store.mark_discovered("u1", "game01", "t1")
    store.mark_discovered("u1", "game02", "t2")
    assert store.is_discovered("u1", "game01", "t1") is True
    assert store.list_discovered("u1", "game01") == {"t1"}
    assert store.get_mark("u1", "game01", "t1")["mark"] == 20
    assert store.get_rate_limit_state("u1") == {}
    store.save_rate_limit_state("u1", {"start_timestamps": [1.0]})
    assert store.get_rate_limit_state("u1")["start_timestamps"] == [1.0]
    assert store.append_session_timeline("s-1", {"step": "check"}) == {"session_id": "s-1"}
    assert store.append_session_timeline("missing", {"step": "check"}) is None


def test_firestore_trainer_appearance_merges_once_and_survives_profile_sync(monkeypatch) -> None:
    store = _make_store(monkeypatch)
    store.save_trainer_profile("u1", {"email": "one@example.test", "legacy": True})
    custom = "indigo.aabbcc.891fee.2.2.1"
    assert store.choose_trainer_avatar("u1", custom) == custom
    first = store.get_trainer_profile("u1")
    assert first["email"] == "one@example.test" and first["legacy"] is True
    assert store.choose_trainer_avatar("u1", custom) == custom
    assert store.choose_trainer_avatar("u1", "rose") == custom
    assert store.get_trainer_profile("u1") == first
    store.save_trainer_profile("u1", {"email": "two@example.test"})
    assert store.get_trainer_profile("u1")["trainer_avatar"] == custom
    assert store.choose_trainer_avatar("u2", "rose") == "rose"
    assert store.get_trainer_profile("u2")["trainer_avatar"] == "rose"

