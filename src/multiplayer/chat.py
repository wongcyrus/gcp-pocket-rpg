"""Optional out-of-band pairing; all state is bounded, process-local, and ephemeral."""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
import secrets
import time
from typing import TYPE_CHECKING

from src.multiplayer.moderation import QUICK_REPLIES

if TYPE_CHECKING:
    from src.multiplayer.app import Peer


ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
INVITE_SECONDS = 120


@dataclass(eq=False)
class Pair:
    owner: Peer
    expires_at: int
    code: str | None
    guest: Peer | None = None
    connected: bool = False


@dataclass
class Budget:
    invites: deque = field(default_factory=deque)
    redeems: deque = field(default_factory=deque)
    sends: deque = field(default_factory=deque)
    names: deque = field(default_factory=deque)
    last: float = field(default_factory=time.monotonic)


class Chat:
    def __init__(self) -> None:
        self.codes: dict[str, Pair] = {}
        self.pairs: dict[Peer, Pair] = {}
        self.budgets: dict[str, Budget] = {}

    def close(self, peer: Peer, *, requested: bool = False) -> None:
        pair = self.pairs.pop(peer, None)
        if not pair:
            return
        if pair.code:
            self.codes.pop(pair.code, None)
            pair.code = None
        for member in (pair.owner, pair.guest):
            if member:
                self.pairs.pop(member, None)
                member.push({"type": "chat_closed", "requested": requested and member is peer})

    def sweep(self) -> None:
        now = time.time()
        for pair in set(self.pairs.values()):
            if not pair.connected and now >= pair.expires_at:
                self.close(pair.owner)
        cutoff = time.monotonic() - 60
        self.budgets = {sub: budget for sub, budget in self.budgets.items() if budget.last > cutoff}

    def allowed(self, peer: Peer, kind: str, interval: int) -> bool:
        # The subject is class scoped. Socket replacement does not reset attempts.
        sub = peer.admission.subject
        if sub not in self.budgets and len(self.budgets) >= 1024:
            return False
        budget = self.budgets.setdefault(sub, Budget())
        now = time.monotonic()
        budget.last = now
        times = getattr(budget, kind)
        while times and times[0] <= now - interval:
            times.popleft()
        if len(times) >= 5:
            return False
        times.append(now)
        return True

    def deliver(self, peer: Peer, pair: Pair, text: str) -> None:
        other = pair.guest if pair.owner is peer else pair.owner
        if (self.pairs.get(peer) is pair and pair.connected and other and not other.closed
                and peer.space is not None and peer.space == other.space
                and not peer.closed and time.time() < peer.admission.session.ends_at):
            for member in (peer, other):
                member.push({"type": "chat_message", "text": text, "self": member is peer, "name": peer.name})
            peer.last_change = time.monotonic()

    def handle(self, peer: Peer, msg: dict, review=None) -> None:
        command = msg["type"]
        pair = self.pairs.get(peer)
        now = int(time.time())
        if pair and not pair.connected and now >= pair.expires_at:
            self.close(peer)
            pair = None
        if command == "chat_leave" and len(msg) == 1:
            if pair:
                self.close(peer, requested=True)
            else:
                peer.push({"type": "chat_closed", "requested": True})
            return
        if command == "chat_invite" and len(msg) == 1 and peer.space is not None and not pair and self.allowed(peer, "invites", 60):
            code = "".join(secrets.choice(ALPHABET) for _ in range(10))
            if code not in self.codes:
                end = min(now + INVITE_SECONDS, peer.admission.session.ends_at)
                self.codes[code] = self.pairs[peer] = Pair(peer, end, code)
                peer.push({"type": "chat_code", "code": code, "expires_at": end})
                peer.last_change = time.monotonic()
                return
        if command == "chat_redeem" and not pair and self.allowed(peer, "redeems", 60):
            code = msg.get("code")
            invite = self.codes.get(code) if isinstance(code, str) and len(code) == 10 and len(msg) == 2 else None
            if (invite and now < invite.expires_at and not invite.owner.closed
                    and peer.admission.session == invite.owner.admission.session
                    and peer.space is not None and peer.space == invite.owner.space
                    and peer.admission.subject != invite.owner.admission.subject):
                del self.codes[code]
                invite.code = None
                invite.guest = peer
                self.pairs[peer] = invite
                invite.owner.push({"type": "chat_request"})
                peer.last_change = time.monotonic()
                return
        if (command == "chat_accept" and len(msg) == 1 and pair and pair.owner is peer
                and pair.guest and not pair.guest.closed and not pair.connected
                and peer.space is not None and peer.space == pair.guest.space):
            pair.connected = True
            pair.owner.push({"type": "chat_connected"})
            pair.guest.push({"type": "chat_connected"})
            peer.last_change = time.monotonic()
            return
        if command == "chat_send" and pair and pair.connected and msg.keys() == {"type", "text"} and self.allowed(peer, "sends", 5):
            text = msg["text"]
            if text in QUICK_REPLIES:
                self.deliver(peer, pair, text)
                return
            if review and peer.custom:
                review(peer, "message", text, lambda: self.deliver(peer, pair, text))
                return
        peer.push({"type": "chat_error", "message": "Chat unavailable."})
