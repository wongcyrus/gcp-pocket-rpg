import { knownTrainer } from "./trainer-avatars.js";
import { applyPresence, inflatePresence, MAX_FRAME } from "./campus-presence.js";

const MOVE_GAP_MS = 150;
const CORRECTION_MS = 1000;
const IDLE_MS = 60_000;
const RETRY_MS = [1000, 2500, 5000];
const DIRECTIONS = new Set(["up", "down", "left", "right"]);

export function roomEndpoint(value) {
  try {
    const url = new URL(value);
    return url.protocol === "wss:" && url.pathname === "/room" &&
      !url.username && !url.password && !url.search && !url.hash ? url.href : null;
  } catch {
    return null;
  }
}

export function roomDeadline(status) {
  const end = status?.ends_at * 1000;
  return status?.open === true && Number.isSafeInteger(status.ends_at) && end > Date.now() ? end : 0;
}

function interpolated(peer, now) {
  const t = Math.max(0, Math.min(1, (now - peer.at) / peer.duration));
  return {
    col: peer.fromCol + t * (peer.col - peer.fromCol),
    row: peer.fromRow + t * (peer.row - peer.fromRow),
  };
}

// This layer only receives a local pose and emits draw coordinates. It has no game-state writers.
export class CampusRoom {
  constructor({ url, request, eligible, getGame, getPosition, getBounds, onChange,
    onChat, onSocial, onSpaceChange, openSocket = (endpoint) => new WebSocket(endpoint), doc = document, win = window }) {
    this.url = roomEndpoint(url);
    Object.assign(this, { request, eligible, getGame, getPosition, getBounds, onChange, onChat, onSocial, onSpaceChange, openSocket, doc, win });
    this.phase = "offline";
    this.peers = new Map();
    this.pendingMoves = [];
  }

  setPhase(phase, note = "") {
    this.phase = phase;
    this.note = note;
    this.onChange(phase, note, this.peers.size);
  }

  follow(enabled) {
    if (enabled === !!this.shared) return;
    if (!enabled) {
      this.shared.abort();
      this.shared = null;
      this.leave();
      return;
    }
    this.shared = new AbortController();
    this.failures = 0;
    this.replaced = this.suspended = false;
    const opts = { signal: this.shared.signal };
    const wake = () => { if (!this.doc.hidden && !this.session && !this.replaced) this.join(); };
    this.win.addEventListener("online", wake, opts);
    this.win.addEventListener("offline", () => this.leave("Network offline. Waiting for connection."), opts);
    this.win.addEventListener("pagehide", () => { this.suspended = true; this.leave(); }, opts);
    this.win.addEventListener("pageshow", () => { this.suspended = false; wake(); }, opts);
    this.doc.addEventListener("visibilitychange", wake, opts);
    wake();
  }

  join() {
    if (!this.url || this.session || !this.eligible() || this.doc.hidden || this.suspended || this.win.navigator?.onLine === false) return;
    clearTimeout(this.followTimer);
    this.replaced = false;
    this.game = this.getGame();
    if (!this.game) return;
    const session = this.session = new AbortController();
    this.end = 0;
    this.windowTag = null;
    this.retries = 0;
    this.activeAt = Date.now();
    const opts = { signal: session.signal };
    this.doc.addEventListener("visibilitychange", () => {
      if (this.doc.hidden && !this.shared) this.leave();
    }, opts);
    this.win.addEventListener("pagehide", () => this.leave(), opts);
    const checkIdle = () => {
      if (this.shared && this.keepalive) return;
      const remaining = this.activeAt + IDLE_MS - Date.now();
      if (remaining <= 0) this.leave("Reconnecting to campus…");
      else this.idleTimer = setTimeout(checkIdle, remaining);
    };
    this.idleTimer = setTimeout(checkIdle, IDLE_MS);
    this.connect(session);
  }

  current(session) {
    if (!session || this.session !== session) return false;
    if ((!this.shared && this.doc.hidden) || !this.eligible() || this.getGame() !== this.game || (this.end && this.end <= Date.now()) ||
        (!(this.shared && this.keepalive) && this.activeAt + IDLE_MS <= Date.now())) {
      this.leave("Renewing campus connection…");
      return false;
    }
    return true;
  }

  async connect(session) {
    if (!this.current(session)) return;
    this.setPhase(this.retries ? "retrying" : "joining");
    this.handshakeTimer = setTimeout(() => this.leave("Campus unavailable. Retrying…"), 30_000);
    try {
      const options = { signal: session.signal, cache: "no-store" };
      const status = await this.request("/api/multiplayer/status", options);
      const end = roomDeadline(status);
      if (!this.current(session)) return;
      const tag = status?.windowTag || null;
      if (!end || (this.end && (this.end !== end || this.windowTag !== tag))) return this.leave("Campus closed. Waiting for it to reopen.");
      this.end = end;
      this.windowTag = tag;
      clearTimeout(this.endTimer);
      this.endTimer = setTimeout(() => this.leave("Renewing campus connection…"), Math.min(end - Date.now(), 2147483647));

      let { ticket, ends_at, windowTag } = await this.request(`/api/multiplayer/join?game=${encodeURIComponent(this.game)}`, { ...options, method: "POST" });
      if (!this.current(session)) return;
      if (typeof ticket !== "string" || !ticket || ends_at !== end / 1000 || (windowTag || null) !== tag) {
        return this.leave("Campus unavailable. Retrying…");
      }
      const socket = this.socket = this.openSocket(this.url);
      socket.binaryType = "arraybuffer";
      let baseline = null, sync = false, gzip = false;
      socket.onopen = () => {
        if (this.socket !== socket || !this.current(session)) return;
        this.send({ type: "join", ticket });
        ticket = "";
        socket.onopen = null;
      };
      const receive = (data, compressed = false) => {
        if (this.socket !== socket || !this.current(session)) return;
        let msg;
        try { msg = JSON.parse(data); } catch { return this.leave(); }
        if (compressed && msg?.type !== "peers" && msg?.type !== "peer_delta") return this.leave();
        if (msg?.type === "ready" && this.phase !== "online") {
          if (msg.game !== this.game) return this.leave("World unavailable. Retrying…");
          clearTimeout(this.handshakeTimer);
          this.labPresence = msg.lab_presence === true;
          sync = msg.presence_sync === 1;
          gzip = sync && typeof DecompressionStream === "function";
          if (sync && !this.send({ type: "presence_sync", gzip })) return;
          this.social = Array.isArray(msg.social?.phrases) ? { ...msg.social, custom: false } : null;
          this.setPhase("online");
          this.onSocial?.(this.social);
          this.syncSocialMode();
          this.syncTrainerName();
          this.move();
          this.failures = 0;
          this.keepalive = msg.keepalive === true && !!this.shared;
          if (this.keepalive) {
            const heartbeat = () => {
              if (this.socket === socket && this.current(session) && this.send({ type: "present" })) {
                this.heartbeatTimer = setTimeout(heartbeat, 25_000);
              }
            };
            this.heartbeatTimer = setTimeout(heartbeat, 25_000);
          }
        } else if (this.phase === "online" && (msg?.type === "peers" || (sync && msg?.type === "peer_delta"))) {
          if (sync) {
            try { baseline = applyPresence(baseline, msg); } catch { return this.leave(); }
            this.replacePeers([...baseline.values()]);
          } else if (Array.isArray(msg.peers)) this.replacePeers(msg.peers);
        } else if (this.phase === "online" && msg?.type === "social_profile" && this.social) {
          this.social = { ...this.social, name: msg.name, custom: msg.custom === true,
            gemma: this.social.gemma && msg.gemma !== false };
          this.onSocial?.(this.social);
        } else if (this.phase === "online" && msg?.type === "social_rejected") {
          this.onSocial?.(this.social, msg.kind);
        } else if (this.phase === "online" && typeof msg?.type === "string" && msg.type.startsWith("chat_")) {
          this.onChat?.(msg);
        }
      };
      let queued = 0, chain = Promise.resolve();
      socket.onmessage = ({ data }) => {
        if (this.socket !== socket || !this.current(session)) return;
        const binary = typeof data !== "string";
        if (binary ? !gzip || !(data instanceof ArrayBuffer) || data.byteLength > MAX_FRAME : data.length > MAX_FRAME) {
          return this.leave();
        }
        if (!binary && !queued) return receive(data);
        // WebSockets are ordered; do not let a delta or chat overtake an asynchronous inflate.
        if (++queued > 32) return this.leave();
        chain = chain.then(async () => {
          if (this.socket === socket) receive(binary ? await inflatePresence(data) : data, binary);
        }).catch(() => {
          if (this.socket === socket) this.leave();
        }).finally(() => queued--);
      };
      socket.onclose = ({ code }) => {
        if (this.socket !== socket || !this.current(session)) return;
        this.clearConnection();
        if (code === 4001) {
          this.replaced = true;
          return this.leave("Your trainer is online in another tab or device.");
        }
        if (![1001, 1006, 1011, 1012, 1013].includes(code) || this.retries >= RETRY_MS.length) {
          return this.leave("Disconnected from campus. Retrying…");
        }
        this.setPhase("retrying");
        this.retryTimer = setTimeout(() => this.connect(session), RETRY_MS[this.retries++]);
      };
    } catch {
      if (this.session === session) this.leave("Campus unavailable. Retrying…");
    }
  }

  send(frame) {
    try {
      if (this.socket?.readyState !== 1 || this.socket.bufferedAmount > 4096) throw new Error();
      this.socket.send(JSON.stringify(frame));
      return true;
    } catch {
      this.leave("Disconnected from campus. Retrying…");
      return false;
    }
  }

  sendChat(frame) {
    if (frame.type === "chat_send" && (!this.social ||
        (!(this.social.custom && this.aiReady) && !this.social.phrases.includes(frame.text)))) return false;
    if (this.phase !== "online" || !this.current(this.session)) return false;
    const { floor, room } = this.getPosition();
    if (frame.type !== "chat_leave" && (this.lastMove?.floor !== floor || this.lastMove?.room !== room)) return false;
    if (!this.send(frame)) return false;
    this.activeAt = Date.now();
    return true;
  }

  setAiReady(ready) {
    if (this.aiReady === ready) return;
    this.aiReady = ready;
    if (!ready && this.social?.custom) this.onSocial?.({ ...this.social, custom: false });
    this.syncSocialMode();
  }

  syncSocialMode() {
    if (!this.social?.gemma || this.phase !== "online" || !this.current(this.session)) return;
    if (this.aiReady) this.send({ type: "social_enable" });
    else this.send({ type: "social_fixed" });
  }

  setTrainerName(name) {
    this.trainerName = name;
    this.syncTrainerName();
  }

  syncTrainerName() {
    if (!this.trainerName || !this.social || this.phase !== "online" || !this.current(this.session) ||
        this.trainerName === this.submittedName) return;
    if (this.send({ type: "nickname", name: this.trainerName })) this.submittedName = this.trainerName;
  }

  move() {
    if (this.phase !== "online" || !this.current(this.session)) return;
    const { floor, room, col, row, dir, moving, inLab } = this.getPosition();
    if (this.floor !== undefined && (floor !== this.floor || room !== this.room)) {
      if (this.lastMove?.floor === floor && this.lastMove.room === room) this.replacePeers(this.latestPeers || []);
      else this.peers.clear();
      this.pendingMoves.length = 0;
      this.onSpaceChange?.();
      if (!this.current(this.session)) return;
      this.setPhase("online");
    }
    this.floor = floor;
    this.room = room;
    const pose = { floor, room, col, row, dir, moving };
    if (this.labPresence) pose.in_lab = inLab === true;
    // Keep at most the beginning and end of a short tap. Never replay a backlog of tiles.
    const first = this.pendingMoves[0];
    this.pendingMoves = first?.moving && !moving && first.floor === floor && !this.lastMove?.moving
      ? [first, pose] : [pose];
    this.flushMoves();
  }

  flushMoves() {
    if (this.moveTimer || !this.pendingMoves.length || !this.current(this.session)) return;
    const pose = this.pendingMoves[0];
    const now = Date.now();
    const last = this.lastMove;
    const displaced = last && (last.col !== pose.col || last.row !== pose.row);
    const movementEdge = !last || last.floor !== pose.floor || last.room !== pose.room || last.moving !== pose.moving ||
      (pose.moving && last.dir !== pose.dir);
    if (!movementEdge && last.in_lab === pose.in_lab && !(displaced && (!pose.moving || now - this.sentAt >= CORRECTION_MS))) {
      this.pendingMoves.shift();
      return this.flushMoves();
    }
    const wait = this.sentAt + MOVE_GAP_MS - now;
    if (last && wait > 0) {
      this.moveTimer = setTimeout(() => {
        this.moveTimer = null;
        this.flushMoves();
      }, wait);
      return;
    }
    this.pendingMoves.shift();
    if (this.send({ type: "move", ...pose })) {
      this.lastMove = pose;
      this.sentAt = now;
      if (last && (movementEdge || displaced)) this.activeAt = now; // Initial poses and UI status aren't player movement.
      this.flushMoves();
    }
  }

  replacePeers(snapshot) {
    this.latestPeers = snapshot;
    const { floor, room } = this.getPosition();
    const { cols, rows } = this.getBounds();
    const now = performance.now();
    const next = new Map();
    for (const p of snapshot.slice(0, 8)) {
      if (p?.floor !== floor || p.room !== room || typeof p.id !== "string" || !p.id || p.id.length > 128 ||
          !Number.isInteger(p.col) || p.col < 0 || p.col >= cols ||
          !Number.isInteger(p.row) || p.row < 0 || p.row >= rows ||
          !DIRECTIONS.has(p.dir) || typeof p.moving !== "boolean") continue;
      const old = this.peers.get(p.id);
      const avatar = knownTrainer(p.avatar) ? p.avatar : "cyan";
      const name = typeof p.name === "string" && p.name.length <= 40 ? p.name : "";
      const inLab = p.in_lab === true;
      if (old?.floor === floor && old.room === room && old.col === p.col && old.row === p.row) {
        next.set(p.id, { ...old, moving: p.moving, dir: p.dir, avatar, name, inLab });
      } else {
        const from = old ? interpolated(old, now) : p;
        next.set(p.id, { floor, room, col: p.col, row: p.row, dir: p.dir, moving: p.moving, avatar, name, inLab,
          fromCol: from.col, fromRow: from.row, at: now,
          duration: old && p.moving ? Math.max(100, Math.min(now - old.at, 650)) : 130 });
      }
    }
    const labelsChanged = next.size !== this.peers.size || [...next].some(([id, peer]) => {
      const old = this.peers.get(id);
      return !old || peer.inLab !== old.inLab || peer.name !== old.name;
    });
    this.peers = next;
    if (labelsChanged) this.setPhase("online");
  }

  draw(floor, visit, now = performance.now()) {
    if (!this.peers.size) return;
    const { room } = this.getPosition();
    for (const peer of this.peers.values()) {
      if (peer.floor !== floor || peer.room !== room) continue;
      const { col, row } = interpolated(peer, now);
      visit(col, row, peer.dir, peer.moving, peer.avatar, peer.name, peer.inLab);
    }
  }

  clearConnection() {
    clearTimeout(this.heartbeatTimer);
    this.keepalive = false;
    clearTimeout(this.moveTimer);
    clearTimeout(this.handshakeTimer);
    this.moveTimer = null;
    this.social = null;
    this.submittedName = null;
    this.onSocial?.(null);
    this.lastMove = null;
    this.floor = this.room = undefined;
    this.latestPeers = null;
    this.pendingMoves.length = 0;
    this.peers.clear();
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = null;
      if (socket.readyState < 2) socket.close();
    }
  }

  leave(note = "Waiting for campus connection…") {
    this.session?.abort();
    this.session = null;
    clearTimeout(this.idleTimer);
    clearTimeout(this.retryTimer);
    clearTimeout(this.endTimer);
    clearTimeout(this.followTimer);
    this.clearConnection();
    this.setPhase("offline", note);
    if (this.shared && !this.replaced && !this.suspended && !this.doc.hidden && this.win.navigator?.onLine !== false && this.eligible()) {
      const backoff = Math.min(30_000, 1500 * 2 ** Math.min(this.failures++, 5));
      this.followTimer = setTimeout(() => this.join(), backoff + Math.random() * 500);
    }
  }
}
