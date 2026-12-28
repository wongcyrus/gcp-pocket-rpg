import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const GAME_URL = process.env.GAME_URL || "http://127.0.0.1:8080/";
const SHOT_DIR = process.env.SHOT_DIR || path.resolve("tests/screenshots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

function loadCredentials() {
  if (process.env.E2E_EMAIL && process.env.E2E_PASSWORD) {
    return { email: process.env.E2E_EMAIL.trim(), password: process.env.E2E_PASSWORD };
  }
  const csvPath = process.env.E2E_CREDENTIALS_CSV;
  if (!csvPath) return null;
  const raw = fs.readFileSync(csvPath, "utf-8").trim();
  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  // Support key=value format (e.g. email=..., password=...)
  const kv = {};
  for (const line of lines) {
    const eqIdx = line.indexOf("=");
    if (eqIdx > 0 && !line.includes(",")) {
      kv[line.slice(0, eqIdx).trim().toLowerCase()] = line.slice(eqIdx + 1).trim();
    }
  }
  if (kv.email && kv.password) {
    return { email: kv.email, password: kv.password };
  }
  // Support CSV header format (email,password)
  if (lines.length < 2) return null;
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const values = lines[1].split(",").map((v) => v.trim());
  const emailIdx = headers.indexOf("email");
  const passIdx = headers.indexOf("password");
  if (emailIdx === -1 || passIdx === -1) return null;
  return { email: values[emailIdx], password: values[passIdx] };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });

  const pageErrors = [];
  const serverErrors = [];
  const consoleErrors = [];

  page.on("pageerror", (err) => pageErrors.push(err.message || String(err)));
  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      // Ignore expected 401 before sign-in if any
      if (!txt.includes("401")) {
        consoleErrors.push(txt);
      }
    }
  });

  await page.goto(GAME_URL, { waitUntil: "networkidle" });

  // 2. Firebase / Identity Platform Sign-In Modal check if visible
  const signinModal = page.locator("#modal-signin");
  if (await signinModal.isVisible().catch(() => false)) {
    const modeTabsVisible = await page.locator("#signin-mode-tabs").isVisible().catch(() => false);
    assert.equal(modeTabsVisible, false, "#signin-mode-tabs must be hidden when allow_self_signup is false");

    const closedNoteVisible = await page.locator("#signin-closed-note").isVisible().catch(() => false);
    assert.equal(closedNoteVisible, true, "#signin-closed-note must be visible when allow_self_signup is false");

    const creds = loadCredentials();
    assert.ok(
      creds && creds.email && creds.password,
      "Sign-in modal is visible; provide E2E_EMAIL/E2E_PASSWORD or E2E_CREDENTIALS_CSV"
    );

    await page.fill("#input-signin-email", creds.email);
    await page.fill("#input-signin-password", creds.password);
    await page.click("#btn-signin-submit");
    await page.waitForSelector("#modal-signin", { state: "hidden", timeout: 20000 });
  }

  // Wait for #hud-caught to populate (e.g. "0 / 26" or "N / 26")
  await page.waitForFunction(() => {
    const el = document.getElementById("hud-caught");
    if (!el) return false;
    const m = el.textContent.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    return Boolean(m && Number(m[2]) > 0);
  }, { timeout: 20000 });

  // 3. Dismiss #modal-story if visible
  const skipBtn = page.locator("#btn-story-skip");
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
    await page.waitForSelector("#modal-story", { state: "hidden", timeout: 5000 }).catch(() => {});
  }

  // 4. HUD Overflow & Long-Email Check across viewports
  const viewports = [
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1366, height: 820 },
    { width: 1440, height: 900 },
  ];

  for (const vp of viewports) {
    await page.setViewportSize(vp);
    const hudMetrics = await page.evaluate(() => {
      const hud = document.querySelector(".hud-bar");
      const trainer = document.getElementById("hud-trainer");
      return {
        docScrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        hudScrollW: hud ? hud.scrollWidth : 0,
        hudClientW: hud ? hud.clientWidth : 0,
        trainerText: trainer ? trainer.textContent.trim() : "",
        trainerTitle: trainer ? trainer.getAttribute("title") || "" : "",
      };
    });
    assert.ok(
      hudMetrics.docScrollW <= hudMetrics.innerW,
      `[${vp.width}x${vp.height}] Horizontal overflow: ${hudMetrics.docScrollW} > ${hudMetrics.innerW}`
    );
    assert.ok(
      hudMetrics.hudScrollW <= hudMetrics.hudClientW + 2,
      `[${vp.width}x${vp.height}] .hud-bar overflow: ${hudMetrics.hudScrollW} > ${hudMetrics.hudClientW + 2}`
    );
    assert.equal(
      hudMetrics.trainerText.includes("@"),
      false,
      `#hud-trainer text should be truncated without '@', got: ${hudMetrics.trainerText}`
    );
  }

  // Return to 1366x820
  await page.setViewportSize({ width: 1366, height: 820 });

  // 5. Visual GCP UI & Overworld Checks
  await page.waitForFunction(() => {
    const imgs = [
      ...document.querySelectorAll(".hud-gcp-logo, .zone-chip img, #nearby-radar img"),
    ];
    return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
  }, { timeout: 15000 });

  const imgCheck = await page.evaluate(() => {
    const imgs = [
      ...document.querySelectorAll(".hud-gcp-logo, .zone-chip img, #nearby-radar img"),
    ];
    return imgs.map((img) => ({
      src: img.getAttribute("src"),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
    }));
  });
  assert.ok(imgCheck.length > 0, "Expected GCP icons in HUD, zone chips, or nearby radar");
  for (const im of imgCheck) {
    assert.ok(im.complete && im.naturalWidth > 0, `Broken image: ${im.src}`);
  }

  const stackBoxes = await page.evaluate(() => {
    const radar = document.getElementById("nearby-radar").getBoundingClientRect();
    const minimap = document.getElementById("minimap-wrap").getBoundingClientRect();
    return { radarBottom: radar.bottom, minimapTop: minimap.top };
  });
  assert.ok(
    stackBoxes.radarBottom <= stackBoxes.minimapTop,
    `Radar (${stackBoxes.radarBottom}) overlaps MiniMap (${stackBoxes.minimapTop})`
  );

  // Mouse click-to-move on #game-canvas
  const canvasBox = await page.locator("#game-canvas").boundingBox();
  assert.ok(canvasBox && canvasBox.width > 0, "#game-canvas must have non-zero bounding box");
  await page.mouse.click(canvasBox.x + canvasBox.width * 0.6, canvasBox.y + canvasBox.height * 0.55);

  // Switch region via .zone-chip[data-zone="Storage Harbor"]
  await page.click('.zone-chip[data-zone="Storage Harbor"]');
  await page.waitForSelector("#zone-entry-banner:not(.hidden)", { timeout: 5000 });
  const bannerVisible = await page.locator("#zone-entry-banner").isVisible();
  assert.equal(bannerVisible, true, "#zone-entry-banner should be visible after switching region");

  await page.screenshot({ path: path.join(SHOT_DIR, "01-overworld.png") });

  const questCardVisible = await page.locator("#quest-card").isVisible().catch(() => false);
  assert.equal(questCardVisible, false, "#quest-card should be hidden during normal connected gameplay");

  // 6. CloudDex Checks
  await page.click("#btn-open-dex");
  await page.waitForSelector("#modal-dex:not(.hidden)");
  const dexCheck = await page.evaluate(() => {
    const card = document.querySelector("#modal-dex .modal-card");
    const body = document.querySelector("#modal-dex .modal-body");
    const grid = document.getElementById("dex-grid");
    const badgeCount = document.querySelectorAll("#dex-badges-bar .dex-badge, #dex-badges-bar > *").length;
    const serviceOpts = document.querySelectorAll("#dex-filter-service option").length;
    return {
      cardOverflowY: card.scrollHeight > card.clientHeight + 2,
      bodyOverflowY: body.scrollHeight > body.clientHeight + 2,
      gridOverflowX: grid.scrollWidth > grid.clientWidth + 2,
      badgeCount,
      serviceOpts,
    };
  });
  assert.equal(dexCheck.cardOverflowY, false, "CloudDex outer .modal-card should not scroll");
  assert.equal(dexCheck.bodyOverflowY, false, "CloudDex .modal-body should not double-scroll");
  assert.equal(dexCheck.gridOverflowX, false, "CloudDex .dex-grid should have zero horizontal scroll");
  assert.equal(dexCheck.badgeCount, 6, `Expected 6 badges in #dex-badges-bar, got ${dexCheck.badgeCount}`);
  assert.ok(dexCheck.serviceOpts > 1, "Expected service filter options in #dex-filter-service");

  const resetBoxVisible = await page.locator(".dex-reset-box").isVisible().catch(() => false);
  assert.equal(resetBoxVisible, false, ".dex-reset-box must be hidden when allow_student_reset is false");

  const dexGridText = (await page.locator("#dex-grid").textContent()) || "";
  assert.ok(dexGridText.includes("???"), "Expected undiscovered CloudMon to show ??? (Fog-of-War)");

  await page.screenshot({ path: path.join(SHOT_DIR, "02-clouddex.png") });

  // 7. Battle Arena + Phase 1 Gemma Coach Checks (real overworld walk via Explore -> Radar)
  const travelBtn = page.locator("#dex-grid [data-travel-zone]").first();
  const rematchBtn = page.locator("#dex-grid [data-encounter-id]").first();
  if ((await travelBtn.count()) > 0) {
    await travelBtn.click();
    await page.waitForSelector("#modal-dex", { state: "hidden", timeout: 5000 });
    await page.waitForSelector("#nearby-radar [data-radar-id]", { timeout: 5000 });
    await page.locator("#nearby-radar [data-radar-id]").first().click();
  } else {
    assert.ok((await rematchBtn.count()) > 0, "Expected at least one Explore or Rematch button in #dex-grid");
    await rematchBtn.click();
  }
  await page.waitForSelector("#modal-battle:not(.hidden)", { timeout: 20000 });
  await page.waitForSelector("#capture-steps");

  await page.waitForFunction(() => {
    const el = document.getElementById("brief-content");
    if (!el) return false;
    const txt = el.textContent.trim();
    return txt.length > 20 && !txt.includes("Loading mission brief") && !txt.includes("403");
  }, { timeout: 15000 });

  const workbenchVisible = await page.locator("#battle-gcp-workbench").isVisible();
  assert.equal(workbenchVisible, true, "#battle-gcp-workbench should be visible");

  const stageCount = await page.locator("#battle-gcp-pipeline .pipe-step").count();
  assert.equal(stageCount, 4, `Expected 4 stages in #battle-gcp-pipeline, got ${stageCount}`);
  const testLogTabVisible = await page.locator('.brief-tab[data-tab="log"]').isVisible();
  assert.equal(testLogTabVisible, true, "Test Log tab should be visible in battle brief panel");

  const stepsVisible = await page.locator("#btn-start-setup").isVisible();
  assert.equal(stepsVisible, true, "Step 1 Prepare GCP Lab button should be immediately visible");

  const battleCheck = await page.evaluate(() => {
    const card = document.querySelector("#modal-battle .modal-card");
    const brief = document.getElementById("brief-content");
    return {
      cardOverflowY: card.scrollHeight > card.clientHeight + 2,
      briefOverflowX: brief.scrollWidth > brief.clientWidth + 2,
    };
  });
  assert.equal(battleCheck.cardOverflowY, false, "Battle outer .modal-card should not scroll");
  assert.equal(battleCheck.briefOverflowX, false, "Battle brief should have zero horizontal scroll");
  await page.screenshot({ path: path.join(SHOT_DIR, "03-battle.png") });

  const copyGcloudCount = await page.locator("#btn-copy-gcloud-project").count();
  assert.equal(copyGcloudCount, 0, "#btn-copy-gcloud-project should be removed in Console-only Option 1");

  // Switch to AI Tutor (Free) tab (0% XP penalty)
  await page.click('.brief-tab[data-tab="coach"]');
  const xpText = (await page.locator("#battle-xp").textContent()) || "";
  assert.ok(xpText.includes("100%"), `Expected #battle-xp to remain 100%, got: ${xpText}`);

  const cmdCount = await page.locator(".coach-cmd-row").count();
  assert.equal(cmdCount, 0, "Read-only gcloud inspect list should be removed in Option 1");

  const explainChip = page.locator(".coach-chip-row button", { hasText: "Explain this GCP concept" });
  await explainChip.click();

  await page.waitForFunction(() => {
    const box = document.querySelector(".coach-reply-box");
    if (!box) return false;
    const txt = box.textContent.trim();
    return (
      txt.length > 0 &&
      !txt.startsWith("Ask a question") &&
      !txt.startsWith("Thinking with Gemma")
    );
  }, { timeout: 15000 });

  await page.screenshot({ path: path.join(SHOT_DIR, "04-battle-coach.png") });

  assert.equal(pageErrors.length, 0, `Page errors detected: ${pageErrors.join("; ")}`);
  assert.equal(serverErrors.length, 0, `5xx responses detected: ${serverErrors.join("; ")}`);
  assert.equal(consoleErrors.length, 0, `Console errors detected: ${consoleErrors.join("; ")}`);

  await browser.close();
  console.log("E2E UI checks passed!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
