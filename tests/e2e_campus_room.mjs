// Offline browser contract check. Playwright supplies the REST/WS boundary; the pages,
// canvas/input loop, room controller, consent flow and admin dashboard are unmodified.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../web-game/", import.meta.url));
const origin = "http://127.0.0.1:18888";
const roomUrl = "wss://campus.invalid/room";
const browser = await chromium.launch({ headless: true });
const members = new Map(), tickets = new Map();
const looks = new Map([["denied", "cyan"]]);
let end = 0, admissions = 0, presenceCalls = 0, assessmentWrites = 0;
const errors = [];
const emit = (ws, frame) => ws.send(JSON.stringify(frame));
const now = () => Math.floor(Date.now() / 1000);
const status = () => ({ open: end > now(), ends_at: end });

function broadcast() {
  for (const [ws, peer] of members) {
    if (!peer.pos) continue;
    const peers = [...members.values()].filter((p) => p !== peer && p.game === peer.game &&
      p.pos?.floor === peer.pos.floor && p.pos.room === peer.pos.room)
      .map((p) => ({ id: p.id, ...p.pos, avatar: p.avatar, name: p.name }));
    emit(ws, { type: "peers", peers });
  }
}

async function pageFor(id, { admin = false, configured = true, exam = false, signed = true, local = false, deny = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 760 }, hasTouch: id === "owner", serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", () => errors.push(id));
  await context.addInitScript(({ configured, roomUrl, signed, id }) => {
    if (configured) window.POCKET_RPG_ROOM_URL = roomUrl;
    if (id === "guest") {
      // Exercise the real stylist UI and worker protocol without a 2 GB model in CI.
      window.fixtureStylistCalls = 0;
      Object.defineProperty(navigator, "gpu", { value: { requestAdapter: async () => ({}) } });
      const NativeWorker = window.Worker;
      window.Worker = class {
        constructor(url, ...opts) {
          if (!String(url).endsWith("/local-ai-worker.js")) return new NativeWorker(url, ...opts);
        }
        postMessage(msg) {
          if (msg.type === "init") window.fixtureFinishLoad = () => this.onmessage({ data: { type: "ready" } });
          if (msg.type === "generate") {
            window.fixtureStylistCalls++;
            if (window.fixtureFailStylist) {
              queueMicrotask(() => this.onmessage({ data: { type: "error", id: msg.id, message: "device unavailable" } }));
            } else setTimeout(() => this.onmessage({ data: { type: "result", id: msg.id, text: "rose" } }), 50);
          }
        }
      };
    } else Object.defineProperty(navigator, "gpu", { value: undefined });
    if (signed) {
      sessionStorage.setItem("gcp_rpg_id_token", `fixture-${id}`);
      sessionStorage.setItem("gcp_rpg_refresh_token", `refresh-${id}`);
      sessionStorage.setItem("gcp_rpg_trainer_email", `${id}@example.invalid`);
    }
    localStorage.setItem("gcp_rpg_story_seen", "true");
    localStorage.setItem("gcp_rpg_sound", "mute");
    Object.defineProperty(navigator, "clipboard", { value: {
      writeText: async (value) => { window.fixtureClipboard = value; },
    } });
    const images = new WeakMap();
    window.drawnTrainers = {};
    const image = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (sheet, ...args) {
      images.set(this, sheet?.src);
      return image.call(this, sheet, ...args);
    };
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
      if (label === "In a lab") window.drewLabBadge = true;
      if (label === "CLASSMATE" || label === "YOU" || label.startsWith?.("Campus ")) window.drawnTrainers[label] = images.get(this);
      return draw.call(this, label, ...args);
    };
  }, { configured, roomUrl, signed, id });
  await context.route("**/*", async (r) => {
    const req = r.request(), url = new URL(req.url());
    if (url.origin !== origin) return r.abort();
    const p = url.pathname;
    if (!p.startsWith("/api/")) {
      const file = path.resolve(root, "." + (p === "/" ? "/index.html" : decodeURIComponent(p)));
      if (!file.startsWith(root)) return r.abort();
      return r.fulfill({ path: file }).catch(() => r.abort());
    }
    const json = (data, status = 200) => r.fulfill({ status, json: data });
    if (p === "/api/auth/config") return json({ auth_mode: local ? "local" : "firebase", api_key: "fixture", exam_mode: exam });
    if (p === "/api/auth/me") return json({ is_admin: admin, trainer_avatar: looks.get(id) ?? null });
    if (p === "/api/games") return json({ games: ["game01", "game02"].map((game) => ({ game, title: game })) });
    if (p === "/api/trainer/appearance") {
      assert.ok(req.method() === "PUT" && req.headers().authorization === `Bearer fixture-${id}`);
      if (!looks.has(id)) looks.set(id, req.postDataJSON().avatar);
      return json({ avatar: looks.get(id) });
    }
    if (p === "/api/gcpaccount/status") return json({
      connected: true, account: { project_id: "fixture-campus" },
      grader_service_account: "grader@fixture.iam.gserviceaccount.com",
      ownership_label: { "cloud-guardians-trainer": "t" + "a".repeat(32) },
    });
    if (p === "/api/admin/config") return json({ exam_mode: exam, games: [] });
    if (p === "/api/admin/multiplayer/open" || p === "/api/admin/multiplayer/close") {
      assert.ok(admin && req.method() === "POST");
      if (p.endsWith("/open")) {
        assert.deepEqual(req.postDataJSON(), { minutes: 45 });
        end = now() + 2700;
      } else {
        end = 0;
        for (const ws of members.keys()) ws.close({ code: 1000 });
        members.clear();
      }
      return json(status());
    }
    if (p === "/api/multiplayer/status") { presenceCalls++; return json(status()); }
    if (p === "/api/multiplayer/join") {
      assert.ok(req.method() === "POST" && req.headers().authorization === `Bearer fixture-${id}`);
      if (deny) return json({}, 401);
      if (!end) return json({}, 403);
      if (!looks.has(id)) return json({}, 409);
      const game = url.searchParams.get("game");
      assert.ok(["game01", "game02"].includes(game));
      const ticket = `join-${++admissions}`;
      tickets.set(ticket, { id, game, avatar: looks.get(id) });
      return json({ ticket, ends_at: end });
    }
    if (req.method() !== "GET") assessmentWrites++;
    return json({});
  });
  const commands = [];
  let socket;
  await context.routeWebSocket(roomUrl, (ws) => {
    socket = ws;
    ws.onMessage((raw) => {
      const { type, ...fields } = JSON.parse(raw);
      if (!members.has(ws)) {
        const admission = tickets.get(fields.ticket);
        assert.ok(type === "join" && admission?.id === id);
        tickets.delete(fields.ticket);
        const name = `Campus ${id}`;
        members.set(ws, { ...admission, name });
        emit(ws, { type: "ready", game: admission.game, lab_presence: true, presence_sync: 1, social: { name, gemma: true, phrases: ["Hello!", "Ready for the lab?"] } });
      } else if (type === "presence_sync") {
        assert.equal(fields.gzip, true);
      } else if (type === "social_enable" || type === "social_fixed") {
        emit(ws, { type: "social_profile", name: members.get(ws).name, custom: type === "social_enable" });
      } else if (type === "move") {
        assert.deepEqual(Object.keys(fields).sort(), ["col", "dir", "floor", "in_lab", "moving", "room", "row"]);
        members.get(ws).pos = fields;
        broadcast();
      } else commands.push({ type, ...fields });
    });
    ws.onClose(() => { members.delete(ws); broadcast(); });
  });
  await page.goto(origin + (admin ? "/admin.html" : "/"));
  if (!admin) await page.locator("#app-loading-screen").waitFor({ state: "hidden" });
  return { page, context, commands, receive: (frame) => emit(socket, frame) };
}

async function eventually(check) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await sleep(50);
  }
  throw new Error("Room fixture did not observe the expected event");
}

async function command(actor, type) {
  await eventually(() => actor.commands.length);
  const frame = actor.commands.shift();
  assert.equal(frame.type, type);
  return frame;
}

async function lockTrainer(page) {
  await page.getByRole("button", { name: "Review trainer" }).click();
  await page.getByRole("button", { name: "Lock in trainer" }).click();
  await page.locator("#trainer-dialog").waitFor({ state: "hidden" });
}

async function seeTrainer(page, label, id) {
  await page.waitForFunction(([label, id]) =>
    window.drawnTrainers[label]?.endsWith(`/student_${id}.png`), [label, id]);
}

async function expectCompactChat(page) {
  const panel = page.getByRole("dialog", { name: "Private chat" });
  await panel.waitFor();
  const layout = await panel.evaluate((dialog) => {
    const box = dialog.getBoundingClientRect();
    const canvas = document.getElementById("game-canvas");
    const map = canvas.getBoundingClientRect();
    const body = dialog.querySelector(".campus-chat-body");
    const mapHit = [0.25, 0.5, 0.75].some((x) => [0.4, 0.55, 0.7].some((y) =>
      document.elementFromPoint(map.x + map.width * x, map.y + map.height * y) === canvas));
    return {
      nonmodal: !dialog.matches(":modal"), mapHit,
      fits: box.left >= map.left && box.top >= map.top && box.right <= innerWidth && box.bottom <= innerHeight &&
        body.scrollWidth <= body.clientWidth + 1,
      coversCenter: box.left <= map.x + map.width / 2 && box.top <= map.y + map.height / 2,
      fraction: box.width * box.height / (map.width * map.height),
    };
  });
  assert.ok(layout.nonmodal && layout.mapHit && layout.fits && !layout.coversCenter && layout.fraction < 0.4,
    `chat must fit without blocking the center or most of the map: ${JSON.stringify(layout)}`);
}

async function signOutDuringRefresh(admin) {
  const { context, page } = await pageFor(admin ? "refresh-admin" : "refresh-player", { admin });
  if (!admin) {
    await page.locator("#btn-connect-gcp").click();
    await page.locator("#btn-copy-tf").click();
    assert.ok(await page.evaluate(() => window.fixtureClipboard.includes(
      `gcloud alpha projects update "fixture-campus" --update-labels=cloud-guardians-trainer=t${"a".repeat(32)}`)));
    await page.locator('[data-close="modal-connect"]').first().click();
  }
  const path = admin ? "/api/admin/overview" : "/api/marks";
  await page.evaluate((path) => {
    const original = window.fetch;
    window.fixtureRefreshWaiters = [];
    window.fixtureLateRetries = 0;
    window.fetch = async (url, opts) => {
      if (new URL(url, location.href).pathname === path) {
        if (window.fixtureReleased) window.fixtureLateRetries++;
        return new Response("{}", { status: 401 });
      }
      if (String(url).startsWith("https://securetoken.googleapis.com/")) {
        return new Promise((resolve) => {
          window.fixtureRefreshWaiters.push(() => resolve(Response.json({ id_token: "old", refresh_token: "old-r" })));
        });
      }
      return original(url, opts);
    };
  }, path);
  await page.locator(admin ? "#btn-admin-refresh" : "#btn-open-dex").click();
  await page.waitForFunction(() => window.fixtureRefreshWaiters.length > 0);
  if (!admin) await page.locator('[data-close="modal-dex"]').first().click();
  await page.locator(admin ? "#btn-admin-signout" : "#btn-sign-out").click();
  const after = await page.evaluate(async () => {
    window.fixtureReleased = true;
    for (const finish of window.fixtureRefreshWaiters) finish();
    await new Promise((done) => setTimeout(done, 0));
    return [sessionStorage.getItem("gcp_rpg_id_token"), sessionStorage.getItem("gcp_rpg_refresh_token"), window.fixtureLateRetries];
  });
  assert.deepEqual(after, [null, null, 0], "sign-out must discard all late refreshes and retries");
  await context.close();
}

async function exerciseHunt() {
  const { page, context } = await pageFor("hunter", { configured: false });
  const hunt = page.locator("#btn-auto-hunt"), quiet = page.locator("#nearby-radar .hunt-quiet");
  const status = page.locator("#hunt-status");
  const task = { task_id: "vm-lab", name: "Launch a VM", realm: "VPC Route", services: ["compute"] };
  await page.setViewportSize({ width: 375, height: 812 });
  for (const control of [hunt, quiet]) assert.ok(await control.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
  }), "hunt controls must fit the phone viewport");
  let eligible = false, hold = null;
  await page.route("**/api/overworld/spawns?**", async (r) => {
    const scene = new URL(r.request().url()).searchParams.get("scene");
    if (hold) await hold;
    await r.fulfill({ json: { spawns: eligible ? [{ ...task, encounter_token: `ticket-${scene}` }] :
      [task, { ...task, caught: true, encounter_token: "already-caught" }] } }).catch(() => {});
  });
  await hunt.press("Enter");
  await status.getByText(/No eligible/).waitFor();
  assert.ok(await page.locator("#modal-battle").isHidden());
  eligible = true;
  // A single walkable hallway makes the NPC the only thing between the student and the target.
  await page.evaluate(async () => {
    const { SCENES, TILE_SIZE } = await import("./scenes.js");
    const col = 3, row = 3;
    Object.assign(SCENES.harbor, {
      cols: 15, rows: 7, grid: Array.from({ length: 7 }, (_, r) => r === row ? "##...........##" : "###############"),
      spawn: { col: 2, row }, rooms: [], props: [], gates: [], buildings: [], minigameStations: [],
      _npcRuntime: [{ ...SCENES.harbor.npc, name: "Hall guide", col, row, targetCol: col, targetRow: row,
        x: col * TILE_SIZE, y: row * TILE_SIZE, dir: "down", stepFrame: 0, nextMoveAt: Infinity }],
    });
  });
  await page.locator("#btn-open-dex").click();
  await page.locator("#btn-dex-hunt").press("Enter");
  await status.getByText(/No clear route/).waitFor();
  assert.match(await page.locator("#hud-zone-label").innerText(), /3\/F/);
  await page.locator("#game-canvas").press("ArrowRight");
  await page.locator("#form-npc-chat").waitFor();
  await quiet.check();
  assert.ok(await page.locator("#form-npc-chat").isHidden());

  let release;
  hold = new Promise((resolve) => { release = resolve; });
  const scanning = page.waitForRequest("**/api/overworld/spawns?**");
  await hunt.click();
  await scanning;
  await page.keyboard.press("ArrowLeft");
  assert.equal(await hunt.getAttribute("aria-pressed"), "false", "manual movement must cancel a pending scan");
  hold = null; release();

  const brief = page.waitForRequest("**/api/mission/brief?**");
  await hunt.click();
  await page.locator("#modal-battle").waitFor();
  const params = new URL((await brief).url()).searchParams;
  assert.equal(params.get("task_id"), task.task_id);
  assert.equal(params.get("encounter_token"), "ticket-harbor");
  assert.ok(await page.locator("#form-npc-chat").isHidden());
  await page.reload();
  await page.locator("#app-loading-screen").waitFor({ state: "hidden" });
  assert.ok(await quiet.isChecked(), "the local interruption preference survives reload");
  await context.close();
}

async function exercisePrivateBattles(alice, bob) {
  const task = { task_id: "private-lab", name: "Private lab brief", services: ["storage"], realm: "Cloudlands", caught: true };
  for (const page of [alice, bob]) {
    await page.route("**/api/dex?**", (r) => r.fulfill({ json: { cloudmons: [task] } }), { times: 1 });
  }
  const begin = async (page) => {
    await page.locator("#btn-open-dex").click();
    await page.getByRole("button", { name: "Rematch" }).click();
    await page.locator("#modal-buddy").waitFor();
  };
  const badge = (page, name) => page.waitForFunction((name) =>
    document.getElementById("nearby-lab-status").textContent === (name ? `In a lab: ${name}.` : ""), name);
  await begin(alice);
  await badge(bob, "Campus owner");
  await bob.waitForFunction(() => window.drewLabBadge);
  assert.ok(await bob.locator("#modal-battle").isHidden());
  await begin(bob); // Same monster, independent encounter, no waiting or spectating.
  await badge(alice, "Campus guest");
  await alice.locator("#btn-buddy-skip").click();
  await badge(bob, "");
  assert.ok(await bob.locator("#modal-battle").isVisible());
  await bob.locator("#buddy-grid button:not([disabled])").first().click();
  assert.equal(await alice.locator("#nearby-lab-status").textContent(), "In a lab: Campus guest.");
  await bob.getByRole("button", { name: "Close Encounter" }).click();
  await badge(alice, "");
  for (const page of [alice, bob]) {
    await page.locator("#btn-open-dex").click();
    await page.getByText("No CloudMon match this filter.").waitFor();
    await page.keyboard.press("Escape");
  }
}

try {
  for (const conditions of [{ configured: false }, { exam: true }, { signed: false }, { local: true }]) {
    const inactive = await pageFor("solo", conditions);
    assert.ok(await inactive.page.locator("#campus-room-hud").isHidden());
    if (conditions.exam || conditions.signed === false) assert.ok(await inactive.page.locator("#btn-auto-hunt").isHidden());
    await inactive.context.close();
  }
  assert.equal(presenceCalls, 0);
  await exerciseHunt();
  await signOutDuringRefresh(false);
  await signOutDuringRefresh(true);
  const teacher = (await pageFor("teacher", { admin: true })).page;
  await teacher.getByRole("tab", { name: /Games & Settings/ }).click();
  await teacher.getByRole("button", { name: "Open for 45 minutes" }).click();
  await teacher.getByText(/^Open until /).waitFor();
  const denied = await pageFor("denied", { deny: true });
  await denied.page.getByRole("button", { name: "Join room" }).click();
  await denied.page.getByText("Room unavailable · solo", { exact: true }).waitFor();
  assert.ok(await denied.page.getByRole("button", { name: "Sign Out" }).isVisible());
  await denied.context.close();

  const [a, b, c] = await Promise.all(["owner", "guest", "observer"].map((id) => pageFor(id)));
  assert.equal(admissions, 0, "visiting the overworld must not opt in");
  const choose = a.page.getByRole("button", { name: "Choose your trainer" });
  await a.page.setViewportSize({ width: 375, height: 812 });
  await choose.press("Enter");
  const picker = a.page.getByRole("dialog", { name: "Choose your trainer" });
  assert.ok(await picker.evaluate((d) => d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= innerWidth));
  assert.equal(await picker.getByRole("group", { name: "Preview a look" }).getByRole("radio").count(), 6);
  assert.ok(await picker.getByRole("radio", { name: "Manual" }).isChecked());
  assert.ok(await picker.getByRole("radio", { name: "Gemma stylist" }).isDisabled());
  await picker.getByLabel(/Find a trainer by color/).fill("a golden jacket");
  await picker.getByRole("button", { name: "Match color" }).click();
  await picker.getByText(/Local color match: Amber Spark/).waitFor();
  assert.ok(await picker.getByRole("radio", { name: "Amber Spark" }).isChecked());
  await picker.getByRole("button", { name: "Review trainer" }).click();
  await a.page.getByText("Once saved, this look cannot be changed, even on another device.").waitFor();
  await a.page.getByRole("button", { name: "Keep editing" }).click();
  assert.ok(!looks.has("owner") && await picker.getByRole("radio", { name: "Amber Spark" }).isChecked());
  const otherDevice = await pageFor("owner");
  await otherDevice.page.getByRole("button", { name: "Choose your trainer" }).click();
  await otherDevice.page.getByRole("radio", { name: "Indigo Ace" }).check();
  await otherDevice.page.getByRole("button", { name: "Review trainer" }).click();
  await a.page.route("**/api/trainer/appearance", (r) => r.fulfill({ status: 503, body: "" }), { times: 1 });
  await picker.getByRole("button", { name: "Review trainer" }).click();
  await a.page.getByRole("button", { name: "Lock in trainer" }).click();
  await a.page.getByText(/Could not confirm the save/).waitFor();
  assert.ok(!looks.has("owner"));
  await a.page.getByRole("button", { name: "Lock in trainer" }).click();
  await a.page.locator("#trainer-dialog").waitFor({ state: "hidden" });
  await otherDevice.page.getByRole("button", { name: "Lock in trainer" }).click();
  await otherDevice.page.getByText(/already locked in/).waitFor();
  assert.equal(await otherDevice.page.locator("#trainer-card-name").innerText(), "Amber Spark");
  await otherDevice.context.close();
  await a.page.evaluate(() => localStorage.setItem("gcp_rpg_trainer_avatar", "coral"));
  await a.page.reload();
  await a.page.locator("#app-loading-screen").waitFor({ state: "hidden" });
  await seeTrainer(a.page, "YOU", "amber");
  const viewTrainer = a.page.getByRole("button", { name: "View your trainer" });
  await viewTrainer.press("Space");
  const profile = a.page.getByRole("dialog", { name: "Your trainer" });
  assert.equal(await profile.locator("#trainer-card-name").innerText(), "Amber Spark");
  assert.equal(await profile.getByRole("radio").count(), 0);
  await a.page.keyboard.press("Escape");
  assert.ok(await profile.isHidden() && await viewTrainer.evaluate((el) => el === document.activeElement));
  await a.page.setViewportSize({ width: 1000, height: 760 });
  await b.page.getByRole("button", { name: "Choose your trainer" }).click();
  const stylist = b.page.getByRole("radio", { name: "Gemma stylist" });
  const manual = b.page.getByRole("radio", { name: "Manual" });
  await b.page.getByText("Gemma is loading. Manual is available now.").waitFor();
  assert.ok(await stylist.isDisabled());
  await b.page.evaluate(() => window.fixtureFinishLoad());
  await b.page.getByText("Gemma is ready on this device.").waitFor();
  assert.ok(await manual.isChecked() && await stylist.isEnabled());
  await b.page.getByLabel(/Find a trainer by color/).fill("green");
  await b.page.getByRole("button", { name: "Match color" }).click();
  await b.page.getByText(/Local color match: Emerald Scout/).waitFor();
  assert.equal(await b.page.evaluate(() => window.fixtureStylistCalls), 0);
  await stylist.check();
  assert.ok(await b.page.getByRole("radio", { name: "Emerald Scout" }).isChecked());
  await b.page.evaluate(() => { window.fixtureFailStylist = true; });
  await b.page.getByLabel("Describe your trainer").fill("surprise me");
  await b.page.getByRole("button", { name: "Suggest a look" }).click();
  await b.page.getByText(/Switched to Manual/).waitFor();
  assert.ok(await manual.isChecked() && await b.page.getByRole("radio", { name: "Emerald Scout" }).isChecked());
  await b.page.evaluate(() => { window.fixtureFailStylist = false; });
  await stylist.check();
  await b.page.getByLabel("Describe your trainer").fill("a look for the spring festival");
  await b.page.getByRole("button", { name: "Suggest a look" }).click();
  await b.page.getByText(/Gemma suggests Rose Bloom/).waitFor();
  await lockTrainer(b.page);
  assert.equal(admissions, 0, "choosing a trainer in solo must not contact the room");
  const join = async (page) => {
    await page.getByRole("button", { name: "Join room" }).press("Enter");
    await page.getByRole("button", { name: "Leave room" }).waitFor();
  };
  await join(a.page); await join(b.page);
  await seeTrainer(a.page, "Campus guest", "rose");
  await seeTrainer(b.page, "Campus owner", "amber");
  await exercisePrivateBattles(a.page, b.page);
  await viewTrainer.click();
  assert.ok(await a.page.getByText("Campus owner", { exact: true }).isVisible());
  assert.ok(await a.page.locator("#campus-name").isHidden());
  await a.page.keyboard.press("Escape");
  await b.page.getByRole("button", { name: "View your trainer" }).click();
  await b.page.getByLabel("New nickname (not your real name)").fill("Cloud Wren");
  await b.page.getByRole("button", { name: "Check nickname" }).click();
  assert.equal((await command(b, "nickname")).name, "Cloud Wren");
  b.receive({ type: "social_rejected", kind: "name" });
  await b.page.getByText(/Nickname not changed/).waitFor();
  await b.page.keyboard.press("Escape");
  await c.page.getByRole("button", { name: "Join room" }).click();
  await c.page.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(admissions, 2, "canceling creation must not join the room");
  await c.page.getByRole("button", { name: "Join room" }).click();
  await c.page.getByRole("radio", { name: "Emerald Scout" }).check();
  await lockTrainer(c.page);
  await c.page.getByRole("button", { name: "Leave room" }).waitFor();
  await a.page.getByText("2 nearby").waitFor();
  // Both packs reuse a task ID and sprite. Only game01 has this student's report.
  const taskId = "assignment";
  await c.page.route("**/api/dex?**", (r) => {
    const game = new URL(r.request().url()).searchParams.get("game");
    return r.fulfill({ json: { cloudmons: [{ task_id: taskId, pokemon_id: 25, realm: "Cloudlands",
      name: game === "game01" ? "Create a bucket" : "Create a VM", caught: game === "game01" }] } });
  });
  await c.page.route("**/api/marks", (r) => r.fulfill({ json: { total_marks: 10,
    items: [{ game: "game01", task_id: taskId, report_url: "https://reports.invalid/game01" }] } }));
  const selector = c.page.locator("#hud-game-select");
  await selector.selectOption("game02");
  await c.page.getByText("World changed · solo").waitFor();
  await join(c.page);
  await c.page.getByText("0 nearby", { exact: true }).waitFor();
  await a.page.getByText("1 nearby", { exact: true }).waitFor();
  const checkQuest = async (quest, caught) => {
    await c.page.locator("#btn-open-dex").click();
    const card = c.page.locator(".dex-card").filter({ hasText: `Quest: ${quest}` });
    await card.waitFor();
    assert.equal(await card.getByRole("link", { name: "View Report" }).count(), caught ? 1 : 0);
    assert.equal(await card.getByRole("button", { name: "Rematch" }).count(), caught ? 1 : 0);
    await c.page.keyboard.press("Escape");
  };
  await checkQuest("Create a VM", false);
  await selector.selectOption("game01");
  await join(c.page);
  await a.page.getByText("2 nearby").waitFor();
  await checkQuest("Create a bucket", true);
  const owner = () => [...members.values()].find((p) => p.id === "owner");
  const start = owner().pos.col;
  const launcher = a.page.getByRole("button", { name: "Private chat" });
  const guest = () => [...members.values()].find((p) => p.id === "guest");
  await b.page.locator("#game-canvas").press("ArrowRight");
  await eventually(() => guest().pos.col === start + 1 && !guest().pos.moving);
  await launcher.press("Enter");
  await expectCompactChat(a.page);
  const codeEntry = a.page.getByLabel("Or enter their code");
  await codeEntry.pressSequentially("wasd");
  await codeEntry.press("ArrowLeft");
  assert.equal(await codeEntry.evaluate((e) => e === document.activeElement && e.selectionStart), 3);
  await a.page.locator("#chat-help summary").press("Tab");
  assert.ok(await a.page.locator("#game-canvas").evaluate((e) => e === document.activeElement));
  await a.page.keyboard.press("ArrowRight");
  await eventually(() => owner().pos.col !== start && owner().pos.moving === false);
  assert.deepEqual([owner().pos.col, owner().pos.row], [guest().pos.col, guest().pos.row], "classmates can share a tile");
  assert.equal(await launcher.getAttribute("aria-expanded"), "true", "map movement keeps chat open");
  await a.page.getByRole("button", { name: "Create invite code" }).click();
  await command(a, "chat_invite");
  a.receive({ type: "chat_code", code: "BCDEFGHJKM", expires_at: now() + 120 });
  await a.page.locator("#chat-share-code").waitFor();
  await a.page.keyboard.press("Escape");
  assert.equal(await launcher.getAttribute("aria-expanded"), "false");
  // Walk north from the plaza through the real A004 doorway, without changing floors.
  await a.page.locator("#game-canvas").focus();
  await a.page.keyboard.down("ArrowUp");
  try { await eventually(() => owner().pos.room === "r34_4"); }
  finally { await a.page.keyboard.up("ArrowUp"); }
  await a.page.getByText("0 nearby").waitFor();
  await b.page.getByText("1 nearby").waitFor();
  await command(a, "chat_leave");
  assert.equal(await a.page.locator("#chat-share-code").inputValue(), "");
  a.receive({ type: "chat_closed", requested: true });
  await a.page.locator('.zone-chip[data-scene="route1"]').click();
  await a.page.getByText("0 nearby").waitFor();
  await b.page.getByText("1 nearby").waitFor();
  await a.page.locator('.zone-chip[data-scene="cloudstarter"]').click();
  await a.page.getByText("2 nearby").waitFor();

  await a.page.setViewportSize({ width: 375, height: 812 });
  await launcher.press("Space");
  await expectCompactChat(a.page);
  const createInvite = a.page.getByRole("button", { name: "Create invite code" });
  await createInvite.click();
  await command(a, "chat_invite");
  const code = "BCDEFGHJKM";
  a.receive({ type: "chat_code", code, expires_at: now() + 120 });
  await a.page.locator("#chat-share-code").waitFor();
  assert.ok(await a.page.locator("#chat-share-code").inputValue() === code);
  await a.page.getByRole("button", { name: "Copy code" }).click();
  assert.ok(await a.page.evaluate((value) => window.fixtureClipboard === value, code));
  await b.page.getByRole("button", { name: "Private chat" }).click();
  const requestFromGuest = async (expectedCode) => {
    const shared = a.page.getByLabel("Your single-use code", { exact: false });
    await shared.waitFor();
    const value = await shared.inputValue();
    assert.equal(value, expectedCode);
    await b.page.getByLabel("Or enter their code").fill(value);
    await b.page.getByRole("button", { name: "Request chat" }).click();
    assert.equal((await command(b, "chat_redeem")).code, value);
    a.receive({ type: "chat_request" });
    await a.page.getByRole("button", { name: "Accept request" }).waitFor();
    for (const actor of [a, b]) assert.ok(await actor.page.locator("#chat-conversation").isHidden());
  };
  await requestFromGuest(code);
  await a.page.getByRole("button", { name: "Decline request" }).click();
  await command(a, "chat_leave");

  // Both classmates leave before either receives the other's closure.
  await b.page.getByRole("button", { name: "Cancel", exact: true }).click();
  await command(b, "chat_leave");
  for (const actor of [a, b]) {
    assert.ok(await actor.page.getByRole("button", { name: "Create invite code" }).isHidden());
  }
  b.receive({ type: "chat_closed", requested: false });
  a.receive({ type: "chat_closed", requested: true });
  await createInvite.click();
  await command(a, "chat_invite");
  const freshCode = "NPQRSTUVWX";
  a.receive({ type: "chat_code", code: freshCode, expires_at: now() + 120 });
  await a.page.locator("#chat-share-code").waitFor();
  assert.ok(await b.page.getByRole("button", { name: "Request chat" }).isHidden());
  b.receive({ type: "chat_closed", requested: true });
  await requestFromGuest(freshCode);
  await a.page.getByRole("button", { name: "Accept request" }).click();
  await command(a, "chat_accept");
  await b.page.locator("#game-canvas").focus();
  for (const actor of [a, b]) actor.receive({ type: "chat_connected" });
  await b.page.getByLabel("Quick message", { exact: true }).waitFor();
  assert.ok(await b.page.locator("#game-canvas").evaluate((e) => e === document.activeElement), "a peer cannot steal map focus");
  await b.page.getByRole("button", { name: "Minimize chat" }).press("Escape");
  assert.ok(await b.page.getByRole("button", { name: "Private chat" }).evaluate((e) => e === document.activeElement));
  const quiet = b.page.locator("#nearby-radar .hunt-quiet");
  await quiet.check();
  b.receive({ type: "chat_message", self: false, text: "Quiet practice" });
  await b.page.waitForFunction(() => document.getElementById("chat-history").textContent.includes("Quiet practice"));
  assert.equal(await b.page.locator("#btn-campus-chat").innerText(), "Private chat");
  assert.equal(await b.page.locator("#btn-campus-chat").getAttribute("aria-expanded"), "false");
  assert.ok(await quiet.evaluate((e) => e === document.activeElement), "incoming chat must not steal focus");
  await quiet.uncheck();
  const text = "Ready for the lab?";
  assert.ok(await a.page.getByLabel("Message (up to 240 characters)").isHidden());
  assert.ok(await a.page.getByRole("button", { name: "Write a message" }).isHidden());
  await a.page.getByLabel("Quick message", { exact: true }).selectOption(text);
  await a.page.getByRole("button", { name: "Send quick message" }).click();
  assert.ok((await command(a, "chat_send")).text === text);
  a.receive({ type: "chat_message", self: true, text });
  b.receive({ type: "chat_message", self: false, name: "Campus owner", text });
  const unread = b.page.getByRole("button", { name: "New chat message" });
  await unread.waitFor();
  assert.equal(await unread.getAttribute("aria-expanded"), "false");
  await unread.press("Enter");
  await b.page.getByText(`Campus owner: ${text}`, { exact: true }).waitFor();
  await a.page.setViewportSize({ width: 320, height: 568 });
  await expectCompactChat(a.page);
  assert.ok(await a.page.locator("#chat-quick").evaluate((select) =>
    select.getBoundingClientRect().bottom <= select.closest("dialog").getBoundingClientRect().bottom), "composer usable on a small phone");
  await a.page.setViewportSize({ width: 375, height: 812 });
  await expectCompactChat(a.page);
  await expectCompactChat(b.page);
  await b.page.getByRole("button", { name: "Write a message" }).click();
  assert.ok(await b.page.getByLabel("Quick message", { exact: true }).isHidden());
  await b.page.getByLabel("Message (up to 240 characters)").pressSequentially("Custom text");
  await b.page.getByRole("button", { name: "Send", exact: true }).click();
  assert.equal((await command(b, "chat_send")).text, "Custom text");
  b.receive({ type: "social_rejected", kind: "message" });
  await b.page.getByText(/Message not sent/).waitFor();
  b.receive({ type: "social_profile", name: "Campus guest", custom: false, gemma: false });
  await b.page.getByLabel("Message (up to 240 characters)").waitFor({ state: "hidden" });
  assert.ok(await b.page.getByLabel("Quick message", { exact: true }).evaluate((e) => e === document.activeElement));
  assert.equal(await b.page.locator("#chat-history b").count(), 0);
  // Even unsolicited messages/connection notifications cannot create a conversation in another tab.
  c.receive({ type: "chat_connected" });
  c.receive({ type: "chat_message", self: false, text });
  await c.page.getByRole("button", { name: "Private chat" }).click();
  assert.ok(await c.page.getByRole("button", { name: "Create invite code" }).isVisible());
  assert.equal(await c.page.locator("#chat-history li").count(), 0);
  for (let i = 0; i < 31; i++) b.receive({ type: "chat_message", self: false, text: `Practice ${i}` });
  await b.page.getByText("Classmate: Practice 30", { exact: true }).waitFor();
  assert.equal(await b.page.locator("#chat-history li").count(), 30);
  await b.page.setViewportSize({ width: 844, height: 390 });
  await expectCompactChat(b.page);
  assert.ok(await b.page.locator("#chat-history").evaluate((log) => log.scrollHeight > log.clientHeight), "history scrolls inside the panel");
  await b.page.getByRole("button", { name: "End chat" }).click();
  await command(b, "chat_leave");
  a.receive({ type: "chat_closed" }); b.receive({ type: "chat_closed" });
  await a.page.getByText("Chat ended.", { exact: true }).waitFor();
  await c.page.getByRole("button", { name: "Create invite code" }).click();
  await command(c, "chat_invite");
  c.receive({ type: "chat_code", code, expires_at: now() + 2 });
  await c.page.getByText("Invite expired.", { exact: true }).waitFor();
  await command(c, "chat_leave");
  for (const { page } of [a, b, c]) {
    assert.equal(await page.locator("#chat-history li").count(), 0);
    assert.ok(await page.evaluate((secret) =>
      ![localStorage, sessionStorage].some((s) => Object.values(s).some((v) => v.includes(secret))), text));
    await page.getByRole("button", { name: "Minimize chat" }).click();
  }
  await b.page.getByRole("button", { name: "Leave room" }).click();
  await c.page.getByRole("button", { name: "Sign Out" }).click();
  await c.page.locator("#campus-room-hud").waitFor({ state: "hidden" });
  await teacher.getByRole("button", { name: "Close room" }).click();
  await a.page.getByRole("button", { name: "Join room" }).waitFor();
  assert.ok(await a.page.getByRole("button", { name: "Private chat" }).isHidden());
  assert.equal(assessmentWrites, 0);
  assert.deepEqual(errors, []);
  console.log("PASS: trainer profiles, campus movement, Auto Hunt, interruption preferences, chat and solo fallbacks.");
} finally {
  await browser.close();
}
