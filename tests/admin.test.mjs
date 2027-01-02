import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const adminHtml = fs.readFileSync(path.join(__dirname, "../web-game/admin.html"), "utf8");
const adminJs = fs.readFileSync(path.join(__dirname, "../web-game/admin.js"), "utf8");

test("admin.html campus room panel has strictly Open and Close buttons (no 45-minute scheduled button)", () => {
  assert.match(adminHtml, /id="campus-room-admin"/);
  assert.match(adminHtml, /id="admin-room-badge"/);
  assert.match(adminHtml, /id="admin-room-status"/);
  assert.match(adminHtml, /id="btn-room-open"[^>]*>Open<\/button>/);
  assert.match(adminHtml, /id="btn-room-close"[^>]*>Close<\/button>/);
  assert.doesNotMatch(adminHtml, /Open for 45 minutes/);
  assert.doesNotMatch(adminHtml, /id="btn-room-resume"/);
  assert.match(adminHtml, /Open keeps the shared campus online \(always\)/);
});

test("admin.js paintCampusRoom, openCampusRoom, and closeCampusRoom implement 2-state Open/Close logic", () => {
  assert.match(adminJs, /function paintCampusRoom\(/);
  assert.match(adminJs, /async function openCampusRoom\(/);
  assert.match(adminJs, /async function closeCampusRoom\(/);
  assert.doesNotMatch(adminJs, /minutes:\s*45/);
  assert.match(
    adminJs,
    /Campus is open for shared exploration\. Close campus anytime to switch students to solo mode\./
  );
  assert.match(
    adminJs,
    /Online campus is closed \(students play in solo mode\)\. Click Open to enable shared campus exploration\./
  );
  assert.match(adminJs, /badge-Active/);
  assert.match(adminJs, /badge-Pending/);
});
