"""One process, one ephemeral campus room. No database, Firebase SDK, or cloud credentials."""
from __future__ import annotations

import asyncio
from collections import deque
from contextlib import asynccontextmanager, suppress
from dataclasses import dataclass, field, replace
import json
import os
from pathlib import Path
import secrets
import time
from urllib.parse import urlsplit

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
import httpx

from src.multiplayer.avatars import is_trainer_avatar
from src.multiplayer.chat import Chat
from src.multiplayer.moderation import Moderator, QUICK_REPLIES, SUGGESTED_NAMES, is_curated_name, random_name
from src.multiplayer.presence import encode_presence
from src.multiplayer.tickets import Admission, SESSION_ID, Session, TicketVerifier


TICK = 0.25
POLICY_INTERVAL = 5.0
HTTP_TIMEOUT = 2.0
AUTH_TIMEOUT = 6.0
IDLE_TIMEOUT = 90.0
SEND_TIMEOUT = 2.0
MAX_CONNECTIONS = 128
MAX_PENDING = 24
MAX_USED_TICKETS = 1024
SCENES = json.loads(Path(__file__).with_name("campus-rooms.json").read_text(encoding="utf-8"))


class Policy:
    """Single flight across joins and the active room tick, including negative results."""

    def __init__(self, client: httpx.AsyncClient) -> None:
        self.client = client
        base = os.getenv("PLATFORM_API_URL", "").strip().rstrip("/")
        url = urlsplit(base)
        secure = url.scheme == "https" or (url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1", "::1"})
        self.url = base + "/api/multiplayer/status" if secure and url.netloc and not (url.username or url.password or url.query or url.fragment) else ""
        self.lock = asyncio.Lock()
        self.refresh_at = 0.0
        self.session: Session | None = None

    async def current(self) -> Session | None:
        async with self.lock:
            if self.url and time.monotonic() >= self.refresh_at:
                session = None
                try:
                    response = await asyncio.wait_for(self.client.get(self.url), HTTP_TIMEOUT)
                    response.raise_for_status()
                    data = response.json()
                    end = data["ends_at"]
                    tag = response.headers.get("etag", "")
                    if (data["open"] is True and type(end) is int and end > time.time()
                            and len(tag) == 34 and tag[0] == tag[-1] == '"' and SESSION_ID.fullmatch(tag[1:-1])):
                        session = Session(tag[1:-1], end)
                except Exception:
                    pass  # A lost or malformed policy never extends the previous window.
                self.session = session
                self.refresh_at = time.monotonic() + POLICY_INTERVAL
        return self.session if self.session and self.session.ends_at > time.time() else None


@dataclass(frozen=True)
class Position:
    floor: str
    col: int
    row: int
    dir: str
    moving: bool
    room: str
    in_lab: bool = False

    @classmethod
    def parse(cls, message: dict) -> Position:
        if (message.keys() - {"in_lab", "room"} != {"type", "floor", "col", "row", "dir", "moving"}
                or message["type"] != "move"
                or not isinstance(message["floor"], str) or message["floor"] not in SCENES
                or not all(type(message[k]) is int for k in ("col", "row"))
                or message["dir"] not in ("up", "down", "left", "right")
                or type(message["moving"]) is not bool or type(message.get("in_lab", False)) is not bool):
            raise ValueError("Invalid movement")
        floor, col, row = message["floor"], message["col"], message["row"]
        cols, rows, bounds = SCENES[floor]
        if not (0 <= col < cols and 0 <= row < rows):
            raise ValueError("Position outside scene")
        room = next((f"r{x}_{y}" for x, y, w, h in bounds if x <= col < x + w and y <= row < y + h), "common")
        if "room" in message and message["room"] != room:
            raise ValueError("Position outside room")
        return cls(floor, col, row, message["dir"], message["moving"], room, message.get("in_lab", False))


Snapshot = tuple[tuple[str, Position, str, str], ...]


@dataclass(eq=False)
class Peer:
    admission: Admission
    id: str = field(default_factory=lambda: secrets.token_urlsafe(12))
    pos: Position | None = None
    alias: str = field(default_factory=random_name)
    nickname: str = ""
    can_moderate: bool = False
    custom: bool = False
    review_task: asyncio.Task | None = None
    review_kind: str = ""
    last_change: float = field(default_factory=time.monotonic)
    snapshot: Snapshot | None = None
    space_revision: int = 0
    deltas: bool = False
    gzip_presence: bool = False
    events: deque = field(default_factory=deque)
    changed: asyncio.Event = field(default_factory=asyncio.Event)
    closed: bool = False
    replaced: bool = False

    @property
    def name(self):
        return self.nickname or self.alias

    @property
    def space(self):
        return (self.admission.game, self.pos.floor, self.pos.room) if self.pos else None

    def push(self, event: dict) -> None:
        if not self.closed:
            if len(self.events) >= 16:
                self.closed = True  # Never build a backlog for a slow reader.
            else:
                self.events.append(event)
            self.changed.set()


class Room:
    def __init__(self, policy: Policy) -> None:
        self.policy = policy
        self.moderator = Moderator(policy.client)
        self.chat = Chat()
        self.peers: dict[str, Peer] = {}
        self.used: dict[str, int] = {}
        self.connections = 0
        self.pending = 0
        self.dirty = False
        self.wake = asyncio.Event()

    def retire(self, peer: Peer) -> None:
        subject = peer.admission.subject
        if self.peers.get(subject) is peer:
            del self.peers[subject]
            self.dirty = True
            if not self.peers:
                self.policy.refresh_at = 0  # The next activation starts with a fresh policy.
        peer.closed = True
        if peer.review_task:
            peer.review_task.cancel()
        self.chat.close(peer)
        peer.events.clear()
        peer.changed.set()

    def admit(self, admission: Admission, policy: Session | None) -> Peer:
        now = time.time()
        self.used = {j: exp for j, exp in self.used.items() if exp > now}
        if (policy != admission.session or now >= admission.exp or admission.jti in self.used
                or len(self.used) >= MAX_USED_TICKETS):
            raise ValueError("Admission denied")
        self.used[admission.jti] = admission.exp
        old = self.peers.get(admission.subject)
        existing_names = {
            p.name.casefold()
            for subj, p in self.peers.items()
            if subj != admission.subject and p.name
        }
        peer = Peer(admission, alias=random_name(existing_names))
        self.peers[admission.subject] = peer
        if old:
            old.replaced = True
            self.retire(old)
        self.dirty = True
        self.wake.set()
        return peer

    def is_name_taken(self, peer: Peer, candidate: str) -> bool:
        target = candidate.strip().casefold()
        return any(
            other is not peer and other.name.strip().casefold() == target
            for other in self.peers.values()
        )

    def fixed_mode(self, peer):
        if peer.review_task and peer.review_task is not asyncio.current_task() and (
                peer.review_kind != "name" or not peer.can_moderate):
            peer.review_task.cancel()
        peer.custom = False
        if not peer.can_moderate and not is_curated_name(peer.nickname):
            peer.nickname = ""
        self.dirty = True
        peer.push({"type": "social_profile", "name": peer.name, "custom": False, "gemma": peer.can_moderate})

    def review(self, peer, kind, text, approve):
        def enabled():
            return peer.can_moderate if kind == "name" else peer.custom

        if kind == "name" and peer.review_kind == "name" and peer.review_task:
            peer.review_task.cancel()
            peer.review_task = None
        if kind == "name" and (not isinstance(text, str) or self.is_name_taken(peer, text)):
            peer.push({"type": "social_rejected", "kind": "name"})
            return
        if kind == "name" and is_curated_name(text):
            approve()
            return
        if not enabled() or peer.review_task and not peer.review_task.done():
            peer.push({"type": "social_rejected", "kind": kind})
            return

        async def finish():
            verdict = await self.moderator.review(kind, text)
            if peer.closed or not enabled() or time.time() >= peer.admission.session.ends_at:
                return
            if verdict == "allow":
                approve()
            elif verdict == "block":
                peer.push({"type": "social_rejected", "kind": kind})
            else:
                for member in self.peers.values():
                    member.can_moderate = False
                    self.fixed_mode(member)

        peer.review_kind = kind
        peer.review_task = asyncio.create_task(finish())

    def tick(self, active: Session | None) -> None:
        for peer in list(self.peers.values()):
            if (peer.admission.session != active or peer.admission.session.ends_at <= time.time()
                    or time.monotonic() - peer.last_change >= IDLE_TIMEOUT):
                self.retire(peer)
        if not self.dirty:
            return
        self.dirty = False
        spaces: dict[tuple[str, str, str], list[tuple[str, Position, str, str]]] = {}
        for peer in self.peers.values():
            if peer.pos:
                spaces.setdefault(peer.space, []).append((peer.id, peer.pos, peer.admission.avatar, peer.name))
        for peer in self.peers.values():
            pos = peer.pos
            if not pos:
                continue  # A socket without an initial movement has no floor.
            others = (item for item in spaces[peer.space] if item[0] != peer.id)
            nearest = tuple(sorted(others, key=lambda item: (
                (item[1].col - pos.col) ** 2 + (item[1].row - pos.row) ** 2, item[0]
            ))[:8])
            if nearest != peer.snapshot:
                peer.snapshot = nearest
                peer.changed.set()

    async def run(self) -> None:
        while True:
            if not (self.peers or self.used or self.chat.budgets):
                self.wake.clear()
                await self.wake.wait()
            await asyncio.sleep(TICK)
            self.chat.sweep()
            if self.peers:
                self.tick(await self.policy.current())
            elif self.used:
                self.used = {j: exp for j, exp in self.used.items() if exp > time.time()}


async def read_json(socket: WebSocket, limit: int) -> dict:
    frame = await socket.receive()
    if frame["type"] == "websocket.disconnect":
        raise WebSocketDisconnect(frame.get("code", 1000))
    text = frame.get("text")
    if not isinstance(text, str) or len(text) > limit:
        raise ValueError("Invalid frame")
    message = json.loads(text)
    if not isinstance(message, dict):
        raise ValueError("Expected an object")
    return message


async def incoming(room: Room, peer: Peer, socket: WebSocket) -> None:
    # Small burst allowance for input edges, then at most 20 messages/second.
    credit, previous = 20.0, time.monotonic()
    while not peer.closed:
        message = await read_json(socket, 4096)
        now = time.monotonic()
        credit = min(20.0, credit + (now - previous) * 20) - 1
        if peer.closed or credit < 0 or time.time() >= peer.admission.session.ends_at:
            return
        previous = now
        if message.get("type") == "present":
            if peer.pos is None or message != {"type": "present"}:
                raise ValueError("Invalid presence heartbeat")
            peer.last_change = now
            continue
        if message.get("type") == "presence_sync":
            if (peer.pos or peer.deltas or message.keys() != {"type", "gzip"}
                    or type(message["gzip"]) is not bool):
                raise ValueError("Invalid presence negotiation")
            peer.deltas, peer.gzip_presence = True, message["gzip"]
            continue
        if message == {"type": "social_enable"}:
            if peer.can_moderate and not peer.custom:
                peer.custom = True
                peer.push({"type": "social_profile", "name": peer.name, "custom": True})
            continue
        if message == {"type": "social_fixed"}:
            if peer.custom:
                room.fixed_mode(peer)
            continue
        if message.get("type") == "nickname":
            if message.keys() == {"type", "name"} and room.chat.allowed(peer, "names", 60):
                def approved(name=message["name"]):
                    peer.nickname = name
                    room.dirty = True
                    peer.push({"type": "social_profile", "name": peer.name, "custom": peer.custom})
                room.review(peer, "name", message["name"], approved)
            else:
                peer.push({"type": "social_rejected", "kind": "name"})
            continue
        if message.get("type") == "avatar":
            # Older clients announce a local preset; only the admission's preset is authoritative.
            if message.keys() != {"type", "id"} or not is_trainer_avatar(message["id"]):
                raise ValueError("Invalid trainer")
            continue
        if isinstance(message.get("type"), str) and message["type"].startswith("chat_"):
            room.chat.handle(peer, message, room.review)
            continue
        pos = Position.parse(message)
        if pos != peer.pos:
            if peer.pos and (pos.floor, pos.room) != (peer.pos.floor, peer.pos.room):
                # Preserve leave acknowledgements, not undelivered text or codes from the old room.
                peer.events = deque(e for e in peer.events if not e["type"].startswith("chat_") or e["type"] == "chat_closed")
                room.chat.close(peer)
                peer.space_revision += 1
                peer.snapshot = None  # Discard any view still queued for the old space.
            if peer.pos is None or replace(pos, in_lab=peer.pos.in_lab) != peer.pos:
                peer.last_change = now  # A badge change alone is not an idle keepalive.
            peer.pos = pos
            room.dirty = True


async def outgoing(peer: Peer, socket: WebSocket) -> None:
    sent: Snapshot | None = None
    sent_revision = -1
    last_send = 0.0
    while not peer.closed:
        await peer.changed.wait()
        peer.changed.clear()
        if peer.closed or time.time() >= peer.admission.session.ends_at:
            return
        while peer.events and not peer.closed and time.time() < peer.admission.session.ends_at:
            await asyncio.wait_for(socket.send_json(peer.events.popleft()), SEND_TIMEOUT)
        if peer.snapshot != sent or peer.space_revision != sent_revision:
            await asyncio.sleep(max(0, TICK - (time.monotonic() - last_send)))
            if peer.closed or time.time() >= peer.admission.session.ends_at:
                return
            if peer.events:
                peer.changed.set()
                continue
            current = peer.snapshot
            if sent_revision != peer.space_revision:
                sent = None  # Even a round trip between ticks needs a new baseline.
                sent_revision = peer.space_revision
            if current is None or current == sent:
                continue
            frame = encode_presence(sent, current, deltas=peer.deltas, gzip_ok=peer.gzip_presence)
            sent = current
            if frame is None:
                continue
            send = socket.send_bytes if isinstance(frame, bytes) else socket.send_text
            await asyncio.wait_for(send(frame), SEND_TIMEOUT)
            last_send = time.monotonic()


def create_app() -> FastAPI:
    origins = {s.strip().rstrip("/") for s in os.getenv("ALLOWED_ORIGIN", "").split(",") if s.strip()}
    origins -= {"*", "null"}

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        async with httpx.AsyncClient(timeout=HTTP_TIMEOUT, trust_env=False) as client:
            room = Room(Policy(client))
            app.state.room = room
            try:
                app.state.verifier = TicketVerifier(client)
            except ValueError:
                app.state.verifier = None  # Health remains available; admission fails closed.
            ticker = asyncio.create_task(room.run())
            try:
                yield
            finally:
                ticker.cancel()
                await asyncio.gather(ticker, return_exceptions=True)
                for peer in list(room.peers.values()):
                    room.retire(peer)

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.websocket("/room")
    async def campus(socket: WebSocket):
        room = app.state.room
        origin = socket.headers.getlist("origin")
        if (len(origin) != 1 or origin[0] not in origins
                or socket.scope["query_string"] or not app.state.verifier
                or room.connections >= MAX_CONNECTIONS or room.pending >= MAX_PENDING):
            await socket.close(code=1008)
            return
        room.connections += 1
        room.pending += 1
        peer = None
        tasks = []
        try:
            await socket.accept()
            async with asyncio.timeout(AUTH_TIMEOUT):
                message = await read_json(socket, 4096)
                if message.keys() != {"type", "ticket"} or message["type"] != "join":
                    return
                admission = await app.state.verifier.verify(message["ticket"])
                peer = room.admit(admission, await room.policy.current())
            room.pending -= 1
            peer.can_moderate = await room.moderator.ready()
            await asyncio.wait_for(socket.send_json({"type": "ready", "game": admission.game, "avatars": True, "lab_presence": True, "presence_sync": 1, "keepalive": True,
                "social": {"name": peer.name, "gemma": peer.can_moderate, "phrases": QUICK_REPLIES}}), SEND_TIMEOUT)
            tasks = [asyncio.create_task(incoming(room, peer, socket)), asyncio.create_task(outgoing(peer, socket))]
            done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for task in done:
                task.result()
        except (ValueError, KeyError, TypeError, AttributeError, RecursionError, TimeoutError,
                UnicodeError, httpx.HTTPError, WebSocketDisconnect, OSError):
            pass  # Never log frames, tickets or verification exceptions.
        finally:
            if peer is None:
                room.pending -= 1
            else:
                room.retire(peer)
            for task in tasks:
                task.cancel()
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)
            try:
                with suppress(RuntimeError, OSError, WebSocketDisconnect, TimeoutError):
                    await asyncio.wait_for(socket.close(code=4001 if peer and peer.replaced else 1008), SEND_TIMEOUT)
            finally:
                room.connections -= 1

    return app


app = create_app()
