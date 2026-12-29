import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE_URL = (process.env.GAME_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");
const ADMIN_URL = `${BASE_URL}/admin.html`;

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });

  const pageErrors = [];
  const serverErrors = [];
  const consoleErrors = [];

  page.on("pageerror", (err) => pageErrors.push(err.message || String(err)));
  page.on("response", (res) => {
    if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      if (!txt.includes("401") && !txt.includes("403")) consoleErrors.push(txt);
    }
  });

  const resp = await page.goto(ADMIN_URL, { waitUntil: "networkidle" });
  assert.ok(resp && resp.status() === 200, `Expected 200 for ${ADMIN_URL}, got ${resp && resp.status()}`);

  // Verify security headers on /admin.html
  const headers = resp.headers();
  assert.ok(headers["content-security-policy"], "Missing Content-Security-Policy header on /admin.html");
  assert.equal(
    String(headers["x-frame-options"] || "").toUpperCase(),
    "DENY",
    "Expected X-Frame-Options: DENY on /admin.html"
  );

  // Unauthenticated visitor MUST see sign-in gate and MUST NOT see dashboard
  const gateVisible = await page.locator("#admin-auth-gate").isVisible();
  const dashHidden = await page.locator("#admin-dashboard").isHidden();
  assert.equal(gateVisible, true, "#admin-auth-gate must be visible before admin sign-in");
  assert.equal(dashHidden, true, "#admin-dashboard must remain hidden before admin sign-in");

  // Verify Excel export buttons & Time Bonus control exist in DOM
  assert.equal(await page.locator("#btn-export-xlsx").count(), 1, "Missing #btn-export-xlsx");
  assert.equal(await page.locator("#btn-export-trials-xlsx").count(), 1, "Missing #btn-export-trials-xlsx");
  assert.equal(await page.locator("#filter-grade-time-weight").count(), 1, "Missing #filter-grade-time-weight");

  // Verify zero horizontal overflow
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  assert.equal(hasOverflow, false, "Horizontal overflow detected on /admin.html");

  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
  assert.equal(serverErrors.length, 0, `Server 5xx errors: ${serverErrors.join(" | ")}`);
  assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(" | ")}`);

  console.log(`PASS: ${ADMIN_URL} (200, CSP+XFO OK, fail-closed gate OK, xlsx controls OK, 0 errors)`);
  await browser.close();
}

run().catch((err) => {
  console.error("FAIL:", err.message || err);
  process.exit(1);
});
