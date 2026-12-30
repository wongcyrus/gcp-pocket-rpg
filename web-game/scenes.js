// HKDI & IVE (Lee Wai Lee) Campus — True Architectural Bilingual (EN/TC) World
// Faithfully matches the real "Giant Table" structure (4 separate square pillars + IVE wing):
//   - G/F Plaza: Ground level (open courtyard between HKDI & IVE, NO bridge)
//   - 1/F Podium: Connected podium deck around central open atrium void (#) + 1/F Link-Bridge to IVE
//   - 2/F: 2A, 2B, 2D are independent square pillars (NO bridges!); 2C connects to LW2 via 2/F Link-Bridge!
//   - 3/F–6/F: 4 separate square HKDI pillars (A, B, C, D) + separate IVE wing (LW3–LW6, LW6M)
//              Each floor inside each pillar is its OWN compact square map subdivided into real individual
//              walled rooms around a central Lift Core — ZERO horizontal crossing through empty sky!
//   - 7/F & 8/F Floating Tabletop (空中平台): All 4 pillars merge into one tabletop + Link-Bridge to IVE
//   - 9/F Roof: HKDI Roof Terrace + 9/F Link-Bridge to IVE LW998 Tennis Court & BBQ
//   - 10/F Top: HKDI rooftop tower pavilions (IVE ends at 9/F)
// Grid: 50 cols x 38 rows (2400 x 1824 px at TILE_SIZE = 48).

export const SCENE_COLS = 50;
export const SCENE_ROWS = 38;
export const TILE_SIZE = 48;

function createVoidGrid(fill = "#") {
  return Array.from({ length: SCENE_ROWS }, () => Array(SCENE_COLS).fill(fill));
}

function fillRect(g, c1, r1, c2, r2, ch) {
  for (let r = Math.max(0, r1); r <= Math.min(SCENE_ROWS - 1, r2); r++) {
    for (let c = Math.max(0, c1); c <= Math.min(SCENE_COLS - 1, c2); c++) {
      g[r][c] = ch;
    }
  }
}

function stampRoom(g, c1, r1, c2, r2, floorCh, doors = []) {
  fillRect(g, c1, r1, c2, r2, "=");
  fillRect(g, c1 + 1, r1 + 1, c2 - 1, r2 - 1, floorCh);
  for (const d of doors) {
    fillRect(g, d.c1, d.r1, d.c2, d.r2, floorCh);
  }
}

function stampDiagonalEscalator(g, cStart, rStart, cEnd, rEnd) {
  const steps = Math.max(Math.abs(cEnd - cStart), Math.abs(rEnd - rStart));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const c = Math.round(cStart + (cEnd - cStart) * t);
    const r = Math.round(rStart + (rEnd - rStart) * t);
    fillRect(g, c, r, c + 1, r + 1, "E");
  }
}

function finalizeGrid(g, gates) {
  for (const gate of gates) {
    for (let r = gate.row; r < gate.row + gate.h; r++) {
      for (let c = gate.col; c < gate.col + gate.w; c++) {
        if (r >= 0 && r < SCENE_ROWS && c >= 0 && c < SCENE_COLS) {
          g[r][c] = "G";
        }
      }
    }
  }
  return g.map((row) => row.join(""));
}

// ===========================================================================
// Single-Pillar Floorplate Builder (2A–6D) & IVE Wing Builder (LW3–LW6M)
// Draws ONE solid single-color square tower surrounded by open sky (#), with
// its Lift Lobby on the real PDF side (A=West, B=East, C=North, D=East) and
// adjacent walled rooms sharing interior partition walls — ZERO sky-crossing!
// ===========================================================================
function getPillarLobbySpawn(towerCode) {
  if (towerCode === "A") return { col: 16, row: 18 };
  if (towerCode === "B" || towerCode === "D") return { col: 33, row: 18 };
  if (towerCode === "C") return { col: 24, row: 10 };
  return { col: 24, row: 18 }; // IVE (L)
}

function buildSquarePillarFloor({
  id,
  apiScene,
  towerCode,
  floorLabel,
  name,
  accent,
  headerText,
  upScene,
  upLabel,
  upCol,
  upRow,
  downScene,
  downLabel,
  downCol,
  downRow,
  roomSpecs,
  landmarks,
  npcName,
  npcSprite,
  npcDialogue,
}) {
  const g = createVoidGrid("#");
  const isIve = towerCode === "L";
  const defaultLobby = getPillarLobbySpawn(towerCode);
  const resolvedUpCol = upCol ?? defaultLobby.col;
  const resolvedUpRow = upRow ?? defaultLobby.row;
  const resolvedDownCol = downCol ?? defaultLobby.col;
  const resolvedDownRow = downRow ?? defaultLobby.row;

  // HKDI Pillar = solid single-color 24x24 square (cols 13..36, rows 7..30) surrounded by # sky
  // IVE Wing = solid rectangular building (cols 14..35, rows 5..32) surrounded by # sky
  const c1 = isIve ? 14 : 13;
  const c2 = isIve ? 35 : 36;
  const r1 = isIve ? 5 : 7;
  const r2 = isIve ? 32 : 30;

  // Fill entire interior with the tower's own color floor (reads as ONE solid pillar, not 4 disconnected islands!)
  stampRoom(g, c1, r1, c2, r2, towerCode, []);

  let slotBounds;
  let upGateRect;
  let downGateRect;
  let spawnPos;
  let stopPos;
  let npcPos;
  let lmPos;
  let lobbyLabelPos;

  if (towerCode === "A") {
    // PDF Tower A: Lift Lobby on West side (cols 14..17), 4 adjacent rooms filling East side
    fillRect(g, 14, 8, 17, 29, ":");
    slotBounds = {
      nw: { x1: 18, y1: 8, x2: 26, y2: 17, door: { c1: 21, r1: 17, c2: 23, r2: 17 } },
      ne: { x1: 26, y1: 8, x2: 35, y2: 17, door: { c1: 29, r1: 17, c2: 31, r2: 17 } },
      sw: { x1: 18, y1: 20, x2: 26, y2: 29, door: { c1: 21, r1: 20, c2: 23, r2: 20 } },
      se: { x1: 26, y1: 20, x2: 35, y2: 29, door: { c1: 29, r1: 20, c2: 31, r2: 20 } },
    };
    upGateRect = { col: 14, row: 9, w: 3, h: 2 };
    downGateRect = { col: 14, row: 27, w: 3, h: 2 };
    spawnPos = { col: 16, row: 18 };
    stopPos = { col: 15, row: 14 };
    lmPos = { col: 16, row: 16 };
    npcPos = { col: 16, row: 22 };
    lobbyLabelPos = { col: 15.5, row: 12 };
  } else if (towerCode === "B" || towerCode === "D") {
    // PDF Tower B & D: Lift Lobby on East side (cols 32..35), 4 adjacent rooms filling West side
    fillRect(g, 32, 8, 35, 29, ":");
    slotBounds = {
      nw: { x1: 14, y1: 8, x2: 23, y2: 17, door: { c1: 17, r1: 17, c2: 19, r2: 17 } },
      ne: { x1: 23, y1: 8, x2: 31, y2: 17, door: { c1: 26, r1: 17, c2: 28, r2: 17 } },
      sw: { x1: 14, y1: 20, x2: 23, y2: 29, door: { c1: 17, r1: 20, c2: 19, r2: 20 } },
      se: { x1: 23, y1: 20, x2: 31, y2: 29, door: { c1: 26, r1: 20, c2: 28, r2: 20 } },
    };
    upGateRect = { col: 33, row: 9, w: 3, h: 2 };
    downGateRect = { col: 33, row: 27, w: 3, h: 2 };
    spawnPos = { col: 33, row: 18 };
    stopPos = { col: 34, row: 14 };
    lmPos = { col: 33, row: 16 };
    npcPos = { col: 33, row: 22 };
    lobbyLabelPos = { col: 33.5, row: 12 };
  } else if (towerCode === "C") {
    // PDF Tower C: Lift Lobby on North side (rows 8..11), 4 adjacent rooms filling South side
    fillRect(g, 14, 8, 35, 11, ":");
    slotBounds = {
      nw: { x1: 14, y1: 12, x2: 23, y2: 20, door: { c1: 23, r1: 15, c2: 23, r2: 17 } },
      ne: { x1: 26, y1: 12, x2: 35, y2: 20, door: { c1: 26, r1: 15, c2: 26, r2: 17 } },
      sw: { x1: 14, y1: 20, x2: 23, y2: 29, door: { c1: 23, r1: 24, c2: 23, r2: 26 } },
      se: { x1: 26, y1: 20, x2: 35, y2: 29, door: { c1: 26, r1: 24, c2: 26, r2: 26 } },
    };
    upGateRect = { col: 16, row: 8, w: 3, h: 2 };
    downGateRect = { col: 30, row: 8, w: 3, h: 2 };
    spawnPos = { col: 24, row: 10 };
    stopPos = { col: 21, row: 10 };
    lmPos = { col: 24, row: 9 };
    npcPos = { col: 27, row: 10 };
    lobbyLabelPos = { col: 24.5, row: 8.5 };
  } else {
    // PDF IVE (LWL): Vertical rectangular wing with narrow central corridor & classrooms on West/East
    fillRect(g, 24, 6, 25, 31, ":");
    slotBounds = {
      nw: { x1: 15, y1: 6, x2: 23, y2: 18, door: { c1: 23, r1: 11, c2: 23, r2: 13 } },
      ne: { x1: 26, y1: 6, x2: 34, y2: 18, door: { c1: 26, r1: 11, c2: 26, r2: 13 } },
      sw: { x1: 15, y1: 18, x2: 23, y2: 31, door: { c1: 23, r1: 23, c2: 23, r2: 25 } },
      se: { x1: 26, y1: 18, x2: 34, y2: 31, door: { c1: 26, r1: 23, c2: 26, r2: 25 } },
    };
    upGateRect = { col: 24, row: 7, w: 2, h: 2 };
    downGateRect = { col: 24, row: 29, w: 2, h: 2 };
    spawnPos = { col: 24, row: 18 };
    stopPos = { col: 24, row: 14 };
    lmPos = { col: 25, row: 16 };
    npcPos = { col: 25, row: 22 };
    lobbyLabelPos = { col: 24.5, row: 11 };
  }

  const rooms = [];
  for (const spec of roomSpecs) {
    const b = slotBounds[spec.slot];
    if (!b) continue;
    stampRoom(g, b.x1, b.y1, b.x2, b.y2, towerCode, [b.door]);
    fillRect(g, b.x1 + 2, b.y1 + 2, b.x2 - 2, b.y2 - 2, "t");
    rooms.push({
      col: b.x1 + 1,
      row: b.y1 + 1,
      wCols: b.x2 - b.x1 - 1,
      hRows: Math.max(3, Math.min(5, b.y2 - b.y1 - 2)),
      tower: towerCode,
      code: spec.code,
      title: spec.title,
      style: spec.style || "studio",
      gcpIcon: spec.gcpIcon || "gcp-cloud",
    });
  }

  // Strictly vertical UP / DOWN Lift Gates inside this single tower's Lift Lobby (ZERO horizontal jumping!)
  const gates = [];
  if (upScene) {
    gates.push({ ...upGateRect, targetScene: upScene, targetCol: resolvedUpCol, targetRow: resolvedUpRow, label: upLabel });
  }
  if (downScene) {
    gates.push({ ...downGateRect, targetScene: downScene, targetCol: resolvedDownCol, targetRow: resolvedDownRow, label: downLabel });
  }

  const positionedLandmarks = (landmarks || []).map((lm) => ({
    ...lm,
    col: lmPos.col,
    row: lmPos.row,
  }));

  return {
    id,
    apiScene,
    pillarShaft: isIve ? "LW" : towerCode,
    name,
    floorCode: floorLabel,
    badgeName: `${floorLabel} Badge`,
    accent,
    courtType: null,
    buildingHeaders: [{ col: c1, wCols: c2 - c1 + 1, text: headerText }],
    bridgeLabels: [{ col: lobbyLabelPos.col, row: lobbyLabelPos.row, text: `${floorLabel} LIFT LOBBY\n獨立垂直柱` }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: spawnPos,
    cloudStop: { id: `stop-${id}`, name: `${floorLabel} Lift Stop 補給站`, col: stopPos.col, row: stopPos.row },
    gcpLandmarks: positionedLandmarks,
    npc: {
      name: npcName,
      sprite: npcSprite,
      col: npcPos.col,
      row: npcPos.row,
      dialogue: npcDialogue,
    },
  };
}

// ===========================================================================
// 1. G/F Plaza · 地下廣場 (Open Courtyard between HKDI & IVE — NO Bridge)
// ===========================================================================
function buildCampusGF() {
  const g = createVoidGrid(".");
  fillRect(g, 0, 0, 49, 0, "#");
  fillRect(g, 0, 37, 49, 37, "#");
  fillRect(g, 0, 0, 0, 37, "#");
  fillRect(g, 49, 0, 49, 37, "#");

  fillRect(g, 2, 16, 30, 21, ":");
  fillRect(g, 16, 3, 19, 34, ":");
  fillRect(g, 31, 1, 35, 36, "."); // Open-air courtyard separating the 2 buildings

  stampRoom(g, 3, 3, 15, 15, "A", [{ c1: 9, r1: 15, c2: 12, r2: 15 }, { c1: 15, r1: 8, c2: 15, r2: 11 }]);
  stampRoom(g, 20, 3, 30, 15, "B", [{ c1: 23, r1: 15, c2: 26, r2: 15 }, { c1: 20, r1: 8, c2: 20, r2: 11 }, { c1: 30, r1: 10, c2: 30, r2: 13 }]);
  stampRoom(g, 3, 22, 17, 35, "D", [{ c1: 9, r1: 22, c2: 13, r2: 22 }, { c1: 17, r1: 26, c2: 17, r2: 29 }]);
  stampRoom(g, 20, 22, 30, 35, "C", [{ c1: 23, r1: 22, c2: 26, r2: 22 }, { c1: 20, r1: 26, c2: 20, r2: 29 }, { c1: 30, r1: 26, c2: 30, r2: 29 }]);
  stampRoom(g, 36, 3, 47, 35, "L", [{ c1: 36, r1: 10, c2: 36, r2: 13 }, { c1: 36, r1: 17, c2: 36, r2: 20 }, { c1: 36, r1: 26, c2: 36, r2: 29 }]);

  fillRect(g, 1, 17, 5, 20, ".");
  stampDiagonalEscalator(g, 6, 21, 16, 16);

  fillRect(g, 5, 11, 10, 14, "t");
  fillRect(g, 22, 11, 28, 14, "t");
  fillRect(g, 5, 24, 11, 28, "t");
  fillRect(g, 22, 24, 28, 28, "t");
  fillRect(g, 38, 22, 45, 27, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 10, hRows: 6, tower: "A", code: "A001–A008", title: "VTC Auditorium 綜藝館", style: "auditorium", gcpIcon: "gcp-cloud" },
    { col: 21, row: 4, wCols: 8, hRows: 6, tower: "B", code: "B001–B005", title: "Cafeteria 飯堂", style: "cafe", gcpIcon: "iam" },
    { col: 4, row: 29, wCols: 12, hRows: 5, tower: "D", code: "D001–D006", title: "HKDI Gallery · d-mart", style: "gallery", gcpIcon: "gemma" },
    { col: 21, row: 29, wCols: 8, hRows: 5, tower: "C", code: "C001–C008", title: "Multi-purpose Hall 禮堂", style: "hall", gcpIcon: "workflows" },
    { col: 37, row: 4, wCols: 9, hRows: 12, tower: "L", code: "LW001–LW007", title: "IVE LWL · Food+ 餐廳", style: "lecture", gcpIcon: "gcp-cloud" },
  ];

  const gates = [
    { col: 16, row: 4, w: 4, h: 2, targetScene: "route1", targetCol: 18, targetRow: 19, label: "▲ HKDI LIFT · 1/F 一樓平台" },
    { col: 13, row: 16, w: 3, h: 2, targetScene: "forest", targetCol: 16, targetRow: 24, label: "↗ 天梯 SKY ESCALATOR · 7/F" },
    { col: 40, row: 32, w: 4, h: 2, targetScene: "route1", targetCol: 41, targetRow: 19, label: "▲ IVE LIFT · 1/F 李惠利" },
  ];

  return {
    id: "cloudstarter", pillarShaft: "ALL", name: "G/F Plaza · 地下廣場", floorCode: "G/F",
    badgeName: "Campus Badge 校園徽章", accent: "#38bdf8", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI BUILDING · 香港知專設計學院 (G/F)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · G/F" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "OPEN PLAZA\n無天橋 · 地面廣場" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-cloudstarter", name: "Food+ / Plaza Stop 廣場補給站", col: 33, row: 19 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 3, row: 19, svc: "gcp-cloud", label: "MTR Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 entrance leading into HKDI & IVE (LWL)." },
      { id: "lm-gallery", col: 14, row: 25, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery & d-mart (D001–D002)." },
      { id: "lm-escalator", col: 11, row: 19, svc: "workflows", label: "Sky Escalator · 60m 天梯", note: "60m outdoor diagonal Sky Escalator from G/F Plaza straight into 7/F Tabletop!" },
      { id: "lm-lw007", col: 41, row: 19, svc: "iam", label: "LW007 Food+ & Secretariat", note: "IVE (Lee Wai Lee) Ground Wing: LW001–LW007." },
    ],
    npc: {
      name: "PROF. CLOUD", sprite: "./assets/firered/characters/prof.png", col: 20, row: 18,
      dialogue: "歡迎嚟到 HKDI & IVE (李惠利) 地下廣場！上到 2/F–6/F 係四條獨立四方形柱（A/B/C/D）加李惠利翼，中間係空嘅過唔到去，要用升降機或者天梯上落！",
    },
  };
}

// ===========================================================================
// 2. 1/F Podium · 一樓平台 (PDF p.4 Top-Middle — Open Central Atrium Void + 1/F Link-Bridge!)
//    Notice on PDF p.4 1/F: There is an open atrium void (#) in the center-west!
// ===========================================================================
function buildCampus1F() {
  const g = createVoidGrid("#");

  // Enclosed HKDI 1/F Podium Deck (cols 2..30, rows 2..35) — SOLID podium floor connecting all 4 towers!
  stampRoom(g, 2, 2, 30, 35, ":", [{ c1: 30, r1: 17, c2: 30, r2: 19 }]);
  stampDiagonalEscalator(g, 6, 20, 16, 16);

  stampRoom(g, 3, 3, 15, 15, "A", [{ c1: 15, r1: 9, c2: 15, r2: 12 }]);
  stampRoom(g, 20, 3, 30, 15, "B", [{ c1: 23, r1: 15, c2: 26, r2: 15 }, { c1: 20, r1: 9, c2: 20, r2: 12 }]);
  stampRoom(g, 3, 21, 17, 34, "D", [{ c1: 17, r1: 25, c2: 17, r2: 28 }]);
  fillRect(g, 5, 27, 15, 32, "W"); // D114 Swimming Pool

  stampRoom(g, 20, 21, 30, 34, "C", [{ c1: 23, r1: 21, c2: 26, r2: 21 }, { c1: 20, r1: 25, c2: 20, r2: 28 }]);
  fillRect(g, 22, 27, 29, 32, "Q"); // C112 Basketball Court

  // EAST BUILDING: IVE (LWL) 1/F + 1/F Link-Bridge
  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 17, c2: 36, r2: 19 }]);
  fillRect(g, 30, 17, 36, 19, "K");

  fillRect(g, 5, 10, 11, 14, "t");
  fillRect(g, 22, 10, 28, 14, "t");
  fillRect(g, 38, 12, 45, 16, "t");
  fillRect(g, 38, 22, 45, 28, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 10, hRows: 5, tower: "A", code: "A111–A112", title: "SAO · Apple Shop 蘋果中心", style: "lab", gcpIcon: "compute" },
    { col: 21, row: 4, wCols: 8, hRows: 5, tower: "B", code: "B113–B116", title: "Fitness 健身室", style: "gym", gcpIcon: "run" },
    { col: 4, row: 22, wCols: 12, hRows: 4, tower: "D", code: "D112–D114", title: "Swimming Pool 游泳池", style: "pool_deck", gcpIcon: "pubsub" },
    { col: 21, row: 22, wCols: 8, hRows: 4, tower: "C", code: "C110–C112", title: "Basketball 籃球場", style: "court", gcpIcon: "run" },
    { col: 37, row: 4, wCols: 9, hRows: 7, tower: "L", code: "LW110–LW113", title: "Foundation · Career 發展中心", style: "studio", gcpIcon: "scheduler" },
  ];

  // Tower-specific Lifts straight into each pillar's vertical shaft (2A, 2B, 2C↔LW2, 2D)
  const gates = [
    { col: 16, row: 32, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 18, targetRow: 19, label: "▼ LIFT · G/F 地下廣場" },
    { col: 12, row: 11, w: 2, h: 2, targetScene: "f2_a", targetCol: 16, targetRow: 18, label: "▲ LIFT A · 2A" },
    { col: 26, row: 11, w: 2, h: 2, targetScene: "f2_b", targetCol: 33, targetRow: 18, label: "▲ LIFT B · 2B" },
    { col: 26, row: 23, w: 2, h: 2, targetScene: "floor_2f", targetCol: 18, targetRow: 18, label: "▲ LIFT C · 2C↔LW2" },
    { col: 14, row: 23, w: 2, h: 2, targetScene: "f2_d", targetCol: 33, targetRow: 18, label: "▲ LIFT D · 2D" },
    { col: 14, row: 16, w: 2, h: 2, targetScene: "forest", targetCol: 16, targetRow: 24, label: "↗ 天梯 · 7/F LRC" },
    { col: 40, row: 31, w: 4, h: 2, targetScene: "floor_2f", targetCol: 38, targetRow: 18, label: "▲ IVE LIFT · LW2" },
  ];

  return {
    id: "route1", pillarShaft: "ALL", name: "1/F Podium · 一樓平台", floorCode: "1/F",
    badgeName: "Podium Badge 平台徽章", accent: "#22c55e", courtType: "basketball",
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI BUILDING · 一樓平台 (1/F PODIUM)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 1/F" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "1/F LINK BRIDGE\n一樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-route1", name: "A111 SAO Stop 學生事務補給站", col: 18, row: 16 },
    gcpLandmarks: [
      { id: "lm-sao", col: 8, row: 13, svc: "compute", label: "A112 Apple Shop · 蘋果中心", note: "A111 SAO, A111c Student Union & A112 Apple Shop." },
      { id: "lm-pool", col: 10, row: 25, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Swimming Pool & D112–113 Labs." },
      { id: "lm-bball", col: 25, row: 29, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C112 Basketball Court & C111 Metal Workshop." },
      { id: "lm-lw113", col: 41, row: 18, svc: "scheduler", label: "LW113 Career · 1/F 天橋", note: "IVE (LWL) 1/F across the 1/F Link-Bridge." },
    ],
    npc: {
      name: "RANGER MEI", sprite: "./assets/firered/characters/scout.png", col: 20, row: 18,
      dialogue: "一樓平台 (1/F Podium) 有游泳池、籃球場同一樓天橋！上 2/F 開始四條柱會分開，可以搭各座升降機入 2A、2B、2C↔LW2 或者 2D！",
    },
  };
}

// ===========================================================================
// 2/F: TRUE PDF p.4 Bottom-Middle Layout!
//   2A (Square Pillar A), 2B (Square Pillar B), 2D (Square Pillar D) are SEPARATE!
//   ONLY 2C (C213 Wood Workshop) connects via the 2/F Link-Bridge to IVE LW2 (LW214-221)!
// ===========================================================================
function build2A() {
  return buildSquarePillarFloor({
    id: "f2_a", apiScene: "route1", towerCode: "A", floorLabel: "2A",
    name: "2/F Tower A · A座二樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 2/F (獨立四方柱 — A216–A220 AUDIO & MUSIC)",
    upScene: "f3_a", upLabel: "▲ LIFT A · 3A (三樓)",
    downScene: "route1", downLabel: "▼ LIFT A · 1/F 一樓", downCol: 14, downRow: 11,
    roomSpecs: [
      { slot: "nw", code: "A216", title: "Surround Sound 環迴立體聲", style: "lab", gcpIcon: "pubsub" },
      { slot: "ne", code: "A217", title: "Multi-track Recording 錄音室", style: "lab", gcpIcon: "compute" },
      { slot: "sw", code: "A219", title: "Audio Equipment 音訊器材", style: "studio", gcpIcon: "storage" },
      { slot: "se", code: "A220", title: "Music Practice 1 音樂練習室", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-2a-1", col: 24, row: 17, svc: "pubsub", label: "2A Audio Pillar · A216–220", note: "2/F Tower A is an independent square pillar: Surround Sound (A216), Multi-track (A217), Audio Equip (A219), Music Practice 1 (A220)." }],
    npcName: "AUDIO MENTOR", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "A座二樓 (2A) 係獨立四方形柱，有 A216、A217、A219、A220 四間房，中間冇橋去其他柱！搭 Lift A 上 3A 或者落 1/F。",
  });
}

function build2B() {
  return buildSquarePillarFloor({
    id: "f2_b", apiScene: "harbor", towerCode: "B", floorLabel: "2B",
    name: "2/F Tower B · B座二樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 2/F (獨立四方柱 — B217 VFX & B218 SCREENING)",
    upScene: "f3_b", upLabel: "▲ LIFT B · 3B (三樓)",
    downScene: "route1", downLabel: "▼ LIFT B · 1/F 一樓", downCol: 24, downRow: 11,
    roomSpecs: [
      { slot: "nw", code: "B217", title: "Digital VFX Studio 數碼特效", style: "lab", gcpIcon: "vpc" },
      { slot: "ne", code: "B218", title: "Multimedia Screening 放映室", style: "auditorium", gcpIcon: "run" },
      { slot: "sw", code: "B217b", title: "VFX Control Booth 控制室", style: "lab", gcpIcon: "nat" },
      { slot: "se", code: "B218b", title: "Preview Room 預覽室", style: "studio", gcpIcon: "storage" },
    ],
    landmarks: [{ id: "lm-2b-1", col: 24, row: 17, svc: "vpc", label: "2B VFX Pillar · B217–218", note: "2/F Tower B: Digital Visual Effects Studio (B217) & Multimedia Screening Room (B218)." }],
    npcName: "VFX ARTIST", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "B座二樓 (2B) 係獨立四方形柱（B217 VFX、B218 放映室）！搭 Lift B 上 3B 或者落 1/F。",
  });
}

function build2D() {
  return buildSquarePillarFloor({
    id: "f2_d", apiScene: "ridge", towerCode: "D", floorLabel: "2D",
    name: "2/F Tower D · D座二樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 2/F (獨立四方柱 — D215 KNITWEAR WORKSHOP)",
    upScene: "f3_d", upLabel: "▲ LIFT D · 3D (三樓)",
    downScene: "route1", downLabel: "▼ LIFT D · 1/F 一樓", downCol: 14, downRow: 25,
    roomSpecs: [
      { slot: "nw", code: "D215 West", title: "Knitwear Looms 針織機區", style: "workshop", gcpIcon: "secretmanager" },
      { slot: "ne", code: "D215 East", title: "Yarn Studio 紡織工作室", style: "studio", gcpIcon: "run" },
      { slot: "sw", code: "D215a", title: "Linking Lab 縫盤室", style: "workshop", gcpIcon: "storage" },
      { slot: "se", code: "D215b", title: "Sample Archive 樣板房", style: "studio", gcpIcon: "gke" },
    ],
    landmarks: [{ id: "lm-2d-1", col: 24, row: 17, svc: "secretmanager", label: "2D Knitwear · D215", note: "2/F Tower D: Knitwear Workshop (D215)." }],
    npcName: "KNIT TUTOR", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "D座二樓 (2D — D215 針織工場) 係獨立四方形柱！搭 Lift D 上 3D 或者落 1/F。",
  });
}

// 2C ↔ LW2 (Matches PDF p.4 Bottom-Middle: ONLY Tower C connects via 2/F Bridge to IVE LW2!)
function build2CLW2() {
  const g = createVoidGrid("#");
  // West Square Pillar: Tower C (C213 Wood Workshop, cols 6..23, rows 8..29)
  stampRoom(g, 6, 8, 23, 29, ":", [{ c1: 23, r1: 17, c2: 23, r2: 19 }]);
  stampRoom(g, 7, 9, 15, 16, "C", [{ c1: 15, r1: 13, c2: 15, r2: 15 }]);
  stampRoom(g, 7, 21, 15, 28, "C", [{ c1: 15, r1: 23, c2: 15, r2: 25 }]);
  fillRect(g, 9, 11, 13, 14, "t");
  fillRect(g, 9, 23, 13, 26, "t");

  // 2/F Link-Bridge (cols 23..29) connecting ONLY Tower C ↔ IVE (LWL) 2/F!
  fillRect(g, 23, 17, 29, 19, "K");

  // East Building: IVE (LWL) 2/F (cols 29..45, rows 5..32) — Individual Walled Rooms!
  stampRoom(g, 29, 5, 45, 32, ":", [{ c1: 29, r1: 17, c2: 29, r2: 19 }]);
  stampRoom(g, 30, 6, 37, 15, "L", [{ c1: 37, r1: 11, c2: 37, r2: 13 }]);
  stampRoom(g, 39, 6, 44, 15, "L", [{ c1: 39, r1: 11, c2: 39, r2: 13 }]);
  stampRoom(g, 30, 22, 37, 31, "L", [{ c1: 37, r1: 25, c2: 37, r2: 27 }]);
  stampRoom(g, 39, 22, 44, 31, "L", [{ c1: 39, r1: 25, c2: 39, r2: 27 }]);
  fillRect(g, 32, 9, 35, 13, "t");
  fillRect(g, 32, 24, 35, 29, "t");

  const rooms = [
    { col: 8, row: 10, wCols: 6, hRows: 5, tower: "C", code: "C213 N", title: "Wood Workshop 木工", style: "workshop", gcpIcon: "artifactregistry" },
    { col: 8, row: 22, wCols: 6, hRows: 5, tower: "C", code: "C213 S", title: "Timber Bay 工場", style: "workshop", gcpIcon: "iam" },
    { col: 31, row: 7, wCols: 5, hRows: 5, tower: "L", code: "LW214", title: "Optical Shop 光學店", style: "lab", gcpIcon: "storage" },
    { col: 40, row: 7, wCols: 4, hRows: 5, tower: "L", code: "LW216/a", title: "Ceramic 陶藝窯", style: "workshop", gcpIcon: "scheduler" },
    { col: 31, row: 23, wCols: 5, hRows: 5, tower: "L", code: "LW215–220", title: "2/F Classrooms 教室", style: "studio", gcpIcon: "vpc" },
    { col: 40, row: 23, wCols: 4, hRows: 5, tower: "L", code: "LW221", title: "Activity 活動室", style: "studio", gcpIcon: "pubsub" },
  ];

  const gates = [
    { col: 17, row: 10, w: 4, h: 2, targetScene: "f3_c", targetCol: 24, targetRow: 10, label: "▲ LIFT C · 3C" },
    { col: 17, row: 25, w: 4, h: 2, targetScene: "route1", targetCol: 24, targetRow: 23, label: "▼ LIFT C · 1/F" },
    { col: 37, row: 7, w: 2, h: 2, targetScene: "harbor", targetCol: 24, targetRow: 18, label: "▲ IVE · LW3" },
    { col: 37, row: 29, w: 2, h: 2, targetScene: "route1", targetCol: 41, targetRow: 19, label: "▼ IVE · 1/F" },
  ];

  return {
    id: "floor_2f", apiScene: "route1", pillarShaft: "C+LW", name: "2/F Tower C ↔ LW2 · C座及李惠利二樓", floorCode: "2C↔LW2",
    badgeName: "Studio Badge 設計徽章", accent: "#10b981", courtType: null,
    buildingHeaders: [
      { col: 6, wCols: 18, text: "HKDI TOWER C · 2C (C213)" },
      { col: 29, wCols: 17, text: "IVE (LWL) · LW2 (214–221)" },
    ],
    bridgeLabels: [{ col: 26, row: 18, text: "2/F LINK BRIDGE\nC座 ↔ 李惠利天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 18, row: 18 },
    cloudStop: { id: "stop-2f", name: "2/F Bridge Stop 二樓天橋補給站", col: 26, row: 18 },
    gcpLandmarks: [
      { id: "lm-c213", col: 17, row: 18, svc: "artifactregistry", label: "C213 Wood Workshop · 木工", note: "2/F Tower C connects via the 2/F Link-Bridge to IVE LW2 (while 2A, 2B, 2D are standalone square pillars!)." },
      { id: "lm-lw216", col: 38, row: 18, svc: "scheduler", label: "LW214 Optical & LW216 Ceramic", note: "IVE LWL 2/F: Model Optical Shop (LW214), Ceramic (LW216), Kiln (LW216a), Activity (LW221)." },
    ],
    npc: {
      name: "CERAMIC TUTOR", sprite: "./assets/firered/characters/rival.png", col: 35, row: 18,
      dialogue: "跟足真實平面圖：2/F 只有 C座 (C213) 經二樓天橋連去李惠利 LW2，而 2A、2B、2D 係獨立四方形柱！",
    },
  };
}

// --- 3/F: 5 Independent Single-Floor Maps (3A, 3B, 3C, 3D, LW3) with Individual Walled Rooms ---
function build3A() {
  return buildSquarePillarFloor({
    id: "f3_a", apiScene: "route1", towerCode: "A", floorLabel: "3A",
    name: "3/F Tower A · A座三樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 3/F (四方柱 — A321–A329)",
    upScene: "f4_a", upLabel: "▲ LIFT A · 4A (四樓)",
    downScene: "f2_a", downLabel: "▼ LIFT A · 2A (二樓)",
    roomSpecs: [
      { slot: "nw", code: "A321 / A323", title: "Audio Edit · Dubbing", style: "lab", gcpIcon: "pubsub" },
      { slot: "ne", code: "A324 / A327", title: "HDTV · Interactive Media", style: "lab", gcpIcon: "compute" },
      { slot: "sw", code: "A325 / A326", title: "Keyboard · Vocal Booth", style: "studio", gcpIcon: "storage" },
      { slot: "se", code: "A328 / A329", title: "Music 2 · Mastering", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-3a-1", col: 24, row: 17, svc: "compute", label: "3A Audio & Media · A321–329", note: "3/F Tower A individual walled studios: A321, A323, A324, A325, A326, A327, A328, A329." }],
    npcName: "AUDIO MENTOR", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "A座三樓 (3A) 四間獨立房（A321–A329），周圍係天空，搭 Lift A 上 4A 或落 2A！",
  });
}

function build3B() {
  return buildSquarePillarFloor({
    id: "f3_b", apiScene: "harbor", towerCode: "B", floorLabel: "3B",
    name: "3/F Tower B · B座三樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 3/F (四方柱 — B319–B320)",
    upScene: "f4_b", upLabel: "▲ LIFT B · 4B (四樓)",
    downScene: "f2_b", downLabel: "▼ LIFT B · 2B (二樓)",
    roomSpecs: [
      { slot: "nw", code: "B319", title: "Digital Entertainment 娛樂室", style: "lab", gcpIcon: "vpc" },
      { slot: "ne", code: "B320", title: "Multimedia Web Lab 網頁室", style: "lab", gcpIcon: "nat" },
      { slot: "sw", code: "B319b", title: "Game Dev Bay 遊戲開發", style: "lab", gcpIcon: "run" },
      { slot: "se", code: "B320b", title: "Web Server Lab 伺服器區", style: "server", gcpIcon: "storage" },
    ],
    landmarks: [{ id: "lm-3b-1", col: 24, row: 17, svc: "vpc", label: "3B Web Lab · B319–320", note: "3/F Tower B: Digital Entertainment (B319) & Multimedia Web Lab (B320)." }],
    npcName: "WEB ARCHITECT", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "B座三樓 (3B — B319/B320) 係獨立四方形柱，搭 Lift B 上 4B 或落 2B！",
  });
}

function build3C() {
  return buildSquarePillarFloor({
    id: "f3_c", apiScene: "forest", towerCode: "C", floorLabel: "3C",
    name: "3/F Tower C · C座三樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 3/F (四方柱 — C316–C317)",
    upScene: "f4_c", upLabel: "▲ LIFT C · 4C (四樓)",
    downScene: "floor_2f", downLabel: "▼ LIFT C · 2C 二樓", downCol: 18, downRow: 18,
    roomSpecs: [
      { slot: "nw", code: "C316", title: "Rapid Prototyping 快速原型", style: "workshop", gcpIcon: "artifactregistry" },
      { slot: "ne", code: "C317", title: "Plastic Workshop 塑膠工場", style: "workshop", gcpIcon: "iam" },
      { slot: "sw", code: "C316b", title: "3D Printing Bay 3D 打印", style: "workshop", gcpIcon: "bigquery" },
      { slot: "se", code: "C317b", title: "Moulding Bay 倒模室", style: "workshop", gcpIcon: "firestore" },
    ],
    landmarks: [{ id: "lm-3c-1", col: 24, row: 17, svc: "artifactregistry", label: "3C Prototyping · C316–317", note: "3/F Tower C: Rapid Prototyping (C316) & Plastic Workshop (C317)." }],
    npcName: "MAKER CHEN", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "C座三樓 (3C — C316/C317) 獨立四方形柱，搭 Lift C 上 4C 或落 2C！",
  });
}

function build3D() {
  return buildSquarePillarFloor({
    id: "f3_d", apiScene: "ridge", towerCode: "D", floorLabel: "3D",
    name: "3/F Tower D · D座三樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 3/F (四方柱 — D317–D318)",
    upScene: "f4_d", upLabel: "▲ LIFT D · 4D (四樓)",
    downScene: "f2_d", downLabel: "▼ LIFT D · 2D (二樓)",
    roomSpecs: [
      { slot: "nw", code: "D317", title: "Pattern Workshop 紙樣工場", style: "studio", gcpIcon: "secretmanager" },
      { slot: "ne", code: "D318", title: "Fashion Tech 1 時裝科技 1", style: "studio", gcpIcon: "run" },
      { slot: "sw", code: "D317b", title: "Cutting Table 裁剪室", style: "studio", gcpIcon: "gke" },
      { slot: "se", code: "D318b", title: "Sewing Lab 車縫室", style: "studio", gcpIcon: "storage" },
    ],
    landmarks: [{ id: "lm-3d-1", col: 24, row: 17, svc: "secretmanager", label: "3D Fashion · D317–318", note: "3/F Tower D: Pattern Workshop (D317) & Fashion Tech 1 (D318)." }],
    npcName: "STYLIST LIN", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "D座三樓 (3D — D317/D318) 獨立四方形柱，搭 Lift D 上 4D 或落 2D！",
  });
}

function buildLW3() {
  return buildSquarePillarFloor({
    id: "harbor", apiScene: "harbor", towerCode: "L", floorLabel: "LW3",
    name: "3/F IVE LWL · 李惠利三樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 3/F (LW322–332 電腦室 · LW333 MIT · LW334 LC)",
    upScene: "lw4", upLabel: "▲ IVE LIFT · LW4 四樓",
    downScene: "floor_2f", downLabel: "▼ IVE LIFT · LW2 二樓", downCol: 38, downRow: 18,
    roomSpecs: [
      { slot: "nw", code: "LW322–326", title: "Computer Labs 西翼電腦室", style: "lab", gcpIcon: "storage" },
      { slot: "ne", code: "LW329–332", title: "Computer Labs 東翼電腦室", style: "lab", gcpIcon: "vpc" },
      { slot: "sw", code: "LW333", title: "MIT Dept Office 資訊科技系", style: "office", gcpIcon: "nat" },
      { slot: "se", code: "LW334", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    landmarks: [{ id: "lm-lw3-1", col: 24, row: 17, svc: "storage", label: "LW322–334 MIT Labs", note: "3/F IVE LWL: Computer Labs (LW322–332), MIT Office (LW333), Language Centre (LW334)." }],
    npcName: "ENGINEER KAI", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "李惠利三樓 (LW3) 有電腦室 (LW322–332) 同 MIT 辦公室 (LW333)，無天橋去 HKDI，搭李惠利升降機上 LW4 或落 LW2！",
  });
}

// --- 4/F: 5 Independent Single-Floor Maps (4A, 4B, 4C, 4D, LW4) ---
function build4A() {
  return buildSquarePillarFloor({
    id: "f4_a", apiScene: "route1", towerCode: "A", floorLabel: "4A",
    name: "4/F Tower A · A座四樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 4/F (四方柱 — A430–A433)",
    upScene: "f5_a", upLabel: "▲ LIFT A · 5A (五樓)",
    downScene: "f3_a", downLabel: "▼ LIFT A · 3A (三樓)",
    roomSpecs: [
      { slot: "nw", code: "A430", title: "Digital Audio 數碼音訊", style: "lab", gcpIcon: "pubsub" },
      { slot: "ne", code: "A431", title: "Digital Music 數碼音樂", style: "lab", gcpIcon: "run" },
      { slot: "sw", code: "A432", title: "Stop Motion 定格動畫", style: "studio", gcpIcon: "storage" },
      { slot: "se", code: "A433", title: "Computer Lab 電腦室", style: "lab", gcpIcon: "compute" },
    ],
    landmarks: [{ id: "lm-4a-1", col: 24, row: 17, svc: "compute", label: "4A Labs · A430–433", note: "4/F Tower A: A430, A431, A432 Stop Motion, A433 Computer Lab." }],
    npcName: "LAB TUTOR A", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "A座四樓 (4A — A430–A433) 獨立四方形柱！搭 Lift A 上 5A 或落 3A。",
  });
}

function build4B() {
  return buildSquarePillarFloor({
    id: "f4_b", apiScene: "harbor", towerCode: "B", floorLabel: "4B",
    name: "4/F Tower B · B座四樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 4/F (四方柱 — B421 ADVERTISING)",
    upScene: "f5_b", upLabel: "▲ LIFT B · 5B (五樓)",
    downScene: "f3_b", downLabel: "▼ LIFT B · 3B (三樓)",
    roomSpecs: [
      { slot: "nw", code: "B421 NW", title: "Multimedia Advertising", style: "studio", gcpIcon: "vpc" },
      { slot: "ne", code: "B421 NE", title: "Editing Suite 剪接室", style: "lab", gcpIcon: "nat" },
      { slot: "sw", code: "B421 SW", title: "Shoot Studio 拍攝區", style: "studio", gcpIcon: "run" },
      { slot: "se", code: "B421 SE", title: "Client Review 檢視室", style: "office", gcpIcon: "storage" },
    ],
    landmarks: [{ id: "lm-4b-1", col: 24, row: 17, svc: "vpc", label: "4B Advertising · B421", note: "4/F Tower B: Multimedia Advertising Studio (B421)." }],
    npcName: "AD DIRECTOR", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "B座四樓 (4B — B421) 獨立四方形柱！搭 Lift B 上 5B 或落 3B。",
  });
}

function build4C() {
  return buildSquarePillarFloor({
    id: "f4_c", apiScene: "forest", towerCode: "C", floorLabel: "4C",
    name: "4/F Tower C · C座四樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 4/F (四方柱 — C418 SPRAY WORKSHOP)",
    upScene: "f5_c", upLabel: "▲ LIFT C · 5C (五樓)",
    downScene: "f3_c", downLabel: "▼ LIFT C · 3C (三樓)",
    roomSpecs: [
      { slot: "nw", code: "C418A", title: "Spray Booth 1 噴漆房 1", style: "workshop", gcpIcon: "artifactregistry" },
      { slot: "ne", code: "C418B", title: "Spray Booth 2 噴漆房 2", style: "workshop", gcpIcon: "iam" },
      { slot: "sw", code: "C418C", title: "Sanding Prep 打磨室", style: "workshop", gcpIcon: "bigquery" },
      { slot: "se", code: "C418D", title: "Curing Room 烘乾室", style: "workshop", gcpIcon: "firestore" },
    ],
    landmarks: [{ id: "lm-4c-1", col: 24, row: 17, svc: "artifactregistry", label: "4C Spray · C418", note: "4/F Tower C: Spray Workshop (C418)." }],
    npcName: "WORKSHOP TECH", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "C座四樓 (4C — C418 噴漆工場) 獨立四方形柱！搭 Lift C 上 5C 或落 3C。",
  });
}

function build4D() {
  return buildSquarePillarFloor({
    id: "f4_d", apiScene: "ridge", towerCode: "D", floorLabel: "4D",
    name: "4/F Tower D · D座四樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 4/F (四方柱 — D419–D420)",
    upScene: "f5_d", upLabel: "▲ LIFT D · 5D (五樓)",
    downScene: "f3_d", downLabel: "▼ LIFT D · 3D (三樓)",
    roomSpecs: [
      { slot: "nw", code: "D419 N", title: "Fashion Project 專題室", style: "studio", gcpIcon: "secretmanager" },
      { slot: "ne", code: "D420 N", title: "Fashion Tech 2 時裝科技 2", style: "studio", gcpIcon: "run" },
      { slot: "sw", code: "D419 S", title: "Draping Studio 立體剪裁", style: "studio", gcpIcon: "gke" },
      { slot: "se", code: "D420 S", title: "Fitting Lab 試身室", style: "studio", gcpIcon: "monitoring" },
    ],
    landmarks: [{ id: "lm-4d-1", col: 24, row: 17, svc: "run", label: "4D Fashion · D419–420", note: "4/F Tower D: Fashion Project (D419) & Fashion Tech 2 (D420)." }],
    npcName: "DESIGN MENTOR", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "D座四樓 (4D — D419/D420) 獨立四方形柱！搭 Lift D 上 5D 或落 3D。",
  });
}

function buildLW4() {
  return buildSquarePillarFloor({
    id: "lw4", apiScene: "harbor", towerCode: "L", floorLabel: "LW4",
    name: "4/F IVE LWL · 李惠利四樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 4/F (LW435–442 應用力學 · 市場 · 工商管理)",
    upScene: "lw5", upLabel: "▲ IVE LIFT · LW5 五樓",
    downScene: "harbor", downLabel: "▼ IVE LIFT · LW3 三樓",
    roomSpecs: [
      { slot: "nw", code: "LW436–437", title: "Applied Mech · Precision", style: "workshop", gcpIcon: "compute" },
      { slot: "ne", code: "LW438–440", title: "Marketing · Sales · Creative", style: "studio", gcpIcon: "storage" },
      { slot: "sw", code: "LW435", title: "Model Office 模擬辦公室", style: "office", gcpIcon: "nat" },
      { slot: "se", code: "LW441–442", title: "BA Dept 工商管理系", style: "office", gcpIcon: "vpc" },
    ],
    landmarks: [{ id: "lm-lw4-1", col: 24, row: 17, svc: "vpc", label: "LW435–442 Mech & BA", note: "4/F IVE LWL: LW435–442." }],
    npcName: "BA LECTURER", npcSprite: "./assets/firered/characters/prof.png",
    npcDialogue: "李惠利四樓 (LW4) 係應用力學同工商管理系！搭李惠利升降機上 LW5 或落 LW3。",
  });
}

// --- 5/F: 5 Independent Single-Floor Maps (5A, 5B, 5C, 5D, LW5) ---
function build5A() {
  return buildSquarePillarFloor({
    id: "f5_a", apiScene: "route1", towerCode: "A", floorLabel: "5A",
    name: "5/F Tower A · A座五樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 5/F (四方柱 — A535–A536)",
    upScene: "f6_a", upLabel: "▲ LIFT A · 6A (六樓)",
    downScene: "f4_a", downLabel: "▼ LIFT A · 4A (四樓)",
    roomSpecs: [
      { slot: "nw", code: "A535 N", title: "Design Studio A535", style: "studio", gcpIcon: "pubsub" },
      { slot: "ne", code: "A536 N", title: "Design Studio A536", style: "studio", gcpIcon: "compute" },
      { slot: "sw", code: "A535 S", title: "Critique Room 評圖室", style: "studio", gcpIcon: "storage" },
      { slot: "se", code: "A536 S", title: "Project Desk 專題區", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-5a-1", col: 24, row: 17, svc: "pubsub", label: "5A Studios · A535–536", note: "5/F Tower A (PDF p.1 5/F)." }],
    npcName: "STUDIO TUTOR A", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "A座五樓 (5A — A535/A536) 獨立四方形柱！搭 Lift A 上 6A 或落 4A。",
  });
}

function build5B() {
  return buildSquarePillarFloor({
    id: "f5_b", apiScene: "harbor", towerCode: "B", floorLabel: "5B",
    name: "5/F Tower B · B座五樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 5/F (四方柱 — B523, B525)",
    upScene: "f6_b", upLabel: "▲ LIFT B · 6B (六樓)",
    downScene: "f4_b", downLabel: "▼ LIFT B · 4B (四樓)",
    roomSpecs: [
      { slot: "nw", code: "B523 N", title: "Studio B523", style: "studio", gcpIcon: "vpc" },
      { slot: "ne", code: "B525 N", title: "Studio B525", style: "studio", gcpIcon: "nat" },
      { slot: "sw", code: "B523 S", title: "Tutorial Area 導修區", style: "studio", gcpIcon: "storage" },
      { slot: "se", code: "B525 S", title: "Workstation Bay 工作區", style: "lab", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-5b-1", col: 24, row: 17, svc: "vpc", label: "5B · B523 & B525", note: "5/F Tower B (PDF p.1 5/F)." }],
    npcName: "STUDIO TUTOR B", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "B座五樓 (5B — B523/B525) 獨立四方形柱！搭 Lift B 上 6B 或落 4B。",
  });
}

function build5C() {
  return buildSquarePillarFloor({
    id: "f5_c", apiScene: "forest", towerCode: "C", floorLabel: "5C",
    name: "5/F Tower C · C座五樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 5/F (四方柱 — C520, C522)",
    upScene: "f6_c", upLabel: "▲ LIFT C · 6C (六樓)",
    downScene: "f4_c", downLabel: "▼ LIFT C · 4C (四樓)",
    roomSpecs: [
      { slot: "nw", code: "C520 N", title: "Design Studio C520", style: "studio", gcpIcon: "bigquery" },
      { slot: "ne", code: "C522 N", title: "Design Studio C522", style: "studio", gcpIcon: "firestore" },
      { slot: "sw", code: "C520 S", title: "Model Area 模型區", style: "workshop", gcpIcon: "iam" },
      { slot: "se", code: "C522 S", title: "Drafting Room 繪圖室", style: "studio", gcpIcon: "pubsub" },
    ],
    landmarks: [{ id: "lm-5c-1", col: 24, row: 17, svc: "bigquery", label: "5C · C520 & C522", note: "5/F Tower C (PDF p.1 5/F)." }],
    npcName: "STUDIO TUTOR C", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "C座五樓 (5C — C520/C522) 獨立四方形柱！搭 Lift C 上 6C 或落 4C。",
  });
}

function build5D() {
  return buildSquarePillarFloor({
    id: "f5_d", apiScene: "ridge", towerCode: "D", floorLabel: "5D",
    name: "5/F Tower D · D座五樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 5/F (四方柱 — D521, D523)",
    upScene: "f6_d", upLabel: "▲ LIFT D · 6D (六樓)",
    downScene: "f4_d", downLabel: "▼ LIFT D · 4D (四樓)",
    roomSpecs: [
      { slot: "nw", code: "D521 N", title: "Design Studio D521", style: "studio", gcpIcon: "secretmanager" },
      { slot: "ne", code: "D523 N", title: "Design Studio D523", style: "studio", gcpIcon: "run" },
      { slot: "sw", code: "D521 S", title: "Seminar Bay 研討區", style: "studio", gcpIcon: "gke" },
      { slot: "se", code: "D523 S", title: "Studio Desk 工作室", style: "studio", gcpIcon: "storage" },
    ],
    landmarks: [{ id: "lm-5d-1", col: 24, row: 17, svc: "secretmanager", label: "5D · D521 & D523", note: "5/F Tower D (PDF p.1 5/F)." }],
    npcName: "STUDIO TUTOR D", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "D座五樓 (5D — D521/D523) 獨立四方形柱！搭 Lift D 上 6D 或落 4D。",
  });
}

function buildLW5() {
  return buildSquarePillarFloor({
    id: "lw5", apiScene: "harbor", towerCode: "L", floorLabel: "LW5",
    name: "5/F IVE LWL · 李惠利五樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 5/F (LW543–553 機械工場 · CAE · 版畫)",
    upScene: "lw6", upLabel: "▲ IVE LIFT · LW6 六樓",
    downScene: "lw4", downLabel: "▼ IVE LIFT · LW4 四樓",
    roomSpecs: [
      { slot: "nw", code: "LW543–545", title: "Machine · CAE 機械工場", style: "workshop", gcpIcon: "artifactregistry" },
      { slot: "ne", code: "LW547–551", title: "5/F Classrooms 五樓教室", style: "lab", gcpIcon: "storage" },
      { slot: "sw", code: "LW552", title: "Print Making 版畫室", style: "studio", gcpIcon: "pubsub" },
      { slot: "se", code: "LW553", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    landmarks: [{ id: "lm-lw5-1", col: 24, row: 17, svc: "artifactregistry", label: "LW543–553 CAE & Machine", note: "5/F IVE LWL: LW543–553." }],
    npcName: "CAE ENGINEER", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "李惠利五樓 (LW5) 係機械同 CAE 工場！搭李惠利升降機上 LW6 或落 LW4。",
  });
}

// --- 6/F & 6M/F: 6 Independent Single-Floor Maps (6A, 6B, 6C, 6D, LW6, LW6M) ---
function build6A() {
  return buildSquarePillarFloor({
    id: "f6_a", apiScene: "route1", towerCode: "A", floorLabel: "6A",
    name: "6/F Tower A · A座六樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 6/F (四方柱 — A638–A641)",
    upScene: "forest", upLabel: "▲ LIFT A · 7/F TABLETOP 七樓", upCol: 9, upRow: 13,
    downScene: "f5_a", downLabel: "▼ LIFT A · 5A (五樓)",
    roomSpecs: [
      { slot: "nw", code: "A638", title: "Studio A638", style: "studio", gcpIcon: "pubsub" },
      { slot: "ne", code: "A639", title: "Studio A639", style: "studio", gcpIcon: "compute" },
      { slot: "sw", code: "A640", title: "Studio A640", style: "studio", gcpIcon: "storage" },
      { slot: "se", code: "A641", title: "Studio A641", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-6a-1", col: 24, row: 17, svc: "compute", label: "6A Studios · A638–641", note: "6/F Tower A right beneath the 7/F Floating Tabletop!" }],
    npcName: "STUDIO TUTOR A", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "A座六樓 (6A — A638–A641)，再上一層就係七樓空中平台！搭 Lift A 上 7/F。",
  });
}

function build6B() {
  return buildSquarePillarFloor({
    id: "f6_b", apiScene: "harbor", towerCode: "B", floorLabel: "6B",
    name: "6/F Tower B · B座六樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 6/F (四方柱 — B626–B627)",
    upScene: "forest", upLabel: "▲ LIFT B · 7/F TABLETOP 七樓", upCol: 23, upRow: 13,
    downScene: "f5_b", downLabel: "▼ LIFT B · 5B (五樓)",
    roomSpecs: [
      { slot: "nw", code: "B626 N", title: "Studio B626", style: "studio", gcpIcon: "vpc" },
      { slot: "ne", code: "B627 N", title: "Studio B627", style: "studio", gcpIcon: "nat" },
      { slot: "sw", code: "B626 S", title: "Project Room", style: "studio", gcpIcon: "storage" },
      { slot: "se", code: "B627 S", title: "Media Desk", style: "lab", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-6b-1", col: 24, row: 17, svc: "vpc", label: "6B · B626–627", note: "6/F Tower B right below 7/F Tabletop." }],
    npcName: "STUDIO TUTOR B", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "B座六樓 (6B — B626–B627)，搭 Lift B 上 7/F 空中平台！",
  });
}

function build6C() {
  return buildSquarePillarFloor({
    id: "f6_c", apiScene: "forest", towerCode: "C", floorLabel: "6C",
    name: "6/F Tower C · C座六樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 6/F (四方柱 — C623)",
    upScene: "forest", upLabel: "▲ LIFT C · 7/F TABLETOP 七樓", upCol: 25, upRow: 24,
    downScene: "f5_c", downLabel: "▼ LIFT C · 5C (五樓)",
    roomSpecs: [
      { slot: "nw", code: "C623 NW", title: "Design Studio C623", style: "studio", gcpIcon: "bigquery" },
      { slot: "ne", code: "C623 NE", title: "Design Lab", style: "lab", gcpIcon: "firestore" },
      { slot: "sw", code: "C623 SW", title: "Workshop Bay", style: "workshop", gcpIcon: "iam" },
      { slot: "se", code: "C623 SE", title: "Pin-up Area 展示區", style: "studio", gcpIcon: "pubsub" },
    ],
    landmarks: [{ id: "lm-6c-1", col: 24, row: 17, svc: "bigquery", label: "6C · C623", note: "6/F Tower C (PDF p.5 6/F)." }],
    npcName: "STUDIO TUTOR C", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "C座六樓 (6C — C623)，搭 Lift C 上 7/F 空中平台！",
  });
}

function build6D() {
  return buildSquarePillarFloor({
    id: "f6_d", apiScene: "ridge", towerCode: "D", floorLabel: "6D",
    name: "6/F Tower D · D座六樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 6/F (四方柱 — D624–D625)",
    upScene: "forest", upLabel: "▲ LIFT D · 7/F TABLETOP 七樓", upCol: 10, upRow: 26,
    downScene: "f5_d", downLabel: "▼ LIFT D · 5D (五樓)",
    roomSpecs: [
      { slot: "nw", code: "D624 N", title: "Design Studio D624", style: "studio", gcpIcon: "secretmanager" },
      { slot: "ne", code: "D625 N", title: "Design Studio D625", style: "studio", gcpIcon: "run" },
      { slot: "sw", code: "D624 S", title: "Image Room", style: "studio", gcpIcon: "gke" },
      { slot: "se", code: "D625 S", title: "Critique Bay", style: "studio", gcpIcon: "monitoring" },
    ],
    landmarks: [{ id: "lm-6d-1", col: 24, row: 17, svc: "run", label: "6D · D624–625", note: "6/F Tower D right underneath 7/F LRC." }],
    npcName: "STUDIO TUTOR D", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "D座六樓 (6D — D624–D625)，再上一層就係 D724 圖書館 (LRC)！",
  });
}

function buildLW6() {
  return buildSquarePillarFloor({
    id: "lw6", apiScene: "harbor", towerCode: "L", floorLabel: "LW6",
    name: "6/F IVE LWL · 李惠利六樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 6/F (LW654–664 應用光學 · CAD/CAM · 配鏡)",
    upScene: "lw6m", upLabel: "▲ IVE LIFT · LW6M 六樓閣樓",
    downScene: "lw5", downLabel: "▼ IVE LIFT · LW5 五樓",
    roomSpecs: [
      { slot: "nw", code: "LW654–657", title: "CAD/CAM · Optical Fab 光學", style: "lab", gcpIcon: "storage" },
      { slot: "ne", code: "LW658–662", title: "6/F Classrooms 六樓教室", style: "lab", gcpIcon: "vpc" },
      { slot: "sw", code: "LW663", title: "Applied Optics 應用光學", style: "workshop", gcpIcon: "nat" },
      { slot: "se", code: "LW664", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    landmarks: [{ id: "lm-lw6-1", col: 24, row: 17, svc: "nat", label: "LW654–664 Applied Optics", note: "6/F IVE LWL: Applied Optics, CAD/CAM, Electro-optics, Lens Glazing." }],
    npcName: "OPTICS EXPERT", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "李惠利六樓 (LW6) 係全港唯一光學同配鏡培訓樓層！搭升降機上 LW6M 鐘錶閣樓。",
  });
}

function buildLW6M() {
  return buildSquarePillarFloor({
    id: "lw6m", apiScene: "forest", towerCode: "L", floorLabel: "LW6M",
    name: "6M/F IVE LWL · 李惠利六樓閣樓", accent: "#14b8a6",
    headerText: "IVE (LEE WAI LEE) · 6M/F (LW6M65–75 鐘錶技術 · EMT)",
    upScene: "forest", upLabel: "▲ IVE LIFT · 7/F 七樓平台", upCol: 41, upRow: 18,
    downScene: "lw6", downLabel: "▼ IVE LIFT · LW6 六樓",
    roomSpecs: [
      { slot: "nw", code: "LW6M65–66", title: "Watch Tech 鐘錶技術工場", style: "workshop", gcpIcon: "firestore" },
      { slot: "ne", code: "LW6M67–73", title: "6M/F Classrooms 教室", style: "lab", gcpIcon: "bigquery" },
      { slot: "sw", code: "LW6M74", title: "EMT Dept Office 工程管理", style: "office", gcpIcon: "iam" },
      { slot: "se", code: "LW6M75", title: "Pro-Act Jewellery 珠寶中心", style: "workshop", gcpIcon: "pubsub" },
    ],
    landmarks: [{ id: "lm-lw6m-1", col: 24, row: 17, svc: "firestore", label: "LW6M66 Watch Tech · EMT", note: "6M/F IVE LWL: Watch Technology Workshop & EMT Office." }],
    npcName: "WATCHMASTER", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "李惠利 6M/F 鐘錶技術同工程管理系！上一層就係 7/F 珠寶翼同七樓天橋。",
  });
}

// ===========================================================================
// 7/F Floating Tabletop · 七樓空中平台 (All 4 Pillars Merge + 7/F Link-Bridge!)
// ===========================================================================
function buildCampus7F() {
  const g = createVoidGrid("#");
  stampRoom(g, 2, 2, 30, 35, ":", [{ c1: 30, r1: 17, c2: 30, r2: 19 }]);
  fillRect(g, 13, 15, 19, 20, "#");
  stampDiagonalEscalator(g, 13, 21, 19, 16);

  stampRoom(g, 3, 3, 14, 14, "A", [{ c1: 8, r1: 14, c2: 11, r2: 14 }, { c1: 14, r1: 8, c2: 14, r2: 11 }]);
  stampRoom(g, 17, 3, 29, 14, "B", [{ c1: 17, r1: 8, c2: 17, r2: 11 }, { c1: 22, r1: 14, c2: 26, r2: 14 }]);
  stampRoom(g, 21, 18, 29, 34, "C", [{ c1: 21, r1: 23, c2: 21, r2: 27 }, { c1: 24, r1: 18, c2: 27, r2: 18 }, { c1: 29, r1: 18, c2: 29, r2: 19 }]);
  stampRoom(g, 3, 22, 20, 34, "D", [{ c1: 9, r1: 22, c2: 13, r2: 22 }, { c1: 20, r1: 24, c2: 20, r2: 28 }]);

  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 17, c2: 36, r2: 19 }]);
  fillRect(g, 30, 17, 36, 19, "K");

  fillRect(g, 5, 10, 11, 13, "t");
  fillRect(g, 19, 10, 27, 13, "t");
  fillRect(g, 5, 24, 13, 28, "t");
  fillRect(g, 23, 21, 27, 26, "t");
  fillRect(g, 38, 13, 45, 22, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 9, hRows: 5, tower: "A", code: "A701–A707", title: "7/F Design Studios 設計室", style: "studio", gcpIcon: "firestore" },
    { col: 18, row: 4, wCols: 10, hRows: 5, tower: "B", code: "B708–B712", title: "Tabletop North 空中北翼", style: "studio", gcpIcon: "iam" },
    { col: 4, row: 29, wCols: 15, hRows: 4, tower: "D", code: "D721–D724", title: "LRC 學習資源中心 (Library)", style: "library", gcpIcon: "bigquery" },
    { col: 22, row: 28, wCols: 6, hRows: 5, tower: "C", code: "C714–C720", title: "7/F Studios", style: "studio", gcpIcon: "pubsub" },
    { col: 37, row: 4, wCols: 9, hRows: 8, tower: "L", code: "LW776–LW779", title: "Jewellery RP · Casting 珠寶", style: "workshop", gcpIcon: "firestore" },
    { col: 37, row: 24, wCols: 9, hRows: 7, tower: "L", code: "LW780–LW782", title: "Pro-Act Jewellery 珠寶中心", style: "workshop", gcpIcon: "iam" },
  ];

  const gates = [
    { col: 16, row: 20, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 14, targetRow: 19, label: "↙ 天梯 ESCALATOR · G/F" },
    { col: 11, row: 11, w: 2, h: 2, targetScene: "f6_a", targetCol: 16, targetRow: 18, label: "▼ LIFT A · 6A" },
    { col: 26, row: 11, w: 2, h: 2, targetScene: "f6_b", targetCol: 33, targetRow: 18, label: "▼ LIFT B · 6B" },
    { col: 26, row: 24, w: 2, h: 2, targetScene: "f6_c", targetCol: 24, targetRow: 10, label: "▼ LIFT C · 6C" },
    { col: 16, row: 26, w: 2, h: 2, targetScene: "f6_d", targetCol: 33, targetRow: 18, label: "▼ LIFT D · 6D" },
    { col: 40, row: 32, w: 4, h: 2, targetScene: "lw6m", targetCol: 24, targetRow: 18, label: "▼ IVE LIFT · LW6M" },
    { col: 15, row: 4, w: 2, h: 2, targetScene: "ridge", targetCol: 15, targetRow: 31, label: "▲ HKDI LIFT · 8/F 八樓" },
  ];

  return {
    id: "forest", pillarShaft: "ALL", name: "7/F Tabletop · 七樓空中平台", floorCode: "7/F",
    badgeName: "LRC Badge 資源徽章", accent: "#14b8a6", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI FLOATING TABLETOP · 七樓空中平台 (LRC)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 7/F JEWELLERY" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "7/F LINK BRIDGE\n七樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 16, row: 24 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 19, row: 24 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 14, row: 26, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Sea-view Learning Resources Centre (D724) inside Coldefy's Floating Tabletop!" },
      { id: "lm-lw779", col: 41, row: 18, svc: "firestore", label: "LW776–782 Jewellery · 珠寶工場", note: "IVE LWL 7/F across the 7/F Link-Bridge." },
    ],
    npc: {
      name: "MINER LEO", sprite: "./assets/firered/characters/rival.png", col: 12, row: 23,
      dialogue: "上到七樓空中平台 (7/F Tabletop) 四條柱終於連埋一齊！呢度有 D724 圖書館、七樓天橋去李惠利，亦可以搭各座升降機落 6A–6D！",
    },
  };
}

// ===========================================================================
// 8/F Floating Tabletop · 八樓空中平台 (B817 Server Room + 8/F Link-Bridge + LW896 MIT)
// ===========================================================================
function buildCampus8F() {
  const g = createVoidGrid("#");
  stampRoom(g, 2, 2, 30, 35, ":", [{ c1: 30, r1: 17, c2: 30, r2: 19 }]);
  fillRect(g, 8, 16, 13, 20, "#");
  fillRect(g, 21, 19, 24, 22, "#");

  stampRoom(g, 3, 3, 14, 14, "A", [{ c1: 14, r1: 8, c2: 14, r2: 11 }, { c1: 5, r1: 14, c2: 7, r2: 14 }]);
  stampRoom(g, 16, 3, 29, 16, "B", [{ c1: 16, r1: 8, c2: 16, r2: 11 }, { c1: 18, r1: 16, c2: 22, r2: 16 }]);
  stampRoom(g, 3, 22, 18, 34, "D", [{ c1: 5, r1: 22, c2: 7, r2: 22 }, { c1: 14, r1: 22, c2: 17, r2: 22 }, { c1: 18, r1: 27, c2: 18, r2: 30 }]);
  stampRoom(g, 20, 23, 29, 34, "C", [{ c1: 20, r1: 27, c2: 20, r2: 30 }, { c1: 24, r1: 23, c2: 27, r2: 23 }]);

  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 17, c2: 36, r2: 19 }]);
  fillRect(g, 30, 17, 36, 19, "K");

  fillRect(g, 5, 10, 12, 13, "t");
  fillRect(g, 18, 11, 26, 15, "t");
  fillRect(g, 5, 24, 13, 28, "t");
  fillRect(g, 22, 25, 27, 28, "t");
  fillRect(g, 38, 14, 45, 22, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 9, hRows: 5, tower: "A", code: "A801–A810", title: "Design Studios 設計室", style: "studio", gcpIcon: "gke" },
    { col: 17, row: 4, wCols: 11, hRows: 6, tower: "B", code: "B817 / B818", title: "Server Room 中央伺服器房", style: "server", gcpIcon: "run" },
    { col: 4, row: 29, wCols: 13, hRows: 4, tower: "D", code: "D823–D834", title: "D829 Fashion Archive", style: "gallery", gcpIcon: "secretmanager" },
    { col: 21, row: 29, wCols: 7, hRows: 4, tower: "C", code: "C819–C822", title: "HKDI Principal", style: "office", gcpIcon: "run" },
    { col: 37, row: 4, wCols: 9, hRows: 9, tower: "L", code: "LW883–895", title: "MIT Classrooms 教室", style: "lab", gcpIcon: "bigquery" },
    { col: 37, row: 24, wCols: 9, hRows: 7, tower: "L", code: "LW896–897", title: "MIT Dept HQ 資訊科技系", style: "server", gcpIcon: "gke" },
  ];

  const gates = [
    { col: 15, row: 32, w: 3, h: 2, targetScene: "forest", targetCol: 16, targetRow: 7, label: "▼ HKDI LIFT · 7/F 七樓平台" },
    { col: 15, row: 4, w: 2, h: 2, targetScene: "sanctuary", targetCol: 17, targetRow: 31, label: "▲ HKDI LIFT · 9/F 九樓天台" },
    { col: 40, row: 32, w: 4, h: 2, targetScene: "forest", targetCol: 41, targetRow: 18, label: "▼ IVE LIFT · 7/F 珠寶翼" },
  ];

  return {
    id: "ridge", pillarShaft: "ALL", name: "8/F Tabletop · 八樓空中平台", floorCode: "8/F",
    badgeName: "MIT Badge 科技徽章", accent: "#6366f1", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI FLOATING TABLETOP · 八樓 (B817 SERVER)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 8/F MIT HQ" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "8/F LINK BRIDGE\n八樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-ridge", name: "B817 Server Stop 伺服器補給站", col: 20, row: 17 },
    gcpLandmarks: [
      { id: "lm-b817", col: 22, row: 13, svc: "run", label: "B817 Server & B818 FM200", note: "HKDI Tower B: Central Server Room (B817) & FM 200 Room (B818)." },
      { id: "lm-mit-hq", col: 41, row: 22, svc: "gke", label: "LW896–897 MIT HQ · 資訊科技系", note: "IVE LWL 8/F MIT Dept Staff HQ across the 8/F Link-Bridge." },
      { id: "lm-d829", col: 10, row: 26, svc: "secretmanager", label: "D829 Fashion Archive · 檔案庫", note: "D829 Fashion Archive & C819 HKDI Principal." },
    ],
    npc: {
      name: "LEADER SORA", sprite: "./assets/firered/characters/leader.png", col: 15, row: 19,
      dialogue: "八樓空中平台 (8/F Tabletop)：西邊 HKDI 有 B817 中央伺服器房，過八樓天橋就係李惠利 LW896 MIT 系辦公室！",
    },
  };
}

// ===========================================================================
// 9/F Roof · 九樓天台球場 (HKDI 9/F Roof + 9/F Link-Bridge + IVE LW998 Tennis & BBQ)
// ===========================================================================
function buildCampus9F() {
  const g = createVoidGrid("#");
  stampRoom(g, 2, 2, 30, 35, ".", [{ c1: 30, r1: 18, c2: 30, r2: 20 }]);
  fillRect(g, 4, 4, 14, 13, "#");
  fillRect(g, 10, 16, 15, 20, "#");
  fillRect(g, 16, 3, 19, 34, ":");
  fillRect(g, 3, 21, 29, 23, ":");

  stampRoom(g, 18, 3, 29, 14, "B", [{ c1: 22, r1: 14, c2: 26, r2: 14 }]);
  stampRoom(g, 3, 25, 16, 34, "D", [{ c1: 8, r1: 25, c2: 12, r2: 25 }, { c1: 16, r1: 28, c2: 16, r2: 31 }]);
  stampRoom(g, 20, 25, 29, 34, "C", [{ c1: 23, r1: 25, c2: 26, r2: 25 }, { c1: 20, r1: 28, c2: 20, r2: 31 }]);

  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 18, c2: 36, r2: 20 }]);
  fillRect(g, 38, 5, 45, 20, "Q");
  fillRect(g, 30, 18, 36, 20, "K");

  fillRect(g, 20, 16, 28, 20, "t");
  fillRect(g, 4, 16, 8, 20, "t");
  fillRect(g, 38, 22, 45, 26, "t");

  const rooms = [
    { col: 19, row: 4, wCols: 9, hRows: 6, tower: "B", code: "B940", title: "Language Centre 語文中心", style: "office", gcpIcon: "monitoring" },
    { col: 4, row: 29, wCols: 11, hRows: 4, tower: "D", code: "D938", title: "FID 時裝及形象設計系", style: "office", gcpIcon: "vertexai" },
    { col: 21, row: 29, wCols: 7, hRows: 4, tower: "C", code: "C936", title: "PID 產品室內", style: "office", gcpIcon: "logging" },
    { col: 37, row: 28, wCols: 9, hRows: 6, tower: "L", code: "LW998–LW999", title: "BBQ 燒烤場 · Common Rm", style: "cafe", gcpIcon: "gemma" },
  ];

  const gates = [
    { col: 16, row: 32, w: 3, h: 2, targetScene: "ridge", targetCol: 15, targetRow: 7, label: "▼ HKDI LIFT · 8/F 八樓平台" },
    { col: 16, row: 4, w: 2, h: 2, targetScene: "floor_10f", targetCol: 21, targetRow: 21, label: "▲ HKDI LIFT · 10/F 十樓" },
  ];

  return {
    id: "sanctuary", pillarShaft: "ALL", name: "9/F Roof · 九樓天台球場", floorCode: "9/F",
    badgeName: "Summit Badge 巔峰徽章", accent: "#f43f5e", courtType: "tennis",
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI 9/F ROOFTOP · 九樓天台 (B940 · C936 · D938)" },
      { col: 36, wCols: 11, text: "IVE 9/F · LW998 網球場" },
    ],
    bridgeLabels: [{ col: 33, row: 19, text: "9/F LINK BRIDGE\n九樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 18, row: 22 },
    cloudStop: { id: "stop-sanctuary", name: "9/F Bridge Stop 天橋補給站", col: 33, row: 19 },
    gcpLandmarks: [
      { id: "lm-lw998", col: 41, row: 12, svc: "vertexai", label: "LW998 Tennis & BBQ · 天台網球場", note: "IVE LWL 9/F Rooftop Tennis Court & BBQ Area (LW998–999)." },
      { id: "lm-9f-depts", col: 24, row: 12, svc: "monitoring", label: "9/F Depts · LC / PID / FID", note: "9/F HKDI: B940, C936, D938." },
    ],
    npc: {
      name: "SUMMIT SAGE", sprite: "./assets/firered/characters/nurse.png", col: 20, row: 22,
      dialogue: "九樓天台 (9/F Roof)！過九樓天橋去東邊李惠利 LW998 網球場同燒烤場，或者搭升降機上十樓會議室！",
    },
  };
}

// ===========================================================================
// 10/F HKDI Top · 十樓會議及學系 (HKDI ONLY — IVE ends at 9/F!)
// ===========================================================================
function buildCampus10F() {
  const g = createVoidGrid("#");
  stampRoom(g, 6, 3, 38, 34, ".", []);
  fillRect(g, 8, 5, 19, 15, "#");
  fillRect(g, 20, 4, 23, 33, ":");
  fillRect(g, 7, 20, 37, 23, ":");

  stampRoom(g, 24, 4, 37, 16, "B", [{ c1: 28, r1: 16, c2: 32, r2: 16 }]);
  stampRoom(g, 7, 24, 20, 33, "D", [{ c1: 12, r1: 24, c2: 16, r2: 24 }, { c1: 20, r1: 27, c2: 20, r2: 30 }]);
  stampRoom(g, 24, 24, 37, 33, "C", [{ c1: 28, r1: 24, c2: 32, r2: 24 }, { c1: 24, r1: 27, c2: 24, r2: 30 }]);

  fillRect(g, 25, 17, 35, 19, "t");
  fillRect(g, 9, 17, 18, 19, "t");

  const rooms = [
    { col: 25, row: 5, wCols: 11, hRows: 7, tower: "B", code: "B1041", title: "DFS 設計基礎學系辦公室", style: "office", gcpIcon: "monitoring" },
    { col: 8, row: 27, wCols: 11, hRows: 5, tower: "D", code: "D1039", title: "HKDI Conference Room 會議室", style: "auditorium", gcpIcon: "vertexai" },
    { col: 25, row: 27, wCols: 11, hRows: 5, tower: "C", code: "C1038", title: "CDM 傳意設計及數碼媒體系", style: "office", gcpIcon: "logging" },
  ];

  const gates = [
    { col: 20, row: 31, w: 3, h: 2, targetScene: "sanctuary", targetCol: 18, targetRow: 22, label: "▼ HKDI LIFT · 9/F 九樓天台" },
  ];

  return {
    id: "floor_10f", apiScene: "sanctuary", pillarShaft: "HKDI", name: "10/F HKDI · 十樓會議室", floorCode: "10/F",
    badgeName: "Conference Badge 會議徽章", accent: "#ec4899", courtType: null,
    buildingHeaders: [{ col: 6, wCols: 33, text: "HKDI 10/F · 十樓頂層 (B1041 DFS · C1038 CDM · D1039 CONF. — IVE ENDS 9/F)" }],
    bridgeLabels: [{ col: 21.5, row: 21, text: "10/F TOP DECK\nHKDI 頂層" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 21, row: 21 },
    cloudStop: { id: "stop-10f", name: "D1039 Conf. Stop 會議補給站", col: 18, row: 21 },
    gcpLandmarks: [
      { id: "lm-d1039", col: 13, row: 26, svc: "vertexai", label: "D1039 HKDI Conference Room", note: "10/F Tower D: HKDI Conference Room (D1039)." },
      { id: "lm-b1041", col: 30, row: 14, svc: "monitoring", label: "B1041 DFS & C1038 CDM", note: "10/F HKDI: DFS (B1041) & CDM (C1038)." },
    ],
    npc: {
      name: "HKDI DEAN", sprite: "./assets/firered/characters/prof.png", col: 23, row: 21,
      dialogue: "十樓頂層 (HKDI 10/F) — D1039 會議室、B1041 DFS 同 C1038 CDM！搭升降機落返 9/F 天台。",
    },
  };
}

export const SCENES = {
  cloudstarter: buildCampusGF(),
  route1: buildCampus1F(),
  f2_a: build2A(), f2_b: build2B(), floor_2f: build2CLW2(), f2_d: build2D(),
  f3_a: build3A(), f3_b: build3B(), f3_c: build3C(), f3_d: build3D(), harbor: buildLW3(),
  f4_a: build4A(), f4_b: build4B(), f4_c: build4C(), f4_d: build4D(), lw4: buildLW4(),
  f5_a: build5A(), f5_b: build5B(), f5_c: build5C(), f5_d: build5D(), lw5: buildLW5(),
  f6_a: build6A(), f6_b: build6B(), f6_c: build6C(), f6_d: build6D(), lw6: buildLW6(),
  lw6m: buildLW6M(),
  forest: buildCampus7F(),
  ridge: buildCampus8F(),
  sanctuary: buildCampus9F(),
  floor_10f: buildCampus10F(),
};

export const SCENE_ORDER = Object.keys(SCENES);

export const BADGE_SCENE_ORDER = [
  "cloudstarter",
  "route1",
  "harbor",
  "forest",
  "ridge",
  "sanctuary",
];

// True HKDI "Table" Cross-Section Lift Matrix (10/F -> G/F):
// 2/F–6/F are 4 independent square HKDI pillars (A/B/C/D) + IVE wing (ONLY 2C connects to LW2!)
export const CAMPUS_LIFT_ROWS = [
  { floor: "10/F", span: "hkdi", sceneId: "floor_10f", label: "10/F HKDI · D1039 會議室 · DFS · CDM", bridge: false },
  { floor: "9/F", span: "full", sceneId: "sanctuary", label: "9/F Roof · 九樓天台 (LW998 網球場 · 9/F 天橋)", bridge: true },
  { floor: "8/F", span: "full", sceneId: "ridge", label: "8/F Tabletop · 八樓空中平台 (B817 伺服器房 · LW896 MIT · 8/F 天橋)", bridge: true },
  { floor: "7/F", span: "full", sceneId: "forest", label: "7/F Tabletop · 七樓空中平台 (D724 LRC · 天梯 · 7/F 天橋)", bridge: true },
  { floor: "6M/F", span: "ive_only", sceneId: "lw6m", label: "6M/F IVE LWL · 鐘錶技術 · EMT" },
  { floor: "6/F", span: "towers", cells: { A: "f6_a", B: "f6_b", C: "f6_c", D: "f6_d", LW: "lw6" } },
  { floor: "5/F", span: "towers", cells: { A: "f5_a", B: "f5_b", C: "f5_c", D: "f5_d", LW: "lw5" } },
  { floor: "4/F", span: "towers", cells: { A: "f4_a", B: "f4_b", C: "f4_c", D: "f4_d", LW: "lw4" } },
  { floor: "3/F", span: "towers", cells: { A: "f3_a", B: "f3_b", C: "f3_c", D: "f3_d", LW: "harbor" } },
  { floor: "2/F", span: "towers", cells: { A: "f2_a", B: "f2_b", C: "floor_2f", D: "f2_d", LW: "floor_2f" } },
  { floor: "1/F", span: "full", sceneId: "route1", label: "1/F Podium · 一樓平台 (泳池 · 籃球場 · Apple · 1/F 天橋)", bridge: true },
  { floor: "G/F", span: "full", sceneId: "cloudstarter", label: "G/F Plaza · 地下廣場 (綜藝館 · 展館 · Food+ · 無天橋)", bridge: false },
];

// True Vertical Lift Shaft Rules:
// Inside an independent pillar (A, B, C, D, or LW), lifts ONLY travel vertically within THAT pillar
// plus connected hub floors (G/F, 1/F, 7/F, 8/F, 9/F, and 10/F for HKDI). You CANNOT jump horizontally from A to B!
export function canLiftReachScene(fromSceneId, toSceneId) {
  if (fromSceneId === toSceneId) return true;
  const from = SCENES[fromSceneId];
  const to = SCENES[toSceneId];
  if (!from || !to) return false;
  const fShaft = from.pillarShaft || "ALL";
  const tShaft = to.pillarShaft || "ALL";

  if (fShaft === "ALL") return true;
  if (fShaft === "HKDI") {
    return tShaft !== "LW";
  }
  if (fShaft === "C+LW") {
    return tShaft === "ALL" || tShaft === "HKDI" || tShaft === "C" || tShaft === "LW" || tShaft === "C+LW";
  }
  if (fShaft === "LW") {
    return tShaft === "ALL" || tShaft === "LW" || tShaft === "C+LW";
  }
  // Independent HKDI pillar: A, B, C, or D
  if (tShaft === "ALL" || tShaft === "HKDI" || tShaft === fShaft) return true;
  if (fShaft === "C" && tShaft === "C+LW") return true;
  return false;
}

export function getLiftShaftNotice(sceneId) {
  const sc = SCENES[sceneId];
  if (!sc) return "";
  const shaft = sc.pillarShaft || "ALL";
  if (shaft === "ALL") {
    return "🏢 連通樓層（G/F、1/F、7/F–9/F）— 可步行前往任何一座升降機（A / B / C / D / 李惠利）垂直上落。";
  }
  if (shaft === "HKDI") {
    return "🏛 HKDI 10/F 頂層 — 可搭 HKDI A/B/C/D 升降機落返各層（李惠利只到 9/F，需先落 9/F 或 7–8/F 過天橋）。";
  }
  if (shaft === "C+LW") {
    return "🌉 2C ↔ LW2 二樓天橋層 — 只可搭 C 座或李惠利升降機垂直上落！要去 A/B/D 座，請先落 G/F、1/F 或上 7/F、8/F。";
  }
  if (shaft === "LW") {
    return `🔒 你而家喺李惠利翼（${sc.floorCode}）— 只可搭李惠利升降機垂直上落！要去 HKDI A/B/C/D 柱，請先落 G/F、1/F、2/F 或上 7/F–9/F 過天橋。`;
  }
  return `🔒 你而家喺 ${shaft} 座獨立柱（${sc.floorCode}）— 只可搭 ${shaft} 座升降機垂直上落，唔可以直接跳去其他柱！請先落 G/F、1/F，或上 7/F、8/F 平台轉𨋢。`;
}
