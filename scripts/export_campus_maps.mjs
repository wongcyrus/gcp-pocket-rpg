#!/usr/bin/env node
/**
 * Deterministic Offline Architectural Map Exporter for HKDI & IVE (Lee Wai Lee) Campus.
 *
 * Reads web-game/scenes.js (SCENES, CROSS_BUILDING_LINKS, CAMPUS_LIFT_ROWS) directly and outputs
 * into exports/campus-maps/:
 *   1. 36 high-res 1280x960 architectural blueprint PNGs
 *      (6 Unified Connected + 24 HKDI Independent + 6 IVE Independent)
 *   2. 4 master contact-sheet overview PNGs:
 *      - OVERVIEW_UNIFIED_6_FLOORS.png
 *      - OVERVIEW_HKDI_24_INDEPENDENT.png
 *      - OVERVIEW_IVE_6_INDEPENDENT.png
 *      - OVERVIEW_ALL_36_FLOORS.png
 *   3. 1 standalone offline interactive HTML Atlas (index.html — works directly via file://)
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  SCENES,
  CROSS_BUILDING_LINKS,
  CAMPUS_LIFT_ROWS,
} from "../web-game/scenes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const DOCS_OUT_DIR = path.join(REPO_ROOT, "docs", "campus-maps");
const EXPORTS_OUT_DIR = path.join(REPO_ROOT, "exports", "campus-maps");
const PY_RENDERER = path.join(__dirname, "render_campus_blueprints.py");

function parseOutDir() {
  const args = process.argv.slice(2);
  const idx = args.indexOf("--out");
  if (idx !== -1 && args[idx + 1]) {
    return { primary: path.resolve(REPO_ROOT, args[idx + 1]), mirror: null };
  }
  return { primary: DOCS_OUT_DIR, mirror: EXPORTS_OUT_DIR };
}

const { primary: OUT_DIR, mirror: MIRROR_DIR } = parseOutDir();

// Deterministic 36-scene architectural order:
// 6 Unified Connected (G/F, 1/F, 2/F, 7/F, 8/F, 9/F) -> 24 HKDI Independent -> 6 IVE Independent
const UNIFIED_ORDER = [
  "cloudstarter",
  "route1",
  "floor_2f",
  "forest",
  "ridge",
  "sanctuary",
];

const HKDI_INDEPENDENT_ORDER = [
  "floor_mf_b", "floor_mf_cd",
  "f2_c", "f2_d",
  "f3_a", "f3_b", "f3_c", "f3_d",
  "f4_a", "f4_b", "f4_c", "f4_d",
  "f5_a", "f5_b", "f5_c", "f5_d",
  "f6_a", "f6_b", "f6_c", "f6_d",
  "f10_a", "f10_b", "f10_c", "f10_d",
];

const IVE_INDEPENDENT_ORDER = [
  "floor_mf_ive",
  "harbor",
  "lw4",
  "lw5",
  "lw6",
  "lw6m",
];

function slugFloorCode(sc) {
  if (sc.id === "floor_2f") return "2F";
  const fc = (sc.floorCode || sc.id)
    .replace(/\(IVE\)/gi, "")
    .replace(/\(B\)/gi, "B")
    .replace(/\(CD\)/gi, "CD")
    .replace(/[\/·↔\s()]+/g, "")
    .toUpperCase();
  return fc || sc.id.toUpperCase();
}

function buildOrderedScenes() {
  const seen = new Set();
  const ids = [];
  for (const id of [...UNIFIED_ORDER, ...HKDI_INDEPENDENT_ORDER, ...IVE_INDEPENDENT_ORDER]) {
    if (SCENES[id] && !seen.has(id)) {
      ids.push(id);
      seen.add(id);
    }
  }
  for (const id of Object.keys(SCENES)) {
    if (!seen.has(id)) {
      ids.push(id);
      seen.add(id);
    }
  }
  return ids.map((id, idx) => {
    const sc = SCENES[id];
    const num = idx + 1;
    const bSlug = sc.building === "BOTH" ? "UNIFIED" : sc.building === "IVE" ? "IVE" : "HKDI";
    const fSlug = slugFloorCode(sc);
    const filename = `${String(num).padStart(2, "0")}_${bSlug}_${fSlug}_${id}.png`;
    return {
      index: num,
      id: sc.id,
      building: sc.building,
      floorCode: sc.floorCode,
      shafts: sc.shafts || [],
      hkdiShafts: sc.hkdiShafts || [],
      iveShafts: sc.iveShafts || [],
      iveSplitCol: typeof sc.iveSplitCol === "number" ? sc.iveSplitCol : null,
      name: sc.name,
      courtType: sc.courtType || null,
      grid: sc.grid,
      rooms: sc.rooms || [],
      gates: sc.gates || [],
      bridgeLabels: sc.bridgeLabels || [],
      spawn: sc.spawn || null,
      iveSpawn: sc.iveSpawn || null,
      filename,
      pngPath: path.join(OUT_DIR, filename),
    };
  });
}

function findPythonWithPillow() {
  const candidates = [
    process.env.PYTHON,
    "C:\\Python314\\python.exe",
    "C:\\Python312\\python.exe",
    "python",
    "python3",
  ].filter(Boolean);
  for (const py of candidates) {
    const check = spawnSync(py, ["-c", "import PIL"], { encoding: "utf8" });
    if (check.status === 0) return py;
  }
  throw new Error("Could not find a Python interpreter with Pillow (PIL) installed.");
}

function buildHtmlAtlas(orderedScenes) {
  const totalRooms = orderedScenes.reduce((acc, s) => acc + s.rooms.length, 0);
  const unifiedCount = orderedScenes.filter((s) => s.building === "BOTH").length;
  const hkdiCount = orderedScenes.filter((s) => s.building === "HKDI").length;
  const iveCount = orderedScenes.filter((s) => s.building === "IVE").length;

  const atlasData = {
    generatedAt: new Date().toISOString(),
    links: CROSS_BUILDING_LINKS,
    liftRows: CAMPUS_LIFT_ROWS,
    scenes: orderedScenes.map((s) => ({
      index: s.index,
      id: s.id,
      building: s.building,
      floorCode: s.floorCode,
      shafts: s.shafts,
      hkdiShafts: s.hkdiShafts,
      iveShafts: s.iveShafts,
      iveSplitCol: s.iveSplitCol,
      name: s.name,
      filename: s.filename,
      rooms: s.rooms.map((r) => ({
        code: r.code,
        title: r.title,
        tower: r.tower,
        tour3dUrl: r.tour3dUrl || null,
      })),
      gates: s.gates.map((g) => ({
        gateType: g.gateType || "lift",
        label: g.label || "",
        targetScene: g.targetScene,
        facing: g.facing || "south",
        shaft: g.shaft || null,
        col: g.col,
        row: g.row,
      })),
    })),
  };

  const embeddedJson = JSON.stringify(atlasData).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>HKDI &amp; IVE (LWL) Campus Architectural Blueprint Atlas — ${orderedScenes.length} Floors</title>
<style>
  :root {
    --bg: #0b1120;
    --panel: #111827;
    --card: #1e293b;
    --border: #334155;
    --text: #f1f5f9;
    --muted: #94a3b8;
    --unified: #0d9488;
    --hkdi: #3b82f6;
    --ive: #8b5cf6;
    --lift: #2563eb;
    --esc: #0891b2;
    --stairs: #d97706;
    --bridge: #db2777;
    --plaza: #059669;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Segoe UI", "Microsoft JhengHei", system-ui, sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.45;
  }
  header {
    background: linear-gradient(135deg, #0f172a 0%, #134e4a 55%, #1e1b4b 100%);
    border-bottom: 2px solid var(--border);
    padding: 20px 28px;
  }
  header h1 { margin: 0 0 6px; font-size: 24px; }
  header p { margin: 0; color: #cbd5e1; font-size: 14px; }
  .overview-bar {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 14px;
  }
  .btn-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 8px;
    background: rgba(15, 23, 42, 0.85);
    border: 1px solid #475569;
    color: #f8fafc;
    text-decoration: none;
    font-size: 13px;
    font-weight: 600;
  }
  .btn-link:hover { background: #334155; border-color: #38bdf8; }
  main { max-width: 1540px; margin: 0 auto; padding: 20px 24px 60px; }
  section.matrix-section {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 18px 20px;
    margin-bottom: 22px;
  }
  .section-title {
    margin: 0 0 12px;
    font-size: 17px;
    font-weight: 700;
  }
  .links-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    gap: 10px;
    margin-bottom: 16px;
  }
  .link-card {
    background: #0f172a;
    border: 1px solid #334155;
    border-left: 4px solid var(--bridge);
    border-radius: 8px;
    padding: 9px 12px;
    font-size: 12px;
  }
  .link-card.courtyard { border-left-color: var(--plaza); }
  .link-card strong { display: block; font-size: 13px; margin-bottom: 4px; }
  .link-jump-row { display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; align-items: center; }
  .mini-jump {
    cursor: pointer;
    border: 1px solid #475569;
    background: #1e293b;
    color: #e2e8f0;
    border-radius: 5px;
    padding: 3px 9px;
    font-size: 11px;
    font-weight: 600;
  }
  .mini-jump:hover { background: #0d9488; border-color: #5eead4; color: #fff; }
  table.matrix {
    width: 100%;
    border-collapse: separate;
    border-spacing: 4px;
    font-size: 12px;
  }
  table.matrix th {
    background: #0f172a;
    color: var(--muted);
    padding: 7px 6px;
    border-radius: 6px;
    font-weight: 700;
  }
  table.matrix td { text-align: center; padding: 0; }
  .fl-label {
    background: #0f172a;
    color: #e2e8f0;
    font-weight: 700;
    padding: 7px 8px;
    border-radius: 6px;
  }
  .m-btn {
    width: 100%;
    cursor: pointer;
    border: 1px solid #334155;
    background: #1e293b;
    color: #f1f5f9;
    padding: 7px 8px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    transition: background 0.15s, border-color 0.15s;
  }
  .m-btn.unified { border-left: 3px solid var(--unified); background: #132a2e; }
  .m-btn.hkdi { border-left: 3px solid var(--hkdi); }
  .m-btn.ive { border-left: 3px solid var(--ive); }
  .m-btn:hover { background: #2563eb; border-color: #93c5fd; color: #fff; }
  .m-void {
    background: #0f172a;
    color: #475569;
    padding: 7px 6px;
    border-radius: 6px;
    border: 1px dashed #1e293b;
    font-size: 11px;
  }
  .m-bridge {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    background: rgba(219, 39, 119, 0.2);
    color: #f9a8d4;
    border: 1px solid rgba(219, 39, 119, 0.5);
  }
  .m-plaza {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    background: rgba(5, 150, 105, 0.2);
    color: #6ee7b7;
    border: 1px solid rgba(5, 150, 105, 0.5);
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(11, 17, 32, 0.94);
    backdrop-filter: blur(8px);
    padding: 12px 0;
    margin-bottom: 16px;
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
    border-bottom: 1px solid var(--border);
  }
  .tab-btn {
    cursor: pointer;
    padding: 8px 14px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--text);
    font-weight: 600;
    font-size: 13px;
  }
  .tab-btn.active { background: #2563eb; border-color: #60a5fa; color: #fff; }
  .search-input {
    flex: 1;
    min-width: 240px;
    max-width: 420px;
    padding: 8px 12px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--panel);
    color: var(--text);
    font-size: 13px;
  }
  .count-pill { color: var(--muted); font-size: 13px; margin-left: auto; }
  .cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(460px, 1fr));
    gap: 18px;
  }
  .floor-card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: box-shadow 0.25s, border-color 0.25s;
  }
  .floor-card.flash {
    border-color: #38bdf8;
    box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.45);
  }
  .card-head {
    padding: 12px 14px;
    background: #0f172a;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .badge {
    padding: 2px 8px;
    border-radius: 5px;
    font-size: 11px;
    font-weight: 700;
    color: #fff;
  }
  .badge.unified { background: var(--unified); }
  .badge.hkdi { background: var(--hkdi); }
  .badge.ive { background: var(--ive); }
  .card-title { font-weight: 700; font-size: 14px; flex: 1; }
  .card-id { font-family: Consolas, monospace; font-size: 11px; color: var(--muted); }
  .thumb-wrap {
    position: relative;
    background: #020617;
    cursor: zoom-in;
    border-bottom: 1px solid var(--border);
  }
  .thumb-wrap img { display: block; width: 100%; height: auto; }
  .card-body { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
  .meta-row { font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; }
  .meta-row a { color: #60a5fa; text-decoration: none; font-weight: 600; }
  .meta-row a:hover { text-decoration: underline; }
  .portal-list, .room-list { display: flex; flex-wrap: wrap; gap: 6px; }
  .portal-chip {
    cursor: pointer;
    border: 1px solid rgba(255,255,255,0.22);
    border-radius: 6px;
    padding: 4px 8px;
    font-size: 11px;
    font-weight: 600;
    color: #fff;
    background: var(--lift);
  }
  .portal-chip.escalator { background: var(--esc); }
  .portal-chip.stairs { background: var(--stairs); }
  .portal-chip.bridge { background: var(--bridge); }
  .portal-chip.courtyard { background: var(--plaza); }
  .portal-chip:hover { filter: brightness(1.18); transform: translateY(-1px); }
  .room-chip {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 5px;
    padding: 2px 6px;
    font-size: 11px;
    color: #cbd5e1;
  }
  .room-chip b { color: #f8fafc; }
  .lightbox {
    position: fixed;
    inset: 0;
    background: rgba(2, 6, 23, 0.92);
    display: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 100;
    padding: 18px;
  }
  .lightbox.open { display: flex; }
  .lightbox-top {
    width: 100%;
    max-width: 1320px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    gap: 12px;
  }
  .lightbox img { max-width: 100%; max-height: 84vh; border-radius: 8px; border: 1px solid #475569; }
  .close-btn {
    cursor: pointer;
    padding: 7px 14px;
    border-radius: 8px;
    border: 1px solid #475569;
    background: #1e293b;
    color: #fff;
    font-weight: 700;
  }
</style>
</head>
<body>
<header>
  <h1>HKDI &amp; IVE (Lee Wai Lee) Campus Architectural Blueprint Atlas — ${orderedScenes.length} Floors</h1>
  <p>Unified 6-Bridge Architecture + Position-Aware Building Lift Isolation — ${unifiedCount} Unified Connected Floors (G/F, 1/F, 2/F, 7/F–9/F) + ${hkdiCount} HKDI Independent + ${iveCount} IVE Independent · ${totalRooms} Walled Rooms.</p>
  <div class="overview-bar">
    <a class="btn-link" href="./OVERVIEW_ALL_36_FLOORS.png" target="_blank">Master All-36 Contact Sheet (PNG)</a>
    <a class="btn-link" href="./OVERVIEW_UNIFIED_6_FLOORS.png" target="_blank">6 Unified Connected Floors (PNG)</a>
    <a class="btn-link" href="./OVERVIEW_HKDI_24_INDEPENDENT.png" target="_blank">24 HKDI Independent Floors (PNG)</a>
    <a class="btn-link" href="./OVERVIEW_IVE_6_INDEPENDENT.png" target="_blank">6 IVE Independent Floors (PNG)</a>
  </div>
</header>

<main>
  <section class="matrix-section">
    <div class="section-title">Two-Building Connectivity &amp; Floor Matrix (Click Any Floor to Inspect)</div>
    <div id="links-strip" class="links-strip"></div>
    <div style="overflow-x:auto;">
      <table class="matrix">
        <thead>
          <tr>
            <th style="width:74px;">Floor</th>
            <th>Tower A</th>
            <th>Tower B</th>
            <th>Tower C</th>
            <th>Tower D</th>
            <th style="width:110px;">Cross-Link</th>
            <th style="width:220px;">IVE (LWL)</th>
          </tr>
        </thead>
        <tbody id="matrix-body"></tbody>
      </table>
    </div>
  </section>

  <div class="toolbar">
    <button class="tab-btn active" data-filter="ALL">All ${orderedScenes.length} Floors</button>
    <button class="tab-btn" data-filter="BOTH">Unified Connected (${unifiedCount})</button>
    <button class="tab-btn" data-filter="HKDI">HKDI Independent (${hkdiCount})</button>
    <button class="tab-btn" data-filter="IVE">IVE Independent (${iveCount})</button>
    <input id="search-box" class="search-input" type="search" placeholder="Filter by room code (LW332, D114, DM11, C822, LW998), floor, or scene ID..." />
    <span id="count-pill" class="count-pill"></span>
  </div>

  <div id="cards-grid" class="cards-grid"></div>
</main>

<div id="lightbox" class="lightbox" role="dialog" aria-modal="true">
  <div class="lightbox-top">
    <div id="lb-title" style="font-weight:700;font-size:15px;"></div>
    <div style="display:flex;gap:10px;align-items:center;">
      <a id="lb-raw" class="btn-link" href="#" target="_blank">Open Raw PNG ↗</a>
      <button id="lb-close" class="close-btn">Close (Esc)</button>
    </div>
  </div>
  <img id="lb-img" src="" alt="Blueprint preview" />
</div>

<script>
const ATLAS = ${embeddedJson};
const sceneById = Object.fromEntries(ATLAS.scenes.map(s => [s.id, s]));
let currentFilter = "ALL";
let searchQuery = "";

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function jumpToScene(sceneId) {
  if (!sceneById[sceneId]) return;
  if (currentFilter !== "ALL" && sceneById[sceneId].building !== currentFilter) {
    currentFilter = "ALL";
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.filter === "ALL"));
  }
  if (searchQuery) {
    searchQuery = "";
    document.getElementById("search-box").value = "";
  }
  renderCards();
  const el = document.getElementById("card-" + sceneId);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
    setTimeout(() => el.classList.remove("flash"), 1600);
  }
}

function openLightbox(sceneId) {
  const sc = sceneById[sceneId];
  if (!sc) return;
  const bTxt = sc.building === "BOTH" ? "HKDI ↔ IVE" : sc.building;
  document.getElementById("lb-title").textContent = "#" + String(sc.index).padStart(2, "0") + " [" + bTxt + " " + sc.floorCode + "] " + sc.name + " (" + sc.id + ")";
  document.getElementById("lb-img").src = "./" + sc.filename;
  document.getElementById("lb-raw").href = "./" + sc.filename;
  document.getElementById("lightbox").classList.add("open");
}

function closeLightbox() {
  document.getElementById("lightbox").classList.remove("open");
}

function renderConnectivity() {
  const strip = document.getElementById("links-strip");
  strip.innerHTML = ATLAS.links.map(l => {
    const sid = l.sceneId || l.hkdi;
    const sc = sceneById[sid];
    return \`<div class="link-card \${l.type}">
      <strong>\${escapeHtml(l.label)}</strong>
      <div style="color:#94a3b8;">\${escapeHtml(l.elevationNote)}</div>
      <div class="link-jump-row">
        <button class="mini-jump" onclick="jumpToScene('\${sid}')">Inspect \${escapeHtml(l.floor || (sc ? sc.floorCode : sid))} Unified Map</button>
        <span style="color:#f472b6;font-size:11px;">Split col \${l.splitCol ?? 53}</span>
      </div>
    </div>\`;
  }).join("");

  const tbody = document.getElementById("matrix-body");
  tbody.innerHTML = ATLAS.liftRows.map(row => {
    const linkBadge = row.linkType === "bridge"
      ? '<span class="m-bridge">Link-Bridge</span>'
      : row.linkType === "courtyard"
        ? '<span class="m-plaza">Open Plaza</span>'
        : '<span style="color:#475569;">—</span>';

    if (row.span === "full") {
      return \`<tr>
        <td><div class="fl-label">\${escapeHtml(row.floor)}</div></td>
        <td colspan="6"><button class="m-btn unified" onclick="jumpToScene('\${row.sceneId}')">\${escapeHtml(row.label)}</button></td>
      </tr>\`;
    }
    if (row.span === "ive_only") {
      return \`<tr>
        <td><div class="fl-label">\${escapeHtml(row.floor)}</div></td>
        <td colspan="4"><div class="m-void">HKDI — No 6M/F</div></td>
        <td>\${linkBadge}</td>
        <td><button class="m-btn ive" onclick="jumpToScene('\${row.sceneId}')">\${escapeHtml(row.label)}</button></td>
      </tr>\`;
    }
    if (row.span === "hkdi_towers") {
      const cells = ["A","B","C","D"].map(t => {
        const sid = row.cells[t];
        const sc = sceneById[sid];
        return \`<td><button class="m-btn hkdi" onclick="jumpToScene('\${sid}')">\${escapeHtml(sc ? sc.floorCode : sid)}</button></td>\`;
      }).join("");
      return \`<tr>
        <td><div class="fl-label">\${escapeHtml(row.floor)}</div></td>
        \${cells}
        <td>\${linkBadge}</td>
        <td><div class="m-void">\${escapeHtml(row.iveNote || "IVE ends 9/F")}</div></td>
      </tr>\`;
    }
    if (row.span === "mf_towers") {
      const cA = '<div class="m-void">No M/F</div>';
      const cB = \`<button class="m-btn hkdi" onclick="jumpToScene('\${row.cells.B}')">M/F B (BM06–09)</button>\`;
      const cCD = \`<button class="m-btn hkdi" onclick="jumpToScene('\${row.cells.C}')">M/F C·D (DM11)</button>\`;
      const cLW = \`<button class="m-btn ive" onclick="jumpToScene('\${row.cells.LW}')">M/F IVE (LWM08–09)</button>\`;
      return \`<tr>
        <td><div class="fl-label">\${escapeHtml(row.floor)}</div></td>
        <td>\${cA}</td>
        <td>\${cB}</td>
        <td colspan="2">\${cCD}</td>
        <td>\${linkBadge}</td>
        <td>\${cLW}</td>
      </tr>\`;
    }
    // towers (2/F..6/F)
    const cells = [];
    if (row.cells.A && row.cells.A === row.cells.B) {
      cells.push(\`<td colspan="2"><button class="m-btn unified" onclick="jumpToScene('\${row.cells.A}')">2A·2B ↔ LW2 Unified</button></td>\`);
    } else {
      for (const t of ["A", "B"]) {
        const sid = row.cells[t];
        const sc = sceneById[sid];
        cells.push(\`<td><button class="m-btn hkdi" onclick="jumpToScene('\${sid}')">\${escapeHtml(sc ? sc.floorCode : sid)}</button></td>\`);
      }
    }
    for (const t of ["C", "D"]) {
      const sid = row.cells[t];
      const sc = sceneById[sid];
      cells.push(\`<td><button class="m-btn hkdi" onclick="jumpToScene('\${sid}')">\${escapeHtml(sc ? sc.floorCode : sid)}</button></td>\`);
    }
    const lwId = row.cells.LW;
    const lwSc = sceneById[lwId];
    const lwCls = lwSc && lwSc.building === "BOTH" ? "unified" : "ive";
    return \`<tr>
      <td><div class="fl-label">\${escapeHtml(row.floor)}</div></td>
      \${cells.join("")}
      <td>\${linkBadge}</td>
      <td><button class="m-btn \${lwCls}" onclick="jumpToScene('\${lwId}')">\${escapeHtml(lwSc ? lwSc.floorCode + " (" + lwSc.rooms.length + " rms)" : lwId)}</button></td>
    </tr>\`;
  }).join("");
}

function renderCards() {
  const q = searchQuery.trim().toLowerCase();
  const filtered = ATLAS.scenes.filter(sc => {
    if (currentFilter !== "ALL" && sc.building !== currentFilter) return false;
    if (!q) return true;
    if (sc.id.toLowerCase().includes(q) || sc.name.toLowerCase().includes(q) || sc.floorCode.toLowerCase().includes(q)) return true;
    return sc.rooms.some(r => (r.code + " " + r.title).toLowerCase().includes(q));
  });
  document.getElementById("count-pill").textContent = "Showing " + filtered.length + " of " + ATLAS.scenes.length + " floors";
  const grid = document.getElementById("cards-grid");
  grid.innerHTML = filtered.map(sc => {
    const bCls = sc.building === "BOTH" ? "unified" : sc.building === "IVE" ? "ive" : "hkdi";
    const bTxt = sc.building === "BOTH" ? "HKDI ↔ IVE" : sc.building;
    const shaftText = sc.building === "BOTH"
      ? "HKDI [" + sc.hkdiShafts.join("·") + "] / IVE [" + sc.iveShafts.join("·") + "] (Split col " + sc.iveSplitCol + ")"
      : sc.shafts.join(" · ");
    const portalsHtml = sc.gates.map(g => {
      const gt = g.gateType || "lift";
      const tgt = sceneById[g.targetScene];
      const tgtLabel = tgt ? ((tgt.building === "BOTH" ? "Unified" : tgt.building) + " " + tgt.floorCode) : g.targetScene;
      const faceArrow = gt === "lift" && g.facing ? ({ north: " ↑N", south: " ↓S", east: " →E", west: " ←W" }[g.facing] || "") : "";
      const chipText = gt === "lift" && g.shaft
        ? escapeHtml(g.label || ("LIFT " + g.shaft)) + faceArrow + " (Shaft " + escapeHtml(g.shaft) + ")"
        : escapeHtml(g.label || gt.toUpperCase()) + " → " + escapeHtml(tgtLabel);
      return \`<button class="portal-chip \${gt}" onclick="jumpToScene('\${g.targetScene}')" title="Jump to \${escapeHtml(tgt ? tgt.name : g.targetScene)}\${faceArrow ? " (Door facing " + g.facing + ")" : ""}">\${chipText}</button>\`;
    }).join("");
    const roomsHtml = sc.rooms.map(r => \`<span class="room-chip"><b>\${escapeHtml(r.code)}</b>\${r.title ? " " + escapeHtml(r.title) : ""}</span>\`).join("");
    return \`<article class="floor-card" id="card-\${sc.id}">
      <div class="card-head">
        <span class="badge \${bCls}">#\${String(sc.index).padStart(2,"0")} \${bTxt}</span>
        <span class="card-title">\${escapeHtml(sc.floorCode)} · \${escapeHtml(sc.name)}</span>
        <span class="card-id">\${sc.id}</span>
      </div>
      <div class="thumb-wrap" onclick="openLightbox('\${sc.id}')">
        <img src="./\${sc.filename}" alt="\${escapeHtml(sc.name)} blueprint" loading="lazy" />
      </div>
      <div class="card-body">
        <div class="meta-row">
          <span>Shafts: <b>\${escapeHtml(shaftText)}</b> | <b>\${sc.rooms.length}</b> rooms | <b>\${sc.gates.length}</b> portals</span>
          <a href="./\${sc.filename}" target="_blank">Open PNG ↗</a>
        </div>
        <div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:5px;font-weight:700;">PORTALS (Click to jump to target floor)</div>
          <div class="portal-list">\${portalsHtml}</div>
        </div>
        <div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:5px;font-weight:700;">ROOMS (\${sc.rooms.length})</div>
          <div class="room-list">\${roomsHtml}</div>
        </div>
      </div>
    </article>\`;
  }).join("");
}

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b === btn));
    renderCards();
  });
});
document.getElementById("search-box").addEventListener("input", e => {
  searchQuery = e.target.value;
  renderCards();
});
document.getElementById("lb-close").addEventListener("click", closeLightbox);
document.getElementById("lightbox").addEventListener("click", e => { if (e.target.id === "lightbox") closeLightbox(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });

renderConnectivity();
renderCards();
</script>
</body>
</html>`;
}

function buildMarkdownReadme(orderedScenes) {
  const totalRooms = orderedScenes.reduce((acc, s) => acc + s.rooms.length, 0);
  const unified = orderedScenes.filter((s) => s.building === "BOTH");
  const hkdi = orderedScenes.filter((s) => s.building === "HKDI");
  const ive = orderedScenes.filter((s) => s.building === "IVE");

  const formatRow = (s) => {
    const bLabel = s.building === "BOTH" ? "HKDI + IVE (Unified)" : s.building === "IVE" ? "IVE (LWL)" : "HKDI";
    const shafts = s.building === "BOTH"
      ? `HKDI: \`${s.hkdiShafts.join(",")}\` / IVE: \`${s.iveShafts.join(",")}\` (split col ${s.iveSplitCol})`
      : `\`${s.shafts.join(",")}\``;
    return `| #${String(s.index).padStart(2, "0")} | ${bLabel} | **${s.floorCode}** | ${s.name} | \`${s.id}\` | ${shafts} | ${s.rooms.length} | [${s.filename}](./${s.filename}) |`;
  };

  return `# HKDI & IVE (Lee Wai Lee) / HKIIT Campus Architectural Blueprints (36 Floors)

Deterministic offline architectural blueprints exported directly from [\`web-game/scenes.js\`](../../web-game/scenes.js).

- **Total Floors:** **${orderedScenes.length}** (${unified.length} Unified Connected + ${hkdi.length} HKDI Independent + ${ive.length} IVE Independent)
- **Total Walled Rooms:** **${totalRooms}** (0 overlaps, 100% BFS-reachable, 3D vertical lift alignment across G/F → 9/F)
- **Interactive Offline Atlas:** Open [\`index.html\`](./index.html) directly in any browser (\`file://\`, zero server required) for clickable floor-matrix navigation, room search (\`LW332\`, \`B004\`, \`C822\`, \`LW896\`, \`D114\`, \`LW998\`), and clickable portal jump links.

## Master Overview Contact Sheets

- [Official Source vs Game Architecture Overlay Diff (All 13 Floors)](./OVERVIEW_SOURCE_VS_GAME_OVERLAY.png)
- [Unified 6 Connected Floors (G/F, 1/F, 2/F, 7/F, 8/F, 9/F)](./OVERVIEW_UNIFIED_6_FLOORS.png)
- [All 36 Floors Master Contact Sheet](./OVERVIEW_ALL_36_FLOORS.png)
- [HKDI 24 Independent Floors (M/F, 2C–6D, 10A–10D)](./OVERVIEW_HKDI_24_INDEPENDENT.png)
- [IVE (LWL) / HKIIT 6 Independent Floors (M/F, LW3–LW6M)](./OVERVIEW_IVE_6_INDEPENDENT.png)

### Official Source vs Game Overlay Diff Preview (All 13 Floors)

![Source vs Game Architectural Overlay Diff](./OVERVIEW_SOURCE_VS_GAME_OVERLAY.png)

Individual 3-panel 1920×660 comparisons live in [\`comparisons/\`](./comparisons/):
[\`01_GF\`](./comparisons/compare_01_GF.png) · [\`02_MF\`](./comparisons/compare_02_MF.png) · [\`03_1F\`](./comparisons/compare_03_1F.png) · [\`04_2F\`](./comparisons/compare_04_2F.png) · [\`05_3F\`](./comparisons/compare_05_3F.png) · [\`06_4F\`](./comparisons/compare_06_4F.png) · [\`07_5F\`](./comparisons/compare_07_5F.png) · [\`08_6F\`](./comparisons/compare_08_6F.png) · [\`09_6MF\`](./comparisons/compare_09_6MF.png) · [\`10_7F\`](./comparisons/compare_10_7F.png) · [\`11_8F\`](./comparisons/compare_11_8F.png) · [\`12_9F\`](./comparisons/compare_12_9F.png) · [\`13_10F\`](./comparisons/compare_13_10F.png)

### Unified 6 Connected Floors Preview

![Unified 6 Connected Campus Floors](./OVERVIEW_UNIFIED_6_FLOORS.png)

### Complete 36-Floor Campus Contact Sheet

![All 36 Campus Floors Master Contact Sheet](./OVERVIEW_ALL_36_FLOORS.png)

## All 36 Floor Blueprints

| # | Building | Floor | Name | Scene ID | Active Lift Shafts | Rooms | Blueprint PNG |
|---|---|---|---|---|---|---:|---|
${orderedScenes.map(formatRow).join("\n")}

## Regenerate

\`\`\`bash
node scripts/export_campus_maps.mjs
\`\`\`

*(Updates both \`docs/campus-maps/\` and \`exports/campus-maps/\`; pass \`--out <dir>\` to export to a custom directory.)*
`;
}

function syncMirrorDir(srcDir, dstDir) {
  if (!dstDir || path.resolve(srcDir) === path.resolve(dstDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const f of fs.readdirSync(dstDir)) {
    if (f.endsWith(".png") || f === "index.html" || f === "README.md") {
      fs.unlinkSync(path.join(dstDir, f));
    }
  }
  for (const f of fs.readdirSync(srcDir)) {
    const sp = path.join(srcDir, f);
    if (fs.statSync(sp).isFile()) {
      fs.copyFileSync(sp, path.join(dstDir, f));
    }
  }
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // Remove stale blueprint PNGs from previous runs (preserve OVERVIEW_SOURCE_VS_GAME_OVERLAY.png)
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith(".png") && f !== "OVERVIEW_SOURCE_VS_GAME_OVERLAY.png") {
      fs.unlinkSync(path.join(OUT_DIR, f));
    }
  }

  const orderedScenes = buildOrderedScenes();
  const manifestPath = path.join(os.tmpdir(), `campus_maps_manifest_${Date.now()}.json`);

  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ outDir: OUT_DIR, orderedScenes }),
    "utf8"
  );

  try {
    const py = findPythonWithPillow();
    const res = spawnSync(py, [PY_RENDERER, manifestPath], {
      stdio: "inherit",
      encoding: "utf8",
    });
    if (res.status !== 0) {
      throw new Error(`Python renderer exited with code ${res.status}`);
    }
  } finally {
    try { fs.unlinkSync(manifestPath); } catch {}
  }

  const htmlPath = path.join(OUT_DIR, "index.html");
  fs.writeFileSync(htmlPath, buildHtmlAtlas(orderedScenes), "utf8");

  const readmePath = path.join(OUT_DIR, "README.md");
  fs.writeFileSync(readmePath, buildMarkdownReadme(orderedScenes), "utf8");

  syncMirrorDir(OUT_DIR, MIRROR_DIR);

  const unifiedCount = orderedScenes.filter((s) => s.building === "BOTH").length;
  const hkdiCount = orderedScenes.filter((s) => s.building === "HKDI").length;
  const iveCount = orderedScenes.filter((s) => s.building === "IVE").length;
  const mirrorMsg = MIRROR_DIR ? ` (mirrored to ${MIRROR_DIR})` : "";
  console.log(`Exported ${orderedScenes.length} blueprints (${unifiedCount} Unified + ${hkdiCount} HKDI + ${iveCount} IVE), 4 overview PNGs, README.md, and standalone HTML atlas to ${OUT_DIR}${mirrorMsg}`);
}

main();
