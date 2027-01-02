"""Trainer, session, CloudDex, and marks persistence (InMemory for tests, Firestore for Cloud Run)."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
import os
from threading import RLock
from typing import Any, Callable

from src.common import DEFAULT_REGION
from src.multiplayer.avatars import TrainerAvatar, saved_trainer_avatar


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class ProjectAlreadyClaimedError(ValueError):
    """Raised when a GCP project ID is already claimed in project_history by another trainer."""

    def __init__(self, project_id: str, owner_user_id: str) -> None:
        self.project_id = project_id
        self.owner_user_id = owner_user_id
        super().__init__(
            f"GCP project '{project_id}' was previously bound by another trainer and cannot be reused."
        )


class SessionLockBusyError(ValueError):
    """Raised when a trainer already has an active mission lock."""

    def __init__(self, existing_session_id: str, existing_task_id: str) -> None:
        self.existing_session_id = existing_session_id
        self.existing_task_id = existing_task_id
        super().__init__(
            f"Finish or Skip your active mission ({existing_task_id}) before starting another."
        )


@dataclass
class MemoryStore:
    """In-memory store mirroring Firestore collections for fast local/pytest API testing."""

    accounts: dict[str, dict[str, Any]] = field(default_factory=dict)
    project_history: dict[str, dict[str, Any]] = field(default_factory=dict)
    sessions: dict[str, dict[str, Any]] = field(default_factory=dict)
    active_locks: dict[str, dict[str, Any]] = field(default_factory=dict)
    rate_limits: dict[str, dict[str, Any]] = field(default_factory=dict)
    marks: dict[str, dict[str, Any]] = field(default_factory=dict)
    hints: set[str] = field(default_factory=set)
    discovered: set[str] = field(default_factory=set)
    platform_settings: dict[str, Any] = field(default_factory=dict)
    _settings_lock: RLock = field(default_factory=RLock, init=False, repr=False, compare=False)
    trainer_profiles: dict[str, dict[str, Any]] = field(default_factory=dict)
    _profile_lock: RLock = field(default_factory=RLock, init=False, repr=False, compare=False)
    admin_audit_logs: list[dict[str, Any]] = field(default_factory=list)
    trial_logs: list[dict[str, Any]] = field(default_factory=list)
    quiz_completions: dict[str, dict[str, Any]] = field(default_factory=dict)
    concept_completions: dict[str, dict[str, Any]] = field(default_factory=dict)
    arcade_completions: dict[str, dict[str, Any]] = field(default_factory=dict)
    arcade_runs: dict[str, dict[str, Any]] = field(default_factory=dict)
    arcade_used_nonces: set[str] = field(default_factory=set)
    voice_hashes: dict[str, dict[str, Any]] = field(default_factory=dict)
    gemini_usage: list[dict[str, Any]] = field(default_factory=list)
    gemini_pricing_cache: dict[str, Any] = field(default_factory=dict)

    def save_account(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "user_id": user_id, "updated_at": _utc_now()}
        self.accounts[user_id] = payload
        return payload

    def get_account(self, user_id: str) -> dict[str, Any] | None:
        return self.accounts.get(user_id)

    def find_account_owner_by_project(self, project_id: str) -> str | None:
        for uid, acct in self.accounts.items():
            if acct.get("project_id") == project_id:
                return uid
        hist = self.project_history.get(project_id)
        if hist and hist.get("owner_user_id"):
            return str(hist["owner_user_id"])
        return None

    def get_project_history(self, project_id: str) -> dict[str, Any] | None:
        rec = self.project_history.get(project_id)
        return dict(rec) if rec is not None else None

    def list_user_project_history(self, user_id: str) -> list[dict[str, Any]]:
        rows = [
            dict(rec)
            for rec in self.project_history.values()
            if rec.get("owner_user_id") == user_id
        ]
        rows.sort(key=lambda r: str(r.get("first_bound_at") or ""))
        return rows

    def claim_project_history(
        self,
        project_id: str,
        user_id: str,
        *,
        region: str = DEFAULT_REGION,
        active: bool = True,
    ) -> dict[str, Any]:
        now = _utc_now()
        existing = self.project_history.get(project_id)
        if existing and existing.get("owner_user_id") and existing["owner_user_id"] != user_id:
            raise ProjectAlreadyClaimedError(project_id, str(existing["owner_user_id"]))
        first_bound = (existing or {}).get("first_bound_at") or now
        bind_count = int((existing or {}).get("bind_count") or 0) + (1 if active else 0)
        record = {
            "project_id": project_id,
            "owner_user_id": user_id,
            "region": region,
            "first_bound_at": first_bound,
            "last_bound_at": now if active else (existing or {}).get("last_bound_at") or first_bound,
            "bind_count": max(1, bind_count),
            "active": active,
            "updated_at": now,
        }
        self.project_history[project_id] = record
        return dict(record)

    def save_session(self, session_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "session_id": session_id, "updated_at": _utc_now()}
        self.sessions[session_id] = payload
        return payload

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        return self.sessions.get(session_id)

    def update_session(
        self,
        session_id: str,
        patch: dict[str, Any],
        *,
        timeline_event: dict[str, Any] | None = None,
    ) -> dict[str, Any] | None:
        existing = self.sessions.get(session_id)
        if existing is None:
            return None
        payload = {**existing, **patch, "session_id": session_id, "updated_at": _utc_now()}
        if timeline_event is not None:
            timeline = list(payload.get("timeline") or [])
            timeline.append(dict(timeline_event))
            payload["timeline"] = timeline
        self.sessions[session_id] = payload
        return payload

    def append_session_timeline(self, session_id: str, event: dict[str, Any]) -> dict[str, Any] | None:
        existing = self.sessions.get(session_id)
        if existing is None:
            return None
        timeline = list(existing.get("timeline") or [])
        timeline.append(dict(event))
        payload = {**existing, "timeline": timeline, "session_id": session_id, "updated_at": _utc_now()}
        self.sessions[session_id] = payload
        return payload

    def claim_session_for_submit(
        self, session_id: str, user_id: str
    ) -> tuple[dict[str, Any], str]:
        existing = self.sessions.get(session_id)
        if existing is None or existing.get("user_id") != user_id:
            raise KeyError("Session not found")
        cb_url = str(existing.get("callback_url") or "").strip()
        if existing.get("status") != "ready" or not cb_url:
            raise ValueError("Session is not ready for submission")
        payload = {
            **existing,
            "status": "checking",
            "session_id": session_id,
            "updated_at": _utc_now(),
        }
        self.sessions[session_id] = payload
        return dict(payload), cb_url

    def list_active_sessions(
        self, user_id: str, *, max_age_seconds: int = 7200
    ) -> list[dict[str, Any]]:
        cutoff = datetime.now(timezone.utc) - timedelta(seconds=max_age_seconds)
        active: list[dict[str, Any]] = []
        for sess in self.sessions.values():
            if sess.get("user_id") != user_id:
                continue
            if sess.get("status") not in {"setting_up", "ready", "checking", "cleaning_up"}:
                continue
            try:
                updated = datetime.fromisoformat(str(sess.get("updated_at", "")))
                if updated >= cutoff:
                    active.append(sess)
            except Exception:
                active.append(sess)
        active.sort(key=lambda s: str(s.get("updated_at") or ""), reverse=True)
        return active

    def count_active_sessions(
        self, user_id: str, *, max_age_seconds: int = 7200
    ) -> int:
        return len(self.list_active_sessions(user_id, max_age_seconds=max_age_seconds))

    def get_active_session_lock(self, user_id: str) -> dict[str, Any] | None:
        rec = self.active_locks.get(user_id)
        return dict(rec) if rec is not None else None

    def claim_active_session_lock(
        self,
        user_id: str,
        session_id: str,
        task_id: str,
        *,
        max_age_seconds: int = 7200,
    ) -> dict[str, Any]:
        now_dt = datetime.now(timezone.utc)
        now = now_dt.isoformat()
        existing = self.active_locks.get(user_id)
        if existing and existing.get("session_id") and existing["session_id"] != session_id:
            expired = False
            try:
                updated = datetime.fromisoformat(
                    str(existing.get("updated_at") or existing.get("claimed_at") or "")
                )
                expired = updated < (now_dt - timedelta(seconds=max_age_seconds))
            except Exception:
                expired = False
            if not expired:
                raise SessionLockBusyError(
                    str(existing["session_id"]), str(existing.get("task_id") or "")
                )
        record = {
            "user_id": user_id,
            "session_id": session_id,
            "task_id": task_id,
            "claimed_at": (
                (existing or {}).get("claimed_at")
                if (existing and existing.get("session_id") == session_id)
                else now
            ),
            "updated_at": now,
        }
        self.active_locks[user_id] = record
        return dict(record)

    def release_active_session_lock(self, user_id: str, session_id: str | None = None) -> bool:
        existing = self.active_locks.get(user_id)
        if existing is None:
            return False
        if session_id is not None and existing.get("session_id") != session_id:
            return False
        del self.active_locks[user_id]
        return True

    def get_rate_limit_state(self, user_id: str) -> dict[str, Any]:
        return dict(self.rate_limits.get(user_id) or {})

    def save_rate_limit_state(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "user_id": user_id, "updated_at": _utc_now()}
        self.rate_limits[user_id] = payload
        return dict(payload)

    def mark_hint_used(self, user_id: str, game: str, task_id: str) -> None:
        """Persist hint usage permanently so Reset/Skip never restores full 100% marks."""
        self.hints.add(f"{user_id}#{game}#{task_id}")

    def is_hint_used(self, user_id: str, game: str, task_id: str) -> bool:
        return f"{user_id}#{game}#{task_id}" in self.hints

    def list_hints_used(self, user_id: str, game: str) -> set[str]:
        prefix = f"{user_id}#{game}#"
        return {entry[len(prefix) :] for entry in self.hints if entry.startswith(prefix)}

    def mark_discovered(self, user_id: str, game: str, task_id: str) -> None:
        self.discovered.add(f"{user_id}#{game}#{task_id}")

    def is_discovered(self, user_id: str, game: str, task_id: str) -> bool:
        return f"{user_id}#{game}#{task_id}" in self.discovered

    def list_discovered(self, user_id: str, game: str) -> set[str]:
        prefix = f"{user_id}#{game}#"
        return {entry[len(prefix) :] for entry in self.discovered if entry.startswith(prefix)}

    def save_mark(self, user_id: str, game: str, task_id: str, data: dict[str, Any]) -> dict[str, Any]:
        key = f"{user_id}#{game}#{task_id}"
        payload = {**data, "user_id": user_id, "game": game, "task_id": task_id, "updated_at": _utc_now()}
        self.marks[key] = payload
        return payload

    def get_mark(self, user_id: str, game: str, task_id: str) -> dict[str, Any] | None:
        return self.marks.get(f"{user_id}#{game}#{task_id}")

    def list_marks(self, user_id: str) -> list[dict[str, Any]]:
        return [v for v in self.marks.values() if v.get("user_id") == user_id]

    def reset_marks(self, user_id: str, *, game: str | None = None, task_id: str | None = None) -> int:
        to_delete = [
            k
            for k, v in self.marks.items()
            if v.get("user_id") == user_id
            and (game is None or v.get("game") == game)
            and (task_id is None or v.get("task_id") == task_id)
        ]
        for k in to_delete:
            del self.marks[k]
        if game is None and task_id is None:
            self.reset_trainer_profile(user_id)
            quiz_keys = [k for k, v in self.quiz_completions.items() if v.get("user_id") == user_id]
            for k in quiz_keys:
                del self.quiz_completions[k]
            concept_keys = [k for k, v in self.concept_completions.items() if v.get("user_id") == user_id]
            for k in concept_keys:
                del self.concept_completions[k]
            arcade_keys = [k for k, v in self.arcade_completions.items() if v.get("user_id") == user_id]
            for k in arcade_keys:
                del self.arcade_completions[k]
        return len(to_delete)

    def get_quiz_completion(self, user_id: str, quiz_id: str, *, epoch: int = 1) -> dict[str, Any] | None:
        safe_epoch = max(1, int(epoch or 1))
        if safe_epoch > 1:
            rec = self.quiz_completions.get(f"{user_id}#e{safe_epoch}#{quiz_id}")
            return dict(rec) if rec is not None else None
        rec = self.quiz_completions.get(f"{user_id}#{quiz_id}") or self.quiz_completions.get(
            f"{user_id}#e1#{quiz_id}"
        )
        return dict(rec) if rec is not None else None

    def save_quiz_completion(
        self, user_id: str, quiz_id: str, data: dict[str, Any], *, epoch: int | None = None
    ) -> dict[str, Any]:
        safe_epoch = max(1, int(epoch if epoch is not None else (data.get("oral_bank_epoch") or 1)))
        key = f"{user_id}#{quiz_id}" if safe_epoch == 1 else f"{user_id}#e{safe_epoch}#{quiz_id}"
        payload = {
            **data,
            "user_id": user_id,
            "quiz_id": quiz_id,
            "oral_bank_epoch": safe_epoch,
            "updated_at": _utc_now(),
        }
        self.quiz_completions[key] = payload
        return dict(payload)

    def list_quiz_completions(self, user_id: str, *, epoch: int | None = None) -> dict[str, dict[str, Any]]:
        safe_epoch = int(epoch) if epoch is not None and int(epoch) > 0 else None
        out: dict[str, dict[str, Any]] = {}
        for v in self.quiz_completions.values():
            if v.get("user_id") != user_id or not v.get("quiz_id"):
                continue
            rec_epoch = max(1, int(v.get("oral_bank_epoch") or 1))
            if safe_epoch is not None and rec_epoch != safe_epoch:
                continue
            qid = str(v["quiz_id"])
            out[qid] = dict(v)
            slot_id = str(v.get("slot_id") or "").strip()
            if slot_id and slot_id not in out:
                out[slot_id] = dict(v)
        return out

    def list_all_quiz_completions(self) -> list[dict[str, Any]]:
        return [dict(v) for v in self.quiz_completions.values()]

    def get_concept_completion(self, user_id: str, concept_id: str) -> dict[str, Any] | None:
        rec = self.concept_completions.get(f"{user_id}#{concept_id}")
        return dict(rec) if rec is not None else None

    def save_concept_completion(
        self, user_id: str, concept_id: str, data: dict[str, Any]
    ) -> dict[str, Any]:
        key = f"{user_id}#{concept_id}"
        payload = {
            **data,
            "user_id": user_id,
            "concept_id": concept_id,
            "updated_at": _utc_now(),
        }
        self.concept_completions[key] = payload
        return dict(payload)

    def list_concept_completions(self, user_id: str) -> dict[str, dict[str, Any]]:
        out: dict[str, dict[str, Any]] = {}
        for v in self.concept_completions.values():
            if v.get("user_id") != user_id or not v.get("concept_id"):
                continue
            out[str(v["concept_id"])] = dict(v)
        return out

    def list_all_concept_completions(self) -> list[dict[str, Any]]:
        return [dict(v) for v in self.concept_completions.values()]

    def get_arcade_completion(self, user_id: str, game_id: str) -> dict[str, Any] | None:
        rec = self.arcade_completions.get(f"{user_id}#{game_id}")
        return dict(rec) if rec is not None else None

    def save_arcade_completion(
        self, user_id: str, game_id: str, data: dict[str, Any]
    ) -> dict[str, Any]:
        key = f"{user_id}#{game_id}"
        payload = {
            **data,
            "user_id": user_id,
            "game_id": game_id,
            "updated_at": _utc_now(),
        }
        self.arcade_completions[key] = payload
        return dict(payload)

    def list_arcade_completions(self, user_id: str) -> dict[str, dict[str, Any]]:
        out: dict[str, dict[str, Any]] = {}
        for v in self.arcade_completions.values():
            if v.get("user_id") != user_id or not v.get("game_id"):
                continue
            out[str(v["game_id"])] = dict(v)
        return out

    def list_all_arcade_completions(self) -> list[dict[str, Any]]:
        return [dict(v) for v in self.arcade_completions.values()]

    def save_arcade_run(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "user_id": user_id, "updated_at": _utc_now()}
        self.arcade_runs[user_id] = payload
        return dict(payload)

    def get_arcade_run(self, user_id: str) -> dict[str, Any] | None:
        rec = self.arcade_runs.get(user_id)
        return dict(rec) if rec is not None else None

    def is_arcade_nonce_used(self, nonce: str) -> bool:
        return str(nonce or "") in self.arcade_used_nonces

    def consume_arcade_nonce(self, user_id: str, nonce: str) -> bool:
        clean = str(nonce or "").strip()
        if not clean or clean in self.arcade_used_nonces:
            return False
        self.arcade_used_nonces.add(clean)
        active = self.arcade_runs.get(user_id)
        if active and active.get("nonce") == clean:
            self.arcade_runs.pop(user_id, None)
        return True

    def get_voice_hash(self, audio_hash: str) -> dict[str, Any] | None:
        rec = self.voice_hashes.get(str(audio_hash or "").strip().lower())
        return dict(rec) if rec is not None else None

    def save_voice_hash(self, audio_hash: str, data: dict[str, Any]) -> dict[str, Any]:
        clean = str(audio_hash or "").strip().lower()
        existing = self.voice_hashes.get(clean) or {}
        now = _utc_now()
        payload = {
            **existing,
            **data,
            "audio_sha256": clean,
            "created_at": existing.get("created_at") or now,
            "updated_at": now,
        }
        self.voice_hashes[clean] = payload
        return dict(payload)

    def reset_trainer_profile(self, user_id: str) -> None:
        with self._profile_lock:
            existing = self.trainer_profiles.get(user_id)
            if existing:
                for field in ("trainer_name", "trainer_name_lower", "trainer_avatar"):
                    existing.pop(field, None)

    # --- Admin / Instructor store helpers ---

    def get_platform_settings(self) -> dict[str, Any]:
        with self._settings_lock:
            return dict(self.platform_settings)

    def save_platform_settings(self, data: dict[str, Any]) -> dict[str, Any]:
        with self._settings_lock:
            self.platform_settings = {**self.platform_settings, **data, "updated_at": _utc_now()}
            return dict(self.platform_settings)

    def update_platform_settings(self, patch_for: Callable[[dict], dict]) -> dict[str, Any]:
        with self._settings_lock:
            current = dict(self.platform_settings)
            patch = patch_for(current)
            return self.save_platform_settings(patch) if patch else current

    def save_trainer_profile(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        with self._profile_lock:
            existing = self.trainer_profiles.get(user_id) or {}
            payload = {**existing, **data, "user_id": user_id, "updated_at": _utc_now()}
            if isinstance(payload.get("trainer_name"), str) and payload["trainer_name"].strip():
                payload["trainer_name_lower"] = payload["trainer_name"].strip().casefold()
            self.trainer_profiles[user_id] = payload
            return dict(payload)

    def list_taken_trainer_names(self, exclude_user_id: str = "") -> set[str]:
        with self._profile_lock:
            taken: set[str] = set()
            for uid, rec in self.trainer_profiles.items():
                if uid == exclude_user_id:
                    continue
                name = str((rec or {}).get("trainer_name") or "").strip()
                if name:
                    taken.add(name.casefold())
            return taken

    def is_trainer_name_taken(self, name: str, exclude_user_id: str = "") -> bool:
        target = str(name or "").strip().casefold()
        if not target:
            return False
        return target in self.list_taken_trainer_names(exclude_user_id=exclude_user_id)

    def choose_trainer_avatar(self, user_id: str, avatar: TrainerAvatar) -> TrainerAvatar:
        with self._profile_lock:
            saved = saved_trainer_avatar(self.trainer_profiles.get(user_id))
            if saved is not None:
                return saved
            self.save_trainer_profile(user_id, {"trainer_avatar": avatar})
            return avatar

    def choose_trainer_name(self, user_id: str, name: str) -> str:
        clean = str(name or "").strip()
        with self._profile_lock:
            existing = self.trainer_profiles.get(user_id) or {}
            saved_name = str(existing.get("trainer_name") or "").strip()
            if saved_name:
                return saved_name
            self.save_trainer_profile(user_id, {"trainer_name": clean})
            return clean

    def get_trainer_profile(self, user_id: str) -> dict[str, Any] | None:
        with self._profile_lock:
            rec = self.trainer_profiles.get(user_id)
            return dict(rec) if rec is not None else None

    def list_trainer_profiles(self) -> list[dict[str, Any]]:
        with self._profile_lock:
            return [dict(v) for v in self.trainer_profiles.values()]

    def list_all_accounts(self) -> list[dict[str, Any]]:
        return [dict(v) for v in self.accounts.values()]

    def list_all_marks(self) -> list[dict[str, Any]]:
        return [dict(v) for v in self.marks.values()]

    def list_all_hints_used(self) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        for entry in self.hints:
            parts = entry.split("#", 2)
            if len(parts) == 3:
                rows.append({"user_id": parts[0], "game": parts[1], "task_id": parts[2]})
        return rows

    def list_all_project_history(self) -> list[dict[str, Any]]:
        return [dict(v) for v in self.project_history.values()]

    def list_all_active_locks(self) -> list[dict[str, Any]]:
        return [dict(v) for v in self.active_locks.values()]

    def list_user_sessions(self, user_id: str, *, limit: int = 10) -> list[dict[str, Any]]:
        rows = [dict(s) for s in self.sessions.values() if s.get("user_id") == user_id]
        rows.sort(
            key=lambda s: str(s.get("started_at") or s.get("updated_at") or ""),
            reverse=True,
        )
        return rows[: max(1, int(limit))]

    def append_admin_audit(self, entry: dict[str, Any]) -> dict[str, Any]:
        record = {
            **entry,
            "id": f"audit-{len(self.admin_audit_logs) + 1}",
            "created_at": _utc_now(),
        }
        self.admin_audit_logs.append(record)
        return dict(record)

    def list_admin_audit(self, *, limit: int = 50) -> list[dict[str, Any]]:
        rows = sorted(
            self.admin_audit_logs,
            key=lambda r: str(r.get("created_at") or ""),
            reverse=True,
        )
        return [dict(r) for r in rows[: max(1, int(limit))]]

    def save_trial_log(self, entry: dict[str, Any]) -> dict[str, Any]:
        record = {
            **entry,
            "trial_id": str(entry.get("trial_id") or f"trial-{len(self.trial_logs) + 1}"),
            "recorded_at": str(entry.get("recorded_at") or _utc_now()),
        }
        self.trial_logs.append(record)
        return dict(record)

    def list_all_trial_logs(self) -> list[dict[str, Any]]:
        rows = sorted(
            self.trial_logs,
            key=lambda r: str(r.get("recorded_at") or ""),
            reverse=True,
        )
        return [dict(r) for r in rows]

    def list_user_trial_logs(self, user_id: str) -> list[dict[str, Any]]:
        rows = [dict(r) for r in self.trial_logs if r.get("user_id") == user_id]
        rows.sort(key=lambda r: str(r.get("recorded_at") or ""), reverse=True)
        return rows

    def record_gemini_usage(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        """Append an immutable per-call Vertex AI Gemini token & USD cost record."""
        record = {
            **data,
            "usage_id": str(data.get("usage_id") or f"gem-{len(self.gemini_usage) + 1}"),
            "user_id": user_id,
            "recorded_at": str(data.get("recorded_at") or _utc_now()),
        }
        self.gemini_usage.append(record)
        return dict(record)

    def list_gemini_usage(self, user_id: str | None = None) -> list[dict[str, Any]]:
        rows = [
            dict(r)
            for r in self.gemini_usage
            if user_id is None or r.get("user_id") == user_id
        ]
        rows.sort(key=lambda r: str(r.get("recorded_at") or ""), reverse=True)
        return rows

    def get_gemini_pricing_cache(self) -> dict[str, Any]:
        return dict(self.gemini_pricing_cache)

    def save_gemini_pricing_cache(self, cache_key: str, entry: dict[str, Any]) -> dict[str, Any]:
        models = dict(self.gemini_pricing_cache.get("models") or {})
        models[cache_key] = dict(entry)
        self.gemini_pricing_cache = {"models": models, "updated_at": _utc_now()}
        return dict(self.gemini_pricing_cache)


class FirestoreStore:
    """Google Cloud Firestore persistence backend for Cloud Run production."""

    def __init__(self, project_id: str | None = None) -> None:
        from google.cloud import firestore

        self.db = firestore.Client(project=project_id or os.getenv("GCP_HOST_PROJECT_ID") or None)

    def save_account(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "user_id": user_id, "updated_at": _utc_now()}
        self.db.collection("accounts").document(user_id).set(payload)
        return payload

    def get_account(self, user_id: str) -> dict[str, Any] | None:
        snap = self.db.collection("accounts").document(user_id).get()
        return snap.to_dict() if snap.exists else None

    def find_account_owner_by_project(self, project_id: str) -> str | None:
        hist = self.get_project_history(project_id)
        if hist and hist.get("owner_user_id"):
            return str(hist["owner_user_id"])
        docs = (
            self.db.collection("accounts")
            .where("project_id", "==", project_id)
            .limit(1)
            .stream()
        )
        for doc in docs:
            return doc.id
        return None

    def get_project_history(self, project_id: str) -> dict[str, Any] | None:
        snap = self.db.collection("project_history").document(project_id).get()
        return snap.to_dict() if snap.exists else None

    def list_user_project_history(self, user_id: str) -> list[dict[str, Any]]:
        docs = (
            self.db.collection("project_history")
            .where("owner_user_id", "==", user_id)
            .stream()
        )
        rows = [d.to_dict() for d in docs if d.exists]
        rows.sort(key=lambda r: str((r or {}).get("first_bound_at") or ""))
        return rows

    def claim_project_history(
        self,
        project_id: str,
        user_id: str,
        *,
        region: str = DEFAULT_REGION,
        active: bool = True,
    ) -> dict[str, Any]:
        from google.cloud import firestore

        doc_ref = self.db.collection("project_history").document(project_id)
        transaction = self.db.transaction()

        @firestore.transactional
        def _txn_claim(txn: Any) -> dict[str, Any]:
            snap = doc_ref.get(transaction=txn)
            existing = snap.to_dict() if snap.exists else None
            if existing and existing.get("owner_user_id") and existing["owner_user_id"] != user_id:
                raise ProjectAlreadyClaimedError(project_id, str(existing["owner_user_id"]))
            now = _utc_now()
            first_bound = (existing or {}).get("first_bound_at") or now
            bind_count = int((existing or {}).get("bind_count") or 0) + (1 if active else 0)
            record = {
                "project_id": project_id,
                "owner_user_id": user_id,
                "region": region,
                "first_bound_at": first_bound,
                "last_bound_at": now if active else (existing or {}).get("last_bound_at") or first_bound,
                "bind_count": max(1, bind_count),
                "active": active,
                "updated_at": now,
            }
            txn.set(doc_ref, record, merge=True)
            return record

        return _txn_claim(transaction)

    def save_session(self, session_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "session_id": session_id, "updated_at": _utc_now()}
        self.db.collection("sessions").document(session_id).set(payload, merge=True)
        return payload

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        snap = self.db.collection("sessions").document(session_id).get()
        return snap.to_dict() if snap.exists else None

    def update_session(
        self,
        session_id: str,
        patch: dict[str, Any],
        *,
        timeline_event: dict[str, Any] | None = None,
    ) -> dict[str, Any] | None:
        from google.cloud import firestore

        doc_ref = self.db.collection("sessions").document(session_id)
        snap = doc_ref.get()
        if not snap.exists:
            return None
        existing = snap.to_dict() or {}
        now = _utc_now()
        write_payload: dict[str, Any] = {**patch, "session_id": session_id, "updated_at": now}
        if timeline_event is not None:
            write_payload["timeline"] = firestore.ArrayUnion([dict(timeline_event)])
        doc_ref.set(write_payload, merge=True)
        merged = {**existing, **patch, "session_id": session_id, "updated_at": now}
        if timeline_event is not None:
            tl = list(existing.get("timeline") or [])
            tl.append(dict(timeline_event))
            merged["timeline"] = tl
        return merged

    def append_session_timeline(self, session_id: str, event: dict[str, Any]) -> dict[str, Any] | None:
        from google.cloud import firestore

        doc_ref = self.db.collection("sessions").document(session_id)
        try:
            doc_ref.update(
                {
                    "timeline": firestore.ArrayUnion([dict(event)]),
                    "updated_at": _utc_now(),
                }
            )
        except Exception:
            return None
        return {"session_id": session_id}

    def claim_session_for_submit(
        self, session_id: str, user_id: str
    ) -> tuple[dict[str, Any], str]:
        from google.cloud import firestore

        doc_ref = self.db.collection("sessions").document(session_id)
        transaction = self.db.transaction()

        @firestore.transactional
        def _txn_claim(txn: Any) -> tuple[dict[str, Any], str]:
            snap = doc_ref.get(transaction=txn)
            if not snap.exists:
                raise KeyError("Session not found")
            existing = snap.to_dict() or {}
            if existing.get("user_id") != user_id:
                raise KeyError("Session not found")
            cb_url = str(existing.get("callback_url") or "").strip()
            if existing.get("status") != "ready" or not cb_url:
                raise ValueError("Session is not ready for submission")
            now = _utc_now()
            txn.set(doc_ref, {"status": "checking", "updated_at": now}, merge=True)
            return {**existing, "status": "checking", "session_id": session_id, "updated_at": now}, cb_url

        return _txn_claim(transaction)

    def list_active_sessions(
        self, user_id: str, *, max_age_seconds: int = 7200
    ) -> list[dict[str, Any]]:
        """O(1) active session lookup via active_locks/{user_id} (avoids scanning full session history)."""
        lock = self.get_active_session_lock(user_id)
        if not lock or not lock.get("session_id"):
            return []
        session_id = str(lock["session_id"])
        sess = self.get_session(session_id)
        if not sess or sess.get("user_id") != user_id:
            self.release_active_session_lock(user_id, session_id)
            return []
        if sess.get("status") not in {"setting_up", "ready", "checking", "cleaning_up"}:
            self.release_active_session_lock(user_id, session_id)
            return []
        cutoff = datetime.now(timezone.utc) - timedelta(seconds=max_age_seconds)
        try:
            updated = datetime.fromisoformat(str(sess.get("updated_at", "")))
            if updated < cutoff:
                self.release_active_session_lock(user_id, session_id)
                return []
        except Exception:
            pass
        return [sess]

    def count_active_sessions(
        self, user_id: str, *, max_age_seconds: int = 7200
    ) -> int:
        return len(self.list_active_sessions(user_id, max_age_seconds=max_age_seconds))

    def get_active_session_lock(self, user_id: str) -> dict[str, Any] | None:
        snap = self.db.collection("active_locks").document(user_id).get()
        return snap.to_dict() if snap.exists else None

    def claim_active_session_lock(
        self,
        user_id: str,
        session_id: str,
        task_id: str,
        *,
        max_age_seconds: int = 7200,
    ) -> dict[str, Any]:
        from google.cloud import firestore

        doc_ref = self.db.collection("active_locks").document(user_id)
        transaction = self.db.transaction()

        @firestore.transactional
        def _txn_lock(txn: Any) -> dict[str, Any]:
            snap = doc_ref.get(transaction=txn)
            existing = snap.to_dict() if snap.exists else None
            now_dt = datetime.now(timezone.utc)
            now = now_dt.isoformat()
            if existing and existing.get("session_id") and existing["session_id"] != session_id:
                expired = False
                try:
                    updated = datetime.fromisoformat(
                        str(existing.get("updated_at") or existing.get("claimed_at") or "")
                    )
                    expired = updated < (now_dt - timedelta(seconds=max_age_seconds))
                except Exception:
                    expired = False
                if not expired:
                    raise SessionLockBusyError(
                        str(existing["session_id"]), str(existing.get("task_id") or "")
                    )
            record = {
                "user_id": user_id,
                "session_id": session_id,
                "task_id": task_id,
                "claimed_at": (
                    (existing or {}).get("claimed_at")
                    if (existing and existing.get("session_id") == session_id)
                    else now
                ),
                "updated_at": now,
            }
            txn.set(doc_ref, record, merge=False)
            return record

        return _txn_lock(transaction)

    def release_active_session_lock(self, user_id: str, session_id: str | None = None) -> bool:
        from google.cloud import firestore

        doc_ref = self.db.collection("active_locks").document(user_id)
        transaction = self.db.transaction()

        @firestore.transactional
        def _txn_release(txn: Any) -> bool:
            snap = doc_ref.get(transaction=txn)
            if not snap.exists:
                return False
            existing = snap.to_dict() or {}
            if session_id is not None and existing.get("session_id") != session_id:
                return False
            txn.delete(doc_ref)
            return True

        return bool(_txn_release(transaction))

    def get_rate_limit_state(self, user_id: str) -> dict[str, Any]:
        snap = self.db.collection("rate_limits").document(user_id).get()
        return snap.to_dict() if snap.exists else {}

    def save_rate_limit_state(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "user_id": user_id, "updated_at": _utc_now()}
        self.db.collection("rate_limits").document(user_id).set(payload, merge=True)
        return payload

    def mark_hint_used(self, user_id: str, game: str, task_id: str) -> None:
        key = f"{user_id}__{game}__{task_id}"
        self.db.collection("hints_used").document(key).set(
            {"user_id": user_id, "game": game, "task_id": task_id, "updated_at": _utc_now()}
        )

    def is_hint_used(self, user_id: str, game: str, task_id: str) -> bool:
        key = f"{user_id}__{game}__{task_id}"
        return bool(self.db.collection("hints_used").document(key).get().exists)

    def list_hints_used(self, user_id: str, game: str) -> set[str]:
        docs = self.db.collection("hints_used").where("user_id", "==", user_id).stream()
        out: set[str] = set()
        for doc in docs:
            data = doc.to_dict() or {}
            if data.get("game") == game and data.get("task_id"):
                out.add(str(data["task_id"]))
        return out

    def mark_discovered(self, user_id: str, game: str, task_id: str) -> None:
        key = f"{user_id}__{game}__{task_id}"
        self.db.collection("discovered").document(key).set(
            {"user_id": user_id, "game": game, "task_id": task_id, "updated_at": _utc_now()}
        )

    def is_discovered(self, user_id: str, game: str, task_id: str) -> bool:
        key = f"{user_id}__{game}__{task_id}"
        return bool(self.db.collection("discovered").document(key).get().exists)

    def list_discovered(self, user_id: str, game: str) -> set[str]:
        docs = self.db.collection("discovered").where("user_id", "==", user_id).stream()
        out: set[str] = set()
        for doc in docs:
            data = doc.to_dict() or {}
            if data.get("game") == game and data.get("task_id"):
                out.add(str(data["task_id"]))
        return out

    def save_mark(self, user_id: str, game: str, task_id: str, data: dict[str, Any]) -> dict[str, Any]:
        key = f"{user_id}__{game}__{task_id}"
        payload = {**data, "user_id": user_id, "game": game, "task_id": task_id, "updated_at": _utc_now()}
        self.db.collection("marks").document(key).set(payload, merge=True)
        return payload

    def get_mark(self, user_id: str, game: str, task_id: str) -> dict[str, Any] | None:
        key = f"{user_id}__{game}__{task_id}"
        snap = self.db.collection("marks").document(key).get()
        return snap.to_dict() if snap.exists else None

    def list_marks(self, user_id: str) -> list[dict[str, Any]]:
        docs = self.db.collection("marks").where("user_id", "==", user_id).stream()
        return [d.to_dict() for d in docs]

    def reset_marks(self, user_id: str, *, game: str | None = None, task_id: str | None = None) -> int:
        docs = self.db.collection("marks").where("user_id", "==", user_id).stream()
        count = 0
        for doc in docs:
            data = doc.to_dict() or {}
            if game is not None and data.get("game") != game:
                continue
            if task_id is not None and data.get("task_id") != task_id:
                continue
            doc.reference.delete()
            count += 1
        if game is None and task_id is None:
            self.reset_trainer_profile(user_id)
            for qdoc in self.db.collection("quiz_completions").where("user_id", "==", user_id).stream():
                qdoc.reference.delete()
            for cdoc in self.db.collection("concept_completions").where("user_id", "==", user_id).stream():
                cdoc.reference.delete()
            for adoc in self.db.collection("arcade_completions").where("user_id", "==", user_id).stream():
                adoc.reference.delete()
        return count

    def get_quiz_completion(self, user_id: str, quiz_id: str, *, epoch: int = 1) -> dict[str, Any] | None:
        safe_epoch = max(1, int(epoch or 1))
        key = f"{user_id}__{quiz_id}" if safe_epoch == 1 else f"{user_id}__e{safe_epoch}__{quiz_id}"
        snap = self.db.collection("quiz_completions").document(key).get()
        return snap.to_dict() if snap.exists else None

    def save_quiz_completion(
        self, user_id: str, quiz_id: str, data: dict[str, Any], *, epoch: int | None = None
    ) -> dict[str, Any]:
        safe_epoch = max(1, int(epoch if epoch is not None else (data.get("oral_bank_epoch") or 1)))
        key = f"{user_id}__{quiz_id}" if safe_epoch == 1 else f"{user_id}__e{safe_epoch}__{quiz_id}"
        payload = {
            **data,
            "user_id": user_id,
            "quiz_id": quiz_id,
            "oral_bank_epoch": safe_epoch,
            "updated_at": _utc_now(),
        }
        self.db.collection("quiz_completions").document(key).set(payload, merge=True)
        return payload

    def list_quiz_completions(self, user_id: str, *, epoch: int | None = None) -> dict[str, dict[str, Any]]:
        safe_epoch = int(epoch) if epoch is not None and int(epoch) > 0 else None
        docs = self.db.collection("quiz_completions").where("user_id", "==", user_id).stream()
        out: dict[str, dict[str, Any]] = {}
        for d in docs:
            rec = d.to_dict() or {}
            rec_epoch = max(1, int(rec.get("oral_bank_epoch") or 1))
            if safe_epoch is not None and rec_epoch != safe_epoch:
                continue
            qid = str(rec.get("quiz_id") or "").strip()
            if qid:
                out[qid] = rec
            slot_id = str(rec.get("slot_id") or "").strip()
            if slot_id and slot_id not in out:
                out[slot_id] = rec
        return out

    def list_all_quiz_completions(self) -> list[dict[str, Any]]:
        return [d.to_dict() or {} for d in self.db.collection("quiz_completions").stream()]

    def get_concept_completion(self, user_id: str, concept_id: str) -> dict[str, Any] | None:
        key = f"{user_id}__{concept_id}"
        snap = self.db.collection("concept_completions").document(key).get()
        return snap.to_dict() if snap.exists else None

    def save_concept_completion(
        self, user_id: str, concept_id: str, data: dict[str, Any]
    ) -> dict[str, Any]:
        key = f"{user_id}__{concept_id}"
        payload = {
            **data,
            "user_id": user_id,
            "concept_id": concept_id,
            "updated_at": _utc_now(),
        }
        self.db.collection("concept_completions").document(key).set(payload, merge=True)
        return payload

    def list_concept_completions(self, user_id: str) -> dict[str, dict[str, Any]]:
        docs = self.db.collection("concept_completions").where("user_id", "==", user_id).stream()
        out: dict[str, dict[str, Any]] = {}
        for d in docs:
            rec = d.to_dict() or {}
            cid = str(rec.get("concept_id") or "").strip()
            if cid:
                out[cid] = rec
        return out

    def list_all_concept_completions(self) -> list[dict[str, Any]]:
        return [d.to_dict() or {} for d in self.db.collection("concept_completions").stream()]

    def get_arcade_completion(self, user_id: str, game_id: str) -> dict[str, Any] | None:
        key = f"{user_id}__{game_id}"
        snap = self.db.collection("arcade_completions").document(key).get()
        return snap.to_dict() if snap.exists else None

    def save_arcade_completion(
        self, user_id: str, game_id: str, data: dict[str, Any]
    ) -> dict[str, Any]:
        key = f"{user_id}__{game_id}"
        payload = {
            **data,
            "user_id": user_id,
            "game_id": game_id,
            "updated_at": _utc_now(),
        }
        self.db.collection("arcade_completions").document(key).set(payload, merge=True)
        return payload

    def list_arcade_completions(self, user_id: str) -> dict[str, dict[str, Any]]:
        docs = self.db.collection("arcade_completions").where("user_id", "==", user_id).stream()
        out: dict[str, dict[str, Any]] = {}
        for d in docs:
            rec = d.to_dict() or {}
            gid = str(rec.get("game_id") or "").strip()
            if gid:
                out[gid] = rec
        return out

    def list_all_arcade_completions(self) -> list[dict[str, Any]]:
        return [d.to_dict() or {} for d in self.db.collection("arcade_completions").stream()]

    def save_arcade_run(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "user_id": user_id, "updated_at": _utc_now()}
        self.db.collection("arcade_runs").document(user_id).set(payload, merge=False)
        return payload

    def get_arcade_run(self, user_id: str) -> dict[str, Any] | None:
        snap = self.db.collection("arcade_runs").document(user_id).get()
        return snap.to_dict() if snap.exists else None

    def is_arcade_nonce_used(self, nonce: str) -> bool:
        clean = str(nonce or "").strip()
        if not clean:
            return False
        return bool(self.db.collection("arcade_used_nonces").document(clean).get().exists)

    def consume_arcade_nonce(self, user_id: str, nonce: str) -> bool:
        from google.cloud import firestore

        clean = str(nonce or "").strip()
        if not clean:
            return False
        nonce_ref = self.db.collection("arcade_used_nonces").document(clean)
        run_ref = self.db.collection("arcade_runs").document(user_id)
        transaction = self.db.transaction()

        @firestore.transactional
        def _txn_consume(txn: Any) -> bool:
            if nonce_ref.get(transaction=txn).exists:
                return False
            txn.set(nonce_ref, {"nonce": clean, "user_id": user_id, "used_at": _utc_now()})
            run_snap = run_ref.get(transaction=txn)
            if run_snap.exists and (run_snap.to_dict() or {}).get("nonce") == clean:
                txn.delete(run_ref)
            return True

        return bool(_txn_consume(transaction))

    def get_voice_hash(self, audio_hash: str) -> dict[str, Any] | None:
        clean = str(audio_hash or "").strip().lower()
        if not clean:
            return None
        snap = self.db.collection("voice_hashes").document(clean).get()
        return snap.to_dict() if snap.exists else None

    def save_voice_hash(self, audio_hash: str, data: dict[str, Any]) -> dict[str, Any]:
        clean = str(audio_hash or "").strip().lower()
        now = _utc_now()
        payload = {
            **data,
            "audio_sha256": clean,
            "updated_at": now,
        }
        self.db.collection("voice_hashes").document(clean).set(payload, merge=True)
        return payload

    def reset_trainer_profile(self, user_id: str) -> None:
        from google.cloud import firestore

        ref = self.db.collection("trainer_profiles").document(user_id)
        snap = ref.get()
        if snap.exists:
            ref.update(
                {
                    "trainer_name": firestore.DELETE_FIELD,
                    "trainer_name_lower": firestore.DELETE_FIELD,
                    "trainer_avatar": firestore.DELETE_FIELD,
                    "updated_at": _utc_now(),
                }
            )

    # --- Admin / Instructor store helpers ---

    def get_platform_settings(self) -> dict[str, Any]:
        snap = self.db.collection("platform_config").document("settings").get()
        return snap.to_dict() if snap.exists else {}

    def save_platform_settings(self, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "updated_at": _utc_now()}
        self.db.collection("platform_config").document("settings").set(payload, merge=True)
        return payload

    def update_platform_settings(self, patch_for: Callable[[dict], dict]) -> dict[str, Any]:
        from google.cloud import firestore

        ref = self.db.collection("platform_config").document("settings")

        @firestore.transactional
        def update(txn: Any) -> dict[str, Any]:
            current = ref.get(transaction=txn).to_dict() or {}
            patch = patch_for(current)
            if not patch:
                return current
            payload = {**patch, "updated_at": _utc_now()}
            txn.set(ref, payload, merge=True)
            return {**current, **payload}

        return update(self.db.transaction())

    def save_trainer_profile(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        payload = {**data, "user_id": user_id, "updated_at": _utc_now()}
        if isinstance(payload.get("trainer_name"), str) and payload["trainer_name"].strip():
            payload["trainer_name_lower"] = payload["trainer_name"].strip().casefold()
        self.db.collection("trainer_profiles").document(user_id).set(payload, merge=True)
        return payload

    def list_taken_trainer_names(self, exclude_user_id: str = "") -> set[str]:
        taken: set[str] = set()
        for doc in self.db.collection("trainer_profiles").stream():
            if doc.id == exclude_user_id:
                continue
            rec = doc.to_dict() or {}
            name = str(rec.get("trainer_name") or "").strip()
            if name:
                taken.add(name.casefold())
        return taken

    def is_trainer_name_taken(self, name: str, exclude_user_id: str = "") -> bool:
        target = str(name or "").strip().casefold()
        if not target:
            return False
        return target in self.list_taken_trainer_names(exclude_user_id=exclude_user_id)

    def choose_trainer_avatar(self, user_id: str, avatar: TrainerAvatar) -> TrainerAvatar:
        from google.cloud import firestore

        ref = self.db.collection("trainer_profiles").document(user_id)

        @firestore.transactional
        def choose(txn: Any) -> TrainerAvatar:
            saved = saved_trainer_avatar(ref.get(transaction=txn).to_dict())
            if saved is not None:
                return saved
            txn.set(ref, {"user_id": user_id, "trainer_avatar": avatar, "updated_at": _utc_now()}, merge=True)
            return avatar

        return choose(self.db.transaction())

    def choose_trainer_name(self, user_id: str, name: str) -> str:
        from google.cloud import firestore

        clean = str(name or "").strip()
        ref = self.db.collection("trainer_profiles").document(user_id)

        @firestore.transactional
        def choose(txn: Any) -> str:
            snap = ref.get(transaction=txn)
            existing = (snap.to_dict() if snap.exists else None) or {}
            saved_name = str(existing.get("trainer_name") or "").strip()
            if saved_name:
                return saved_name
            txn.set(
                ref,
                {
                    "user_id": user_id,
                    "trainer_name": clean,
                    "trainer_name_lower": clean.casefold(),
                    "updated_at": _utc_now(),
                },
                merge=True,
            )
            return clean

        return choose(self.db.transaction())

    def get_trainer_profile(self, user_id: str) -> dict[str, Any] | None:
        snap = self.db.collection("trainer_profiles").document(user_id).get()
        return snap.to_dict() if snap.exists else None

    def list_trainer_profiles(self) -> list[dict[str, Any]]:
        return [d.to_dict() or {} for d in self.db.collection("trainer_profiles").stream()]

    def list_all_accounts(self) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for d in self.db.collection("accounts").stream():
            rec = d.to_dict() or {}
            rec.setdefault("user_id", d.id)
            out.append(rec)
        return out

    def list_all_marks(self) -> list[dict[str, Any]]:
        return [d.to_dict() or {} for d in self.db.collection("marks").stream()]

    def list_all_hints_used(self) -> list[dict[str, Any]]:
        return [d.to_dict() or {} for d in self.db.collection("hints_used").stream()]

    def list_all_project_history(self) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for d in self.db.collection("project_history").stream():
            rec = d.to_dict() or {}
            rec.setdefault("project_id", d.id)
            out.append(rec)
        return out

    def list_all_active_locks(self) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for d in self.db.collection("active_locks").stream():
            rec = d.to_dict() or {}
            rec.setdefault("user_id", d.id)
            out.append(rec)
        return out

    def list_user_sessions(self, user_id: str, *, limit: int = 10) -> list[dict[str, Any]]:
        docs = self.db.collection("sessions").where("user_id", "==", user_id).stream()
        rows = [d.to_dict() or {} for d in docs]
        rows.sort(
            key=lambda s: str(s.get("started_at") or s.get("updated_at") or ""),
            reverse=True,
        )
        return rows[: max(1, int(limit))]

    def append_admin_audit(self, entry: dict[str, Any]) -> dict[str, Any]:
        import uuid as _uuid

        doc_id = f"{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S')}_{_uuid.uuid4().hex[:8]}"
        record = {**entry, "id": doc_id, "created_at": _utc_now()}
        self.db.collection("admin_audit_logs").document(doc_id).set(record)
        return record

    def list_admin_audit(self, *, limit: int = 50) -> list[dict[str, Any]]:
        rows = [d.to_dict() or {} for d in self.db.collection("admin_audit_logs").stream()]
        rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
        return rows[: max(1, int(limit))]

    def save_trial_log(self, entry: dict[str, Any]) -> dict[str, Any]:
        import uuid as _uuid

        now_iso = str(entry.get("recorded_at") or _utc_now())
        ts_slug = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S")
        sess_slug = str(entry.get("session_id") or "sess")
        trial_num = int(entry.get("trial_number") or 0)
        doc_id = str(entry.get("trial_id") or f"{ts_slug}_{sess_slug}_t{trial_num}_{_uuid.uuid4().hex[:6]}")
        record = {**entry, "trial_id": doc_id, "recorded_at": now_iso}
        self.db.collection("trial_logs").document(doc_id).set(record)
        return record

    def list_all_trial_logs(self) -> list[dict[str, Any]]:
        rows = [d.to_dict() or {} for d in self.db.collection("trial_logs").stream()]
        rows.sort(key=lambda r: str(r.get("recorded_at") or ""), reverse=True)
        return rows

    def list_user_trial_logs(self, user_id: str) -> list[dict[str, Any]]:
        docs = self.db.collection("trial_logs").where("user_id", "==", user_id).stream()
        rows = [d.to_dict() or {} for d in docs]
        rows.sort(key=lambda r: str(r.get("recorded_at") or ""), reverse=True)
        return rows

    def record_gemini_usage(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        """Append an immutable per-call Vertex AI Gemini token & USD cost record to Firestore."""
        import uuid as _uuid

        now_iso = str(data.get("recorded_at") or _utc_now())
        ts_slug = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S")
        doc_id = str(data.get("usage_id") or f"{ts_slug}_{user_id[:24]}_{_uuid.uuid4().hex[:8]}")
        record = {
            **data,
            "usage_id": doc_id,
            "user_id": user_id,
            "recorded_at": now_iso,
        }
        self.db.collection("gemini_usage").document(doc_id).set(record)
        return record

    def list_gemini_usage(self, user_id: str | None = None) -> list[dict[str, Any]]:
        coll = self.db.collection("gemini_usage")
        docs = coll.where("user_id", "==", user_id).stream() if user_id is not None else coll.stream()
        rows = [d.to_dict() or {} for d in docs]
        rows.sort(key=lambda r: str(r.get("recorded_at") or ""), reverse=True)
        return rows

    def get_gemini_pricing_cache(self) -> dict[str, Any]:
        snap = self.db.collection("platform_config").document("gemini_pricing_cache").get()
        return snap.to_dict() if snap.exists else {}

    def save_gemini_pricing_cache(self, cache_key: str, entry: dict[str, Any]) -> dict[str, Any]:
        ref = self.db.collection("platform_config").document("gemini_pricing_cache")
        payload = {"models": {cache_key: dict(entry)}, "updated_at": _utc_now()}
        ref.set(payload, merge=True)
        return payload


def create_store() -> MemoryStore | FirestoreStore:
    mode = os.getenv("STORE_MODE", "memory").strip().lower()
    if mode == "firestore":
        return FirestoreStore()
    return MemoryStore()
