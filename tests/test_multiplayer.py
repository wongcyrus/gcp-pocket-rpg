"""Admission, room and real HTTP/WebSocket tests. Only the Google trust boundaries are stubbed."""
import asyncio
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from copy import deepcopy
from dataclasses import replace
from datetime import datetime, timedelta, timezone
import gzip
import json
from pathlib import Path
import socket
import sys
import threading
import time
from unittest.mock import Mock

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from fastapi.testclient import TestClient
import google.auth
from google.auth import crypt, jwt
from google.auth.transport.requests import AuthorizedSession
from google.oauth2 import id_token
import httpx
import pytest
import uvicorn
import campus_load
from websockets.asyncio.client import connect as async_connect
from websockets.exceptions import ConnectionClosed, InvalidStatus
from websockets.sync.client import connect

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.multiplayer import app as rooms
from src.multiplayer.chat import ALPHABET
from src.multiplayer.moderation import Moderator
from src.multiplayer.tickets import AUDIENCE, Admission, Session, TicketVerifier
from src.platform_api.app import create_app
from src.platform_api.routes import multiplayer as admission_api
from src.platform_api.store import MemoryStore


SIGNER = "platform-api@class-demo.iam.gserviceaccount.com"
ORIGIN = "https://campus.example"
ADMIN = {"Authorization": "Bearer instructor"}
STUDENT = {"Authorization": "Bearer student-a"}
ADMIN_ROUTE = "/api/admin/multiplayer/"
APPEARANCE = "/api/trainer/appearance"
CUSTOM_TRAINER = "amber.aabbcc.803969.2.4.6.1"
JOIN_ROUTE = "/api/multiplayer/join"
JOIN = JOIN_ROUTE + "?game=game01"
STATUS = "/api/multiplayer/status"
CLOSED = {"open": False, "ends_at": 0}


@pytest.fixture(scope="module")
def signing_key():
    key = rsa.generate_private_key(65537, 2048)
    now = datetime.now(timezone.utc)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, SIGNER)])
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(key.public_key()).serial_number(1)
            .not_valid_before(now - timedelta(days=1)).not_valid_after(now + timedelta(days=1))
            .sign(key, hashes.SHA256()).public_bytes(serialization.Encoding.PEM).decode())
    pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                            serialization.NoEncryption())
    signer = crypt.RSASigner.from_string(pem, key_id="test-key")
    return lambda claims: jwt.encode(signer, claims).decode(), cert


@pytest.fixture
def platform(monkeypatch, signing_key, tmp_path):
    for name, value in (
        ("AUTH_MODE", "firebase"), ("FIREBASE_PROJECT_ID", "campus-fixture"),
        ("EXAM_MODE", "false"), ("ADMIN_UIDS", "instructor"), ("ADMIN_EMAILS", ""),
        ("MULTIPLAYER_ENABLED", "true"), ("MULTIPLAYER_SIGNER_EMAIL", SIGNER), ("ALLOWED_ORIGIN", ORIGIN),
    ):
        monkeypatch.setenv(name, value)
    monkeypatch.delenv("GAME_PACKS_BUCKET", raising=False)
    for game in ("game01", "game02"):
        (tmp_path / game).mkdir()
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(tmp_path))
    students = {"instructor", "student-a", "student-b", "student-c"} | {f"student-{i:03d}" for i in range(100)}

    def verify(token, request, audience):
        if audience != "campus-fixture" or token not in students:
            raise ValueError("Bad fixture identity")
        return {"sub": token, "email": f"{token}@example.test"}

    def sign(_session, url, *, timeout, **kwargs):
        assert url == "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/platform-api%40class-demo.iam.gserviceaccount.com:signJwt"
        return httpx.Response(200, request=httpx.Request("POST", url), json={
            "signedJwt": signing_key[0](json.loads(kwargs["json"]["payload"])),
        })

    async_get = httpx.AsyncClient.get

    async def fetch(client, url, **kwargs):
        if str(url).startswith("https://www.googleapis.com/"):
            assert url == "https://www.googleapis.com/service_accounts/v1/metadata/x509/platform-api%40class-demo.iam.gserviceaccount.com"
            return httpx.Response(200, request=httpx.Request("GET", url), json={"test-key": signing_key[1]})
        return await async_get(client, url, **kwargs)

    monkeypatch.setattr(id_token, "verify_firebase_token", verify)
    monkeypatch.setattr(google.auth, "default", lambda scopes: (google.auth.credentials.AnonymousCredentials(), None))
    monkeypatch.setattr(AuthorizedSession, "post", sign)
    monkeypatch.setattr(httpx.AsyncClient, "get", fetch)
    store = MemoryStore()
    return create_app(store=store), store


def test_admission_gates_and_never_writes_grading(platform, monkeypatch):
    app, store = platform
    client = TestClient(app)
    store.save_mark("student-a", "game01", "mission", {"mark": 17})
    store.save_session("mission", {"status": "ready", "user_id": "student-a"})
    store.hints.add("preserve")
    store.save_platform_settings({"submissions_paused": True, "default_game": "keep"})
    client.put(APPEARANCE, headers=STUDENT, json={"avatar": "coral"}).raise_for_status()
    grading = {k: deepcopy(v) for k, v in vars(store).items() if k != "platform_settings" and not k.startswith("_")}
    assert client.get(STATUS).json()["open"] is True
    client.post(ADMIN_ROUTE + "close", headers=ADMIN).raise_for_status()
    assert client.get(STATUS).json() == CLOSED
    assert client.post(JOIN).status_code == 401
    assert client.post(JOIN, headers=STUDENT).status_code == 403
    assert client.post(ADMIN_ROUTE + "open", headers=STUDENT, json={"minutes": 45}).status_code == 403
    assert client.post(ADMIN_ROUTE + "close", headers=STUDENT).status_code == 403
    assert client.post(ADMIN_ROUTE + "resume", headers=STUDENT).status_code == 403
    assert client.get(ADMIN_ROUTE + "status", headers=STUDENT).status_code == 403
    for minutes in (0, True, "45", 181):
        assert client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": minutes}).status_code == 422
    for value in ("", "1", "false"):
        monkeypatch.setenv("MULTIPLAYER_ENABLED", value)
        assert client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 45}).status_code == 403
        assert client.get(STATUS).json() == CLOSED
    monkeypatch.setenv("MULTIPLAYER_ENABLED", "true")
    monkeypatch.setenv("EXAM_MODE", "true")
    assert client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 45}).status_code == 403
    store.save_platform_settings({"exam_mode": False})  # Effective runtime override wins.
    before = int(time.time())
    opened = client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 45}).json()
    assert opened["open"] is True and before + 2700 <= opened["ends_at"] <= int(time.time()) + 2700
    response = client.get(STATUS, headers={"Origin": ORIGIN})
    assert response.json() == opened
    assert set(opened) == {"open", "ends_at"} and response.headers["cache-control"] == "no-store"
    assert client.post(JOIN_ROUTE, headers=STUDENT).status_code == 422
    for game in ("absent", "bad game", "x" * 129):
        assert client.post(JOIN_ROUTE, headers=STUDENT, params={"game": game}).status_code == 403
    store.save_platform_settings({"games": {"game02": {"enabled": False}}})
    assert client.post(JOIN_ROUTE, headers=STUDENT, params={"game": "game02"}).status_code == 403
    no_look = client.post(JOIN, headers={"Authorization": "Bearer student-b"}, json={"avatar": "cyan"})
    assert no_look.status_code == 409 and "appearance" in no_look.json()["detail"]
    joined = client.post(JOIN, headers={**STUDENT, "Origin": ORIGIN}, json={"avatar": "amber"})
    assert joined.headers["cache-control"] == "no-store"
    assert joined.headers["etag"] == response.headers["etag"]
    assert joined.headers["access-control-expose-headers"] == response.headers["access-control-expose-headers"] == "ETag"
    assert set(joined.json()) == {"ticket", "ends_at"} and joined.json()["ends_at"] == opened["ends_at"]
    claims = jwt.decode(joined.json()["ticket"], verify=False)
    assert claims["avatar"] == "coral" and claims["game"] == "game01"
    assert claims["sid"] == response.headers["etag"].strip('"') and claims["ends_at"] == opened["ends_at"]
    assert claims["iss"] == SIGNER and claims["aud"] == AUDIENCE and claims["exp"] - claims["iat"] == 30
    assert "student-a" not in str(claims) and "@example.test" not in str(claims)
    assert client.get("/api/marks", headers={"Authorization": f"Bearer {joined.json()['ticket']}"}).status_code == 401
    monkeypatch.setenv("MULTIPLAYER_ENABLED", "false")
    assert client.get(STATUS).json() == CLOSED and client.post(JOIN, headers=STUDENT).status_code == 403
    monkeypatch.setenv("MULTIPLAYER_ENABLED", "true")
    store.save_platform_settings({"exam_mode": True})  # Even an update on another platform instance.
    assert client.get(STATUS).json() == CLOSED and client.post(JOIN, headers=STUDENT).status_code == 403
    store.save_platform_settings({"exam_mode": False, "multiplayer_ends_at": int(time.time()) - 1})
    assert client.get(STATUS).json() == CLOSED and client.post(JOIN, headers=STUDENT).status_code == 403
    assert client.post(ADMIN_ROUTE + "close", headers=ADMIN).json() == CLOSED
    assert store.platform_settings["submissions_paused"] and store.platform_settings["default_game"] == "keep"
    assert all(getattr(store, k) == v for k, v in grading.items())


def test_always_open_lease_is_shared_then_renews_with_fresh_pseudonyms(platform, monkeypatch):
    app, store = platform
    clients = [TestClient(app), TestClient(create_app(store=store))]
    clients[0].put(APPEARANCE, headers=STUDENT, json={"avatar": "rose"}).raise_for_status()
    now = int(time.time())
    monkeypatch.setattr(admission_api, "time", Mock(time=lambda: now))
    barrier = threading.Barrier(2)
    get_settings = store.get_platform_settings

    def simultaneous_initial_reads():
        settings = get_settings()
        barrier.wait(timeout=5)
        return settings

    with monkeypatch.context() as patch, ThreadPoolExecutor(max_workers=2) as pool:
        patch.setattr(store, "get_platform_settings", simultaneous_initial_reads)
        first, other = pool.map(lambda client: client.get(STATUS), clients)
    assert first.json() == other.json() and first.headers["etag"] == other.headers["etag"]
    end = first.json()["ends_at"]
    assert first.json()["open"] is True and now < end <= now + 180 * 60
    initial = get_settings()
    assert initial["multiplayer_ends_at"] == end and initial["multiplayer_session_key"] not in first.headers["etag"]
    original = jwt.decode(clients[1].post(JOIN, headers=STUDENT).json()["ticket"], verify=False)
    assert original["ends_at"] == end and original["sid"] == first.headers["etag"].strip('"')
    now = end - 1
    assert clients[0].post(ADMIN_ROUTE + "resume", headers=ADMIN).headers["etag"] == first.headers["etag"]
    assert get_settings() == initial
    now = end
    renewed = clients[1].get(STATUS)
    fresh = jwt.decode(clients[0].post(JOIN, headers=STUDENT).json()["ticket"], verify=False)
    assert renewed.json()["open"] is True and now < renewed.json()["ends_at"] <= now + 180 * 60
    assert original["sid"] != fresh["sid"] == renewed.headers["etag"].strip('"')
    assert original["sub"] != fresh["sub"] and get_settings()["multiplayer_session_key"] != initial["multiplayer_session_key"]


@pytest.mark.parametrize(("duration", "mode", "opened"), [(0, "closed", False), (-60, "scheduled", False),
                                                          (900, "scheduled", True)])
def test_legacy_class_migration_and_explicit_resume(platform, duration, mode, opened):
    app, store = platform
    client = TestClient(app)
    end = int(time.time()) + duration if duration else 0
    saved = store.save_platform_settings({"multiplayer_ends_at": end, "multiplayer_session_key": "b" * 32 if end else ""})
    status = client.get(ADMIN_ROUTE + "status", headers=ADMIN)
    assert status.json() == {"open": opened, "ends_at": end if opened else 0, "mode": mode}
    assert store.get_platform_settings() == saved  # Reading does not restart or extend a legacy class.
    resumed = client.post(ADMIN_ROUTE + "resume", headers=ADMIN)
    assert resumed.json()["open"] and resumed.headers["etag"] != status.headers.get("etag")
    assert client.get(ADMIN_ROUTE + "status", headers=ADMIN).json()["mode"] == "always"
    assert client.post(ADMIN_ROUTE + "close", headers=ADMIN).json() == CLOSED
    assert client.get(STATUS).json() == CLOSED
    assert client.post(ADMIN_ROUTE + "resume", headers=ADMIN).headers["etag"] != resumed.headers["etag"]


@pytest.mark.parametrize("mode", ["always", "closed", "scheduled"])
def test_exam_blocks_admissions_then_restores_only_always_open(platform, mode):
    client = TestClient(platform[0])
    if mode == "closed":
        client.post(ADMIN_ROUTE + "close", headers=ADMIN).raise_for_status()
    elif mode == "scheduled":
        client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 5}).raise_for_status()
    before = client.get(STATUS)
    client.put("/api/admin/config", headers=ADMIN, json={"exam_mode": True}).raise_for_status()
    assert client.get(ADMIN_ROUTE + "status", headers=ADMIN).json() == {**CLOSED, "mode": "exam"}
    assert client.post(ADMIN_ROUTE + "resume", headers=ADMIN).status_code == 403
    assert client.post(JOIN, headers=STUDENT).status_code == 403
    client.put("/api/admin/config", headers=ADMIN, json={"exam_mode": False}).raise_for_status()
    after = client.get(STATUS)
    if mode == "always":
        assert after.json()["open"] and before.headers["etag"] != after.headers["etag"]
    else:
        assert after.json() == CLOSED


def test_signer_failure_and_local_dev_identity_do_not_admit(platform, monkeypatch):
    client = TestClient(platform[0])
    client.put(APPEARANCE, headers=STUDENT, json={"avatar": "cyan"}).raise_for_status()
    client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 45}).raise_for_status()

    def slow_sign(*_):
        platform[1].save_platform_settings({"multiplayer_ends_at": 0})
        return "stale-ticket"

    monkeypatch.setattr(admission_api, "sign_ticket", slow_sign)
    assert client.post(JOIN, headers=STUDENT).status_code == 403
    client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 45}).raise_for_status()
    monkeypatch.setattr(admission_api, "sign_ticket", Mock(side_effect=RuntimeError("sensitive")))
    failed = client.post(JOIN, headers=STUDENT)
    assert failed.status_code == 503 and "sensitive" not in failed.text
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    assert client.post(JOIN, headers={"X-Dev-User": "instructor"}).status_code == 403


def test_detector_and_catches_use_the_student_and_pack_not_the_shared_sprite(platform, tmp_path):
    app, store = platform
    client = TestClient(app)
    for game, name in (("game01", "Create a bucket"), ("game02", "Create a VM")):
        task = tmp_path / game / "assignment"
        task.mkdir()
        (task / "metadata.json").write_text(json.dumps({"pokemon_id": 25, "title": name}), encoding="utf-8")
    store.save_mark("student-a", "game01", "assignment", {"passed": True, "mark": 10})

    def detector(student, game):
        response = client.get("/api/overworld/spawns", params={"game": game},
                              headers={"Authorization": f"Bearer {student}"}).raise_for_status()
        return [(m["task_id"], m["name"]) for m in response.json()["spawns"]]

    assert detector("student-a", "game01") == []
    assert detector("student-b", "game01") == [("assignment", "Create a bucket")]
    assert detector("student-a", "game02") == [("assignment", "Create a VM")]


def test_verify_requires_pinned_issuer_key_audience_scope_and_short_time(platform, signing_key):
    client = TestClient(platform[0])
    client.put(APPEARANCE, headers=STUDENT, json={"avatar": "rose"}).raise_for_status()
    client.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 45}).raise_for_status()
    ticket = client.post(JOIN, headers=STUDENT).json()["ticket"]
    claims = jwt.decode(ticket, verify=False)

    async def check():
        async with httpx.AsyncClient() as http:
            verifier = TicketVerifier(http)
            verified = await verifier.verify(ticket)
            assert verified.exp == claims["exp"] and verified.avatar == "rose" and verified.game == "game01"
            invalid = ["nonsense", "", "x" * 3073]
            for missing in ("avatar", "game"):
                invalid.append(signing_key[0]({k: v for k, v in claims.items() if k != missing}))
            for patch in (
                {"iss": "untrusted"}, {"aud": "grader"}, {"sid": "invalid"}, {"exp": claims["iat"]},
                {"exp": claims["iat"] + 31}, {"iat": claims["iat"] + 300},
                {"ends_at": claims["exp"] - 1}, {"sub": "some Firebase UID"}, {"jti": None},
                {"avatar": ["rose"]}, {"avatar": "unknown"}, {"game": []}, {"game": "game/01"},
            ):
                invalid.append(signing_key[0]({**claims, **patch}))
            # A signature from a different service account must not verify with the pinned key.
            original = rsa.generate_private_key(65537, 2048)
            invalid.append(jwt.encode(crypt.RSASigner(original, key_id="test-key"), claims).decode())
            for token in invalid:
                with pytest.raises(ValueError):
                    await verifier.verify(token)

    asyncio.run(check())


def test_policy_shares_reads_and_fails_closed(monkeypatch):
    monkeypatch.setenv("PLATFORM_API_URL", "https://platform.example")
    end = int(time.time()) + 90
    sid = "b" * 32
    replies = [(200, {"open": True, "ends_at": end}, f'"{sid}"'),
               (503, {}, ""), (200, {"open": True, "ends_at": end}, ""), (200, CLOSED, "")]
    calls = []

    def respond(req):
        calls.append(req.url.path)
        status, body, tag = replies.pop(0)
        return httpx.Response(status, json=body, headers={"etag": tag})

    async def check():
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            policy = rooms.Policy(client)
            assert await asyncio.gather(*(policy.current() for _ in range(30))) == [Session(sid, end)] * 30
            assert calls == [STATUS]
            for _ in range(3):
                policy.refresh_at = 0
                assert await policy.current() is None
            assert calls == [STATUS] * 4

    asyncio.run(check())


def participant(num, session, game="game01"):
    return Admission(session, f"{num:064x}", f"{num:032x}", int(time.time()) + 30, "cyan", game)


def test_scoped_snapshots_nearest_eight_idle_and_replacement():
    session = Session("a" * 32, int(time.time()) + 120)
    room = rooms.Room(Mock())
    peers = []
    for n in range(12):
        admit = participant(n, session)
        p = room.admit(admit, session)
        p.pos = rooms.Position("route1" if n == 1 else "cloudstarter", n, 0, "up", False, "common")
        peers.append(p)
    with pytest.raises(ValueError):
        room.admit(peers[0].admission, session)  # One use even after a disconnect.
    with pytest.raises(ValueError):
        room.admit(participant(22, session), Session("b" * 32, session.ends_at))
    room.tick(session)
    assert [p.col for _, p, _, _ in peers[0].snapshot] == list(range(2, 10))
    assert peers[1].snapshot == ()
    for p in peers:
        p.changed.clear()
    room.dirty = True
    room.tick(session)
    assert not any(p.changed.is_set() for p in peers)
    peers[2].last_change -= rooms.IDLE_TIMEOUT + 1
    room.tick(session)
    assert peers[2].closed and [p.col for _, p, _, _ in peers[0].snapshot] == list(range(3, 11))
    original = peers[0].admission
    new = room.admit(replace(original, jti="f" * 32), session)
    assert peers[0].closed and new.id != peers[0].id
    room.retire(peers[0])
    assert room.peers[original.subject] is new
    room.tick(None)
    assert not room.peers


def test_chat_single_use_consent_expiry_limits_and_disconnect():
    session = Session("a" * 32, int(time.time()) + 400)
    room = rooms.Room(Mock())
    alice, bob, third = [room.admit(participant(i, session), session) for i in range(3)]
    elsewhere = rooms.Peer(participant(3, Session("b" * 32, session.ends_at)))
    self_tab = rooms.Peer(alice.admission)
    for peer in (alice, bob, third, elsewhere, self_tab):
        peer.pos = rooms.Position("cloudstarter", 39, 37, "up", False, "common")
    chat = room.chat

    def req(peer, command, **data):
        chat.handle(peer, {"type": command, **data})

    def take(peer, kind):
        event = peer.events.popleft()
        assert event["type"] == kind
        return event

    req(alice, "chat_invite")
    invite = take(alice, "chat_code")
    code = invite["code"]
    assert len(code) == 10 and set(code) <= set(ALPHABET)
    assert 119 <= invite["expires_at"] - int(time.time()) <= 120
    for p in (self_tab, elsewhere):
        req(p, "chat_redeem", code=code)
        take(p, "chat_error")
    req(alice, "chat_invite")
    take(alice, "chat_error")
    req(bob, "chat_redeem", code=code)
    take(alice, "chat_request")
    req(third, "chat_redeem", code=code)
    take(third, "chat_error")
    req(bob, "chat_accept")
    take(bob, "chat_error")
    req(bob, "chat_send", text="not yet")
    take(bob, "chat_error")
    assert not alice.events
    req(alice, "chat_leave")
    take(alice, "chat_closed")
    take(bob, "chat_closed")
    for n in range(2):
        req(alice, "chat_invite")
        code = take(alice, "chat_code")["code"]
        if n:
            req(bob, "chat_redeem", code=code)
            take(alice, "chat_request")
        chat.pairs[alice].expires_at = int(time.time())
        chat.sweep()
        take(alice, "chat_closed")
        if n:
            take(bob, "chat_closed")
        assert code not in chat.codes and not chat.pairs
    req(alice, "chat_invite")
    code = take(alice, "chat_code")["code"]
    for _ in range(4):  # third already attempted one redemption
        req(third, "chat_redeem", code="X" * 10)
        take(third, "chat_error")
    req(third, "chat_redeem", code=code)
    take(third, "chat_error")
    req(bob, "chat_redeem", code=code)
    take(alice, "chat_request")
    req(alice, "chat_accept")
    take(alice, "chat_connected")
    take(bob, "chat_connected")
    for text in ("x" * 241, "\n"):
        req(bob, "chat_send", text=text)
        take(bob, "chat_error")
        assert not alice.events
    for _ in range(5):
        req(alice, "chat_send", text="Hello!")
        assert take(alice, "chat_message")["self"] is True
        assert take(bob, "chat_message")["self"] is False
    req(alice, "chat_send", text="rate limited")
    take(alice, "chat_error")
    assert not bob.events and not third.events
    room.retire(alice)
    take(bob, "chat_closed")
    assert not chat.codes and not chat.pairs


@contextmanager
def live_server(app):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        base = f"http://127.0.0.1:{sock.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning", access_log=False, ws_max_size=4096))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            deadline = time.monotonic() + 5
            while not server.started and thread.is_alive() and time.monotonic() < deadline:
                time.sleep(0.01)
            assert server.started
            with httpx.Client(base_url=base, timeout=3, trust_env=False) as client:
                assert client.get("/health").json() == {"status": "ok"}
                yield base, client
        finally:
            server.should_exit = True
            thread.join(5)
            assert not thread.is_alive()


@pytest.fixture
def live(platform, monkeypatch):
    with live_server(platform[0]) as (base, api):
        for who, avatar in (("student-a", CUSTOM_TRAINER), ("student-b", "rose"), ("student-c", "cyan")):
            api.put(APPEARANCE, headers={"Authorization": f"Bearer {who}"}, json={"avatar": avatar}).raise_for_status()
        monkeypatch.setenv("PLATFORM_API_URL", base)
        monkeypatch.setattr(rooms, "POLICY_INTERVAL", 0.12)
        room_app = rooms.create_app()
        with live_server(room_app) as (room_base, _):
            yield api, room_base.replace("http:", "ws:") + "/room", room_app.state.room


def send(ws, kind, **data):
    ws.send(json.dumps({"type": kind, **data}))


def recv(ws, expected):
    while True:
        message = json.loads(ws.recv(timeout=3))
        if message["type"] == expected:
            return message
        assert expected != "peers" and message["type"] == "peers"


def get_ticket(api, who, game="game01"):
    return api.post(JOIN_ROUTE, params={"game": game}, headers={"Authorization": f"Bearer {who}"}).raise_for_status().json()["ticket"]


@contextmanager
def joined(api, uri, who, game="game01"):
    ticket = get_ticket(api, who, game)
    with connect(uri, origin=ORIGIN, close_timeout=1) as ws:
        send(ws, "join", ticket=ticket)
        ready = recv(ws, "ready")
        assert ready["avatars"] is True and ready["game"] == game and ready["keepalive"] is True
        yield ws


def test_loopback_private_pair_movement_and_no_third_party_delivery(live):
    api, uri, _ = live
    with joined(api, uri, "student-a") as alice, joined(api, uri, "student-b") as bob, joined(api, uri, "student-c") as third:
        movement = {"floor": "cloudstarter", "room": "common", "col": 39, "row": 37, "dir": "up", "moving": False}
        send(alice, "move", **movement)
        send(bob, "move", **{**movement, "row": 38})
        send(third, "move", **{**movement, "floor": "sanctuary", "col": 41, "row": 35})
        peer = recv(bob, "peers")["peers"][0]
        alias = peer.pop("name")
        peer_id = peer.pop("id")
        assert peer_id not in ("student-a", "student-b") and peer == {**movement, "avatar": CUSTOM_TRAINER, "in_lab": False}
        assert recv(third, "peers") == {"type": "peers", "peers": []}
        send(alice, "move", **movement, in_lab=True)
        busy = recv(bob, "peers")["peers"]
        assert busy == [{**peer, "name": alias, "id": peer_id, "in_lab": True}]
        send(alice, "move", **movement, in_lab=True)
        with pytest.raises(TimeoutError):
            bob.recv(timeout=rooms.TICK * 2)
        send(alice, "move", **movement, in_lab=False)
        assert recv(bob, "peers")["peers"] == [{**busy[0], "in_lab": False}]
        send(alice, "chat_invite")
        code = recv(alice, "chat_code")["code"]
        send(bob, "chat_redeem", code=code)
        assert recv(alice, "chat_request") == {"type": "chat_request"}
        send(alice, "chat_accept")
        for ws in (alice, bob):
            assert recv(ws, "chat_connected") == {"type": "chat_connected"}
        send(bob, "chat_send", text="Unreviewed text")
        recv(bob, "chat_error")
        send(bob, "social_enable")
        send(bob, "nickname", name="Unreviewed")
        assert recv(bob, "social_rejected")["kind"] == "name"
        send(bob, "nickname", name="Cobalt Circuit")
        assert recv(bob, "social_profile") == {"type": "social_profile", "name": "Cobalt Circuit", "custom": False}
        send(alice, "nickname", name="cobalt circuit")
        assert recv(alice, "social_rejected")["kind"] == "name"
        send(bob, "nickname", name="Jade Otter")
        assert recv(bob, "social_profile") == {"type": "social_profile", "name": "Jade Otter", "custom": False}
        assert recv(alice, "peers")["peers"][0]["name"] == "Jade Otter"
        text = "Ready for the lab?"
        send(bob, "chat_send", text=text)
        for ws, self_ in ((alice, False), (bob, True)):
            event = recv(ws, "chat_message")
            sender = event.pop("name")
            assert sender == "Jade Otter" and event == {"type": "chat_message", "text": text, "self": self_}
        assert alias and alias != "student-a"
        send(alice, "chat_leave")
        assert recv(alice, "chat_closed") == {"type": "chat_closed", "requested": True}
        assert recv(bob, "chat_closed") == {"type": "chat_closed", "requested": False}
        send(bob, "chat_leave")
        assert recv(bob, "chat_closed") == {"type": "chat_closed", "requested": True}
        with pytest.raises(TimeoutError):
            third.recv(timeout=0.3)


def test_room_comes_from_map_bounds_not_a_client_scope_or_lab_details():
    movement = {"type": "move", "floor": "cloudstarter", "col": 40, "row": 30, "dir": "up", "moving": False}
    assert rooms.Position.parse(movement).room == "r34_4"
    assert rooms.Position.parse({**movement, "row": 31}).room == "common"
    for extra in ({"in_lab": "ready"}, {"in_lab": 1}, {"in_lab": True, "task_id": "bucket-lab"},
                  {"game": "game02"}, {"room": "common"}, {"room": []}, {"floor": "unknown"}, {"row": 78}):
        with pytest.raises(ValueError):
            rooms.Position.parse({**movement, **extra})


def test_loopback_world_and_doorway_isolate_badges_invites_and_active_chat(live):
    api, uri, _ = live
    with (joined(api, uri, "student-a") as alice, joined(api, uri, "student-b") as bob,
          joined(api, uri, "student-c", "game02") as carol):
        inside = {"floor": "cloudstarter", "col": 40, "row": 30, "dir": "up", "moving": False}
        outside = {**inside, "row": 31}
        send(alice, "presence_sync", gzip=False)
        send(alice, "move", **inside, in_lab=True)
        send(bob, "move", **outside)
        send(carol, "move", **inside)
        for ws in (alice, bob, carol):
            assert recv(ws, "peers")["peers"] == []
        send(alice, "chat_invite")
        code = recv(alice, "chat_code")["code"]
        for ws in (bob, carol):
            send(ws, "chat_redeem", code=code)
            recv(ws, "chat_error")
        send(bob, "move", **inside)
        assert recv(bob, "peers")["peers"][0]["in_lab"] is True
        assert recv(alice, "peers")["peers"][0]["avatar"] == "rose"
        send(bob, "chat_redeem", code=code)
        recv(alice, "chat_request")
        send(alice, "chat_accept")
        for ws in (alice, bob):
            recv(ws, "chat_connected")
        send(bob, "move", **outside)
        for ws in (alice, bob):
            recv(ws, "chat_closed")
            assert recv(ws, "peers")["peers"] == []
        send(bob, "chat_send", text="Hello!")
        recv(bob, "chat_error")
        send(alice, "chat_invite")
        old_code = recv(alice, "chat_code")["code"]
        send(alice, "move", **outside)
        recv(alice, "chat_closed")
        send(bob, "chat_redeem", code=old_code)
        recv(bob, "chat_error")
        with pytest.raises(TimeoutError):
            carol.recv(timeout=2 * rooms.TICK)


def test_presence_wire_sizes_and_membership():
    def entry(i, floor="plaza", room="common"):
        return (f"fixturepeerid00{i}", rooms.Position(floor, 20+i, 24, "up", False, room), "cyan", f"Campus trainer {i}")

    view = tuple(entry(i) for i in range(8))
    full = rooms.encode_presence(None, view, deltas=True, gzip_ok=False)
    packed = rooms.encode_presence(None, view, deltas=True, gzip_ok=True)
    assert gzip.decompress(packed).decode() == full and len(packed) < len(full.encode())
    updated = list(view)
    id_, pos, avatar, name = updated[0]
    updated[0] = (id_, replace(pos, in_lab=True), avatar, name)
    flag = rooms.encode_presence(view, updated, deltas=True, gzip_ok=True)
    assert json.loads(flag) == {"type": "peer_delta", "set": [{"id": id_, "in_lab": True}]}
    assert isinstance(flag, str) and len(flag) < len(full) / 4
    turn = rooms.encode_presence(view, (*view[1:], entry(8)), deltas=True, gzip_ok=False)
    assert json.loads(turn)["drop"] == [id_] and json.loads(turn)["set"][0]["floor"] == "plaza"
    assert rooms.encode_presence(view, view[::-1], deltas=True, gzip_ok=True) is None
    assert json.loads(rooms.encode_presence(view, (entry(9, "roof"),), deltas=True, gzip_ok=True))["type"] == "peers"
    assert json.loads(rooms.encode_presence(view, (entry(9, room="r34_4"),), deltas=True, gzip_ok=False))["type"] == "peers"


def test_loopback_saved_appearance_ignores_later_put_and_legacy_avatar_frames(live):
    api, uri, _ = live
    pose = {"floor": "cloudstarter", "col": 1, "row": 2, "dir": "up", "moving": False}
    with joined(api, uri, "student-a") as alice, joined(api, uri, "student-b") as bob:
        send(alice, "avatar", id="cyan")
        send(alice, "move", **pose)
        send(bob, "move", **pose)
        first = recv(bob, "peers")["peers"]
        if not first:  # Bob's initial pose may arrive first on the other connection.
            first = recv(bob, "peers")["peers"]
        assert len(first) == 1 and first[0]["avatar"] == CUSTOM_TRAINER
        repeat = api.put(APPEARANCE, headers=STUDENT, json={"avatar": "rose"})
        assert repeat.status_code == 200 and repeat.json() == {"avatar": CUSTOM_TRAINER}
        send(alice, "avatar", id="rose")
        with pytest.raises(TimeoutError):
            bob.recv(timeout=rooms.TICK * 2)
        send(alice, "move", **{**pose, "col": 2})
        assert recv(bob, "peers")["peers"] == [{**first[0], "col": 2}]
        send(alice, "avatar", id="not-a-preset")
        with pytest.raises(ConnectionClosed):
            while True:
                alice.recv(timeout=3)
        assert recv(bob, "peers")["peers"] == []


def test_loopback_gemma_approval_rejection_and_outage(live, monkeypatch):
    api, uri, room = live
    monkeypatch.setenv("CAMPUS_GEMMA_MODEL", "gemma4:e2b")
    reviewed = []

    def model(req):
        if req.url.path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name": "gemma4:e2b"}]})
        assert req.url.path == "/api/chat" and req.url.host == "127.0.0.1"
        payload = json.loads(req.content)
        candidate = payload["messages"][1]["content"]
        reviewed.append(candidate)
        if candidate == "Outage":
            raise httpx.ConnectError("offline")
        result = "ALLOW" if candidate in ("Cloud Wren", "Let's study storage.") else "BLOCK"
        return httpx.Response(200, json={"done": True, "model": payload["model"], "message": {"content": result}})

    client = httpx.AsyncClient(transport=httpx.MockTransport(model))
    room.moderator = Moderator(client)
    try:
        with joined(api, uri, "student-a") as alice, joined(api, uri, "student-b") as bob:
            for ws in (alice, bob):
                send(ws, "move", floor="cloudstarter", col=39, row=37, dir="up", moving=False)
            send(alice, "social_enable")
            original = recv(alice, "social_profile")["name"]
            send(alice, "social_fixed")
            assert recv(alice, "social_profile")["custom"] is False
            send(alice, "nickname", name="Cloud Wren")
            assert recv(alice, "social_profile") == {"type": "social_profile", "name": "Cloud Wren", "custom": False}
            assert reviewed == ["Cloud Wren"]
            send(alice, "nickname", name="Test rejection")
            assert recv(alice, "social_rejected")["kind"] == "name"
            send(alice, "social_enable")
            assert recv(alice, "social_profile")["name"] == "Cloud Wren"
            send(bob, "nickname", name="Jade Otter")
            assert recv(bob, "social_profile")["name"] == "Jade Otter"
            send(alice, "chat_invite")
            send(bob, "chat_redeem", code=recv(alice, "chat_code")["code"])
            recv(alice, "chat_request")
            send(alice, "chat_accept")
            for ws in (alice, bob):
                recv(ws, "chat_connected")
            send(alice, "chat_send", text="Test rejection")
            assert recv(alice, "social_rejected")["kind"] == "message"
            send(alice, "chat_send", text="Let's study storage.")
            assert recv(bob, "chat_message") == {"type": "chat_message", "text": "Let's study storage.",
                                                "self": False, "name": "Cloud Wren"}
            recv(alice, "chat_message")
            send(alice, "nickname", name="Outage")
            assert recv(alice, "social_profile") == {"type": "social_profile", "custom": False,
                                                      "gemma": False, "name": original}
            assert recv(bob, "social_profile") == {"type": "social_profile", "custom": False,
                                                    "gemma": False, "name": "Jade Otter"}
            assert "Jade Otter" not in reviewed
            send(alice, "chat_send", text="Another unchecked message.")
            recv(alice, "chat_error")
            send(alice, "chat_send", text="Thank you!")
            assert recv(bob, "chat_message")["name"] == original
            assert "Another unchecked message." not in reviewed and "Thank you!" not in reviewed
    finally:
        asyncio.run(client.aclose())


def test_moderation_rejects_personal_data_and_ambiguous_model_output(monkeypatch):
    monkeypatch.setenv("CAMPUS_GEMMA_MODEL", "gemma4:e2b")
    calls = []

    def respond(req):
        calls.append(req.url.path)
        return httpx.Response(200, json={"done": True, "model": "gemma4:e2b",
                                         "message": {"content": "Not sure: ALLOW or BLOCK"}})

    async def check():
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            moderator = Moderator(client)
            assert await moderator.review("name", "Teacher") == "block"
            assert await moderator.review("message", "name@example.invalid") == "block"
            assert await moderator.review("message", "Can we meet?") == "unavailable"
            assert calls == ["/api/chat"]

    asyncio.run(check())


def test_loopback_100_authenticated_students_share_only_the_nearest_eight(live, platform):
    api, uri, _ = live
    count = 100
    for i in range(count):
        platform[1].choose_trainer_avatar(f"student-{i:03d}", "cyan")

    async def exercise():
        sockets = {}
        joining = asyncio.Semaphore(8)
        async with httpx.AsyncClient(base_url=api.base_url, timeout=5, trust_env=False) as client:
            async def join_student(i):
                async with joining:
                    response = await client.post(JOIN, headers={"Authorization": f"Bearer student-{i:03d}"})
                    ticket = response.raise_for_status().json()["ticket"]
                    ws = sockets[i] = await async_connect(uri, origin=ORIGIN, compression=None, open_timeout=4, close_timeout=1)
                    await ws.send(json.dumps({"type": "join", "ticket": ticket}))
                    assert json.loads(await ws.recv())["type"] == "ready"

            async def check_neighbors(i):
                ws = sockets[i]
                await ws.send(json.dumps({"type": "move", "floor": "cloudstarter", "col": i,
                                          "row": 37, "dir": "up", "moving": False}))
                expected = set(sorted((j for j in range(count) if j != i), key=lambda j: abs(i - j))[:8])
                while True:
                    packet = json.loads(await ws.recv())
                    peers = packet["peers"]
                    assert packet["type"] == "peers" and len(peers) <= 8
                    assert len({p["id"] for p in peers}) == len(peers)
                    if {p["col"] for p in peers} == expected:
                        return

            try:
                async with asyncio.TaskGroup() as group:
                    for i in range(count):
                        group.create_task(join_student(i))
                # All 100 signed sockets are simultaneously resident before any position is published.
                async with asyncio.TaskGroup() as group:
                    for i in range(count):
                        group.create_task(check_neighbors(i))
                # Rejoin a settled classroom using compressed presence; legacy neighbors stay on JSON.
                await sockets[0].close()
                await join_student(0)
                observer = sockets[0]
                await observer.send(json.dumps({"type": "presence_sync", "gzip": True}))
                pose = {"type": "move", "floor": "cloudstarter", "col": 0, "row": 37, "dir": "up", "moving": False}
                await observer.send(json.dumps(pose))
                baseline = json.loads(gzip.decompress(await observer.recv()))
                assert [p["col"] for p in baseline["peers"]] == list(range(1, 9))
                await sockets[1].send(json.dumps({**pose, "col": 1, "in_lab": True}))
                delta = await observer.recv()
                assert isinstance(delta, str) and json.loads(delta) == {
                    "type": "peer_delta", "set": [{"id": baseline["peers"][0]["id"], "in_lab": True}],
                }
            finally:
                await asyncio.gather(*(ws.close() for ws in sockets.values()), return_exceptions=True)

    asyncio.run(asyncio.wait_for(exercise(), timeout=30))


def test_deployed_load_driver_checks_all_four_spaces(live, monkeypatch):
    api, uri, _ = live
    monkeypatch.setattr(campus_load, "ROUNDS", 2)
    users = [{"Authorization": f"Bearer student-{i:03d}"} for i in range(40)]
    result = asyncio.run(campus_load.exercise(str(api.base_url).rstrip("/"), uri, ORIGIN, users))
    assert result["simultaneous_students"] == 40 and result["view_convergence_p95_ms"] > 0
    assert result["gzip_frames"] > 0 and result["delta_frames"] > 0


@pytest.mark.parametrize("reason", ["close", "exam", "unavailable", "idle"])
def test_loopback_active_policy_and_idle_disconnect(live, monkeypatch, reason):
    api, uri, room = live
    with joined(api, uri, "student-a") as ws:
        if reason == "close":
            assert api.post(ADMIN_ROUTE + "close", headers=ADMIN).json() == CLOSED
            # Reopening immediately (even with the same ends_at) is a new class.
            api.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 45}).raise_for_status()
        elif reason == "exam":
            api.put("/api/admin/config", headers=ADMIN, json={"exam_mode": True}).raise_for_status()
            assert api.get(STATUS).json() == CLOSED
        elif reason == "unavailable":
            async def lost(*args):
                raise httpx.ConnectError("offline")
            monkeypatch.setattr(room.policy.client, "get", lost)
        else:
            monkeypatch.setattr(rooms, "IDLE_TIMEOUT", 0.1)
        with pytest.raises(ConnectionClosed) as closed:
            ws.recv(timeout=3)
        assert closed.value.rcvd.code == 1008


def test_loopback_replacement_notifies_only_the_retired_socket(live):
    api, uri, _ = live
    with joined(api, uri, "student-a") as old, joined(api, uri, "student-a") as current:
        with pytest.raises(ConnectionClosed) as closed:
            old.recv(timeout=3)
        assert closed.value.rcvd.code == 4001
        send(current, "move", floor="cloudstarter", col=1, row=1, dir="up", moving=False)
        assert recv(current, "peers")["peers"] == []
        api.post(ADMIN_ROUTE + "close", headers=ADMIN).raise_for_status()
        with pytest.raises(ConnectionClosed) as paused:
            current.recv(timeout=3)
        assert paused.value.rcvd.code == 1008


def test_loopback_positioned_heartbeats_stay_quiet_then_expire(live, monkeypatch):
    api, uri, room = live
    with joined(api, uri, "student-a") as ws:
        send(ws, "move", floor="cloudstarter", col=1, row=1, dir="up", moving=False)
        assert recv(ws, "peers")["peers"] == []
        peer = next(iter(room.peers.values()))
        initial = peer.last_change
        pos, name = peer.pos, peer.name
        monkeypatch.setattr(rooms, "IDLE_TIMEOUT", 1.2)
        while time.monotonic() - initial < rooms.IDLE_TIMEOUT + rooms.TICK:
            send(ws, "present")
            with pytest.raises(TimeoutError):
                ws.recv(timeout=.3)
        assert peer.last_change > initial and peer.pos == pos and peer.name == name
        with pytest.raises(ConnectionClosed) as idle:
            ws.recv(timeout=3)
        assert idle.value.rcvd.code == 1008


@pytest.mark.parametrize("positioned", [False, True])
def test_loopback_heartbeat_requires_position_and_no_extra_fields(live, positioned):
    api, uri, _ = live
    with joined(api, uri, "student-a") as ws:
        if positioned:
            send(ws, "move", floor="cloudstarter", col=1, row=1, dir="up", moving=False)
            recv(ws, "peers")
        send(ws, "present", **({"name": "ignored"} if positioned else {}))
        with pytest.raises(ConnectionClosed) as rejected:
            ws.recv(timeout=3)
        assert rejected.value.rcvd.code == 1008


def test_loopback_enforces_deadline_without_another_policy_read(live, platform, monkeypatch):
    api, uri, _ = live
    api.post(ADMIN_ROUTE + "open", headers=ADMIN, json={"minutes": 1}).raise_for_status()
    end = int(time.time()) + 2
    platform[1].save_platform_settings({"multiplayer_ends_at": end})
    monkeypatch.setattr(rooms, "POLICY_INTERVAL", 60)
    ticket = get_ticket(api, "student-b")
    assert jwt.decode(ticket, verify=False)["exp"] == end
    with connect(uri, origin=ORIGIN) as ws:
        send(ws, "join", ticket=ticket)
        recv(ws, "ready")
        with pytest.raises(ConnectionClosed) as closed:
            ws.recv(timeout=4)
        assert closed.value.rcvd.code == 1008 and api.get(STATUS).json() == CLOSED
        assert api.post(JOIN, headers=STUDENT).status_code == 403


def test_loopback_bounds_concurrent_sockets_and_input_rate(live, monkeypatch):
    api, uri, _ = live
    monkeypatch.setattr(rooms, "MAX_CONNECTIONS", 1)
    with joined(api, uri, "student-a") as ws:
        with pytest.raises(InvalidStatus):
            with connect(uri, origin=ORIGIN):
                pass
        with pytest.raises(ConnectionClosed) as closed:
            for _ in range(50):
                send(ws, "move", floor="cloudstarter", col=1, row=1, dir="up", moving=False)
            while True:
                ws.recv(timeout=2)
        assert closed.value.rcvd.code == 1008


def test_loopback_rejects_missing_origin_wrong_frames_replay_and_stale_tickets(live, monkeypatch):
    api, uri, room = live
    for origin in (None, "https://campus.example.other", "null"):
        with pytest.raises(InvalidStatus):
            with connect(uri, origin=origin):
                pass
    with pytest.raises(InvalidStatus):
        with connect(uri + "?test=not-a-ticket", origin=ORIGIN):
            pass
    ticket = get_ticket(api, "student-a")
    with connect(uri, origin=ORIGIN) as ws:
        send(ws, "join", ticket=ticket)
        recv(ws, "ready")
        send(ws, "move", floor="cloudstarter", col=True, row=1, dir="up", moving=False)
        with pytest.raises(ConnectionClosed):
            ws.recv(timeout=3)
    for message in ({"type": "join", "ticket": ticket}, {"type": "join", "ticket": "invalid"}, {"type": "chat_invite"}):
        with connect(uri, origin=ORIGIN) as ws:
            ws.send(json.dumps(message))
            with pytest.raises(ConnectionClosed) as closed:
                ws.recv(timeout=3)
            assert closed.value.rcvd.code == 1008
    monkeypatch.setattr(rooms, "AUTH_TIMEOUT", 0.12)
    with connect(uri, origin=ORIGIN) as ws:
        with pytest.raises(ConnectionClosed):
            ws.recv(timeout=3)
    stale = get_ticket(api, "student-b")
    api.post(ADMIN_ROUTE + "close", headers=ADMIN).raise_for_status()
    time.sleep(rooms.POLICY_INTERVAL + .03)
    with connect(uri, origin=ORIGIN) as ws:
        send(ws, "join", ticket=stale)
        with pytest.raises(ConnectionClosed):
            ws.recv(timeout=3)
