"""Campus availability, instructor controls and Firebase-authenticated presence admission."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any, Callable
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from src.multiplayer.avatars import saved_trainer_avatar
from src.multiplayer.tickets import AUDIENCE, GAME_ID, SESSION_ID, TICKET_SECONDS, Session, signer_email


MAX_WINDOW_MINUTES = 180


class OpenClass(BaseModel):
    model_config = ConfigDict(extra="forbid")
    minutes: int = Field(default=MAX_WINDOW_MINUTES, strict=True, ge=1, le=MAX_WINDOW_MINUTES)


def campus_mode(settings: dict) -> str:
    return "closed" if settings.get("multiplayer_mode") == "closed" else "always"


def new_window(mode: str, minutes: int) -> dict:
    return {
        "multiplayer_mode": mode,
        "multiplayer_ends_at": int(time.time()) + 60 * minutes,
        "multiplayer_session_key": secrets.token_hex(16),
    }


def window_from_settings(settings: dict, now: int | None = None) -> dict[str, Any]:
    current_now = int(time.time()) if now is None else int(now)
    mode = campus_mode(settings)
    if mode == "closed" or bool(settings.get("exam_mode")):
        return {"open": False, "ends_at": 0, "session_key": "", "mode": "closed"}
    end = settings.get("multiplayer_ends_at")
    key = settings.get("multiplayer_session_key")
    ends_at = end if type(end) is int and end > current_now else current_now + 60 * MAX_WINDOW_MINUTES
    session_key = key if isinstance(key, str) and SESSION_ID.fullmatch(key) else secrets.token_hex(16)
    return {"open": True, "ends_at": ends_at, "session_key": session_key, "mode": "always"}


def sign_ticket(email: str, claims: dict[str, Any]) -> str:
    import google.auth
    from google.auth.transport.requests import AuthorizedSession

    credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    url = f"https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/{quote(email, safe='')}:signJwt"
    with AuthorizedSession(credentials) as client:
        result = client.post(url, json={"payload": json.dumps(claims)}, timeout=5)
        result.raise_for_status()
        return result.json()["signedJwt"]


def build_multiplayer_router(
    *, store: Any, resolve_identity: Callable, resolve_admin: Callable,
    exam_mode: Callable, invalidate_settings: Callable, game_enabled: Callable, game_exists: Callable,
) -> APIRouter:
    router = APIRouter()

    def enabled() -> bool:
        return os.getenv("MULTIPLAYER_ENABLED", "").strip().lower() == "true"

    def policy(game: str | None = None) -> tuple[str, tuple[Session, str] | None]:
        if not enabled():
            return "disabled", None

        def resolve(settings: dict) -> tuple[str, tuple[Session, str] | None]:
            if exam_mode(settings):
                return "exam", None
            if game is not None and not game_enabled(game, settings):
                return "disabled", None
            mode = campus_mode(settings)
            end = settings.get("multiplayer_ends_at")
            key = settings.get("multiplayer_session_key")
            if (mode == "closed" or type(end) is not int or end <= time.time()
                    or not isinstance(key, str) or not SESSION_ID.fullmatch(key)):
                return mode, None
            sid = hashlib.sha256(key.encode()).hexdigest()[:32]
            return mode, (Session(sid, end), key)

        # Bypass the 60s game-settings cache. Only the first read per lease needs a write.
        active = resolve(store.get_platform_settings())
        if active == ("always", None):
            settings = store.update_platform_settings(
                lambda current: new_window("always", MAX_WINDOW_MINUTES)
                if resolve(current) == ("always", None) else {}
            )
            active = resolve(settings)
        return active

    def session_headers(response: Response, session: Session | None) -> None:
        response.headers["Cache-Control"] = "no-store"
        response.headers["Access-Control-Expose-Headers"] = "ETag"
        if session:
            response.headers["ETag"] = f'"{session.sid}"'

    def room_status(response: Response, *, instructor: bool = False) -> dict[str, Any]:
        mode, window = policy()
        session_headers(response, window[0] if window else None)
        data = {"open": window is not None, "ends_at": window[0].ends_at if window else 0}
        return {**data, "mode": mode} if instructor else data

    def firebase_only(ident: dict) -> None:
        if ident.get("auth_mode") != "firebase":
            raise HTTPException(403, "Multiplayer requires Firebase authentication")

    @router.get("/api/multiplayer/status")
    def status(response: Response):
        return room_status(response)

    @router.get("/api/admin/multiplayer/status")
    def instructor_status(response: Response, admin: dict = Depends(resolve_admin)):
        firebase_only(admin)
        return room_status(response, instructor=True)

    def open_window(response: Response, admin: dict, mode: str, minutes: int):
        firebase_only(admin)

        def update(current: dict) -> dict:
            if not enabled() or exam_mode(current):
                raise HTTPException(403, "Multiplayer is unavailable")
            end = current.get("multiplayer_ends_at")
            key = current.get("multiplayer_session_key")
            if (mode == "always" and campus_mode(current) == "always"
                    and type(end) is int and end > time.time()
                    and isinstance(key, str) and SESSION_ID.fullmatch(key)):
                return {}  # Already resumed; status will renew an expired lease.
            return new_window("always", MAX_WINDOW_MINUTES)

        store.update_platform_settings(update)
        invalidate_settings()
        return room_status(response)

    @router.post("/api/admin/multiplayer/open")
    def open_class(response: Response, req: OpenClass | None = None, admin: dict = Depends(resolve_admin)):
        return open_window(response, admin, "always", MAX_WINDOW_MINUTES)

    @router.post("/api/admin/multiplayer/resume")
    def resume_campus(response: Response, admin: dict = Depends(resolve_admin)):
        return open_window(response, admin, "always", MAX_WINDOW_MINUTES)

    @router.post("/api/admin/multiplayer/close")
    def close_class(response: Response, admin: dict = Depends(resolve_admin)):
        firebase_only(admin)
        store.save_platform_settings({"multiplayer_mode": "closed", "multiplayer_ends_at": 0, "multiplayer_session_key": ""})
        invalidate_settings()
        return room_status(response)

    @router.post("/api/multiplayer/join")
    def join(response: Response, game: str, ident: dict = Depends(resolve_identity)):
        firebase_only(ident)
        _, window = policy(game)
        if not window:
            raise HTTPException(403, "Class or game is closed")
        if not GAME_ID.fullmatch(game) or not game_exists(game):
            raise HTTPException(403, "Game is unavailable")
        avatar = saved_trainer_avatar(store.get_trainer_profile(ident["uid"]))
        if avatar is None:
            raise HTTPException(409, "Choose your trainer appearance before joining the campus room.")
        session, key = window
        now = int(time.time())
        exp = min(now + TICKET_SECONDS, session.ends_at)
        try:
            email = signer_email()
            ticket = sign_ticket(email, {
                "iss": email, "aud": AUDIENCE, "iat": now, "exp": exp,
                "sid": session.sid, "ends_at": session.ends_at, "jti": secrets.token_hex(16), "avatar": avatar, "game": game,
                # Class-scoped pseudonym allows replacement without disclosing a Firebase UID.
                "sub": hmac.digest(bytes.fromhex(key), ident["uid"].encode(), "sha256").hex(),
            })
        except Exception:
            raise HTTPException(503, "Multiplayer admission unavailable") from None
        if policy(game)[1] != window or time.time() >= exp:
            raise HTTPException(403, "Admission window ended")
        session_headers(response, session)
        return {"ticket": ticket, "ends_at": session.ends_at}

    return router
