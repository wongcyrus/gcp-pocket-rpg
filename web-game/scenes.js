// HKDI & IVE (Lee Wai Lee) Campus — True 1-Floor-Per-Map Bilingual (EN/TC) World
// Every scene represents ONE real physical floor (zero horizontal floor-mixing, zero gates in air):
//   - Connected 2-Building Floors (HKDI West cols 2..30 + 5-tile gap cols 31..35 + IVE East cols 36..47):
//       G/F (Open Courtyard, NO bridge), 1/F (Link-Bridge), 2/F (Link-Bridge),
//       7/F (Floating Tabletop + Link-Bridge + LRC), 8/F (Floating Tabletop + Link-Bridge + Server/MIT),
//       9/F (Rooftop + Link-Bridge + LW998 Tennis & BBQ), 10/F (HKDI Roof Pavilions only)
//   - 21 Independent Single-Floor Tower Maps (3/F–6/F & 6M/F — NO horizontal bridges):
//       3A, 3B, 3C, 3D, LW3 | 4A, 4B, 4C, 4D, LW4 | 5A, 5B, 5C, 5D, LW5 | 6A, 6B, 6C, 6D, LW6 | LW6M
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
// 1. G/F Plaza · 地下廣場 (PDF p.4 Top-Left — Open Courtyard, NO Bridge)
// ===========================================================================
function buildCampusGF() {
  const g = createVoidGrid(".");
  fillRect(g, 0, 0, 49, 0, "#");
  fillRect(g, 0, 37, 49, 37, "#");
  fillRect(g, 0, 0, 0, 37, "#");
  fillRect(g, 49, 0, 49, 37, "#");

  // HKDI Design Boulevard inside West Building (cols 2..30)
  fillRect(g, 2, 16, 30, 21, ":");
  fillRect(g, 16, 3, 19, 34, ":");
  // Open-air Ground Courtyard Plaza between the 2 buildings (cols 31..35)
  fillRect(g, 31, 1, 35, 36, ".");

  stampRoom(g, 3, 3, 15, 15, "A", [
    { c1: 9, r1: 15, c2: 12, r2: 15 },
    { c1: 15, r1: 8, c2: 15, r2: 11 },
  ]);
  stampRoom(g, 20, 3, 30, 15, "B", [
    { c1: 23, r1: 15, c2: 26, r2: 15 },
    { c1: 20, r1: 8, c2: 20, r2: 11 },
    { c1: 30, r1: 10, c2: 30, r2: 13 },
  ]);
  stampRoom(g, 3, 22, 17, 35, "D", [
    { c1: 9, r1: 22, c2: 13, r2: 22 },
    { c1: 17, r1: 26, c2: 17, r2: 29 },
  ]);
  stampRoom(g, 20, 22, 30, 35, "C", [
    { c1: 23, r1: 22, c2: 26, r2: 22 },
    { c1: 20, r1: 26, c2: 20, r2: 29 },
    { c1: 30, r1: 26, c2: 30, r2: 29 },
  ]);
  stampRoom(g, 36, 3, 47, 35, "L", [
    { c1: 36, r1: 10, c2: 36, r2: 13 },
    { c1: 36, r1: 17, c2: 36, r2: 20 },
    { c1: 36, r1: 26, c2: 36, r2: 29 },
  ]);

  // Ground-level entrance from King Ling Rd / MTR Exit A2 (no bridge on G/F)
  fillRect(g, 1, 17, 5, 20, ".");
  stampDiagonalEscalator(g, 6, 21, 16, 16);

  // Landscaped podium lawns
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

  // All Lift & Escalator portals sit strictly INSIDE floor corridors/lobbies!
  const gates = [
    { col: 16, row: 4, w: 4, h: 2, targetScene: "route1", targetCol: 18, targetRow: 19, label: "▲ HKDI LIFT · 1/F 一樓平台" },
    { col: 13, row: 16, w: 3, h: 2, targetScene: "forest", targetCol: 16, targetRow: 24, label: "↗ 天梯 SKY ESCALATOR · 7/F" },
    { col: 40, row: 32, w: 4, h: 2, targetScene: "route1", targetCol: 41, targetRow: 19, label: "▲ IVE LIFT · 1/F 李惠利" },
  ];

  return {
    id: "cloudstarter",
    name: "G/F Plaza · 地下廣場",
    floorCode: "G/F",
    badgeName: "Campus Badge 校園徽章",
    accent: "#38bdf8",
    courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI BUILDING · 香港知專設計學院 (G/F)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · G/F" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "OPEN PLAZA\n無天橋 · 地面廣場" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-cloudstarter", name: "Food+ / Plaza Stop 廣場補給站", col: 33, row: 19 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 3, row: 19, svc: "gcp-cloud", label: "MTR Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 entrance along King Ling Rd leading straight into HKDI & IVE (LWL)." },
      { id: "lm-gallery", col: 14, row: 25, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery & d-mart (D001–D002): Public contemporary design exhibition space." },
      { id: "lm-escalator", col: 11, row: 19, svc: "workflows", label: "Sky Escalator · 60m 天梯", note: "Iconic 51–60m diagonal Sky Escalator shooting straight from G/F Plaza into 7/F Tabletop!" },
      { id: "lm-lw007", col: 41, row: 19, svc: "iam", label: "LW007 Food+ & Secretariat", note: "IVE (Lee Wai Lee) Building (East): Lecture Theatres (LW001–003), Secretariat (LW004), First Aid (LW005), Food+ (LW007)." },
    ],
    npc: {
      name: "PROF. CLOUD",
      sprite: "./assets/firered/characters/prof.png",
      col: 20,
      row: 18,
      dialogue:
        "Welcome to HKDI & IVE (LWL) G/F Plaza! Use the Campus Lift (升降機) button at the top or walk into any Lift Lobby / Sky Escalator (天梯) to visit every single floor!",
    },
  };
}

// ===========================================================================
// 2. 1/F Podium · 一樓平台 (PDF p.4 Top-Middle — 1/F Link-Bridge!)
//    Strict wall enclosure around podium perimeter (ZERO corridors poking into # air!)
// ===========================================================================
function buildCampus1F() {
  const g = createVoidGrid("#");

  // Enclosed HKDI 1/F Podium footprint (cols 2..30, rows 2..35)
  stampRoom(g, 2, 2, 30, 35, ":", [{ c1: 30, r1: 17, c2: 30, r2: 19 }]);

  stampRoom(g, 3, 3, 15, 15, "A", [
    { c1: 9, r1: 15, c2: 12, r2: 15 },
    { c1: 15, r1: 9, c2: 15, r2: 12 },
  ]);
  stampRoom(g, 20, 3, 30, 15, "B", [
    { c1: 23, r1: 15, c2: 26, r2: 15 },
    { c1: 20, r1: 9, c2: 20, r2: 12 },
  ]);
  stampRoom(g, 3, 21, 17, 34, "D", [
    { c1: 9, r1: 21, c2: 13, r2: 21 },
    { c1: 17, r1: 25, c2: 17, r2: 28 },
  ]);
  fillRect(g, 5, 27, 15, 32, "W"); // D114 Swimming Pool

  stampRoom(g, 20, 21, 30, 34, "C", [
    { c1: 23, r1: 21, c2: 26, r2: 21 },
    { c1: 20, r1: 25, c2: 20, r2: 28 },
  ]);
  fillRect(g, 22, 27, 29, 32, "Q"); // C112 Basketball Court

  // EAST BUILDING: IVE (LWL) 1/F (cols 36..47, rows 2..35)
  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 17, c2: 36, r2: 19 }]);

  // ONE verified 1/F Link-Bridge (cols 30..36)
  fillRect(g, 30, 17, 36, 19, "K");
  stampDiagonalEscalator(g, 6, 20, 16, 16);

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

  // Every gate sits strictly inside enclosed interior corridors/rooms (never in # air!)
  const gates = [
    { col: 16, row: 32, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 18, targetRow: 19, label: "▼ LIFT · G/F 地下廣場" },
    { col: 16, row: 4, w: 3, h: 2, targetScene: "floor_2f", targetCol: 18, targetRow: 19, label: "▲ LIFT · 2/F 二樓平台" },
    { col: 12, row: 16, w: 3, h: 2, targetScene: "forest", targetCol: 16, targetRow: 24, label: "↗ 天梯 ESCALATOR · 7/F" },
    { col: 40, row: 31, w: 4, h: 2, targetScene: "floor_2f", targetCol: 41, targetRow: 19, label: "▲ IVE LIFT · 2/F 李惠利" },
  ];

  return {
    id: "route1",
    name: "1/F Podium · 一樓平台",
    floorCode: "1/F",
    badgeName: "Podium Badge 平台徽章",
    accent: "#22c55e",
    courtType: "basketball",
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI BUILDING · 一樓平台 (1/F PODIUM)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 1/F" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "1/F LINK BRIDGE\n一樓連接天橋" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-route1", name: "A111 SAO Stop 學生事務補給站", col: 15, row: 19 },
    gcpLandmarks: [
      { id: "lm-sao", col: 9, row: 13, svc: "compute", label: "A112 Apple Shop · 蘋果中心", note: "A111 Student Affairs Office, A111c Student Union & A112 Apple Shop." },
      { id: "lm-pool", col: 10, row: 25, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Indoor Swimming Pool & D112–113 QA/Accessories Labs." },
      { id: "lm-bball", col: 25, row: 29, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C112 Basketball Court, C111 Metal Workshop & C110 Lockers." },
      { id: "lm-lw113", col: 41, row: 18, svc: "scheduler", label: "LW113 Career Dev · 1/F 天橋", note: "Cross the 1/F Link-Bridge into IVE (LWL): Foundation Design (LW110–112) & Career Dev Centre (LW113)." },
    ],
    npc: {
      name: "RANGER MEI",
      sprite: "./assets/firered/characters/scout.png",
      col: 20,
      row: 18,
      dialogue:
        "1/F Podium (一樓平台): Cross the 1/F Link-Bridge east into IVE (LWL), ride the Sky Escalator up to 7/F, or open the Campus Lift to visit any tower leg (3A–6D, LW3–LW6M)!",
    },
  };
}

// ===========================================================================
// 3. 2/F Podium · 二樓平台 (PDF p.4 Bottom-Middle — 2/F Link-Bridge!)
//    Audio/Music (A216–220), VFX/Screening (B217–218), Wood (C213), Knitwear (D215),
//    and IVE (LWL) Ceramic/Kiln/Optical Shop (LW214–221) connected by 2/F Link-Bridge!
// ===========================================================================
function buildCampus2F() {
  const g = createVoidGrid("#");

  stampRoom(g, 2, 2, 30, 35, ":", [{ c1: 30, r1: 17, c2: 30, r2: 19 }]);

  stampRoom(g, 3, 3, 15, 15, "A", [
    { c1: 9, r1: 15, c2: 12, r2: 15 },
    { c1: 15, r1: 9, c2: 15, r2: 12 },
  ]);
  stampRoom(g, 20, 3, 30, 15, "B", [
    { c1: 23, r1: 15, c2: 26, r2: 15 },
    { c1: 20, r1: 9, c2: 20, r2: 12 },
  ]);
  stampRoom(g, 3, 21, 17, 34, "D", [
    { c1: 9, r1: 21, c2: 13, r2: 21 },
    { c1: 17, r1: 25, c2: 17, r2: 28 },
  ]);
  stampRoom(g, 20, 21, 30, 34, "C", [
    { c1: 23, r1: 21, c2: 26, r2: 21 },
    { c1: 20, r1: 25, c2: 20, r2: 28 },
  ]);

  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 17, c2: 36, r2: 19 }]);
  fillRect(g, 30, 17, 36, 19, "K");

  fillRect(g, 5, 11, 12, 14, "t");
  fillRect(g, 22, 11, 28, 14, "t");
  fillRect(g, 5, 24, 13, 28, "t");
  fillRect(g, 22, 24, 28, 28, "t");
  fillRect(g, 38, 13, 45, 22, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 10, hRows: 6, tower: "A", code: "A216–A220", title: "Surround Sound · Music 音樂室", style: "lab", gcpIcon: "pubsub" },
    { col: 21, row: 4, wCols: 8, hRows: 6, tower: "B", code: "B217–B218", title: "Digital VFX · Screening", style: "studio", gcpIcon: "run" },
    { col: 4, row: 29, wCols: 12, hRows: 4, tower: "D", code: "D215", title: "Knitwear Workshop 針織工場", style: "workshop", gcpIcon: "storage" },
    { col: 21, row: 29, wCols: 8, hRows: 4, tower: "C", code: "C213", title: "Wood Workshop 木工工場", style: "workshop", gcpIcon: "artifactregistry" },
    { col: 37, row: 4, wCols: 9, hRows: 8, tower: "L", code: "LW214–LW221", title: "Optical · Ceramic 陶藝窯爐", style: "workshop", gcpIcon: "scheduler" },
  ];

  // Real tower-specific vertical lifts into 3A, 3B, 3C, 3D & LW3 — strictly inside each tower!
  const gates = [
    { col: 16, row: 32, w: 3, h: 2, targetScene: "route1", targetCol: 18, targetRow: 19, label: "▼ LIFT · 1/F 一樓平台" },
    { col: 12, row: 12, w: 2, h: 2, targetScene: "f3_a", targetCol: 24, targetRow: 28, label: "▲ LIFT A · 3A" },
    { col: 27, row: 12, w: 2, h: 2, targetScene: "f3_b", targetCol: 24, targetRow: 28, label: "▲ LIFT B · 3B" },
    { col: 27, row: 24, w: 2, h: 2, targetScene: "f3_c", targetCol: 24, targetRow: 28, label: "▲ LIFT C · 3C" },
    { col: 14, row: 24, w: 2, h: 2, targetScene: "f3_d", targetCol: 24, targetRow: 28, label: "▲ LIFT D · 3D" },
    { col: 40, row: 31, w: 4, h: 2, targetScene: "harbor", targetCol: 24, targetRow: 28, label: "▲ IVE LIFT · LW3 三樓" },
  ];

  return {
    id: "floor_2f",
    apiScene: "route1",
    name: "2/F Podium · 二樓平台",
    floorCode: "2/F",
    badgeName: "Studio Badge 設計徽章",
    accent: "#10b981",
    courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI BUILDING · 二樓 (AUDIO, VFX & WORKSHOPS)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 2/F" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "2/F LINK BRIDGE\n二樓連接天橋" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-2f", name: "2/F Bridge Stop 二樓補給站", col: 33, row: 19 },
    gcpLandmarks: [
      { id: "lm-a216", col: 8, row: 13, svc: "pubsub", label: "A216–220 Audio & Music · 音樂室", note: "2/F Tower A: Surround Sound (A216), Multi-track Recording (A217), Audio Equipment (A219), Music Practice 1 (A220)." },
      { id: "lm-b217", col: 24, row: 13, svc: "run", label: "B217–218 VFX & Screening", note: "2/F Tower B: Digital Visual Effects Studio (B217) & Multimedia Screening Room (B218)." },
      { id: "lm-lw216", col: 41, row: 18, svc: "scheduler", label: "LW214 Optical & LW216 Ceramic", note: "Cross the 2/F Link-Bridge into IVE (LWL): Model Optical Shop (LW214), Ceramic Workshop (LW216), Kiln Room (LW216a)." },
    ],
    npc: {
      name: "AUDIO MENTOR",
      sprite: "./assets/firered/characters/scout.png",
      col: 18,
      row: 17,
      dialogue:
        "2/F is the last lower link-bridge floor! Above 2/F, Towers A, B, C, D and IVE (LWL) split into 5 completely separate vertical shafts (3A–6D & LW3–LW6M)!",
    },
  };
}

// ===========================================================================
// Reusable Builder for ONE Single Physical Floor inside an Independent Tower Leg
// (3A–6D, LW3–LW6M): ONE real floor per map, walls strictly enclosing all tiles,
// vertical-only UP/DOWN Lift gates strictly inside the interior Lift Lobby!
// ===========================================================================
function buildSingleTowerFloor({
  id,
  apiScene,
  towerCode,
  floorLabel,
  name,
  accent,
  headerText,
  upScene,
  upLabel,
  upCol = 24,
  upRow = 28,
  downScene,
  downLabel,
  downCol = 24,
  downRow = 8,
  rooms,
  landmarks,
  npcName,
  npcSprite,
  npcDialogue,
}) {
  const g = createVoidGrid("#");
  const isIve = towerCode === "L";
  const c1 = isIve ? 8 : 12;
  const c2 = isIve ? 41 : 37;
  const r1 = 4;
  const r2 = 33;

  // Fully enclosed single-floor footprint surrounded by Coldefy diagrid sky (#) — ZERO air exits!
  stampRoom(g, c1, r1, c2, r2, towerCode, []);

  // Central Lift Lobby & corridor strictly INSIDE the building walls
  fillRect(g, 23, r1 + 1, 26, r2 - 1, ":");
  fillRect(g, c1 + 1, 17, c2 - 1, 20, ":");

  // Study/lab encounter zones strictly inside the floor
  fillRect(g, c1 + 2, 12, 21, 16, "t");
  fillRect(g, 28, 12, c2 - 2, 16, "t");
  fillRect(g, c1 + 2, 21, 21, 25, "t");
  fillRect(g, 28, 21, c2 - 2, 25, "t");

  // Both Lift gates sit strictly INSIDE the interior Lift Lobby (rows 6..7 and 30..31) — NEVER in # air!
  const gates = [];
  if (upScene) {
    gates.push({ col: 23, row: 6, w: 4, h: 2, targetScene: upScene, targetCol: upCol, targetRow: upRow, label: upLabel });
  }
  if (downScene) {
    gates.push({ col: 23, row: 30, w: 4, h: 2, targetScene: downScene, targetCol: downCol, targetRow: downRow, label: downLabel });
  }

  return {
    id,
    apiScene,
    name,
    floorCode: floorLabel,
    badgeName: `${floorLabel} Badge`,
    accent,
    courtType: null,
    buildingHeaders: [{ col: c1, wCols: c2 - c1 + 1, text: headerText }],
    bridgeLabels: [{ col: 24.5, row: 18.5, text: `${floorLabel} LIFT LOBBY\n獨立樓層 (無橫向天橋)` }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 24, row: 19 },
    cloudStop: { id: `stop-${id}`, name: `${floorLabel} Lift Stop 補給站`, col: 21, row: 19 },
    gcpLandmarks: landmarks,
    npc: {
      name: npcName,
      sprite: npcSprite,
      col: 27,
      row: 19,
      dialogue: npcDialogue,
    },
  };
}

// --- 3/F: 5 Independent Maps (3A, 3B, 3C, 3D, LW3) ---
function build3A() {
  return buildSingleTowerFloor({
    id: "f3_a", apiScene: "route1", towerCode: "A", floorLabel: "3A",
    name: "3/F Tower A · A座三樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 3/F (A321–A329 AUDIO & INTERACTIVE MEDIA)",
    upScene: "f4_a", upLabel: "▲ LIFT A · 4A (四樓)",
    downScene: "floor_2f", downLabel: "▼ LIFT A · 2/F 二樓", downCol: 10, downRow: 13,
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A321–A324", title: "Audio Edit · Dubbing 混音", style: "lab", gcpIcon: "pubsub" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A325–A327", title: "Interactive Media Lab 互動媒體", style: "lab", gcpIcon: "compute" },
      { col: 13, row: 26, wCols: 9, hRows: 6, tower: "A", code: "A328–A329", title: "Mastering · Music 2 母帶室", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [
      { id: "lm-3a-1", col: 17, row: 14, svc: "pubsub", label: "A321–324 Audio & Dubbing", note: "3/F Tower A: Digital Audio Editing (A321), Dubbing & Foley (A323), HDTV Audio Control (A324)." },
      { id: "lm-3a-2", col: 32, row: 14, svc: "compute", label: "A327 Interactive Media Lab", note: "3/F Tower A: Interactive Media Lab (A327), Keyboard Practice (A325), Vocal Booth (A326), Mastering (A329)." },
    ],
    npcName: "AUDIO MENTOR", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "3/F Tower A (A座三樓) is its own isolated tower floor — ride Lift A up to 4A or down to 2/F!",
  });
}

function build3B() {
  return buildSingleTowerFloor({
    id: "f3_b", apiScene: "harbor", towerCode: "B", floorLabel: "3B",
    name: "3/F Tower B · B座三樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 3/F (B319 ENTERTAINMENT & B320 WEB LAB)",
    upScene: "f4_b", upLabel: "▲ LIFT B · 4B (四樓)",
    downScene: "floor_2f", downLabel: "▼ LIFT B · 2/F 二樓", downCol: 25, downRow: 13,
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B319", title: "Digital Entertainment 數碼娛樂", style: "lab", gcpIcon: "vpc" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B320", title: "Multimedia Web Lab 網頁室", style: "lab", gcpIcon: "nat" },
    ],
    landmarks: [
      { id: "lm-3b-1", col: 32, row: 14, svc: "vpc", label: "B320 Multimedia Web Lab", note: "3/F Tower B: Digital Entertainment Studio (B319) & Multimedia Web Lab (B320)." },
    ],
    npcName: "WEB ARCHITECT", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "3/F Tower B (B座三樓 — B319/B320)! No bridge to other towers here — use Lift B to reach 4B or 2/F.",
  });
}

function build3C() {
  return buildSingleTowerFloor({
    id: "f3_c", apiScene: "forest", towerCode: "C", floorLabel: "3C",
    name: "3/F Tower C · C座三樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 3/F (C316 RAPID PROTOTYPING & C317 PLASTIC)",
    upScene: "f4_c", upLabel: "▲ LIFT C · 4C (四樓)",
    downScene: "floor_2f", downLabel: "▼ LIFT C · 2/F 二樓", downCol: 25, downRow: 25,
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C316", title: "Rapid Prototyping 快速原型", style: "workshop", gcpIcon: "artifactregistry" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C317", title: "Plastic Workshop 塑膠工場", style: "workshop", gcpIcon: "iam" },
    ],
    landmarks: [
      { id: "lm-3c-1", col: 17, row: 14, svc: "artifactregistry", label: "C316 Rapid Prototyping", note: "3/F Tower C: Rapid Prototyping Workshop (C316) & Plastic Workshop (C317)." },
    ],
    npcName: "MAKER CHEN", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "3/F Tower C (C座三樓 — C316/C317)! Use Lift C to move vertically to 4C or 2/F.",
  });
}

function build3D() {
  return buildSingleTowerFloor({
    id: "f3_d", apiScene: "ridge", towerCode: "D", floorLabel: "3D",
    name: "3/F Tower D · D座三樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 3/F (D317 PATTERN & D318 FASHION TECH 1)",
    upScene: "f4_d", upLabel: "▲ LIFT D · 4D (四樓)",
    downScene: "floor_2f", downLabel: "▼ LIFT D · 2/F 二樓", downCol: 12, downRow: 25,
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D317", title: "Pattern Workshop 紙樣工場", style: "studio", gcpIcon: "secretmanager" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D318", title: "Fashion Tech 1 時裝科技 1", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [
      { id: "lm-3d-1", col: 32, row: 14, svc: "secretmanager", label: "D317–318 Fashion Tech 1", note: "3/F Tower D: Pattern Workshop (D317) & Fashion Technology Workshop 1 (D318)." },
    ],
    npcName: "STYLIST LIN", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "3/F Tower D (D座三樓 — D317/D318)! Take Lift D up to 4D or down to 2/F.",
  });
}

function buildLW3() {
  return buildSingleTowerFloor({
    id: "harbor", apiScene: "harbor", towerCode: "L", floorLabel: "LW3",
    name: "3/F IVE LWL · 李惠利三樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 3/F (LW322–332 COMPUTER LABS, LW333 MIT, LW334 LC)",
    upScene: "lw4", upLabel: "▲ IVE LIFT · LW4 四樓",
    downScene: "floor_2f", downLabel: "▼ IVE LIFT · 2/F 二樓", downCol: 41, downRow: 19,
    rooms: [
      { col: 9, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW322–LW326", title: "Computer Labs 西翼電腦室", style: "lab", gcpIcon: "storage" },
      { col: 28, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW329–LW332", title: "Computer Labs 東翼電腦室", style: "lab", gcpIcon: "vpc" },
      { col: 9, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW333", title: "MIT Dept Office 資訊科技系", style: "office", gcpIcon: "nat" },
      { col: 28, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW334", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    landmarks: [
      { id: "lm-lw3-1", col: 15, row: 14, svc: "storage", label: "LW322–332 Computer Labs", note: "3/F IVE LWL: Computer Labs (LW322–326, LW329–332) — build Storage & VPC labs here!" },
      { id: "lm-lw3-2", col: 15, row: 23, svc: "vpc", label: "LW333 MIT & LW334 LC", note: "3/F IVE LWL: Dept of Multimedia & Internet Technology (MIT) Staff Office (LW333) & Language Centre (LW334)." },
    ],
    npcName: "ENGINEER KAI", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "Welcome to 3/F IVE (Lee Wai Lee) (LW322–334)! Take the IVE Lift up to LW4/LW5/LW6/LW6M or down to 2/F.",
  });
}

// --- 4/F: 5 Independent Maps (4A, 4B, 4C, 4D, LW4) ---
function build4A() {
  return buildSingleTowerFloor({
    id: "f4_a", apiScene: "route1", towerCode: "A", floorLabel: "4A",
    name: "4/F Tower A · A座四樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 4/F (A430–A433 COMPUTER LAB & STOP MOTION)",
    upScene: "f5_a", upLabel: "▲ LIFT A · 5A (五樓)",
    downScene: "f3_a", downLabel: "▼ LIFT A · 3A (三樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A430–A431", title: "Digital Audio & Music", style: "lab", gcpIcon: "pubsub" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A432–A433", title: "Stop Motion · Computer Lab", style: "lab", gcpIcon: "compute" },
    ],
    landmarks: [
      { id: "lm-4a-1", col: 32, row: 14, svc: "compute", label: "A433 Computer Lab · 電腦室", note: "4/F Tower A: Computer Lab (A433), Digital Audio (A430), Digital Music (A431), Stop Motion Studio (A432)." },
    ],
    npcName: "LAB TUTOR A", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "4/F Tower A (A430–A433)! Ride Lift A to 5A or 3A.",
  });
}

function build4B() {
  return buildSingleTowerFloor({
    id: "f4_b", apiScene: "harbor", towerCode: "B", floorLabel: "4B",
    name: "4/F Tower B · B座四樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 4/F (B421 MULTIMEDIA ADVERTISING STUDIO)",
    upScene: "f5_b", upLabel: "▲ LIFT B · 5B (五樓)",
    downScene: "f3_b", downLabel: "▼ LIFT B · 3B (三樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B421 West", title: "Multimedia Advertising 廣告室", style: "studio", gcpIcon: "vpc" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B421 East", title: "Production Suite 製作室", style: "lab", gcpIcon: "nat" },
    ],
    landmarks: [
      { id: "lm-4b-1", col: 17, row: 14, svc: "vpc", label: "B421 Multimedia Advertising", note: "4/F Tower B: Multimedia Advertising Studio (B421)." },
    ],
    npcName: "AD DIRECTOR", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "4/F Tower B (B421 Multimedia Advertising)! Take Lift B to 5B or 3B.",
  });
}

function build4C() {
  return buildSingleTowerFloor({
    id: "f4_c", apiScene: "forest", towerCode: "C", floorLabel: "4C",
    name: "4/F Tower C · C座四樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 4/F (C418 SPRAY WORKSHOP)",
    upScene: "f5_c", upLabel: "▲ LIFT C · 5C (五樓)",
    downScene: "f3_c", downLabel: "▼ LIFT C · 3C (三樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C418", title: "Spray Workshop 噴漆工場", style: "workshop", gcpIcon: "artifactregistry" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C418 Booth", title: "Finishing Bay 塗裝區", style: "workshop", gcpIcon: "iam" },
    ],
    landmarks: [
      { id: "lm-4c-1", col: 17, row: 14, svc: "artifactregistry", label: "C418 Spray Workshop", note: "4/F Tower C: Spray Workshop (C418)." },
    ],
    npcName: "WORKSHOP TECH", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "4/F Tower C (C418 Spray Workshop)! Take Lift C to 5C or 3C.",
  });
}

function build4D() {
  return buildSingleTowerFloor({
    id: "f4_d", apiScene: "ridge", towerCode: "D", floorLabel: "4D",
    name: "4/F Tower D · D座四樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 4/F (D419 FASHION PROJECT & D420 FASHION TECH 2)",
    upScene: "f5_d", upLabel: "▲ LIFT D · 5D (五樓)",
    downScene: "f3_d", downLabel: "▼ LIFT D · 3D (三樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D419", title: "Fashion Project 時裝專題室", style: "studio", gcpIcon: "secretmanager" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D420", title: "Fashion Tech 2 時裝科技 2", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [
      { id: "lm-4d-1", col: 32, row: 14, svc: "run", label: "D419–420 Fashion Tech 2", note: "4/F Tower D: Fashion Project Studio (D419) & Fashion Technology Workshop 2 (D420)." },
    ],
    npcName: "DESIGN MENTOR", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "4/F Tower D (D419–D420)! Take Lift D to 5D or 3D.",
  });
}

function buildLW4() {
  return buildSingleTowerFloor({
    id: "lw4", apiScene: "harbor", towerCode: "L", floorLabel: "LW4",
    name: "4/F IVE LWL · 李惠利四樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 4/F (LW435–442 APPLIED MECH, MARKETING & BA DEPT)",
    upScene: "lw5", upLabel: "▲ IVE LIFT · LW5 五樓",
    downScene: "harbor", downLabel: "▼ IVE LIFT · LW3 三樓",
    rooms: [
      { col: 9, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW435–LW437", title: "Applied Mech · Precision Control", style: "workshop", gcpIcon: "compute" },
      { col: 28, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW438–LW440", title: "Marketing · Sales Mart · Creative", style: "studio", gcpIcon: "storage" },
      { col: 9, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW441–LW442", title: "BA Dept Office 工商管理系", style: "office", gcpIcon: "vpc" },
    ],
    landmarks: [
      { id: "lm-lw4-1", col: 15, row: 14, svc: "compute", label: "LW436–437 Applied Mechanics", note: "4/F IVE LWL: Applied Mechanics Lab (LW436), Precision Control & Instrumental Lab (LW437), Model Office (LW435)." },
      { id: "lm-lw4-2", col: 15, row: 23, svc: "vpc", label: "LW441–442 BA Dept · 工商管理", note: "4/F IVE LWL: Dept of Business Administration (LW441–442, Head LW441a), Marketing (LW438), Sales Mart (LW439)." },
    ],
    npcName: "BA LECTURER", npcSprite: "./assets/firered/characters/prof.png",
    npcDialogue: "4/F IVE (Lee Wai Lee) — Applied Mechanics & Business Administration! Take the IVE Lift to LW5 or LW3.",
  });
}

// --- 5/F: 5 Independent Maps (5A, 5B, 5C, 5D, LW5) ---
function build5A() {
  return buildSingleTowerFloor({
    id: "f5_a", apiScene: "route1", towerCode: "A", floorLabel: "5A",
    name: "5/F Tower A · A座五樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 5/F (A535–A536 DESIGN STUDIOS)",
    upScene: "f6_a", upLabel: "▲ LIFT A · 6A (六樓)",
    downScene: "f4_a", downLabel: "▼ LIFT A · 4A (四樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A535", title: "Design Studio 設計室 A535", style: "studio", gcpIcon: "pubsub" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A536", title: "Design Studio 設計室 A536", style: "studio", gcpIcon: "compute" },
    ],
    landmarks: [{ id: "lm-5a-1", col: 17, row: 14, svc: "pubsub", label: "A535–A536 Studios", note: "5/F Tower A: A535 & A536 Studios (PDF p.1 5/F floorplan)." }],
    npcName: "STUDIO TUTOR A", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "5/F Tower A (A535–A536)! Take Lift A up to 6A or down to 4A.",
  });
}

function build5B() {
  return buildSingleTowerFloor({
    id: "f5_b", apiScene: "harbor", towerCode: "B", floorLabel: "5B",
    name: "5/F Tower B · B座五樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 5/F (B523, B525 CLASSROOMS)",
    upScene: "f6_b", upLabel: "▲ LIFT B · 6B (六樓)",
    downScene: "f4_b", downLabel: "▼ LIFT B · 4B (四樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B523", title: "Studio / Classroom B523", style: "studio", gcpIcon: "vpc" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B525", title: "Studio / Classroom B525", style: "studio", gcpIcon: "nat" },
    ],
    landmarks: [{ id: "lm-5b-1", col: 17, row: 14, svc: "vpc", label: "B523 & B525", note: "5/F Tower B: B523 & B525 (PDF p.1 5/F floorplan)." }],
    npcName: "STUDIO TUTOR B", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "5/F Tower B (B523, B525)! Take Lift B up to 6B or down to 4B.",
  });
}

function build5C() {
  return buildSingleTowerFloor({
    id: "f5_c", apiScene: "forest", towerCode: "C", floorLabel: "5C",
    name: "5/F Tower C · C座五樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 5/F (C520, C522 DESIGN STUDIOS)",
    upScene: "f6_c", upLabel: "▲ LIFT C · 6C (六樓)",
    downScene: "f4_c", downLabel: "▼ LIFT C · 4C (四樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C520", title: "Design Studio C520", style: "studio", gcpIcon: "bigquery" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C522", title: "Design Studio C522", style: "studio", gcpIcon: "firestore" },
    ],
    landmarks: [{ id: "lm-5c-1", col: 17, row: 14, svc: "bigquery", label: "C520 & C522", note: "5/F Tower C: C520 & C522 Studios (PDF p.1 5/F floorplan)." }],
    npcName: "STUDIO TUTOR C", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "5/F Tower C (C520, C522)! Take Lift C up to 6C or down to 4C.",
  });
}

function build5D() {
  return buildSingleTowerFloor({
    id: "f5_d", apiScene: "ridge", towerCode: "D", floorLabel: "5D",
    name: "5/F Tower D · D座五樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 5/F (D521, D523 DESIGN STUDIOS)",
    upScene: "f6_d", upLabel: "▲ LIFT D · 6D (六樓)",
    downScene: "f4_d", downLabel: "▼ LIFT D · 4D (四樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D521", title: "Design Studio D521", style: "studio", gcpIcon: "secretmanager" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D523", title: "Design Studio D523", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-5d-1", col: 17, row: 14, svc: "secretmanager", label: "D521 & D523", note: "5/F Tower D: D521 & D523 Studios (PDF p.1 5/F floorplan)." }],
    npcName: "STUDIO TUTOR D", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "5/F Tower D (D521, D523)! Take Lift D up to 6D or down to 4D.",
  });
}

function buildLW5() {
  return buildSingleTowerFloor({
    id: "lw5", apiScene: "harbor", towerCode: "L", floorLabel: "LW5",
    name: "5/F IVE LWL · 李惠利五樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 5/F (LW543–553 CAE, MACHINE & PRINT MAKING)",
    upScene: "lw6", upLabel: "▲ IVE LIFT · LW6 六樓",
    downScene: "lw4", downLabel: "▼ IVE LIFT · LW4 四樓",
    rooms: [
      { col: 9, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW543–LW545", title: "Machine · CAE Workshop 機械工場", style: "workshop", gcpIcon: "artifactregistry" },
      { col: 28, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW547–LW551", title: "Classrooms 五樓教室", style: "lab", gcpIcon: "storage" },
      { col: 9, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW552", title: "Print Making Studio 版畫室", style: "studio", gcpIcon: "pubsub" },
      { col: 28, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW553", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    landmarks: [
      { id: "lm-lw5-1", col: 15, row: 14, svc: "artifactregistry", label: "LW543–545 CAE & Machine", note: "5/F IVE LWL: CAE Workshop (LW545), Machine Workshop (LW543–544), Print Making (LW552), LC Office (LW553)." },
    ],
    npcName: "CAE ENGINEER", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "5/F IVE (Lee Wai Lee) — CAE & Machine Workshops! Take the IVE Lift to LW6 or LW4.",
  });
}

// --- 6/F & 6M/F: 6 Independent Maps (6A, 6B, 6C, 6D, LW6, LW6M) ---
function build6A() {
  return buildSingleTowerFloor({
    id: "f6_a", apiScene: "route1", towerCode: "A", floorLabel: "6A",
    name: "6/F Tower A · A座六樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 6/F (A638–A641 DESIGN STUDIOS)",
    upScene: "forest", upLabel: "▲ LIFT A · 7/F TABLETOP 七樓", upCol: 9, upRow: 13,
    downScene: "f5_a", downLabel: "▼ LIFT A · 5A (五樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A638–A639", title: "Design Studios A638–639", style: "studio", gcpIcon: "pubsub" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "A", code: "A640–A641", title: "Design Studios A640–641", style: "studio", gcpIcon: "compute" },
    ],
    landmarks: [{ id: "lm-6a-1", col: 17, row: 14, svc: "compute", label: "A638–A641 Studios", note: "6/F Tower A: Top of Tower A leg right beneath the 7/F Floating Tabletop!" }],
    npcName: "STUDIO TUTOR A", npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue: "6/F Tower A (A638–A641) — one floor below the 7/F Floating Tabletop! Take Lift A up to 7/F LRC!",
  });
}

function build6B() {
  return buildSingleTowerFloor({
    id: "f6_b", apiScene: "harbor", towerCode: "B", floorLabel: "6B",
    name: "6/F Tower B · B座六樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 6/F (B626–B627 DESIGN STUDIOS)",
    upScene: "forest", upLabel: "▲ LIFT B · 7/F TABLETOP 七樓", upCol: 23, upRow: 13,
    downScene: "f5_b", downLabel: "▼ LIFT B · 5B (五樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B626", title: "Design Studio B626", style: "studio", gcpIcon: "vpc" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "B", code: "B627", title: "Design Studio B627", style: "studio", gcpIcon: "nat" },
    ],
    landmarks: [{ id: "lm-6b-1", col: 17, row: 14, svc: "vpc", label: "B626–B627 Studios", note: "6/F Tower B: Top of Tower B leg right below 7/F Tabletop." }],
    npcName: "STUDIO TUTOR B", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "6/F Tower B (B626–B627)! Ride Lift B up to 7/F Tabletop or down to 5B.",
  });
}

function build6C() {
  return buildSingleTowerFloor({
    id: "f6_c", apiScene: "forest", towerCode: "C", floorLabel: "6C",
    name: "6/F Tower C · C座六樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 6/F (C623 DESIGN STUDIO)",
    upScene: "forest", upLabel: "▲ LIFT C · 7/F TABLETOP 七樓", upCol: 25, upRow: 24,
    downScene: "f5_c", downLabel: "▼ LIFT C · 5C (五樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C623 West", title: "Design Studio C623", style: "studio", gcpIcon: "bigquery" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "C", code: "C623 East", title: "Project Space 專題空間", style: "studio", gcpIcon: "firestore" },
    ],
    landmarks: [{ id: "lm-6c-1", col: 17, row: 14, svc: "bigquery", label: "C623 Studio", note: "6/F Tower C: C623 Studio (PDF p.5 6/F floorplan)." }],
    npcName: "STUDIO TUTOR C", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "6/F Tower C (C623)! Ride Lift C up to 7/F Tabletop or down to 5C.",
  });
}

function build6D() {
  return buildSingleTowerFloor({
    id: "f6_d", apiScene: "ridge", towerCode: "D", floorLabel: "6D",
    name: "6/F Tower D · D座六樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 6/F (D624–D625 DESIGN STUDIOS)",
    upScene: "forest", upLabel: "▲ LIFT D · 7/F TABLETOP 七樓", upCol: 10, upRow: 26,
    downScene: "f5_d", downLabel: "▼ LIFT D · 5D (五樓)",
    rooms: [
      { col: 13, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D624", title: "Design Studio D624", style: "studio", gcpIcon: "secretmanager" },
      { col: 28, row: 5, wCols: 9, hRows: 6, tower: "D", code: "D625", title: "Design Studio D625", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [{ id: "lm-6d-1", col: 17, row: 14, svc: "run", label: "D624–D625 Studios", note: "6/F Tower D: Directly below D724 Learning Resources Centre on 7/F!" }],
    npcName: "STUDIO TUTOR D", npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue: "6/F Tower D (D624–D625) — right beneath 7/F LRC! Take Lift D up to 7/F Tabletop!",
  });
}

function buildLW6() {
  return buildSingleTowerFloor({
    id: "lw6", apiScene: "harbor", towerCode: "L", floorLabel: "LW6",
    name: "6/F IVE LWL · 李惠利六樓", accent: "#0ea5e9",
    headerText: "IVE (LEE WAI LEE) · 6/F (LW654–664 APPLIED OPTICS, CAD/CAM & LENS GLAZING)",
    upScene: "lw6m", upLabel: "▲ IVE LIFT · LW6M 六樓閣樓",
    downScene: "lw5", downLabel: "▼ IVE LIFT · LW5 五樓",
    rooms: [
      { col: 9, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW654–LW657", title: "CAD/CAM · Electro-Optics 光學", style: "lab", gcpIcon: "storage" },
      { col: 28, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW658–LW662", title: "Classrooms 六樓教室", style: "lab", gcpIcon: "vpc" },
      { col: 9, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW663", title: "Applied Optics Lab 應用光學", style: "workshop", gcpIcon: "nat" },
      { col: 28, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW664", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    landmarks: [
      { id: "lm-lw6-1", col: 15, row: 14, svc: "nat", label: "LW654–663 Applied Optics", note: "6/F IVE LWL: CAD/CAM (LW654), Electro-optics (LW655), Lens Glazing (LW656), Optical Fab (LW657), Applied Optics (LW663)." },
    ],
    npcName: "OPTICS EXPERT", npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue: "6/F IVE (Lee Wai Lee) — Hong Kong's only Ophthalmic & Applied Optics training wing! Take IVE Lift up to 6M/F Watch Tech!",
  });
}

function buildLW6M() {
  return buildSingleTowerFloor({
    id: "lw6m", apiScene: "forest", towerCode: "L", floorLabel: "LW6M",
    name: "6M/F IVE LWL · 李惠利六樓閣樓", accent: "#14b8a6",
    headerText: "IVE (LEE WAI LEE) · 6M/F (LW6M65–75 WATCH TECH, EMT & PRO-ACT JEWELLERY)",
    upScene: "forest", upLabel: "▲ IVE LIFT · 7/F 七樓平台", upCol: 41, upRow: 18,
    downScene: "lw6", downLabel: "▼ IVE LIFT · LW6 六樓",
    rooms: [
      { col: 9, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW6M65–66", title: "Watch Tech Workshop 鐘錶技術", style: "workshop", gcpIcon: "firestore" },
      { col: 28, row: 5, wCols: 13, hRows: 6, tower: "L", code: "LW6M67–73", title: "6M/F Classrooms 教室", style: "lab", gcpIcon: "bigquery" },
      { col: 9, row: 26, wCols: 13, hRows: 6, tower: "L", code: "LW6M74–75", title: "EMT Dept · Pro-Act Jewellery", style: "office", gcpIcon: "iam" },
    ],
    landmarks: [
      { id: "lm-lw6m-1", col: 15, row: 14, svc: "firestore", label: "LW6M66 Watch Technology", note: "6M/F IVE LWL: Watch Trades Prof. Dev. Centre (LW6M65), Watch Technology Workshop (LW6M66), EMT Office (LW6M74–75)." },
    ],
    npcName: "WATCHMASTER", npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue: "6M/F IVE (Lee Wai Lee) — Watch Technology & EMT! One stop below 7/F Tabletop & Jewellery!",
  });
}

// ===========================================================================
// 4. 7/F Tabletop · 七樓空中平台 (PDF p.5 Top-Middle — 7/F Link-Bridge!)
//    Strict wall enclosure around both buildings (ZERO gates in # air!)
// ===========================================================================
function buildCampus7F() {
  const g = createVoidGrid("#");

  // Enclosed HKDI 7/F Floating Tabletop (cols 2..30, rows 2..35)
  stampRoom(g, 2, 2, 30, 35, ":", [{ c1: 30, r1: 17, c2: 30, r2: 19 }]);
  fillRect(g, 13, 15, 19, 20, "#"); // Central sky-well
  stampDiagonalEscalator(g, 13, 21, 19, 16);

  stampRoom(g, 3, 3, 14, 14, "A", [
    { c1: 8, r1: 14, c2: 11, r2: 14 },
    { c1: 14, r1: 8, c2: 14, r2: 11 },
  ]);
  stampRoom(g, 17, 3, 29, 14, "B", [
    { c1: 17, r1: 8, c2: 17, r2: 11 },
    { c1: 22, r1: 14, c2: 26, r2: 14 },
  ]);
  stampRoom(g, 21, 18, 29, 34, "C", [
    { c1: 21, r1: 23, c2: 21, r2: 27 },
    { c1: 24, r1: 18, c2: 27, r2: 18 },
    { c1: 29, r1: 18, c2: 29, r2: 19 },
  ]);
  stampRoom(g, 3, 22, 20, 34, "D", [
    { c1: 9, r1: 22, c2: 13, r2: 22 },
    { c1: 20, r1: 24, c2: 20, r2: 28 },
  ]);

  // EAST BUILDING: IVE (LWL) 7/F Jewellery Wing (cols 36..47, rows 2..35)
  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 17, c2: 36, r2: 19 }]);
  fillRect(g, 30, 17, 36, 19, "K"); // 7/F Link-Bridge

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

  // All Lift & Escalator portals strictly INSIDE enclosed interior rooms/corridors!
  const gates = [
    { col: 16, row: 20, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 14, targetRow: 19, label: "↙ 天梯 ESCALATOR · G/F" },
    { col: 11, row: 11, w: 2, h: 2, targetScene: "f6_a", targetCol: 24, targetRow: 9, label: "▼ LIFT A · 6A" },
    { col: 26, row: 11, w: 2, h: 2, targetScene: "f6_b", targetCol: 24, targetRow: 9, label: "▼ LIFT B · 6B" },
    { col: 26, row: 24, w: 2, h: 2, targetScene: "f6_c", targetCol: 24, targetRow: 9, label: "▼ LIFT C · 6C" },
    { col: 16, row: 26, w: 2, h: 2, targetScene: "f6_d", targetCol: 24, targetRow: 9, label: "▼ LIFT D · 6D" },
    { col: 40, row: 32, w: 4, h: 2, targetScene: "lw6m", targetCol: 24, targetRow: 9, label: "▼ IVE LIFT · LW6M 六樓閣樓" },
    { col: 15, row: 4, w: 2, h: 2, targetScene: "ridge", targetCol: 15, targetRow: 31, label: "▲ HKDI LIFT · 8/F 八樓" },
  ];

  return {
    id: "forest",
    name: "7/F Tabletop · 七樓空中平台",
    floorCode: "7/F",
    badgeName: "LRC Badge 資源徽章",
    accent: "#14b8a6",
    courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI FLOATING TABLETOP · 七樓空中平台 (LRC)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 7/F JEWELLERY" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "7/F LINK BRIDGE\n七樓連接天橋" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 16, row: 24 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 19, row: 24 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 14, row: 26, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Sea-view Learning Resources Centre (D724) inside Coldefy's Floating Tabletop!" },
      { id: "lm-lw779", col: 41, row: 18, svc: "firestore", label: "LW776–782 Jewellery · 珠寶工場", note: "Cross the 7/F Link-Bridge east into IVE (LWL) Jewellery RP, Casting & Pro-Act Training Centre (LW776–782)." },
    ],
    npc: {
      name: "MINER LEO",
      sprite: "./assets/firered/characters/rival.png",
      col: 12,
      row: 23,
      dialogue:
        "7/F Floating Tabletop (七樓空中平台)! All 4 HKDI towers merge here — ride Lifts A/B/C/D down to 6A–6D, cross the 7/F Link-Bridge to IVE Jewellery, or go up to 8/F!",
    },
  };
}

// ===========================================================================
// 5. 8/F Tabletop · 八樓空中平台 (PDF p.5 Bottom-Middle — 8/F Link-Bridge!)
// ===========================================================================
function buildCampus8F() {
  const g = createVoidGrid("#");

  stampRoom(g, 2, 2, 30, 35, ":", [{ c1: 30, r1: 17, c2: 30, r2: 19 }]);
  fillRect(g, 8, 16, 13, 20, "#");
  fillRect(g, 21, 19, 24, 22, "#");

  stampRoom(g, 3, 3, 14, 14, "A", [
    { c1: 14, r1: 8, c2: 14, r2: 11 },
    { c1: 5, r1: 14, c2: 7, r2: 14 },
  ]);
  stampRoom(g, 16, 3, 29, 16, "B", [
    { c1: 16, r1: 8, c2: 16, r2: 11 },
    { c1: 18, r1: 16, c2: 22, r2: 16 },
  ]);
  stampRoom(g, 3, 22, 18, 34, "D", [
    { c1: 5, r1: 22, c2: 7, r2: 22 },
    { c1: 14, r1: 22, c2: 17, r2: 22 },
    { c1: 18, r1: 27, c2: 18, r2: 30 },
  ]);
  stampRoom(g, 20, 23, 29, 34, "C", [
    { c1: 20, r1: 27, c2: 20, r2: 30 },
    { c1: 24, r1: 23, c2: 27, r2: 23 },
  ]);

  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 17, c2: 36, r2: 19 }]);
  fillRect(g, 30, 17, 36, 19, "K"); // 8/F Link-Bridge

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

  // Strictly interior Lift gates (never in # air!)
  const gates = [
    { col: 15, row: 32, w: 3, h: 2, targetScene: "forest", targetCol: 16, targetRow: 7, label: "▼ HKDI LIFT · 7/F 七樓平台" },
    { col: 15, row: 4, w: 2, h: 2, targetScene: "sanctuary", targetCol: 17, targetRow: 31, label: "▲ HKDI LIFT · 9/F 九樓天台" },
    { col: 40, row: 32, w: 4, h: 2, targetScene: "forest", targetCol: 41, targetRow: 18, label: "▼ IVE LIFT · 7/F 珠寶翼" },
  ];

  return {
    id: "ridge",
    name: "8/F Tabletop · 八樓空中平台",
    floorCode: "8/F",
    badgeName: "MIT Badge 科技徽章",
    accent: "#6366f1",
    courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI FLOATING TABLETOP · 八樓 (B817 SERVER)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 8/F MIT HQ" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "8/F LINK BRIDGE\n八樓連接天橋" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-ridge", name: "B817 Server Stop 伺服器補給站", col: 20, row: 17 },
    gcpLandmarks: [
      { id: "lm-b817", col: 22, row: 13, svc: "run", label: "B817 Server & B818 FM200", note: "HKDI Tower B: Central Server Room (B817) & FM 200 Cylinder Room (B818)." },
      { id: "lm-mit-hq", col: 41, row: 22, svc: "gke", label: "LW896–897 MIT HQ · 資訊科技系", note: "Cross the 8/F Link-Bridge east into IVE (LWL) MIT Dept Staff HQ (LW896–897)." },
      { id: "lm-d829", col: 10, row: 26, svc: "secretmanager", label: "D829 Fashion Archive · 檔案庫", note: "D829 Fashion Archive, D830 Fashion Gallery & C819 HKDI Principal / PID Offices." },
    ],
    npc: {
      name: "LEADER SORA",
      sprite: "./assets/firered/characters/leader.png",
      col: 15,
      row: 19,
      dialogue:
        "8/F Floating Tabletop (八樓空中平台): B817 Server Room is in HKDI (West) and MIT Dept HQ (LW896) is across the 8/F Link-Bridge in IVE (East)!",
    },
  };
}

// ===========================================================================
// 6. 9/F Roof · 九樓天台球場 (PDF p.5 Top-Right — 9/F Link-Bridge!)
//    HKDI 9/F (B940 LC, C936 PID, D938 FID) + 9/F Link-Bridge to IVE 9/F (LW998 Tennis & BBQ, LW999)
// ===========================================================================
function buildCampus9F() {
  const g = createVoidGrid("#");

  stampRoom(g, 2, 2, 30, 35, ".", [{ c1: 30, r1: 18, c2: 30, r2: 20 }]);
  fillRect(g, 4, 4, 14, 13, "#"); // Rooftop skylight void
  fillRect(g, 10, 16, 15, 20, "#");
  fillRect(g, 16, 3, 19, 34, ":");
  fillRect(g, 3, 21, 29, 23, ":");

  stampRoom(g, 18, 3, 29, 14, "B", [{ c1: 22, r1: 14, c2: 26, r2: 14 }]);
  stampRoom(g, 3, 25, 16, 34, "D", [
    { c1: 8, r1: 25, c2: 12, r2: 25 },
    { c1: 16, r1: 28, c2: 16, r2: 31 },
  ]);
  stampRoom(g, 20, 25, 29, 34, "C", [
    { c1: 23, r1: 25, c2: 26, r2: 25 },
    { c1: 20, r1: 28, c2: 20, r2: 31 },
  ]);

  // EAST BUILDING: IVE (LWL) 9/F Rooftop — LW998 TENNIS COURT + BBQ + LW999
  stampRoom(g, 36, 2, 47, 35, "L", [{ c1: 36, r1: 18, c2: 36, r2: 20 }]);
  fillRect(g, 38, 5, 45, 20, "Q");
  fillRect(g, 30, 18, 36, 20, "K"); // 9/F Link-Bridge

  fillRect(g, 20, 16, 28, 20, "t");
  fillRect(g, 4, 16, 8, 20, "t");
  fillRect(g, 38, 22, 45, 26, "t");

  const rooms = [
    { col: 19, row: 4, wCols: 9, hRows: 6, tower: "B", code: "B940", title: "Language Centre 語文中心", style: "office", gcpIcon: "monitoring" },
    { col: 4, row: 29, wCols: 11, hRows: 4, tower: "D", code: "D938", title: "FID 時裝及形象設計系", style: "office", gcpIcon: "vertexai" },
    { col: 21, row: 29, wCols: 7, hRows: 4, tower: "C", code: "C936", title: "PID 產品室內", style: "office", gcpIcon: "logging" },
    { col: 37, row: 28, wCols: 9, hRows: 6, tower: "L", code: "LW998–LW999", title: "BBQ 燒烤場 · Common Rm", style: "cafe", gcpIcon: "gemma" },
  ];

  // Strictly interior Lift gates!
  const gates = [
    { col: 16, row: 32, w: 3, h: 2, targetScene: "ridge", targetCol: 15, targetRow: 7, label: "▼ HKDI LIFT · 8/F 八樓平台" },
    { col: 16, row: 4, w: 2, h: 2, targetScene: "floor_10f", targetCol: 18, targetRow: 19, label: "▲ HKDI LIFT · 10/F 十樓" },
  ];

  return {
    id: "sanctuary",
    name: "9/F Roof · 九樓天台球場",
    floorCode: "9/F",
    badgeName: "Summit Badge 巔峰徽章",
    accent: "#f43f5e",
    courtType: "tennis",
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI 9/F ROOFTOP · 九樓天台 (B940 · C936 · D938)" },
      { col: 36, wCols: 11, text: "IVE 9/F · LW998 網球場" },
    ],
    bridgeLabels: [{ col: 33, row: 19, text: "9/F LINK BRIDGE\n九樓連接天橋" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 18, row: 22 },
    cloudStop: { id: "stop-sanctuary", name: "9/F Bridge Stop 天橋補給站", col: 33, row: 19 },
    gcpLandmarks: [
      { id: "lm-lw998", col: 41, row: 12, svc: "vertexai", label: "LW998 Tennis & BBQ · 天台網球場", note: "IVE LWL 9/F Rooftop Tennis Court & BBQ Area (LW998–999) — Championship Boss Arena!" },
      { id: "lm-9f-depts", col: 24, row: 12, svc: "monitoring", label: "9/F Depts · LC / PID / FID", note: "9/F HKDI: Language Centre (B940), PID (C936), and FID (D938)." },
    ],
    npc: {
      name: "SUMMIT SAGE",
      sprite: "./assets/firered/characters/nurse.png",
      col: 20,
      row: 22,
      dialogue:
        "9/F Rooftop Summit! Cross the 9/F Link-Bridge east to the LW998 Tennis Court & BBQ Arena, or take HKDI Lift up to 10/F Conference Room!",
    },
  };
}

// ===========================================================================
// 7. 10/F HKDI Top · 十樓會議及學系 (PDF p.5 Bottom-Right — HKDI ONLY, IVE ends at 9/F!)
// ===========================================================================
function buildCampus10F() {
  const g = createVoidGrid("#");

  // HKDI 10/F Roof Pavilions ONLY (cols 6..38, rows 3..34 — IVE LWL ends at 9/F!)
  stampRoom(g, 6, 3, 38, 34, ".", []);
  fillRect(g, 8, 5, 19, 15, "#"); // Skylight terrace void
  fillRect(g, 20, 4, 23, 33, ":");
  fillRect(g, 7, 20, 37, 23, ":");

  stampRoom(g, 24, 4, 37, 16, "B", [{ c1: 28, r1: 16, c2: 32, r2: 16 }]);
  stampRoom(g, 7, 24, 20, 33, "D", [
    { c1: 12, r1: 24, c2: 16, r2: 24 },
    { c1: 20, r1: 27, c2: 20, r2: 30 },
  ]);
  stampRoom(g, 24, 24, 37, 33, "C", [
    { c1: 28, r1: 24, c2: 32, r2: 24 },
    { c1: 24, r1: 27, c2: 24, r2: 30 },
  ]);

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
    id: "floor_10f",
    apiScene: "sanctuary",
    name: "10/F HKDI · 十樓會議室",
    floorCode: "10/F",
    badgeName: "Conference Badge 會議徽章",
    accent: "#ec4899",
    courtType: null,
    buildingHeaders: [{ col: 6, wCols: 33, text: "HKDI 10/F · 十樓頂層 (B1041 DFS · C1038 CDM · D1039 CONF. — IVE ENDS AT 9/F)" }],
    bridgeLabels: [{ col: 21.5, row: 21, text: "10/F TOP DECK\nHKDI 頂層" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 21, row: 21 },
    cloudStop: { id: "stop-10f", name: "D1039 Conf. Stop 會議補給站", col: 18, row: 21 },
    gcpLandmarks: [
      { id: "lm-d1039", col: 13, row: 26, svc: "vertexai", label: "D1039 HKDI Conference Room", note: "10/F Tower D: HKDI Conference Room (D1039) & Meeting Rooms (D1039e–f)." },
      { id: "lm-b1041", col: 30, row: 14, svc: "monitoring", label: "B1041 DFS & C1038 CDM", note: "10/F HKDI: Dept of Design Foundation Studies (B1041) & Dept of Communication Design & Digital Media (C1038)." },
    ],
    npc: {
      name: "HKDI DEAN",
      sprite: "./assets/firered/characters/prof.png",
      col: 23,
      row: 21,
      dialogue:
        "Welcome to HKDI 10/F (D1039 Conference Room, B1041 DFS, C1038 CDM) — the highest floor on campus! Take the Lift down to 9/F for the IVE Tennis Court.",
    },
  };
}

export const SCENES = {
  cloudstarter: buildCampusGF(),
  route1: buildCampus1F(),
  floor_2f: buildCampus2F(),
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

// Structured Tower × Floor Campus Lift Matrix (Top Floor 10/F -> G/F)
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
  { floor: "2/F", span: "full", sceneId: "floor_2f", label: "2/F Podium · 二樓平台 (音樂 · VFX · 陶藝 · 2/F 天橋)", bridge: true },
  { floor: "1/F", span: "full", sceneId: "route1", label: "1/F Podium · 一樓平台 (泳池 · 籃球場 · Apple · 1/F 天橋)", bridge: true },
  { floor: "G/F", span: "full", sceneId: "cloudstarter", label: "G/F Plaza · 地下廣場 (綜藝館 · 展館 · Food+ · 無天橋)", bridge: false },
];
