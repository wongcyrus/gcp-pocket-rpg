import test from "node:test";
import assert from "node:assert/strict";
import {
  isSafeHttpUrl,
  csvSafeCell,
  formatEtaSeconds,
  buildBattleTelemetrySnapshot,
  paginateRows,
} from "../web-game/utils.js";

test("isSafeHttpUrl allows https and localhost only", () => {
  assert.equal(isSafeHttpUrl("https://storage.googleapis.com/x"), true);
  assert.equal(isSafeHttpUrl("http://localhost:8080/api"), true);
  assert.equal(isSafeHttpUrl("http://127.0.0.1:8000/"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("http://evil.example/"), false);
  assert.equal(isSafeHttpUrl(null), false);
});

test("csvSafeCell neutralizes formula injection and escapes quotes/commas", () => {
  assert.equal(csvSafeCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvSafeCell("+cmd"), "'+cmd");
  assert.equal(csvSafeCell("-1"), "'-1");
  assert.equal(csvSafeCell("@evil"), "'@evil");
  assert.equal(csvSafeCell('a,"b"'), '"a,""b"""');
  assert.equal(csvSafeCell("alice@school.edu"), "alice@school.edu");
});

test("formatEtaSeconds formats seconds and minutes cleanly", () => {
  assert.equal(formatEtaSeconds(0), "0s");
  assert.equal(formatEtaSeconds(42.4), "42s");
  assert.equal(formatEtaSeconds(60), "1m");
  assert.equal(formatEtaSeconds(125), "2m 5s");
  assert.equal(formatEtaSeconds(-5), "0s");
});

test("buildBattleTelemetrySnapshot clamps negative and huge values", () => {
  assert.deepEqual(
    buildBattleTelemetrySnapshot({
      briefCopyCount: 2,
      briefCopyChars: 9999999,
      tabSwitches: -3,
      focusAwayMs: 12345,
      consoleLinkClicks: 1,
      aiTutorAsks: 3,
    }),
    {
      brief_copy_count: 2,
      brief_copy_chars: 200000,
      tab_switches: 0,
      focus_away_sec: 12.3,
      console_link_clicks: 1,
      ai_tutor_asks: 3,
    }
  );
});

test("paginateRows slices pages cleanly and clamps out-of-range page numbers", () => {
  const sample = Array.from({ length: 120 }, (_, i) => i + 1);
  const p1 = paginateRows(sample, 1, 50);
  assert.equal(p1.start, 1);
  assert.equal(p1.end, 50);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.items.length, 50);

  const p3 = paginateRows(sample, 99, 50);
  assert.equal(p3.page, 3);
  assert.equal(p3.start, 101);
  assert.equal(p3.end, 120);
  assert.deepEqual(p3.items.slice(0, 2), [101, 102]);

  const empty = paginateRows([], 2, 25);
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.start, 0);
  assert.equal(empty.end, 0);
  assert.deepEqual(empty.items, []);
});
