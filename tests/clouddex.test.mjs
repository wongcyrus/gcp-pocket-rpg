import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appJs = fs.readFileSync(path.join(__dirname, "../web-game/app.js"), "utf8");
const stylesCss = fs.readFileSync(path.join(__dirname, "../web-game/styles.css"), "utf8");

test("CloudDex does not mask uncaught CloudMon as ??? or Undiscovered", () => {
  const dexStart = appJs.indexOf("function renderDexGrid()");
  assert.ok(dexStart > -1, "renderDexGrid must exist in web-game/app.js");
  const dexEnd = appJs.indexOf("const localAi = createLocalAiManager", dexStart);
  assert.ok(dexEnd > dexStart, "renderDexGrid end marker must exist");
  const dexBlock = appJs.slice(dexStart, dexEnd);

  // Must not branch on isMystery or render mystery silhouettes / ??? / Undiscovered cards
  assert.doesNotMatch(dexBlock, /\bisMystery\b/);
  assert.doesNotMatch(dexBlock, /dex-mystery-thumb/);
  assert.doesNotMatch(dexBlock, /Undiscovered CloudMon/);
  assert.doesNotMatch(dexBlock, />Undiscovered</);

  // Must always render real CloudMon sprite, display name, realm, difficulty, marks, and clear Caught vs Wild status
  assert.match(dexBlock, /class="dex-mon-thumb"/);
  assert.match(dexBlock, /getMonDisplayName\(m\)/);
  assert.match(dexBlock, /m\.caught \? "✓ Caught" : "Wild"/);

  // CSS must not retain mystery silhouette or tier lock pill styles
  assert.doesNotMatch(stylesCss, /\.dex-mystery-thumb\b/);
  assert.doesNotMatch(stylesCss, /\.dex-tier-pill\b/);
});

test("CloudDex imposes no sequential tier/order restriction on CloudMon", () => {
  const dexStart = appJs.indexOf("function renderDexGrid()");
  const dexEnd = appJs.indexOf("const localAi = createLocalAiManager", dexStart);
  const dexBlock = appJs.slice(dexStart, dexEnd);

  // Must not render tier lock pills (Intermediate / Advanced locked behind Beginner count)
  assert.doesNotMatch(dexBlock, /dex-tier-pill/);
  assert.doesNotMatch(dexBlock, /intermediate_unlocked|advanced_unlocked/);
  assert.doesNotMatch(dexBlock, /🔒 Intermediate|🔒 Advanced/);

  // Must allow running to any uncaught CloudMon with a task_id regardless of order/difficulty
  assert.match(dexBlock, /data-hunt-id=/);
  assert.match(dexBlock, /Run to this monster/);
});

test("UI_LANG_EVENT preserves connected GCP project ID on #btn-connect-gcp", () => {
  const langListenerStart = appJs.indexOf("window.addEventListener(UI_LANG_EVENT");
  assert.ok(langListenerStart > -1, "UI_LANG_EVENT listener must exist");
  const langListenerBlock = appJs.slice(langListenerStart, langListenerStart + 500);
  assert.match(langListenerBlock, /updateConnectUi\(\)/);
});
