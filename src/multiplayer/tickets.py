"""Short-lived admission tickets. Only the configured IAM signer's Google keys are trusted."""
from __future__ import annotations

import asyncio
from dataclasses import dataclass
import os
import re
import time
from urllib.parse import quote

from google.auth import jwt
import httpx

from src.multiplayer.avatars import TrainerAvatar, is_trainer_avatar


AUDIENCE = "hkiit-cloud-guardians:campus-room"
TICKET_SECONDS = 30
SESSION_ID = re.compile(r"[0-9a-f]{32}")
GAME_ID = re.compile(r"[A-Za-z0-9_-]{1,128}")


def signer_email() -> str:
    email = os.getenv("MULTIPLAYER_SIGNER_EMAIL", "").strip()
    if not re.fullmatch(r"[a-z0-9.-]+@[a-z0-9.-]+\.gserviceaccount\.com", email):
        raise ValueError("Multiplayer signer not configured")
    return email


@dataclass(frozen=True)
class Session:
    sid: str
    ends_at: int


@dataclass(frozen=True)
class Admission:
    session: Session
    subject: str
    jti: str
    exp: int
    avatar: TrainerAvatar
    game: str


class TicketVerifier:
    def __init__(self, client: httpx.AsyncClient) -> None:
        self.client = client
        self.certs: dict[str, str] = {}
        self.refresh_at = 0.0
        self.lock = asyncio.Lock()
        self.email = signer_email()
        self.url = "https://www.googleapis.com/service_accounts/v1/metadata/x509/" + quote(self.email, safe="")

    async def verify(self, ticket: str) -> Admission:
        if not isinstance(ticket, str) or not 1 <= len(ticket) <= 3072:
            raise ValueError("Invalid ticket")
        header = jwt.decode_header(ticket)
        if header.get("alg") != "RS256" or not isinstance(header.get("kid"), str) or not header["kid"]:
            raise ValueError("Invalid ticket header")
        async with self.lock:
            if time.monotonic() >= self.refresh_at:
                self.certs = {}
                self.refresh_at = time.monotonic() + 5  # Limit retries if Google is unreachable.
                response = await self.client.get(self.url)
                response.raise_for_status()
                certs = response.json()
                if not isinstance(certs, dict) or not all(isinstance(v, str) for v in certs.values()):
                    raise ValueError("Invalid certificate response")
                self.certs = certs
                age = re.search(r"\bmax-age=(\d+)", response.headers.get("cache-control", ""))
                self.refresh_at = time.monotonic() + min(3600, int(age[1]) if age else 300)
        claims = jwt.decode(ticket, certs=self.certs, audience=AUDIENCE)
        iat, exp, end = (claims.get(k) for k in ("iat", "exp", "ends_at"))
        sid, sub, jti = (claims.get(k) for k in ("sid", "sub", "jti"))
        avatar = claims.get("avatar")
        game = claims.get("game")
        if (
            claims.get("iss") != self.email
            or not all(type(n) is int for n in (iat, exp, end))
            or not iat <= time.time() < exp <= min(iat + TICKET_SECONDS, end)
            or not isinstance(sid, str) or not SESSION_ID.fullmatch(sid)
            or not isinstance(sub, str) or not re.fullmatch(r"[0-9a-f]{64}", sub)
            or not isinstance(jti, str) or not SESSION_ID.fullmatch(jti)
            or not is_trainer_avatar(avatar)
            or not isinstance(game, str) or not GAME_ID.fullmatch(game)
        ):
            raise ValueError("Invalid admission claims")
        return Admission(Session(sid, end), sub, jti, exp, avatar, game)
