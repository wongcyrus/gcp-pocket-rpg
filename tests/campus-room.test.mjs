import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { CampusRoom, roomEndpoint } from "../web-game/campus-room.js";
import { applyPresence } from "../web-game/campus-presence.js";
import { mountCampusChat, validChatText } from "../web-game/campus-chat.js";

const settle = () => new Promise((resolve) => setImmediate(resolve));

function fixture(t, overrides = {}) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 10_000 });
  const ends_at = 2010;
  const url = "wss://campus.example/room";
  const doc = new EventTarget();
  const win = new EventTarget();
  const sockets = [], calls = [];
  const pose = { floor: "plaza", room: "common", col: 10, row: 5, dir: "right", moving: false };
  const room = new CampusRoom({ doc, win, url, eligible: () => true, getGame: () => "game01",
    getPosition: () => pose, getBounds: () => ({ cols: 112, rows: 78 }), onChange() {},
    async request(path, options) {
      calls.push([path, options]);
      return path.endsWith("/status") ? { open: true, ends_at } : { ticket: `t${calls.length}`, ends_at };
    },
    openSocket(endpoint) {
      assert.equal(endpoint, url);
      const socket = { readyState: 1, bufferedAmount: 0, frames: [],
        send(raw) { this.frames.push(JSON.parse(raw)); }, close() { this.readyState = 3; },
        message(frame) { this.onmessage({ data: JSON.stringify(frame) }); } };
      sockets.push(socket);
      return socket;
    }, ...overrides,
  });
  async function join() {
    room.join();
    await settle();
    const socket = sockets.at(-1);
    socket.onopen();
    socket.message({ type: "ready", game: room.getGame() });
    return socket;
  }
  return { room, doc, win, sockets, pose, calls, join, tick: (ms) => t.mock.timers.tick(ms) };
}

test("no configured secure endpoint, ineligible user or hidden tab makes no requests", (t) => {
  const f = fixture(t);
  for (const bad of [undefined, "", "/room", "ws://campus.example/room",
    "wss://campus.example/room?user=one", "wss://user@campus.example/room"]) {
    assert.equal(roomEndpoint(bad), null);
  }
  f.room.url = null;
  f.room.join();
  f.room.url = "wss://campus.example/room";
  f.room.eligible = () => false;
  f.room.join();
  f.room.eligible = () => true;
  f.doc.hidden = true;
  f.room.join();
  assert.equal(f.calls.length, 0);
});

test("send only the ticket before ready; preserve a short tap, bound corrections and send the final stop", async (t) => {
  const f = fixture(t);
  f.room.join();
  await settle();
  const [s] = f.sockets;
  s.onopen();
  f.room.move();
  assert.deepEqual(s.frames, [{ type: "join", ticket: "t2" }]);
  assert.equal(f.calls[1][1].method, "POST");
  assert.equal(f.calls[1][0], "/api/multiplayer/join?game=game01");
  s.message({ type: "ready", game: "game01" });
  assert.deepEqual(s.frames[1], { type: "move", ...f.pose });
  f.pose.moving = true;
  f.room.move();
  f.pose.col++;
  f.pose.moving = false;
  f.room.move();
  f.tick(150); f.tick(150);
  assert.deepEqual(s.frames.slice(2).map((p) => [p.col, p.moving]), [[10, true], [11, false]]);
  f.tick(200);
  f.pose.moving = true;
  f.room.move();
  for (let i = 0; i < 22; i++) {
    f.tick(100);
    f.pose.col++;
    f.room.move();
  }
  assert.equal(s.frames.length, 7, "continuous walking sends one correction per second, not per tile");
  f.pose.dir = "up"; f.room.move();
  f.pose.row--; f.pose.moving = false; f.room.move(); f.tick(150);
  assert.deepEqual(s.frames.slice(-2).map((p) => [p.dir, p.moving]), [["up", true], ["up", false]]);
  const stopped = s.frames.length;
  for (let i = 0; i < 100; i++) { f.tick(100); f.room.move(); }
  assert.equal(s.frames.length, stopped);
  f.pose.floor = "roof"; f.room.move();
  assert.equal(s.frames.at(-1).floor, "roof");
  f.room.leave();
});

test("peers are bounded, floor-local, interpolated, and removed on floor change/empty snapshot", async (t) => {
  const f = fixture(t);
  const s = await f.join();
  const p = { ...f.pose, id: "other" };
  const peers = (list) => s.message({ type: "peers", peers: list });
  peers([p, { ...p, id: "away", floor: "roof" }, { ...p, id: "next-door", room: "r34_4" }, { ...p, id: "bad", col: -1 }]);
  assert.equal(f.room.peers.size, 1);
  peers([{ ...p, col: 12 }]);
  let point;
  f.room.draw("plaza", (col) => { point = col; }, performance.now() + 65);
  assert.ok(point > 10 && point < 12);
  peers(Array.from({ length: 12 }, (_, i) => ({ ...p, id: `student-${i}` })));
  assert.equal(f.room.peers.size, 8);
  f.pose.floor = "roof"; f.room.move();
  assert.equal(f.room.peers.size, 0);
  peers([p]);
  assert.equal(f.room.peers.size, 0);
  peers([{ ...p, floor: "roof" }]); peers([]);
  assert.equal(f.room.peers.size, 0);
  f.room.leave();
});

test("compressed presence and subsequent patches arrive in order without losing unrelated peer fields", async (t) => {
  let finish;
  const done = new Promise((resolve) => { finish = resolve; });
  const f = fixture(t, { onChat: () => finish() });
  f.room.join(); await settle();
  const [s] = f.sockets;
  s.onopen(); s.message({ type: "ready", game: "game01", presence_sync: 1 });
  assert.deepEqual(s.frames[1], { type: "presence_sync", gzip: true });
  const full = { type: "peers", peers: [{ ...f.pose, id: "a", avatar: "rose", name: "Student A" }, { ...f.pose, id: "b" }] };
  s.onmessage({ data: Uint8Array.from(gzipSync(JSON.stringify(full))).buffer });
  s.message({ type: "peer_delta", set: [{ id: "a", in_lab: true }], drop: ["b"] });
  s.message({ type: "chat_closed" });
  await done;
  assert.deepEqual([...f.room.peers.keys()], ["a"]);
  const peer = f.room.peers.get("a");
  assert.ok(peer.inLab && peer.avatar === "rose" && peer.name === "Student A" && peer.col === f.pose.col);
  f.room.leave();
});

test("a partial patch cannot become a new baseline", () => {
  assert.throws(() => applyPresence(null, { type: "peer_delta", set: [{ id: "a", in_lab: true }] }));
  assert.throws(() => applyPresence(new Map(), { type: "peer_delta", set: [{ id: "a", col: 1 }] }));
});

test("crossing a doorway clears badges and delays chat until the scoped move is sent", async (t) => {
  let changes = 0;
  const f = fixture(t, { onSpaceChange: () => changes++ });
  const s = await f.join();
  const peer = { ...f.pose, in_lab: true, id: "classmate" };
  s.message({ type: "peers", peers: [peer] });
  f.pose.room = "r4_11";
  f.room.move();
  assert.equal(changes, 1);
  assert.equal(f.room.peers.size, 0);
  assert.equal(f.room.sendChat({ type: "chat_invite" }), false);
  s.message({ type: "peers", peers: [peer] }); // In flight from the common area.
  assert.equal(f.room.peers.size, 0);
  f.tick(150);
  assert.equal(s.frames.at(-1).room, "r4_11");
  assert.equal(f.room.sendChat({ type: "chat_invite" }), true);
  s.message({ type: "peers", peers: [{ ...peer, room: "r4_11" }] });
  assert.ok(f.room.peers.get("classmate").inLab);
  f.room.leave();
});

test("an unscoped or differently scoped ready never sends a pose; retries cannot change worlds", async (t) => {
  let game = "game01";
  const f = fixture(t, { getGame: () => game });
  for (const wrong of [undefined, "game02"]) {
    f.room.join(); await settle();
    const s = f.sockets.at(-1);
    s.onopen(); s.message({ type: "ready", game: wrong });
    assert.equal(f.room.phase, "offline");
    assert.deepEqual(s.frames.map((x) => x.type), ["join"]);
  }
  (await f.join()).onclose({ code: 1006 });
  game = "game02";
  f.tick(1000); await settle();
  assert.equal(f.room.phase, "offline");
  const s = await f.join();
  assert.equal(f.calls.at(-1)[0], "/api/multiplayer/join?game=game02");
  assert.equal(s.frames.at(-1).type, "move");
  f.room.leave();
});

test("only negotiated lab presence is sent, including stationary changes, without extending idle time", async (t) => {
  const f = fixture(t);
  f.pose.inLab = true;
  const legacy = await f.join();
  assert.ok(!("in_lab" in legacy.frames.at(-1)));
  legacy.onclose({ code: 1006 });
  f.tick(1000); await settle();
  const s = f.sockets.at(-1);
  s.onopen(); s.message({ type: "ready", game: "game01", lab_presence: true });
  const { inLab, ...coordinates } = f.pose;
  assert.deepEqual(s.frames.at(-1), { type: "move", ...coordinates, in_lab: true });
  f.tick(58_000);
  f.pose.inLab = false; f.room.move();
  assert.deepEqual(s.frames.at(-1), { type: "move", ...coordinates, in_lab: false });
  const sent = s.frames.length;
  f.room.move(); f.tick(999);
  assert.equal(s.frames.length, sent);
  f.tick(1);
  assert.equal(f.room.phase, "offline");
});

test("disconnect retries use fresh admissions, stop at budget or when instructor closes", async (t) => {
  const f = fixture(t);
  let socket = await f.join();
  const tickets = new Set([socket.frames[0].ticket]);
  for (const delay of [1000, 2500, 5000]) {
    socket.onclose({ code: 1006 });
    assert.equal(f.room.phase, "retrying");
    const n = f.sockets.length;
    f.tick(delay - 1); await settle();
    assert.equal(f.sockets.length, n);
    f.tick(1); await settle();
    socket = f.sockets.at(-1);
    socket.onopen(); socket.message({ type: "ready", game: "game01" });
    tickets.add(socket.frames[0].ticket);
  }
  socket.onclose({ code: 1006 }); f.tick(20_000); await settle();
  assert.equal(f.room.phase, "offline");
  assert.equal(f.sockets.length, 4);
  assert.equal(tickets.size, 4);
  socket = await f.join();
  socket.onclose({ code: 1008 }); f.tick(20_000); await settle();
  assert.equal(f.room.phase, "offline");
  assert.equal(f.sockets.length, 5);
});

test("a saved name waits for admission and is resubmitted once on reconnect, even without Gemma", async (t) => {
  const f = fixture(t);
  const ready = { type: "ready", game: "game01", social: { name: "Random", phrases: [], gemma: false } };
  f.room.setTrainerName("Jade Otter");
  assert.equal(f.calls.length, 0);
  f.room.join(); await settle();
  const first = f.sockets[0];
  first.onopen();
  assert.deepEqual(first.frames, [{ type: "join", ticket: "t2" }]);
  first.message(ready);
  f.room.setTrainerName("Jade Otter");
  f.room.setTrainerName("Azure Fox");
  assert.deepEqual(first.frames.filter(p => p.type === "nickname"), [
    { type: "nickname", name: "Jade Otter" }, { type: "nickname", name: "Azure Fox" },
  ]);
  first.onclose({ code: 1006 });
  f.tick(1000); await settle();
  const second = f.sockets[1];
  second.onopen(); second.message(ready);
  assert.deepEqual(second.frames.filter(p => p.type === "nickname"), [{ type: "nickname", name: "Azure Fox" }]);
  f.room.leave();
});

test("peer looks come from the room and unknown presets use the default sprite", async (t) => {
  const f = fixture(t);
  const current = await f.join();
  for (const [raw, expected] of [["indigo", "indigo"], ["rose", "rose"], ["unknown", "cyan"]]) {
    current.message({ type: "peers", peers: [{ id: "peer", ...f.pose, avatar: raw }] });
    let drawn;
    f.room.draw("plaza", (_col, _row, _dir, _moving, avatar) => { drawn = avatar; });
    assert.equal(drawn, expected);
  }
  f.room.leave();
});

test("shared campus waits through closure, renews admission, and stays present while stationary", async t => {
  let open = false, joins = 0;
  const f = fixture(t, { async request(path) {
    if (path.endsWith("/status")) return { open, ends_at: open ? 2010 : 0 };
    return { ticket: `t${++joins}`, ends_at: 2010 };
  } });
  f.room.follow(true); await settle();
  assert.equal(f.room.phase, "offline");
  assert.equal(joins, 0);
  open = true; f.tick(2100); await settle();
  const first = f.sockets[0];
  first.onopen(); first.message({ type: "ready", game: "game01", keepalive: true });
  f.doc.hidden = true; f.doc.dispatchEvent(new Event("visibilitychange"));
  for (let i = 0; i < 3; i++) f.tick(25_000);
  assert.equal(f.room.phase, "online");
  assert.equal(first.frames.filter(p => p.type === "present").length, 3);
  f.doc.hidden = false;
  first.onclose({ code: 4001 });
  f.tick(60_000); await settle();
  assert.equal(joins, 1, "a replaced tab must not take back the trainer automatically");
  f.room.join(); await settle();
  assert.equal(joins, 2);
  f.room.follow(false); f.tick(120_000); await settle();
  assert.equal(joins, 2, "signing out cancels all automatic admission attempts");
});

test("stale tickets, hanging joins, expired windows and hidden or idle players cannot reconnect", async (t) => {
  let grant, deadline = 12;
  const f = fixture(t, { async request(path) {
    return path.endsWith("/status") ? { open: true, ends_at: deadline } :
      new Promise((resolve) => { grant = () => resolve({ ticket: "one-use", ends_at: deadline }); });
  } });
  f.room.join(); await settle();
  f.doc.hidden = true; f.doc.dispatchEvent(new Event("visibilitychange"));
  grant(); await settle();
  assert.equal(f.sockets.length, 0);
  f.doc.hidden = false;
  f.room.join(); await settle(); grant(); await settle();
  const s = f.sockets[0]; s.onopen(); s.message({ type: "ready", game: "game01" });
  f.tick(1500); s.onclose({ code: 1012 }); f.tick(1000); await settle();
  assert.equal(f.room.phase, "offline");
  assert.equal(f.sockets.length, 1);
  deadline = 2000;
  f.room.join(); await settle(); f.tick(30_001); grant(); await settle();
  assert.equal(f.room.phase, "offline");
  assert.equal(f.sockets.length, 1);
  f.room.join(); await settle(); grant(); await settle();
  f.sockets[1].onopen(); f.sockets[1].message({ type: "ready", game: "game01" });
  f.tick(60_001);
  assert.equal(f.room.phase, "offline");
  assert.equal(f.sockets[1].readyState, 3);
});

test("automatic reconnect and peer updates do not extend a stationary player's idle deadline", async (t) => {
  const f = fixture(t);
  const first = await f.join();
  f.tick(58_000);
  first.onclose({ code: 1006 });
  f.tick(1000); await settle();
  const second = f.sockets[1];
  second.onopen(); second.message({ type: "ready", game: "game01" });
  assert.deepEqual(second.frames.at(-1), { type: "move", ...f.pose });
  f.tick(999);
  second.message({ type: "peers", peers: [{ id: "classmate", ...f.pose }] });
  assert.equal(f.room.peers.size, 1);

  f.tick(1);
  assert.equal(f.room.phase, "offline", "rooms without keepalive expire an inactive connection");
  assert.equal(second.readyState, 3);
  assert.equal(f.room.peers.size, 0);
});

test("a new class with the same deadline cannot inherit consent across an outage or a pending join", async (t) => {
  let statusTag = "original", ticketTag = statusTag;
  const f = fixture(t, { async request(path) {
    return path.endsWith("/status") ? { open: true, ends_at: 2010, windowTag: statusTag } :
      { ticket: "fixture", ends_at: 2010, windowTag: ticketTag };
  } });
  const s = await f.join();
  s.onclose({ code: 1006 });
  statusTag = "next-window";
  f.tick(1000); await settle();
  assert.equal(f.room.phase, "offline");
  f.room.join(); await settle();
  assert.equal(f.room.phase, "offline");
  assert.equal(f.sockets.length, 1);
});

test("private chat only uses a ready socket; receiving frames does not keep an idle tab connected", async (t) => {
  let received = 0;
  const f = fixture(t, { onChat: () => received++ });
  const invite = { type: "chat_invite" };
  assert.equal(f.room.sendChat(invite), false);
  f.room.join(); await settle();
  const [s] = f.sockets;
  s.onopen();
  s.message({ type: "chat_request" });
  assert.equal(received, 0);
  assert.equal(f.room.sendChat(invite), false);
  s.message({ type: "ready", game: "game01" });
  assert.equal(f.room.sendChat(invite), true);
  assert.deepEqual(s.frames.at(-1), invite);
  f.tick(50_000);
  s.message({ type: "chat_message", text: "test", self: false });
  assert.equal(received, 1);
  f.tick(10_000);
  assert.equal(f.room.phase, "offline");
  assert.equal(f.room.sendChat(invite), false);
  assert.equal(s.onmessage, null);
});

test("private text accepts Unicode and literal markup, but not oversized or control payloads", () => {
  assert.equal(validChatText("🙂".repeat(240)), true);
  assert.equal(validChatText("<b>literal</b>"), true);
  for (const invalid of [" ".repeat(4), "a\nb", "x\u0085y", "\ud800", "🙂".repeat(241), {}]) {
    assert.equal(validChatText(invalid), false);
  }
});

test("private chat button stays hidden when nearbyCount is 0 and no session is active", () => {
  const prevDoc = globalThis.document;
  const elements = new Map();
  const makeEl = (id) => {
    const classes = new Set(id === "btn-campus-chat" ? ["hidden"] : []);
    const listeners = new Map();
    return {
      id,
      value: "",
      textContent: "",
      open: false,
      options: [],
      childElementCount: 0,
      scrollTop: 0,
      scrollHeight: 0,
      clientHeight: 0,
      classList: {
        toggle: (c, force) => {
          const next = force === undefined ? !classes.has(c) : Boolean(force);
          if (next) classes.add(c);
          else classes.delete(c);
        },
        contains: (c) => classes.has(c),
      },
      addEventListener: (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      dispatch: (type, ev = {}) => {
        for (const fn of listeners.get(type) || []) fn(ev);
      },
      setAttribute() {},
      focus() {},
      select() {},
      show() { this.open = true; },
      close() { this.open = false; },
      contains() { return false; },
      replaceChildren() {},
      append() {},
    };
  };
  for (const id of [
    "campus-chat-dialog", "btn-campus-chat", "chat-share-code", "chat-text",
    "chat-redeem-code", "chat-status", "chat-history", "chat-quick",
    "btn-chat-compose", "chat-send-form", "chat-quick-form", "chat-mode-note",
    "hud-trainer-pill", "chat-start", "chat-invite", "btn-chat-accept",
    "chat-conversation", "btn-chat-leave", "btn-chat-invite", "btn-chat-back",
    "chat-help", "chat-redeem-form", "btn-chat-copy",
  ]) {
    elements.set(id, makeEl(id));
  }
  globalThis.document = {
    getElementById: (id) => elements.get(id) || null,
    activeElement: null,
  };
  try {
    const sent = [];
    const chat = mountCampusChat((frame) => { sent.push(frame); return true; }, () => true);
    const trigger = elements.get("btn-campus-chat");

    chat.setOnline(true);
    assert.equal(trigger.classList.contains("hidden"), true, "hidden when online with 0 nearby peers");

    chat.setNearbyCount(1);
    assert.equal(trigger.classList.contains("hidden"), false, "visible when at least 1 peer is nearby");

    chat.setNearbyCount(0);
    assert.equal(trigger.classList.contains("hidden"), true, "hidden again when nearby peer leaves and chat is idle");

    // If an invite/session is active, stay visible even when nearbyCount drops to 0
    chat.setNearbyCount(1);
    elements.get("btn-chat-invite").dispatch("click");
    chat.setNearbyCount(0);
    assert.equal(trigger.classList.contains("hidden"), false, "stays visible while invite is active");

    // Closing chat returns to idle and hides trigger when nearbyCount is 0
    chat.receive({ type: "chat_closed" });
    assert.equal(trigger.classList.contains("hidden"), true, "hides once session ends and nearbyCount is 0");
  } finally {
    globalThis.document = prevDoc;
  }
});
