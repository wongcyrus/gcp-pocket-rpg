/**
 * Pure, DOM-free utility helpers shared by web-game/app.js and web-game/admin.js.
 * Tested directly via `node --test tests/utils.test.mjs`.
 */

export function isSafeHttpUrl(url) {
  if (typeof url !== "string") return false;
  const clean = url.trim();
  if (clean.startsWith("https://")) return true;
  if (clean.startsWith("http://localhost") || clean.startsWith("http://127.0.0.1")) {
    return true;
  }
  return false;
}

export function csvSafeCell(val) {
  const s = String(val == null ? "" : val);
  const safe = s && ["=", "+", "-", "@", "\t", "\r"].includes(s[0]) ? "'" + s : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function formatEtaSeconds(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

export function buildBattleTelemetrySnapshot(bt = {}) {
  return {
    brief_copy_count: Math.min(500, Math.max(0, Number(bt.briefCopyCount) || 0)),
    brief_copy_chars: Math.min(200000, Math.max(0, Number(bt.briefCopyChars) || 0)),
    tab_switches: Math.min(1000, Math.max(0, Number(bt.tabSwitches) || 0)),
    focus_away_sec: Math.min(86400, Math.round(((Number(bt.focusAwayMs) || 0) / 1000) * 10) / 10),
    console_link_clicks: Math.min(500, Math.max(0, Number(bt.consoleLinkClicks) || 0)),
    ai_tutor_asks: Math.min(500, Math.max(0, Number(bt.aiTutorAsks) || 0)),
  };
}

export function paginateRows(rows, page = 1, pageSize = 50) {
  const list = Array.isArray(rows) ? rows : [];
  const total = list.length;
  const safeSize = Math.max(1, Math.min(1000, Math.floor(Number(pageSize) || 50)));
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
  const startIdx = (safePage - 1) * safeSize;
  const slice = list.slice(startIdx, startIdx + safeSize);
  return {
    items: slice,
    page: safePage,
    pageSize: safeSize,
    total,
    totalPages,
    start: total === 0 ? 0 : startIdx + 1,
    end: startIdx + slice.length,
  };
}
