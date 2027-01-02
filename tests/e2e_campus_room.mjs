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
const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL });
const members = new Map(), tickets = new Map();
const looks = new Map([["denied", "cyan"], ["hunter", "amber"], ["returning", "indigo"]]);
const names = new Map(), suggestedNames = ["Azure Fox", "Jade Otter"];
let end = Math.floor(Date.now() / 1000) + 86400, admissions = 0, presenceCalls = 0, assessmentWrites = 0;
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

async function pageFor(id, { admin = false, configured = true, connected = true, unlocked = false, exam = false, signed = true, local = false, deny = false, hash = "" } = {}) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 760 }, hasTouch: id === "owner", serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", err => errors.push(`${id}: ${err.stack || err.message}`));
  await context.addInitScript(({ configured, roomUrl, signed, id }) => {
    if (configured) window.POCKET_RPG_ROOM_URL = roomUrl;
    if (id === "guest") {
      // Run the production worker with a tiny local model fixture.
      window.fixtureStylistCalls = 0;
      Object.defineProperty(navigator, "gpu", { value: { requestAdapter() { throw Error("Page requested GPU"); } } });
      const NativeWorker = window.Worker;
      window.Worker = class extends NativeWorker {
        constructor(url, ...opts) {
          const model = String(url).endsWith("/local-ai-worker.js");
          super(model ? new URL("./fixture-stylist-worker.js", url) : url, ...opts);
          this.model = model;
        }
        postMessage(msg, ...args) {
          if (this.model && msg.type === "init") {
            window.fixtureFinishLoad = () => super.postMessage({ ...msg, litertCdnBase: `${location.origin}/fixture-litert`,
              modelUrl: `${location.origin}/fixture-model`, modelBytes: 1 });
            return;
          }
          if (this.model && msg.type === "generate") {
            window.fixtureStylistCalls++;
            window.fixtureStylistPrompt = msg.prompt;
            if (window.fixtureFailStylist) msg = { ...msg, prompt: "fixture device failure" };
          }
          super.postMessage(msg, ...args);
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
    const images = new WeakMap(), customSheets = new WeakMap();
    window.drawnTrainers = {};
    const image = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (sheet, ...args) {
      if (sheet instanceof HTMLCanvasElement && args.length === 8 && args[6] === 44 && args[7] === 52) {
        if (!customSheets.has(sheet)) customSheets.set(sheet, sheet.toDataURL());
        images.set(this, customSheets.get(sheet));
      } else images.set(this, sheet?.src);
      return image.call(this, sheet, ...args);
    };
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (label, ...args) {
      if (label === "In a lab") window.drewLabBadge = true;
      if (["CLASSMATE", "YOU", "Azure Fox", "Jade Otter"].includes(label) || label.startsWith?.("Campus ")) window.drawnTrainers[label] = images.get(this);
      return draw.call(this, label, ...args);
    };
  }, { configured, roomUrl, signed, id });
  await context.route("**/*", async (r) => {
    const req = r.request(), url = new URL(req.url());
    if (url.origin !== origin) return r.abort();
    const p = url.pathname;
    if (id === "guest" && p === "/fixture-stylist-worker.js") return r.fulfill({ contentType: "text/javascript", body: `
      Object.defineProperty(navigator, "gpu", { value: { requestAdapter: async () => ({}) } });
      importScripts("./local-ai-worker.js");` });
    if (id === "guest" && p === "/fixture-model") return r.fulfill({ body: "x" });
    if (id === "guest" && p === "/fixture-litert/+esm") return r.fulfill({ contentType: "text/javascript", body: `
      function waitForUiFrame(stage) {
        if (!(self instanceof DedicatedWorkerGlobalScope)) throw Error("Not in a dedicated worker");
        const req = new XMLHttpRequest();
        req.open("GET", "/fixture-ui-frame/" + stage, false);
        req.send();
        if (req.status !== 200) throw Error("No UI frame during " + stage);
      }
      export function loadLiteRtLm() { waitForUiFrame("init"); }
      export const Engine = { create: () => ({ createConversation: () => ({ sendMessage(prompt) {
        if (prompt === "fixture device failure") throw Error("device unavailable");
        waitForUiFrame("generate");
        return '{"jacket":"70dbb1","head":"803969","hair":"Ponytail","pattern":"Stripes","gear":"Glasses"}';
      } }) }) };` });
    if (id === "guest" && p.startsWith("/fixture-ui-frame/")) {
      // The worker is synchronously blocked in the fixture SDK until the page renders.
      await page.evaluate(() => new Promise(requestAnimationFrame));
      return r.fulfill({ body: "ok" });
    }
    if (!p.startsWith("/api/")) {
      const file = path.resolve(root, "." + (p === "/" ? "/index.html" : decodeURIComponent(p)));
      if (!file.startsWith(root)) return r.abort();
      return r.fulfill({ path: file }).catch(() => r.abort());
    }
    const json = (data, status = 200) => r.fulfill({ status, json: data });
    if (p === "/api/auth/config") return json({ auth_mode: local ? "local" : "firebase", api_key: "fixture", exam_mode: exam, trainer_name_suggestions: suggestedNames });
    if (p === "/api/auth/me") return json({ is_admin: admin, trainer_avatar: looks.get(id) ?? null, trainer_name: names.get(id) ?? null });
    if (p === "/api/trainer/name") {
      assert.ok(req.method() === "PUT" && req.headers().authorization === `Bearer fixture-${id}`);
      const { name } = req.postDataJSON();
      if (name === "Teacher") return json({ detail: "Use a nickname, not a reserved title." }, 422);
      names.set(id, name);
      return json({ name });
    }
    if (p === "/api/games") return json({ games: ["game01", "game02"].map((game) => ({ game, title: game })) });
    if (p === "/api/trainer/appearance") {
      assert.ok(req.method() === "PUT" && req.headers().authorization === `Bearer fixture-${id}`);
      if (!looks.has(id)) looks.set(id, req.postDataJSON().avatar);
      return json({ avatar: looks.get(id) });
    }
    if (p === "/api/gcpaccount/status") return json({
      connected, account: connected ? { project_id: "fixture-campus", region: "us-central1", unlocked_for_change: unlocked } : null,
      grader_service_account: "grader@fixture.iam.gserviceaccount.com",
      setup_policy: { blocked_project_ids: ["managed-sandbox"] },
      ownership_label: { "cloud-guardians-trainer": "t" + "a".repeat(32) },
    });
    if (p === "/api/admin/config") return json({ exam_mode: exam, games: [] });
    if (p === "/api/admin/multiplayer/status") return json({ ...status(), mode: end ? "always" : "closed" });
    if (p === "/api/admin/multiplayer/open" || p === "/api/admin/multiplayer/close" || p === "/api/admin/multiplayer/resume") {
      assert.ok(admin && req.method() === "POST");
      if (p.endsWith("/open")) {
        assert.deepEqual(req.postDataJSON(), { minutes: 45 });
        end = now() + 2700;
      } else if (p.endsWith("/resume")) {
        end = now() + 10800;
      } else {
        end = 0;
        await Promise.all([...members.keys()].map(ws => ws.close({ code: 1000 })));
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
        for (const [old, member] of members) if (member.id === id) {
          members.delete(old);
          old.close({ code: 4001 });
        }
        members.set(ws, { ...admission, name });
        emit(ws, { type: "ready", game: admission.game, keepalive: true, lab_presence: true, presence_sync: 1, social: { name, gemma: id !== "owner", phrases: ["Hello!", "Ready for the lab?"] } });
      } else if (type === "present") {
        assert.deepEqual(fields, {});
      } else if (type === "presence_sync") {
        assert.equal(fields.gzip, true);
      } else if (type === "social_enable" || type === "social_fixed") {
        emit(ws, { type: "social_profile", name: members.get(ws).name, custom: type === "social_enable" });
      } else if (type === "nickname" && suggestedNames.includes(fields.name)) {
        assert.deepEqual(fields, { name: names.get(id) });
        members.get(ws).name = fields.name;
        emit(ws, { type: "social_profile", name: fields.name, custom: false });
        broadcast();
      } else if (type === "move") {
        assert.deepEqual(Object.keys(fields).sort(), ["col", "dir", "floor", "in_lab", "moving", "room", "row"]);
        members.get(ws).pos = fields;
        broadcast();
      } else commands.push({ type, ...fields });
    });
    ws.onClose(() => { members.delete(ws); broadcast(); });
  });
  await page.goto(origin + (admin ? "/admin.html" : "/") + hash);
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

async function seeTrainer(page, label, sheet) {
  await page.waitForFunction(([label, sheet]) => window.drawnTrainers[label] === sheet, [label, sheet]);
}

async function previewSheet(page, id) {
  const img = await page.waitForFunction(id => {
    const img = document.getElementById("trainer-live-sprite");
    return img.dataset.trainer === id && img.complete && img.naturalWidth === 128 && img;
  }, id);
  return img.evaluate(el => el.src);
}

async function checkCustomPixels(page, before, after, plain) {
  const frames = await page.evaluate(async ([before, after, plain]) => {
    async function pixels(url) {
      const sheet = new Image();
      sheet.src = url;
      await sheet.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(sheet, 0, 0);
      return ctx.getImageData(0, 0, 128, 128).data;
    }
    const [swept, bob, solid] = await Promise.all([pixels(before), pixels(after), pixels(plain)]);
    const frames = [];
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const colors = new Set();
      let differentHairShape = false, patterned = false;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const i = 4 * ((row * 32 + y) * 128 + col * 32 + x);
        if (y < 18 && swept[i + 3] !== bob[i + 3]) differentHairShape = true;
        if (y >= 21 && bob[i] !== solid[i]) patterned = true;
        if (bob[i + 3]) colors.add((bob[i] << 16) | (bob[i + 1] << 8) | bob[i + 2]);
      }
      frames.push(differentHairShape && patterned && colors.has(0x803969) && colors.has(0x3478ab) &&
        (colors.has(0xc48b68) || colors.has(0xa46648)));
    }
    return frames;
  }, [before, after, plain]);
  assert.ok(frames.every(Boolean), `custom shape, colors and tone must render in every walking frame: ${frames}`);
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

async function exerciseProjectSetup() {
  const { context, page } = await pageFor("new-student", { connected: false, configured: false, exam: true });
  const copy = page.getByRole("button", { name: "Copy setup script" });
  await copy.waitFor();
  assert.equal(await page.locator('#modal-connect input[name="project_id"]').count(), 0);
  assert.equal(await page.locator('#form-connect-gcp [name="region"]').count(), 0);
  assert.ok(await page.locator("#btn-save-gcp").isHidden());
  assert.ok(await copy.evaluate((el) => el === document.activeElement));
  await copy.press("Enter");
  const script = await page.evaluate(() => window.fixtureClipboard);
  assert.match(script, /gcloud config get-value project/);
  assert.ok(script.includes(`--update-labels=cloud-guardians-trainer=t${"a".repeat(32)}`));
  assert.ok(script.includes(`${origin}/#connect-project=`));
  let submitted;
  await page.route("**/api/gcpaccount", (r) => {
    submitted = r.request().postDataJSON();
    return r.fulfill({ json: { account: { region: "asia-east2", ...submitted, verified: true } } });
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(origin + "/#connect-project=student-lab-23");
  assert.equal(submitted, undefined);
  await page.getByRole("button", { name: "Verify & connect to student-lab-23", exact: true }).click();
  await page.waitForFunction(() => document.getElementById("gcp-status-banner").textContent.includes("Verified & Connected"));
  assert.deepEqual(submitted, { project_id: "student-lab-23" });
  await page.getByRole("button", { name: "Choose an exam task" }).click();
  await page.locator("#modal-dex").waitFor();
  await context.close();
}

async function exerciseProjectReturn() {
  const hash = "#connect-project=student-lab-23";
  const { context, page } = await pageFor("returning", { connected: false, signed: false, hash });
  await page.getByText(/Sign in with the trainer account you used for setup/).waitFor();
  assert.ok(await page.getByText("Only Google Chrome on desktop is supported.").isVisible());
  const email = page.getByRole("textbox", { name: "Trainer Email" });
  assert.ok(await email.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Shift+Tab");
  assert.ok(await page.locator("#btn-signin-submit").evaluate(el => el === document.activeElement));
  await page.keyboard.press("Tab");
  assert.ok(await email.evaluate(el => el === document.activeElement));
  assert.ok(await page.locator("#modal-connect").isHidden());
  const submissions = [];
  await page.route("**/api/gcpaccount", (r) => {
    const req = r.request();
    assert.equal(req.method(), "POST");
    assert.equal(req.headers().authorization, "Bearer fixture-returning");
    const payload = req.postDataJSON();
    submissions.push(payload);
    return r.fulfill({ json: { account: { region: "europe-west1", ...payload, verified: true } } });
  });
  let attempts = 0;
  await page.route("https://identitytoolkit.googleapis.com/**", (r) => r.fulfill(++attempts === 1
    ? { status: 400, json: { error: { message: "INVALID_LOGIN_CREDENTIALS" } } }
    : { json: { idToken: "fixture-returning", refreshToken: "refresh-returning", email: "returning@example.invalid" } }));
  await page.locator("#input-signin-email").fill("returning@example.invalid");
  await page.locator("#input-signin-password").fill("fixture-password");
  await page.locator("#btn-signin-submit").click();
  await page.getByText(/trainer email and password did not match/).waitFor();
  await page.locator("#btn-signin-submit").click();
  const verify = page.getByRole("button", { name: "Verify & connect to student-lab-23", exact: true });
  await verify.waitFor();
  assert.ok(await verify.evaluate((el) => el === document.activeElement));
  assert.equal(new URL(page.url()).hash, "");
  assert.equal(await page.locator('#modal-connect input[name="project_id"]').count(), 0);
  assert.ok(await page.getByRole("button", { name: "Copy setup script" }).isHidden());
  assert.deepEqual(submissions, [], "signing in from a link must not bind a project");
  for (const [width, height] of [[1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await verify.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
    }), `confirmation must fit at ${width}x${height}`);
  }
  await verify.press("Enter");
  await page.getByText("Verified & Connected to student-lab-23 (europe-west1).").waitFor();
  assert.deepEqual(submissions, [{ project_id: "student-lab-23" }]);
  const findLab = page.getByRole("button", { name: "Find a lab", exact: true });
  assert.ok(await findLab.evaluate(el => el === document.activeElement));
  await findLab.press("Enter");
  await page.locator("#modal-dex").waitFor();
  assert.ok(await page.locator("#modal-connect").isHidden());
  await context.close();

  const other = await pageFor("already-linked", { configured: false, hash });
  await other.page.getByText(/Nothing was changed/).waitFor();
  assert.ok(await other.page.locator("#btn-save-gcp").isHidden());
  await other.page.goto(origin + "/#connect-project=fixture-campus");
  let reverified;
  await other.page.route("**/api/gcpaccount", r => {
    reverified = r.request().postDataJSON();
    return r.fulfill({ json: { account: { ...reverified, verified: true } } });
  });
  await other.page.getByRole("button", { name: "Verify & connect to fixture-campus", exact: true }).click();
  await other.page.getByText("Verified & Connected to fixture-campus (us-central1).").waitFor();
  assert.deepEqual(reverified, { project_id: "fixture-campus", region: "us-central1" });
  await other.context.close();

  const allowed = await pageFor("unlocked", { configured: false, unlocked: true, hash });
  await allowed.page.getByRole("button", { name: "Verify & connect to student-lab-23", exact: true }).waitFor();
  await allowed.context.close();

  const invalid = await pageFor("bad-link", { configured: false, connected: false, hash: "#connect-project=Not%20an%20ID" });
  const warning = invalid.page.getByText(/Invalid return link\. Copy the entire game link/);
  await warning.waitFor();
  assert.ok(await warning.evaluate(el => el === document.activeElement));
  assert.ok(await invalid.page.getByRole("button", { name: "Copy setup script" }).isVisible());
  assert.ok(await invalid.page.locator("#btn-save-gcp").isDisabled());
  assert.ok(await invalid.page.locator("#btn-save-gcp").isHidden());
  assert.equal(new URL(invalid.page.url()).hash, "");
  await invalid.page.goto(origin + "/#connect-project=student-lab-23");
  await invalid.page.getByRole("button", { name: "Verify & connect to student-lab-23", exact: true }).waitFor();
  assert.equal(assessmentWrites, 0, "no unconfirmed link should make a write");
  await invalid.context.close();
}

async function signOutDuringRefresh(admin) {
  const { context, page } = await pageFor(admin ? "refresh-admin" : "refresh-player", { admin });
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
  const { page, context } = await pageFor("hunter");
  await page.locator("#campus-gate").waitFor({ state: "hidden" });
  const hunt = page.locator("#btn-auto-hunt"), quiet = page.locator("#nearby-radar .hunt-quiet");
  const status = page.locator("#hunt-status");
  const task = { task_id: "vm-lab", name: "Launch a VM", realm: "VPC Route", services: ["compute"] };
  const other = { ...task, task_id: "other-vm", name: "Another VM" };
  await page.route("**/api/dex?**", r => r.fulfill({ json: { cloudmons: [other, task] } }));
  let eligible = false, hold = null, selections = 0;
  await page.route("**/api/overworld/spawns?**", async (r) => {
    const query = new URL(r.request().url()).searchParams, scene = query.get("scene");
    if (query.has("task_id")) { selections++; assert.equal(query.get("task_id"), task.task_id); }
    if (hold) await hold;
    await r.fulfill({ json: { spawns: [{ ...other, encounter_token: "other-ticket" },
      ...(eligible ? [{ ...task, encounter_token: `ticket-${scene}` }] : [])] } }).catch(() => {});
  });
  await page.locator("#btn-open-dex").click();
  await page.locator("#btn-dex-hunt").check();
  assert.ok(await hunt.isChecked());
  assert.equal(selections, 0, "enabling hunt cannot start a scan or pick a monster");
  const targetCard = page.locator(".dex-card").filter({ hasText: "Quest: Launch a VM" });
  await targetCard.getByRole("button", { name: "Run to this monster" }).click();
  await status.getByText(/That monster isn't available/).waitFor();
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
  await targetCard.getByRole("button", { name: "Run to this monster" }).click();
  await status.getByText(/No clear route/).waitFor();
  assert.match(await page.locator("#hud-zone-label").innerText(), /3\/F/);
  await page.locator("#game-canvas").press("ArrowRight");
  await page.locator("#form-npc-chat").waitFor();
  await quiet.check();
  assert.ok(await page.locator("#form-npc-chat").isHidden());

  let release;
  hold = new Promise((resolve) => { release = resolve; });
  const scanning = page.waitForRequest(r => r.url().includes("task_id=vm-lab"));
  const radarTarget = page.locator('[data-radar-id="vm-lab"]');
  await radarTarget.click();
  await scanning;
  await hunt.uncheck();
  assert.ok(!await page.locator("#btn-dex-hunt").isChecked());
  hold = null; release();

  const brief = page.waitForRequest("**/api/mission/brief?**");
  await hunt.check();
  await radarTarget.click();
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
  const ready = { game: "game01", task_id: task.task_id, session_id: "fixture-session", status: "ready", trials_used: 0 };
  let checked = false;
  await bob.route("**/api/mission/brief?**", r => r.fulfill({ json: { locked: true, challenge_md: "Create a bucket." } }));
  await bob.route("**/api/mission/start", r => r.fulfill({ json: { session: ready } }));
  await bob.route("**/api/mission/submit", r => {
    checked = true;
    return r.fulfill({ json: { session_id: ready.session_id, status: "checking" } });
  });
  await bob.route("**/api/mission/status/fixture-session", r => r.fulfill({ json: {
    session: checked ? { ...ready, status: "caught", trials_used: 1, last_test_log: "Bucket verified" } : ready,
  } }));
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
  await badge(bob, "Jade Otter");
  await bob.waitForFunction(() => window.drewLabBadge);
  assert.ok(await bob.locator("#modal-battle").isHidden());
  await begin(bob); // Same monster, independent encounter, no waiting or spectating.
  await badge(alice, "Campus guest");
  await alice.locator("#btn-buddy-skip").click();
  await badge(bob, "");
  assert.ok(await bob.locator("#modal-battle").isVisible());
  await bob.locator("#buddy-grid button:not([disabled])").first().click();
  assert.ok(await bob.getByRole("button", { name: /^Verify lab/ }).isDisabled());
  assert.ok(await bob.getByRole("button", { name: "Give Up & Clean Up" }).isHidden());
  assert.equal(await alice.locator("#nearby-lab-status").textContent(), "In a lab: Campus guest.");
  await bob.getByRole("button", { name: /Detailed Guide/ }).click();
  await bob.getByRole("button", { name: "Unlock guide for half marks" }).waitFor();
  await bob.getByRole("button", { name: "Challenge Brief" }).click();
  await bob.getByRole("button", { name: "1. Prepare GCP Lab" }).click();
  await bob.getByText(/Lab ready\. Complete the Challenge Brief/).waitFor();
  assert.ok(await bob.getByRole("button", { name: "Give Up & Clean Up" }).isVisible());
  await bob.getByRole("button", { name: /^Verify lab/ }).click();
  await bob.getByRole("button", { name: "View lab marks" }).click();
  assert.ok(checked && await bob.locator("#modal-dex").isVisible());
  await bob.keyboard.press("Escape");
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
    assert.ok(await inactive.page.locator("#campus-gate").isVisible());
    if (conditions.configured === false) {
      await inactive.page.route("**/api/auth/me", r => r.fulfill({ status: 503, body: "" }));
      await inactive.page.reload();
      await inactive.page.locator("#app-loading-screen").waitFor({ state: "hidden" });
      await inactive.page.getByRole("button", { name: "Create your trainer" }).click();
      await inactive.page.getByLabel("Trainer name", { exact: true }).fill("Cloud Wren");
      await inactive.page.getByRole("button", { name: "Save name" }).click();
      await inactive.page.getByText("Name saved to your trainer profile.").waitFor();
      assert.ok(!looks.has("solo") && names.get("solo") === "Cloud Wren");
    }
    if (conditions.exam || conditions.signed === false) assert.ok(await inactive.page.locator("#btn-auto-hunt").isHidden());
    await inactive.context.close();
  }
  assert.equal(presenceCalls, 0);
  await exerciseProjectSetup();
  await exerciseProjectReturn();
  await exerciseHunt();
  await signOutDuringRefresh(false);
  await signOutDuringRefresh(true);
  const teacher = (await pageFor("teacher", { admin: true })).page;
  await teacher.getByRole("tab", { name: /Games & Settings/ }).click();
  const denied = await pageFor("denied", { deny: true });
  await denied.page.getByText("Campus unavailable. Retrying…", { exact: true }).waitFor();
  assert.ok(await denied.page.locator("#game-canvas").evaluate(el => el.inert));
  assert.ok(await denied.page.getByRole("button", { name: "Sign Out" }).isVisible());
  await denied.context.close();

  const beforeProfiles = admissions;
  const [a, b, c] = await Promise.all(["owner", "guest", "observer"].map((id) => pageFor(id)));
  assert.equal(admissions, beforeProfiles, "unsaved appearances cannot enter the shared map");
  const choose = a.page.getByRole("button", { name: "Create your trainer" });
  await a.page.setViewportSize({ width: 1280, height: 720 });
  await choose.press("Enter");
  const picker = a.page.getByRole("dialog", { name: "Create your trainer" });
  assert.ok(await picker.evaluate((d) => d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= innerWidth));
  const trainerName = picker.getByLabel("Trainer name", { exact: true });
  assert.ok(await trainerName.evaluate(el => el === document.activeElement));
  assert.ok(await picker.getByLabel("Chat with your stylist").isEnabled());
  assert.deepEqual(await trainerName.evaluate(el => [...el.list.options].map(option => option.value)), suggestedNames);
  await trainerName.fill("Teacher");
  await trainerName.press("Enter");
  await picker.getByText("Use a nickname, not a reserved title.").waitFor();
  await trainerName.fill("Azure Fox");
  await picker.getByRole("button", { name: "Save name" }).click();
  await picker.getByText("Name saved to your trainer profile.").waitFor();
  assert.equal(await a.page.locator("#hud-trainer").textContent(), "Azure Fox");
  assert.ok(!looks.has("owner"));
  await picker.getByLabel("Base outfit").selectOption("amber");
  await picker.getByLabel("Chat with your stylist").fill("a golden jacket");
  await picker.getByRole("button", { name: "Send", exact: true }).click();
  await picker.getByText("Built-in stylist:", { exact: true }).waitFor();
  assert.equal(await picker.getByLabel("Outfit color", { exact: true }).inputValue(), "#f5ac1c");
  for (const [label, color] of [["Outfit color", "#3478ab"], ["Hair or cap color", "#803969"]]) {
    await picker.getByLabel(label, { exact: true }).evaluate((el, color) => {
      el.value = color; el.dispatchEvent(new Event("input", { bubbles: true }));
    }, color);
  }
  await picker.getByLabel("Skin tone").selectOption({ label: "Brown" });
  await picker.getByLabel("Outfit pattern").selectOption({ label: "Checks" });
  const swept = await previewSheet(a.page, "amber.3478ab.803969.2.2.1");
  await picker.getByLabel("Hairstyle or cap").selectOption({ label: "Bob" });
  await picker.getByLabel("Outfit pattern").selectOption({ label: "Solid" });
  const plain = await previewSheet(a.page, "amber.3478ab.803969.2.0.2");
  await picker.getByLabel("Outfit pattern").selectOption({ label: "Checks" });
  const ownerDesign = "amber.3478ab.803969.2.2.2";
  const ownerSheet = await previewSheet(a.page, ownerDesign);
  await checkCustomPixels(a.page, swept, ownerSheet, plain);
  await picker.getByLabel("Preview direction").press("End");
  assert.equal(await picker.getByLabel("Preview direction").inputValue(), "Back");
  await picker.getByRole("button", { name: "Review trainer" }).click();
  await a.page.getByText("Once saved, this look cannot be changed, even on another device.").waitFor();
  await a.page.getByRole("button", { name: "Keep editing" }).click();
  assert.ok(!looks.has("owner") && await previewSheet(a.page, ownerDesign) === ownerSheet);
  const otherDevice = await pageFor("owner");
  await otherDevice.page.getByRole("button", { name: "Create your trainer" }).click();
  await otherDevice.page.getByLabel("Base outfit").selectOption("indigo");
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
  assert.equal(looks.get("owner"), ownerDesign);
  await otherDevice.page.waitForFunction(src => document.getElementById("trainer-card-sprite").src === src, ownerSheet);
  await otherDevice.context.close();
  await a.page.evaluate(() => localStorage.setItem("gcp_rpg_trainer_avatar", "coral"));
  await a.page.reload();
  await a.page.locator("#app-loading-screen").waitFor({ state: "hidden" });
  await seeTrainer(a.page, "Azure Fox", ownerSheet);
  assert.equal(await a.page.locator("#hud-trainer-sprite").getAttribute("src"), ownerSheet);
  const viewTrainer = a.page.getByRole("button", { name: "View your trainer" });
  await viewTrainer.press("Space");
  const profile = a.page.getByRole("dialog", { name: "Your trainer" });
  assert.equal(await profile.locator("#trainer-card-name").innerText(), "Custom trainer");
  assert.ok((await profile.locator("#trainer-card-look").innerText()).includes("Bob #803969"));
  assert.equal(await profile.getByRole("radio").count(), 0);
  const editName = profile.getByLabel("Trainer name", { exact: true });
  assert.equal(await editName.inputValue(), "Azure Fox");
  await editName.fill("Jade Otter");
  await editName.press("Enter");
  await profile.getByText("Name saved to your trainer profile.").waitFor();
  assert.equal(looks.get("owner"), ownerDesign);
  await a.page.keyboard.press("Escape");
  assert.ok(await profile.isHidden() && await viewTrainer.evaluate((el) => el === document.activeElement));
  await a.page.setViewportSize({ width: 1000, height: 760 });
  await b.page.getByRole("button", { name: "Create your trainer" }).click();
  const description = b.page.getByLabel("Chat with your stylist");
  await b.page.getByText("Gemma is loading. The built-in stylist can start now.").waitFor();
  await b.page.getByLabel("Base outfit").selectOption("emerald");
  await b.page.getByLabel("Role starter").selectOption({ label: "Studio Artist" });
  await b.page.getByText(/Built-in Studio Artist starter/).waitFor();
  assert.equal(await b.page.getByLabel("Accessory").inputValue(), "6");
  await description.fill("IT look");
  await description.press("Enter");
  await b.page.getByText(/Here's my IT Support suggestion/).waitFor();
  const itSheet = await previewSheet(b.page, "emerald.28466a.304854.0.2.3.1");
  await b.page.getByLabel("Accessory").selectOption({ label: "None" });
  const noHeadset = await previewSheet(b.page, "emerald.28466a.304854.0.2.3");
  assert.notEqual(itSheet, noHeadset, "the headset must change the rendered pixels, not just the recipe");
  await b.page.getByLabel("Accessory").selectOption({ label: "Headset" });
  assert.equal(await b.page.evaluate(() => window.fixtureStylistCalls), 0);
  await b.page.evaluate(() => window.fixtureFinishLoad());
  await b.page.getByText("Gemma is ready. Chat stays on this device.").waitFor();
  await b.page.evaluate(() => { window.fixtureFailStylist = true; });
  await description.fill("keep the headset but make the jacket plum");
  await description.press("Enter");
  await previewSheet(b.page, "emerald.803969.304854.0.2.3.1");
  assert.equal(await description.inputValue(), "");
  assert.equal(await b.page.locator("#trainer-history > div").count(), 2);
  await b.page.evaluate(() => { window.fixtureFailStylist = false; });
  await description.fill("now try a mint variation");
  await description.press("Enter");
  await b.page.getByText("Gemma:", { exact: true }).waitFor();
  assert.match(await b.page.evaluate(() => window.fixtureStylistPrompt), /IT look.*make the jacket plum.*mint variation/s);
  assert.equal(await b.page.getByLabel("Outfit color", { exact: true }).inputValue(), "#70dbb1");
  await b.page.getByLabel("Outfit pattern").selectOption({ label: "Diagonal" });
  const guestSheet = await previewSheet(b.page, "emerald.70dbb1.803969.0.4.5.2");
  await lockTrainer(b.page);
  const online = page => page.locator("#campus-gate").waitFor({ state: "hidden" });
  await online(a.page); await online(b.page);
  await seeTrainer(a.page, "Campus guest", guestSheet);
  await seeTrainer(b.page, "Jade Otter", ownerSheet);
  await exercisePrivateBattles(a.page, b.page);
  await viewTrainer.click();
  assert.ok(await a.page.getByText("Classmates see: Jade Otter.", { exact: true }).isVisible());
  assert.equal(await editName.inputValue(), "Jade Otter");
  await a.page.keyboard.press("Escape");
  await b.page.getByRole("button", { name: "View your trainer" }).click();
  await b.page.getByLabel("Trainer name", { exact: true }).fill("Cloud Wren");
  await b.page.getByRole("button", { name: "Save name" }).click();
  assert.deepEqual(await command(b, "nickname"), { type: "nickname", name: "Cloud Wren" });
  b.receive({ type: "social_rejected", kind: "name" });
  await b.page.getByText("The room didn't approve that name. Classmates see: Campus guest.").waitFor();
  assert.equal(await b.page.locator("#hud-trainer").textContent(), "Cloud Wren");
  await b.page.keyboard.press("Escape");
  const beforeCancel = admissions;
  await c.page.getByRole("button", { name: "Create trainer", exact: true }).click();
  await c.page.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(admissions, beforeCancel, "canceling creation must leave the map gated");
  await c.page.getByRole("button", { name: "Create trainer", exact: true }).click();
  await c.page.getByLabel("Trainer name", { exact: true }).fill("Azure Fox");
  await c.page.getByLabel("Base outfit").selectOption("emerald");
  await lockTrainer(c.page);
  assert.equal(names.get("observer"), "Azure Fox", "locking a look also saves a typed name");
  await online(c.page);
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
  await online(c.page);
  await c.page.getByText("Online · 0 nearby", { exact: true }).waitFor();
  await a.page.getByText("Online · 1 nearby", { exact: true }).waitFor();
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
  await online(c.page);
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
  b.receive({ type: "chat_message", self: false, name: "Jade Otter", text });
  const unread = b.page.getByRole("button", { name: "New chat message" });
  await unread.waitFor();
  assert.equal(await unread.getAttribute("aria-expanded"), "false");
  await unread.press("Enter");
  await b.page.getByText(`Jade Otter: ${text}`, { exact: true }).waitFor();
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
  await b.page.getByRole("button", { name: "Sign Out" }).click();
  await c.page.getByRole("button", { name: "Sign Out" }).click();
  await c.page.locator("#campus-room-hud").waitFor({ state: "hidden" });
  await teacher.getByRole("button", { name: "Pause campus" }).click();
  await teacher.getByText("Campus paused", { exact: true }).waitFor();
  await a.page.locator("#campus-gate").waitFor();
  await a.page.getByText("Campus closed. Waiting for it to reopen.", { exact: true }).waitFor();
  assert.ok(await a.page.locator("#game-canvas").evaluate(el => el.inert));
  assert.ok(await viewTrainer.evaluate(el => el === document.activeElement), "chat returns focus to Trainer on disconnect");
  assert.ok(await a.page.getByRole("button", { name: "Private chat" }).isHidden());
  await teacher.getByRole("button", { name: "Resume always-open campus" }).click();
  await online(a.page);
  assert.equal(assessmentWrites, 0);
  assert.deepEqual(errors, []);
  console.log("PASS: project setup, iterative trainer styling, automatic shared campus, world changes, lab play, and closed-campus gating.");
} catch (err) {
  if (errors.length) console.error(errors);
  throw err;
} finally {
  await browser.close();
}
