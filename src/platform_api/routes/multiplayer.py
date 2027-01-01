"""Instructor class windows and Firebase-authenticated, presence-only admission."""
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


class OpenClass(BaseModel):
    model_config = ConfigDict(extra="forbid")
    minutes: int = Field(strict=True, ge=1, le=180)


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

    def get_window(game: str | None = None) -> tuple[Session, str] | None:
        if not enabled():
            return None
        settings = store.get_platform_settings()  # Never admit against the 60s game-settings cache.
        end = settings.get("multiplayer_ends_at")
        key = settings.get("multiplayer_session_key")
        if (exam_mode(settings) or (game is not None and not game_enabled(game, settings))
                or type(end) is not int or end <= time.time()
                or not isinstance(key, str) or not SESSION_ID.fullmatch(key)):
            return None
        sid = hashlib.sha256(key.encode()).hexdigest()[:32]
        return Session(sid, end), key

    def session_headers(response: Response, session: Session | None) -> None:
        response.headers["Cache-Control"] = "no-store"
        response.headers["Access-Control-Expose-Headers"] = "ETag"
        if session:
            response.headers["ETag"] = f'"{session.sid}"'

    def public_status(response: Response) -> dict[str, Any]:
        window = get_window()
        session_headers(response, window[0] if window else None)
        if not window:
            return {"open": False, "ends_at": 0}
        session, _ = window
        return {"open": True, "ends_at": session.ends_at}

    def firebase_only(ident: dict) -> None:
        if ident.get("auth_mode") != "firebase":
            raise HTTPException(403, "Multiplayer requires Firebase authentication")

    @router.get("/api/multiplayer/status")
    def status(response: Response):
        return public_status(response)

    @router.post("/api/admin/multiplayer/open")
    def open_class(req: OpenClass, response: Response, admin: dict = Depends(resolve_admin)):
        firebase_only(admin)
        if not enabled() or exam_mode(store.get_platform_settings()):
            raise HTTPException(403, "Multiplayer is unavailable")
        store.save_platform_settings({
            "multiplayer_ends_at": int(time.time()) + 60 * req.minutes,
            "multiplayer_session_key": secrets.token_hex(16),
        })
        invalidate_settings()
        return public_status(response)

    @router.post("/api/admin/multiplayer/close")
    def close_class(response: Response, admin: dict = Depends(resolve_admin)):
        firebase_only(admin)
        store.save_platform_settings({"multiplayer_ends_at": 0, "multiplayer_session_key": ""})
        invalidate_settings()
        return public_status(response)

    @router.post("/api/multiplayer/join")
    def join(response: Response, game: str, ident: dict = Depends(resolve_identity)):
        firebase_only(ident)
        window = get_window(game)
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
        if get_window(game) != window or time.time() >= exp:
            raise HTTPException(403, "Admission window ended")
        session_headers(response, session)
        return {"ticket": ticket, "ends_at": session.ends_at}

    return router
