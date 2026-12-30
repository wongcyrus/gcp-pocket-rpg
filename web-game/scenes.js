// HKDI & IVE (Lee Wai Lee) Campus — Authentic 2-Building Bilingual (EN/TC) Map
// Faithfully modeled after the two separate buildings on King Ling Road, Tiu Keng Leng:
//   - WEST BUILDING (cols 2..30): HKDI Building (香港知專設計學院) — 4 Towers (A Yellow, B Blue, C Green, D Peach)
//     + Coldefy's "Floating White Sheet" tabletop on 7–8/F + iconic 60m diagonal Sky Escalator (天梯)
//   - OPEN-AIR SEPARATION GAP (cols 31..35): Clear outdoor plaza (G/F) or open sky void (# on upper floors)
//   - EAST BUILDING (cols 36..47): IVE (Lee Wai Lee) Building (香港專業教育學院（李惠利）LW* wing)
//   - REAL LINK-BRIDGES (連接天橋, K): Only on verified floors (1/F, 2/F, 7/F, 8/F, 9/F);
//     ZERO bridges on 3–6/F (where HKDI's 4 table legs also stand completely separate in open air!).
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
// 1. G/F Plaza · 地下廣場 (PDF p.4 Top-Left)
//    Two separate buildings divided by the open-air ground courtyard (cols 31..35):
//    West: HKDI Building (Towers A/B/C/D + diagonal Sky Escalator + MTR A2 Footbridge)
//    East: IVE (Lee Wai Lee) Building (LW001–LW007 Lecture Theatres, Secretariat, Food+)
// ===========================================================================
function buildCampusGF() {
  const g = createVoidGrid(".");

  // Outer campus perimeter
  fillRect(g, 0, 0, 49, 0, "#");
  fillRect(g, 0, 37, 49, 37, "#");
  fillRect(g, 0, 0, 0, 37, "#");
  fillRect(g, 49, 0, 49, 37, "#");

  // HKDI Design Boulevard (設計大道) inside West Building (cols 2..30)
  fillRect(g, 1, 16, 30, 21, ":");
  fillRect(g, 16, 2, 19, 35, ":");

  // Open-air Ground Courtyard Plaza between the 2 buildings (cols 31..35 stays '.' outdoor paving!)
  fillRect(g, 31, 1, 35, 36, ".");

  // Tower A (Yellow, NW): A001-A008 + VTC Auditorium A004
  stampRoom(g, 3, 3, 15, 15, "A", [
    { c1: 9, r1: 15, c2: 12, r2: 15 },
    { c1: 15, r1: 8, c2: 15, r2: 11 },
  ]);

  // Tower B (Blue, NE of HKDI): B001-B005 + B002 Cafeteria
  stampRoom(g, 20, 3, 30, 15, "B", [
    { c1: 23, r1: 15, c2: 26, r2: 15 },
    { c1: 20, r1: 8, c2: 20, r2: 11 },
    { c1: 30, r1: 10, c2: 30, r2: 13 },
  ]);

  // Tower D (Peach, SW): D001 HKDI Gallery, D002 d-mart, D004-D006
  stampRoom(g, 3, 22, 17, 35, "D", [
    { c1: 9, r1: 22, c2: 13, r2: 22 },
    { c1: 17, r1: 26, c2: 17, r2: 29 },
  ]);

  // Tower C (Green, SE of HKDI): C001-C008 + C004 Multi-purpose Hall
  stampRoom(g, 20, 22, 30, 35, "C", [
    { c1: 23, r1: 22, c2: 26, r2: 22 },
    { c1: 20, r1: 26, c2: 20, r2: 29 },
    { c1: 30, r1: 26, c2: 30, r2: 29 },
  ]);

  // EAST BUILDING: IVE (Lee Wai Lee) Building (cols 36..47) — clearly separate!
  stampRoom(g, 36, 3, 47, 35, "L", [
    { c1: 36, r1: 10, c2: 36, r2: 13 },
    { c1: 36, r1: 17, c2: 36, r2: 20 },
    { c1: 36, r1: 26, c2: 36, r2: 29 },
  ]);

  // Ground-level entrance plaza from King Ling Rd / MTR Exit A2 (no bridge on G/F!)
  fillRect(g, 1, 17, 5, 20, ".");

  // Iconic diagonal Express Escalator (天梯: G/F Entrance A -> 1/F & 7/F)
  stampDiagonalEscalator(g, 6, 21, 16, 16);

  // Sloping landscaped podium lawns (encounter areas)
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
    { col: 16, row: 1, w: 4, h: 1, targetScene: "route1", targetCol: 18, targetRow: 34, label: "▲ 1/F PODIUM · 一樓平台" },
    { col: 13, row: 16, w: 3, h: 2, targetScene: "forest", targetCol: 19, targetRow: 24, label: "↗ 天梯 SKY ESCALATOR · 7/F" },
    { col: 46, row: 17, w: 2, h: 4, targetScene: "harbor", targetCol: 24, targetRow: 19, label: "► IVE LIFT · 3–6M/F 李惠利" },
  ];

  return {
    id: "cloudstarter",
    name: "G/F Plaza · 地下廣場",
    floorCode: "G/F",
    badgeName: "Campus Badge 校園徽章",
    accent: "#38bdf8",
    courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI BUILDING · 香港知專設計學院 (WEST)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 李惠利大樓" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "OPEN PLAZA\n兩棟中庭廣場" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 18, row: 19 },
    cloudStop: { id: "stop-cloudstarter", name: "Food+ / Plaza Stop 廣場補給站", col: 33, row: 19 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 3, row: 19, svc: "gcp-cloud", label: "MTR Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 Footbridge (調景嶺站 A2 出口天橋) leading directly into HKDI & IVE (LWL)." },
      { id: "lm-gallery", col: 14, row: 25, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery & d-mart (D001–D002): Public design exhibition gallery at Tower D." },
      { id: "lm-escalator", col: 11, row: 19, svc: "workflows", label: "Sky Escalator · 60m 天梯", note: "Coldefy's signature 51–60m outdoor diagonal Sky Escalator connecting G/F Plaza straight to 7/F Tabletop!" },
      { id: "lm-lw007", col: 41, row: 19, svc: "iam", label: "LW007 Food+ & Secretariat", note: "IVE (Lee Wai Lee) Building (East): Lecture Theatres (LW001–003), Secretariat (LW004), First Aid (LW005), and Food+ (LW007)." },
    ],
    npc: {
      name: "PROF. CLOUD",
      sprite: "./assets/firered/characters/prof.png",
      col: 20,
      row: 18,
      dialogue:
        "Welcome to HKDI & IVE (LWL) G/F Plaza! Notice the two separate buildings: HKDI (West) and IVE Lee Wai Lee (East), joined by link-bridges on 1/F, 2/F, 7/F, 8/F & 9/F!",
    },
  };
}

// ===========================================================================
// 2. 1/F Podium · 一樓平台 (PDF p.4 Top-Middle)
//    Two clearly separated buildings (cols 2..30 HKDI vs cols 36..47 IVE LWL)
//    separated by open air (#, cols 31..35) and joined by ONE authentic 1/F Link-Bridge (K)!
// ===========================================================================
function buildCampus1F2F() {
  const g = createVoidGrid("#");

  // West Building: HKDI 1/F Podium (cols 2..30)
  fillRect(g, 2, 16, 30, 20, ":");
  fillRect(g, 16, 2, 19, 35, ":");

  // Tower A (Yellow, NW): A111 SAO, A112 Apple Shop, A111c Student Union
  stampRoom(g, 3, 3, 15, 15, "A", [
    { c1: 9, r1: 15, c2: 12, r2: 15 },
    { c1: 15, r1: 9, c2: 15, r2: 12 },
  ]);

  // Tower B (Blue, NE of HKDI): B113-B116 Fitness Centre & Activity Room
  stampRoom(g, 20, 3, 30, 15, "B", [
    { c1: 23, r1: 15, c2: 26, r2: 15 },
    { c1: 20, r1: 9, c2: 20, r2: 12 },
  ]);

  // Tower D (Peach, SW): D112-D113 + D114 SWIMMING POOL!
  stampRoom(g, 3, 21, 17, 35, "D", [
    { c1: 9, r1: 21, c2: 13, r2: 21 },
    { c1: 17, r1: 25, c2: 17, r2: 28 },
  ]);
  fillRect(g, 5, 27, 15, 33, "W");

  // Tower C (Green, SE of HKDI): C110-C111 + C112 BASKETBALL COURT!
  stampRoom(g, 20, 21, 30, 35, "C", [
    { c1: 23, r1: 21, c2: 26, r2: 21 },
    { c1: 20, r1: 25, c2: 20, r2: 28 },
  ]);
  fillRect(g, 22, 27, 29, 33, "Q");

  // EAST BUILDING: IVE (LWL) 1–2/F (cols 36..47) — separated by 5-tile open-air gap cols 31..35!
  stampRoom(g, 36, 3, 47, 35, "L", [
    { c1: 36, r1: 17, c2: 36, r2: 19 },
  ]);

  // ONE authentic 1/F Link-Bridge (1/F 連接天橋) crossing the 5-tile gap between HKDI & IVE (LWL)!
  fillRect(g, 30, 17, 36, 19, "K");

  // Iconic diagonal Sky Escalator passing through 1/F podium
  stampDiagonalEscalator(g, 6, 20, 16, 16);

  // Encounter study/activity zones
  fillRect(g, 5, 10, 11, 14, "t");
  fillRect(g, 22, 10, 28, 14, "t");
  fillRect(g, 38, 12, 45, 16, "t");
  fillRect(g, 38, 22, 45, 28, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 10, hRows: 5, tower: "A", code: "A111–A112", title: "SAO · Apple Shop 蘋果中心", style: "lab", gcpIcon: "compute" },
    { col: 21, row: 4, wCols: 8, hRows: 5, tower: "B", code: "B113–B116", title: "Fitness 健身室", style: "gym", gcpIcon: "run" },
    { col: 4, row: 22, wCols: 12, hRows: 4, tower: "D", code: "D112–D114", title: "Swimming Pool 游泳池", style: "pool_deck", gcpIcon: "pubsub" },
    { col: 21, row: 22, wCols: 8, hRows: 4, tower: "C", code: "C110–C112", title: "Basketball 籃球場", style: "court", gcpIcon: "run" },
    { col: 37, row: 4, wCols: 9, hRows: 7, tower: "L", code: "LW110–221", title: "Career · Ceramic 陶藝", style: "studio", gcpIcon: "scheduler" },
  ];

  const gates = [
    { col: 16, row: 36, w: 4, h: 1, targetScene: "cloudstarter", targetCol: 18, targetRow: 3, label: "▼ G/F PLAZA · 地下廣場" },
    { col: 5, row: 3, w: 3, h: 1, targetScene: "tower_a", targetCol: 24, targetRow: 31, label: "▲ LIFT A · 3–6/F A座" },
    { col: 25, row: 3, w: 3, h: 1, targetScene: "tower_b", targetCol: 24, targetRow: 31, label: "▲ LIFT B · 3–6/F B座" },
    { col: 25, row: 34, w: 3, h: 1, targetScene: "tower_c", targetCol: 24, targetRow: 31, label: "▲ LIFT C · 3–6/F C座" },
    { col: 4, row: 25, w: 2, h: 2, targetScene: "tower_d", targetCol: 24, targetRow: 31, label: "▲ LIFT D · 3–6/F D座" },
    { col: 40, row: 3, w: 4, h: 1, targetScene: "harbor", targetCol: 24, targetRow: 31, label: "▲ IVE LIFT · 3–6M/F 李惠利" },
    { col: 12, row: 16, w: 3, h: 2, targetScene: "forest", targetCol: 19, targetRow: 24, label: "↗ 天梯 ESCALATOR · 7/F" },
  ];

  return {
    id: "route1",
    name: "1/F Podium · 一樓平台",
    floorCode: "1/F",
    badgeName: "Podium Badge 平台徽章",
    accent: "#22c55e",
    courtType: "basketball",
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI BUILDING · 香港知專設計學院 (1/F PODIUM)" },
      { col: 36, wCols: 11, text: "IVE (LWL) · 1–2/F" },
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
      { id: "lm-pool", col: 10, row: 25, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Indoor Swimming Pool & D215 Knitwear Workshop — smooth async flow like Pub/Sub topics!" },
      { id: "lm-bball", col: 25, row: 30, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C112 Basketball Court, C111 Metal & C213 Wood Workshop." },
      { id: "lm-lw113", col: 41, row: 18, svc: "scheduler", label: "LW113 Career & 1/F Bridge", note: "Cross the 1/F Link-Bridge into IVE (LWL): Foundation Design (LW110–112), Career Dev Centre (LW113) & 2/F Ceramic/Optical." },
    ],
    npc: {
      name: "RANGER MEI",
      sprite: "./assets/firered/characters/scout.png",
      col: 20,
      row: 18,
      dialogue:
        "1/F Podium (一樓平台): Cross the 1/F Link-Bridge (天橋) east into IVE (LWL) for the lift to 3–4/F, or ride the Sky Escalator up to 7/F Tabletop!",
    },
  };
}

// ===========================================================================
// Reusable Builder for HKDI's 4 Independent Table-Leg Towers (3–6/F):
//   tower_a (3–6/F Tower A), tower_b (3–6/F Tower B),
//   tower_c (3–6/F Tower C), tower_d (3–6/F Tower D)
// Each tower leg is its OWN standalone map surrounded by open diagrid sky (#),
// connected ONLY vertically via its Tower Lift to 1/F Podium & 7/F Tabletop!
// ===========================================================================
function buildTowerLegScene({
  id,
  apiScene,
  towerCode,
  name,
  badgeName,
  accent,
  headerText,
  lift1FCol,
  lift1FRow,
  lift7FCol,
  lift7FRow,
  rooms,
  cloudStopName,
  landmarks,
  npcName,
  npcSprite,
  npcDialogue,
}) {
  const g = createVoidGrid("#");

  // Centered standalone HKDI Tower floorplate (cols 10..39, rows 3..34) surrounded by Coldefy diagrid sky (#)
  stampRoom(g, 10, 3, 39, 34, towerCode, [
    { c1: 23, r1: 3, c2: 26, r2: 3 },
    { c1: 23, r1: 34, c2: 26, r2: 34 },
  ]);

  // Central Tower Lift Lobby & Cross-Corridor connecting 3/F, 4/F, 5/F, 6/F quadrants
  fillRect(g, 23, 4, 26, 33, ":");
  fillRect(g, 11, 17, 38, 20, ":");

  // 4 study/lab encounter zones (one per floor quadrant 3/F, 4/F, 5/F, 6/F)
  fillRect(g, 12, 12, 21, 16, "t");
  fillRect(g, 28, 12, 37, 16, "t");
  fillRect(g, 12, 21, 21, 25, "t");
  fillRect(g, 28, 21, 37, 25, "t");

  const gates = [
    { col: 23, row: 3, w: 4, h: 1, targetScene: "forest", targetCol: lift7FCol, targetRow: lift7FRow, label: `▲ LIFT ${towerCode} · 7/F TABLETOP 七樓` },
    { col: 23, row: 34, w: 4, h: 1, targetScene: "route1", targetCol: lift1FCol, targetRow: lift1FRow, label: `▼ LIFT ${towerCode} · 1/F PODIUM 一樓` },
  ];

  return {
    id,
    apiScene,
    name,
    floorCode: `3–6/F ${towerCode}`,
    badgeName,
    accent,
    courtType: null,
    buildingHeaders: [{ col: 10, wCols: 30, text: headerText }],
    bridgeLabels: [{ col: 24.5, row: 18.5, text: `TOWER ${towerCode} LIFT LOBBY\n獨立塔樓升降機 (無橫向天橋)` }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 24, row: 19 },
    cloudStop: { id: `stop-${id}`, name: cloudStopName, col: 21, row: 19 },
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

// 3A. 3–6/F Tower A · A座塔樓 (Yellow: Audio, Interactive Media A327, Computer Lab A433, A535–641)
function buildTowerA() {
  return buildTowerLegScene({
    id: "tower_a",
    apiScene: "route1",
    towerCode: "A",
    name: "3–6/F Tower A · A座塔樓",
    badgeName: "Tower A Badge A座徽章",
    accent: "#eab308",
    headerText: "HKDI TOWER A (3–6/F) · A座獨立塔樓 (AUDIO & MEDIA)",
    lift1FCol: 8,
    lift1FRow: 13,
    lift7FCol: 8,
    lift7FRow: 13,
    cloudStopName: "A433 Computer Lab Stop 電腦室補給",
    rooms: [
      { col: 11, row: 4, wCols: 11, hRows: 7, tower: "A", code: "3/F · A321–329", title: "Audio · Interactive Media A327", style: "lab", gcpIcon: "pubsub" },
      { col: 28, row: 4, wCols: 10, hRows: 7, tower: "A", code: "4/F · A430–433", title: "Computer Lab A433 · Stop Motion", style: "lab", gcpIcon: "compute" },
      { col: 11, row: 26, wCols: 11, hRows: 7, tower: "A", code: "5/F · A535–536", title: "5/F Design Studios 設計室", style: "studio", gcpIcon: "storage" },
      { col: 28, row: 26, wCols: 10, hRows: 7, tower: "A", code: "6/F · A638–641", title: "6/F Design Studios 設計室", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [
      { id: "lm-a327", col: 16, row: 14, svc: "pubsub", label: "A321–329 Audio & Media · 音訊室", note: "3/F Tower A: Digital Audio Editing (A321), Dubbing/Foley (A323), Interactive Media Lab (A327), Mastering (A329)." },
      { id: "lm-a433", col: 33, row: 14, svc: "compute", label: "A433 Computer Lab · 電腦室", note: "4/F Tower A: Computer Lab (A433), Digital Audio/Music Studios (A430–431), Stop Motion (A432)." },
      { id: "lm-a535", col: 16, row: 23, svc: "storage", label: "A535–641 Upper Studios · 設計室", note: "5–6/F Tower A: Standalone studio tower leg — take Lift A up to 7/F Tabletop or down to 1/F Podium to reach other towers!" },
    ],
    npcName: "AUDIO MENTOR",
    npcSprite: "./assets/firered/characters/scout.png",
    npcDialogue:
      "You're inside HKDI Tower A (3–6/F · A座獨立塔樓)! Take Lift A up to 7/F Tabletop or down to 1/F Podium to switch towers.",
  });
}

// 3B. 3–6/F Tower B · B座塔樓 (Blue: Multimedia Web Lab B320, B319, B421, B523–627)
function buildTowerB() {
  return buildTowerLegScene({
    id: "tower_b",
    apiScene: "harbor",
    towerCode: "B",
    name: "3–6/F Tower B · B座塔樓",
    badgeName: "Tower B Badge B座徽章",
    accent: "#3b82f6",
    headerText: "HKDI TOWER B (3–6/F) · B座獨立塔樓 (WEB & MEDIA)",
    lift1FCol: 24,
    lift1FRow: 13,
    lift7FCol: 24,
    lift7FRow: 13,
    cloudStopName: "B320 Web Lab Stop 網頁室補給",
    rooms: [
      { col: 11, row: 4, wCols: 11, hRows: 7, tower: "B", code: "3/F · B319–320", title: "Multimedia Web Lab 網頁實驗室", style: "lab", gcpIcon: "vpc" },
      { col: 28, row: 4, wCols: 10, hRows: 7, tower: "B", code: "4/F · B421", title: "Multimedia Advertising 廣告室", style: "studio", gcpIcon: "nat" },
      { col: 11, row: 26, wCols: 11, hRows: 7, tower: "B", code: "5/F · B523, B525", title: "5/F Classrooms 教室", style: "studio", gcpIcon: "storage" },
      { col: 28, row: 26, wCols: 10, hRows: 7, tower: "B", code: "6/F · B626–627", title: "6/F Studios 設計室", style: "studio", gcpIcon: "run" },
    ],
    landmarks: [
      { id: "lm-b320", col: 16, row: 14, svc: "vpc", label: "B320 Web Lab · 多媒體網頁室", note: "3/F Tower B: Digital Entertainment Studio (B319) & Multimedia Web Lab (B320) — VPC networking & routing!" },
      { id: "lm-b421", col: 33, row: 14, svc: "nat", label: "B421 Advertising · 廣告製作", note: "4/F Tower B: Multimedia Advertising Studio (B421) and 5–6/F classrooms (B523–627)." },
    ],
    npcName: "WEB ARCHITECT",
    npcSprite: "./assets/firered/characters/hiker.png",
    npcDialogue:
      "Welcome to HKDI Tower B (3–6/F · B座獨立塔樓)! B320 Multimedia Web Lab is right here — use Lift B to reach 1/F Podium or 7/F Tabletop.",
  });
}

// 3C. 3–6/F Tower C · C座塔樓 (Green: Rapid Prototyping C316, Plastic C317, Spray C418, C520–623)
function buildTowerC() {
  return buildTowerLegScene({
    id: "tower_c",
    apiScene: "forest",
    towerCode: "C",
    name: "3–6/F Tower C · C座塔樓",
    badgeName: "Tower C Badge C座徽章",
    accent: "#16a34a",
    headerText: "HKDI TOWER C (3–6/F) · C座獨立塔樓 (PROTOTYPING)",
    lift1FCol: 24,
    lift1FRow: 24,
    lift7FCol: 24,
    lift7FRow: 24,
    cloudStopName: "C316 Rapid Proto Stop 原型補給",
    rooms: [
      { col: 11, row: 4, wCols: 11, hRows: 7, tower: "C", code: "3/F · C316–317", title: "Rapid Prototyping · Plastic", style: "workshop", gcpIcon: "artifactregistry" },
      { col: 28, row: 4, wCols: 10, hRows: 7, tower: "C", code: "4/F · C418", title: "Spray Workshop 噴漆工場", style: "workshop", gcpIcon: "iam" },
      { col: 11, row: 26, wCols: 11, hRows: 7, tower: "C", code: "5/F · C520, C522", title: "5/F Product Studios 產品室", style: "studio", gcpIcon: "bigquery" },
      { col: 28, row: 26, wCols: 10, hRows: 7, tower: "C", code: "6/F · C623", title: "6/F Design Studio 設計室", style: "studio", gcpIcon: "firestore" },
    ],
    landmarks: [
      { id: "lm-c316", col: 16, row: 14, svc: "artifactregistry", label: "C316 Rapid Proto · 快速原型", note: "3/F Tower C: Rapid Prototyping Workshop (C316) & Plastic Workshop (C317) — build container & artifact pipelines!" },
      { id: "lm-c418", col: 33, row: 14, svc: "iam", label: "C418 Spray & C520–623", note: "4–6/F Tower C: Spray Workshop (C418) & Product/Interior Studios (C520–623)." },
    ],
    npcName: "MAKER CHEN",
    npcSprite: "./assets/firered/characters/rival.png",
    npcDialogue:
      "Inside HKDI Tower C (3–6/F · C座獨立塔樓)! Rapid Prototyping & Product Studios live here — take Lift C to reach 1/F or 7/F.",
  });
}

// 3D. 3–6/F Tower D · D座塔樓 (Peach: Pattern D317, Fashion Tech D318/420, D419, D521–625)
function buildTowerD() {
  return buildTowerLegScene({
    id: "tower_d",
    apiScene: "ridge",
    towerCode: "D",
    name: "3–6/F Tower D · D座塔樓",
    badgeName: "Tower D Badge D座徽章",
    accent: "#ea580c",
    headerText: "HKDI TOWER D (3–6/F) · D座獨立塔樓 (FASHION TECH)",
    lift1FCol: 10,
    lift1FRow: 24,
    lift7FCol: 10,
    lift7FRow: 26,
    cloudStopName: "D318 Fashion Lab Stop 時裝補給",
    rooms: [
      { col: 11, row: 4, wCols: 11, hRows: 7, tower: "D", code: "3/F · D317–318", title: "Pattern · Fashion Tech 1", style: "studio", gcpIcon: "secretmanager" },
      { col: 28, row: 4, wCols: 10, hRows: 7, tower: "D", code: "4/F · D419–420", title: "Fashion Project · Tech 2", style: "studio", gcpIcon: "run" },
      { col: 11, row: 26, wCols: 11, hRows: 7, tower: "D", code: "5/F · D521, D523", title: "5/F Design Studios 設計室", style: "studio", gcpIcon: "gke" },
      { col: 28, row: 26, wCols: 10, hRows: 7, tower: "D", code: "6/F · D624–625", title: "6/F Image Studios 形象室", style: "studio", gcpIcon: "monitoring" },
    ],
    landmarks: [
      { id: "lm-d317", col: 16, row: 14, svc: "secretmanager", label: "D317–318 Pattern & Fashion 1", note: "3/F Tower D: Pattern Workshop (D317) & Fashion Technology Workshop 1 (D318)." },
      { id: "lm-d419", col: 33, row: 14, svc: "run", label: "D419–420 Fashion Tech 2", note: "4–6/F Tower D: Fashion Project Studio (D419), Fashion Tech 2 (D420), and Studios (D521–625)." },
    ],
    npcName: "STYLIST LIN",
    npcSprite: "./assets/firered/characters/leader.png",
    npcDialogue:
      "Inside HKDI Tower D (3–6/F · D座獨立塔樓)! Fashion & Pattern Workshops live here — use Lift D to go up to 7/F LRC or down to 1/F Podium.",
  });
}

// ===========================================================================
// 3LW. 3–6M/F IVE LWL · 李惠利三至六樓 (Full Standalone IVE Building Wing!)
//      Covers 3/F MIT Computer Labs (LW322–334), 4/F BA & Applied Mech (LW435–442),
//      5/F CAE & Machine Workshops (LW543–553), 6/F Applied Optics (LW654–664),
//      and 6M/F Watch Tech & EMT (LW6M65–75) — zero bridges to HKDI on 3–6/F!
// ===========================================================================
function buildCampus3F4F() {
  const g = createVoidGrid("#");

  // Full standalone IVE (Lee Wai Lee) 3–6M/F Building Wing (cols 6..43, rows 3..34)
  stampRoom(g, 6, 3, 43, 34, "L", [
    { c1: 23, r1: 3, c2: 26, r2: 3 },
    { c1: 23, r1: 34, c2: 26, r2: 34 },
    { c1: 43, r1: 17, c2: 43, r2: 20 },
  ]);

  // Central IVE (LWL) spine corridors linking 3/F, 4/F, 5/F, 6/F & 6M/F wings
  fillRect(g, 23, 4, 26, 33, ":");
  fillRect(g, 7, 17, 42, 20, ":");

  // Interactive lab encounter zones inside IVE (LWL) 3–6M/F
  fillRect(g, 8, 12, 21, 16, "t");
  fillRect(g, 28, 12, 41, 16, "t");
  fillRect(g, 8, 21, 21, 25, "t");
  fillRect(g, 28, 21, 41, 25, "t");

  const rooms = [
    { col: 7, row: 4, wCols: 15, hRows: 7, tower: "L", code: "3/F · LW322–334", title: "MIT Computer Labs · LC 電腦室", style: "lab", gcpIcon: "storage" },
    { col: 28, row: 4, wCols: 14, hRows: 7, tower: "L", code: "4/F · LW435–442", title: "Applied Mech · BA 工商管理系", style: "office", gcpIcon: "vpc" },
    { col: 7, row: 26, wCols: 15, hRows: 7, tower: "L", code: "5/F · LW543–553", title: "CAE · Machine Workshop 機械工場", style: "workshop", gcpIcon: "artifactregistry" },
    { col: 28, row: 26, wCols: 14, hRows: 7, tower: "L", code: "6–6M/F · LW654–6M75", title: "Optics 光學 · Watch 鐘錶 · EMT", style: "workshop", gcpIcon: "nat" },
  ];

  const gates = [
    { col: 23, row: 34, w: 4, h: 1, targetScene: "route1", targetCol: 41, targetRow: 5, label: "▼ IVE LIFT · 1/F 一樓平台" },
    { col: 23, row: 3, w: 4, h: 1, targetScene: "forest", targetCol: 41, targetRow: 18, label: "▲ IVE LIFT · 7/F 七樓平台" },
    { col: 43, row: 17, w: 1, h: 4, targetScene: "ridge", targetCol: 41, targetRow: 18, label: "► IVE LIFT · 8/F 八樓 MIT" },
  ];

  return {
    id: "harbor",
    name: "3–6M/F IVE LWL · 李惠利三至六樓",
    floorCode: "3–6M/F LW",
    badgeName: "Lab Badge 實驗徽章",
    accent: "#0ea5e9",
    courtType: null,
    buildingHeaders: [
      { col: 6, wCols: 38, text: "IVE (LEE WAI LEE) 3–6M/F · 李惠利大樓獨立樓層 (NO BRIDGES TO HKDI)" },
    ],
    bridgeLabels: [{ col: 24.5, row: 18.5, text: "IVE LWL LIFT LOBBY\n李惠利升降機大堂" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 24, row: 19 },
    cloudStop: { id: "stop-harbor", name: "LW333 MIT Lab Stop 電腦室補給站", col: 21, row: 19 },
    gcpLandmarks: [
      { id: "lm-lw322", col: 14, row: 14, svc: "storage", label: "LW322–334 MIT Labs · 電腦室", note: "3/F IVE LWL: Computer Labs (LW322–326, LW329–332), MIT Staff Office (LW333), and Language Centre (LW334)." },
      { id: "lm-lw441", col: 35, row: 14, svc: "vpc", label: "LW435–442 BA & Mech · 工商管理", note: "4/F IVE LWL: Applied Mechanics (LW436), Precision Control (LW437), Marketing (LW438), and BA Dept (LW441–442)." },
      { id: "lm-lw545", col: 14, row: 23, svc: "artifactregistry", label: "LW543–553 CAE & Machine · 機械", note: "5/F IVE LWL: CAE Workshop (LW545), Machine Workshop (LW543–544), Print Making (LW552), LC Office (LW553)." },
      { id: "lm-lw663", col: 35, row: 23, svc: "nat", label: "LW663 Optics & LW6M66 Watch", note: "6–6M/F IVE LWL: Applied Optics (LW663), CAD/CAM (LW654), Watch Tech Workshop (LW6M66), and EMT Office (LW6M74–75)." },
    ],
    npc: {
      name: "ENGINEER KAI",
      sprite: "./assets/firered/characters/hiker.png",
      col: 27,
      row: 19,
      dialogue:
        "3–6M/F IVE (Lee Wai Lee) Building! No link-bridges cross to HKDI on 3–6/F — use the IVE Lift to head to 1/F Podium, 7/F Tabletop, or 8/F MIT HQ!",
    },
  };
}

// ===========================================================================
// 4. 7/F Tabletop · 七樓空中平台 (PDF p.5 Top-Middle)
//    Two separate buildings divided by 5-tile open sky (cols 31..35):
//    West (cols 2..30): HKDI 7/F Floating White Sheet (A701-707, B708-712, C714-720, D724 LRC, 天梯)
//    East (cols 36..47): IVE (LWL) 5–7/F (Optics LW663, Watch LW6M66, Jewellery LW776-782)
//    Connected by ONE verified 7/F Link-Bridge (7/F 連接天橋, cols 31..35)!
// ===========================================================================
function buildCampus5F7F() {
  const g = createVoidGrid("#");

  // West Building: HKDI 7/F Floating Tabletop (cols 2..30)
  fillRect(g, 2, 2, 30, 35, ":");
  // Central sky-well light court
  fillRect(g, 13, 15, 19, 20, "#");
  // Diagonal Sky Escalator (天梯) landing right into the 7/F LRC belly
  stampDiagonalEscalator(g, 13, 21, 19, 16);

  // Tower A (NW, Yellow): A701-A707
  stampRoom(g, 3, 3, 14, 14, "A", [
    { c1: 8, r1: 14, c2: 11, r2: 14 },
    { c1: 14, r1: 8, c2: 14, r2: 11 },
  ]);

  // Tower B (NE of HKDI, Blue): B708-B712
  stampRoom(g, 17, 3, 29, 14, "B", [
    { c1: 17, r1: 8, c2: 17, r2: 11 },
    { c1: 22, r1: 14, c2: 26, r2: 14 },
  ]);

  // Tower C (SE of HKDI, Green): C714-C720
  stampRoom(g, 21, 18, 29, 34, "C", [
    { c1: 21, r1: 23, c2: 21, r2: 27 },
    { c1: 24, r1: 18, c2: 27, r2: 18 },
    { c1: 29, r1: 18, c2: 29, r2: 20 },
  ]);

  // Tower D (SW L-shape, Peach): D721-D724 LEARNING RESOURCES CENTRE (LRC)!
  stampRoom(g, 3, 22, 20, 34, "D", [
    { c1: 9, r1: 22, c2: 13, r2: 22 },
    { c1: 20, r1: 24, c2: 20, r2: 28 },
  ]);

  // EAST BUILDING: IVE (LWL) 5–7/F (cols 36..47) — separated by 5-tile open sky cols 31..35!
  stampRoom(g, 36, 3, 47, 34, "L", [
    { c1: 36, r1: 17, c2: 36, r2: 19 },
  ]);

  // ONE verified 7/F Link-Bridge (7/F 連接天橋) crossing the 5-tile gap!
  fillRect(g, 30, 17, 36, 19, "K");

  // Encounter study alcoves
  fillRect(g, 5, 10, 11, 13, "t");
  fillRect(g, 19, 10, 27, 13, "t");
  fillRect(g, 5, 24, 13, 28, "t");
  fillRect(g, 23, 21, 27, 26, "t");
  fillRect(g, 38, 13, 45, 22, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 9, hRows: 5, tower: "A", code: "A701–A707", title: "Design Studios 設計室", style: "studio", gcpIcon: "firestore" },
    { col: 18, row: 4, wCols: 10, hRows: 5, tower: "B", code: "B708–B712", title: "Tabletop North 空中北翼", style: "studio", gcpIcon: "iam" },
    { col: 4, row: 29, wCols: 15, hRows: 4, tower: "D", code: "D721–D724", title: "LRC 學習資源中心 (Library)", style: "library", gcpIcon: "bigquery" },
    { col: 22, row: 28, wCols: 6, hRows: 5, tower: "C", code: "C714–C720", title: "South Studios", style: "studio", gcpIcon: "pubsub" },
    { col: 37, row: 4, wCols: 9, hRows: 8, tower: "L", code: "LW545–663", title: "CAE · Optics 光學室", style: "workshop", gcpIcon: "iam" },
    { col: 37, row: 24, wCols: 9, hRows: 9, tower: "L", code: "LW6M66/779", title: "Watch · Jewellery 珠寶", style: "workshop", gcpIcon: "firestore" },
  ];

  const gates = [
    { col: 16, row: 20, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 14, targetRow: 19, label: "↙ 天梯 SKY ESCALATOR · G/F" },
    { col: 5, row: 3, w: 3, h: 1, targetScene: "tower_a", targetCol: 24, targetRow: 6, label: "▼ LIFT A · 3–6/F A座" },
    { col: 25, row: 3, w: 3, h: 1, targetScene: "tower_b", targetCol: 24, targetRow: 6, label: "▼ LIFT B · 3–6/F B座" },
    { col: 25, row: 34, w: 3, h: 1, targetScene: "tower_c", targetCol: 24, targetRow: 6, label: "▼ LIFT C · 3–6/F C座" },
    { col: 5, row: 34, w: 3, h: 1, targetScene: "tower_d", targetCol: 24, targetRow: 6, label: "▼ LIFT D · 3–6/F D座" },
    { col: 40, row: 33, w: 4, h: 1, targetScene: "harbor", targetCol: 24, targetRow: 6, label: "▼ IVE LIFT · 3–6M/F 李惠利" },
    { col: 40, row: 3, w: 4, h: 1, targetScene: "ridge", targetCol: 41, targetRow: 18, label: "▲ IVE LIFT · 8/F 八樓平台" },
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
      { col: 36, wCols: 11, text: "IVE (LWL) · 5–7/F" },
    ],
    bridgeLabels: [{ col: 33, row: 18, text: "7/F LINK BRIDGE\n七樓連接天橋" }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 16, row: 24 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 19, row: 26 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 14, row: 26, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Sea-view Learning Resources Centre (D724) inside Coldefy's Floating Tabletop!" },
      { id: "lm-lw663", col: 41, row: 13, svc: "iam", label: "LW545–663 Optics & CAE · 光學", note: "Cross the 7/F Link-Bridge into IVE (LWL): CAE/Machine Workshops, Applied Optics (LW663), CAD/CAM (LW654)." },
      { id: "lm-watch", col: 41, row: 22, svc: "firestore", label: "LW6M66 Watch & LW779 Jewellery", note: "IVE LWL 6M–7/F: Watch Tech Workshop (LW6M66), EMT Office (LW6M74–75), and Jewellery Casting/RP (LW776–782)." },
    ],
    npc: {
      name: "MINER LEO",
      sprite: "./assets/firered/characters/rival.png",
      col: 12,
      row: 23,
      dialogue:
        "7/F Floating Tabletop (七樓空中平台)! Here all 4 HKDI towers merge — and the 7/F Link-Bridge (天橋) crosses east to IVE (LWL) Jewellery & Optics!",
    },
  };
}

// ===========================================================================
// 5. 8/F Tabletop · 八樓空中平台 (PDF p.5 Bottom-Middle)
//    Two separate buildings divided by 5-tile open sky (cols 31..35):
//    West (cols 2..30): HKDI 8/F Full Platform (A801-810, B817 SERVER ROOM, D829, C819)
//    East (cols 36..47): IVE (LWL) 8/F (LW883-895 Classrooms & LW896-897 MIT HQ)
//    Connected by ONE verified 8/F Link-Bridge (8/F 連接天橋, cols 31..35)!
// ===========================================================================
function buildCampus8F() {
  const g = createVoidGrid("#");

  // West Building: HKDI 8/F Floating Tabletop (cols 2..30)
  fillRect(g, 2, 2, 30, 35, ":");

  // Twin architectural light-wells (PDF p.5 8/F)
  fillRect(g, 8, 16, 13, 20, "#");
  fillRect(g, 21, 19, 24, 22, "#");

  // Tower A (NW, Yellow): A801-A810
  stampRoom(g, 3, 3, 14, 14, "A", [
    { c1: 14, r1: 8, c2: 14, r2: 11 },
    { c1: 5, r1: 14, c2: 7, r2: 14 },
  ]);

  // Tower B (NE of HKDI, Blue): B812-B816 + B817 CENTRAL SERVER ROOM + B818 FM200
  stampRoom(g, 16, 3, 29, 16, "B", [
    { c1: 16, r1: 8, c2: 16, r2: 11 },
    { c1: 18, r1: 16, c2: 22, r2: 16 },
  ]);

  // Tower D (SW, Peach): D823-D834, D829 Fashion Archive
  stampRoom(g, 3, 22, 18, 34, "D", [
    { c1: 5, r1: 22, c2: 7, r2: 22 },
    { c1: 14, r1: 22, c2: 17, r2: 22 },
    { c1: 18, r1: 27, c2: 18, r2: 30 },
  ]);

  // Tower C (SE of HKDI, Green): C819 Principal/Staff, C820-C822
  stampRoom(g, 20, 23, 29, 34, "C", [
    { c1: 20, r1: 27, c2: 20, r2: 30 },
    { c1: 24, r1: 23, c2: 27, r2: 23 },
  ]);

  // EAST BUILDING: IVE (LWL) 8/F — LW883-895 Classrooms & LW896-897 MIT HQ (cols 36..47)
  stampRoom(g, 36, 3, 47, 34, "L", [
    { c1: 36, r1: 17, c2: 36, r2: 19 },
  ]);

  // ONE verified 8/F Link-Bridge (8/F 連接天橋) crossing the 5-tile gap!
  fillRect(g, 30, 17, 36, 19, "K");

  // Encounter zones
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
    { col: 37, row: 24, wCols: 9, hRows: 9, tower: "L", code: "LW896–897", title: "MIT Dept HQ 資訊科技系", style: "server", gcpIcon: "gke" },
  ];

  const gates = [
    { col: 40, row: 33, w: 4, h: 1, targetScene: "harbor", targetCol: 24, targetRow: 19, label: "▼ IVE LIFT · 3–6M/F 李惠利" },
    { col: 15, row: 36, w: 4, h: 1, targetScene: "forest", targetCol: 15, targetRow: 3, label: "▼ HKDI LIFT · 7/F 七樓平台" },
    { col: 15, row: 1, w: 4, h: 1, targetScene: "sanctuary", targetCol: 17, targetRow: 34, label: "▲ ROOF LIFT · 9–10/F 天台" },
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
      { id: "lm-mit-hq", col: 41, row: 22, svc: "gke", label: "LW896–897 MIT HQ · 資訊科技系", note: "Cross the 8/F Link-Bridge east into IVE (LWL) MIT Dept Staff HQ (LW896–897, Head LW896a, PL LW896b)." },
      { id: "lm-d829", col: 10, row: 26, svc: "secretmanager", label: "D829 Fashion Archive · 檔案庫", note: "D829 Fashion Archive, D830 Fashion Gallery & C819 HKDI Principal / PID Offices." },
    ],
    npc: {
      name: "LEADER SORA",
      sprite: "./assets/firered/characters/leader.png",
      col: 15,
      row: 19,
      dialogue:
        "8/F Floating Tabletop (八樓空中平台): B817 Central Server Room is in HKDI (West) and MIT Dept HQ (LW896) is across the 8/F Link-Bridge in IVE (East)!",
    },
  };
}

// ===========================================================================
// 6. 9–10/F Roof · 天台球場 (PDF p.5 Right Column)
//    Two separate rooftops divided by 5-tile open sky (cols 31..35):
//    West (cols 2..30): HKDI 9–10/F Rooftop Terrace + Skylight Voids + B940/C936/D938/D1039
//    East (cols 36..47): IVE (LWL) 9/F Rooftop — LW998 TENNIS COURT + BBQ Area + LW999
//    Connected by ONE verified 9/F Link-Bridge (9/F 連接天橋, visible right on PDF p.5 top-right!)
// ===========================================================================
function buildCampus9F10F() {
  const g = createVoidGrid("#");

  // West Building: HKDI 9–10/F Rooftop Terrace (cols 2..30)
  fillRect(g, 2, 2, 30, 35, ".");

  // Rooftop skylight voids over 8/F (PDF p.5 9/F–10/F)
  fillRect(g, 4, 4, 14, 13, "#");
  fillRect(g, 10, 16, 15, 20, "#");

  // Main Rooftop Promenade
  fillRect(g, 16, 3, 19, 35, ":");
  fillRect(g, 3, 21, 30, 23, ":");

  // Tower B Roof Pavilion (Blue): B940 LC & B1041 DFS
  stampRoom(g, 18, 3, 29, 14, "B", [
    { c1: 22, r1: 14, c2: 26, r2: 14 },
  ]);

  // Tower D Roof Pavilion (Peach): D938 FID & D1039 HKDI Conference Room
  stampRoom(g, 3, 25, 16, 35, "D", [
    { c1: 8, r1: 25, c2: 12, r2: 25 },
    { c1: 16, r1: 28, c2: 16, r2: 31 },
  ]);

  // Tower C Roof Pavilion (Green): C936 PID & C1038 CDM
  stampRoom(g, 20, 25, 29, 35, "C", [
    { c1: 23, r1: 25, c2: 26, r2: 25 },
    { c1: 20, r1: 28, c2: 20, r2: 31 },
  ]);

  // EAST BUILDING: IVE (LWL) 9/F Rooftop — LW998 TENNIS COURT + BBQ + LW999 (cols 36..47)
  stampRoom(g, 36, 3, 47, 35, "L", [
    { c1: 36, r1: 18, c2: 36, r2: 20 },
  ]);
  fillRect(g, 38, 5, 45, 20, "Q");

  // ONE verified 9/F Link-Bridge (9/F 連接天橋 — matches PDF p.5 top-right!)
  fillRect(g, 30, 18, 36, 20, "K");

  // Rooftop garden encounter zones & BBQ terrace
  fillRect(g, 20, 16, 28, 20, "t");
  fillRect(g, 4, 16, 8, 20, "t");
  fillRect(g, 38, 22, 45, 26, "t");

  const rooms = [
    { col: 19, row: 4, wCols: 9, hRows: 6, tower: "B", code: "B940/B1041", title: "LC · DFS 學系", style: "office", gcpIcon: "monitoring" },
    { col: 4, row: 29, wCols: 11, hRows: 5, tower: "D", code: "D938/D1039", title: "FID · HKDI Conf. 會議室", style: "office", gcpIcon: "vertexai" },
    { col: 21, row: 29, wCols: 7, hRows: 5, tower: "C", code: "C936/C1038", title: "PID · CDM", style: "office", gcpIcon: "logging" },
    { col: 37, row: 28, wCols: 9, hRows: 6, tower: "L", code: "LW998–LW999", title: "BBQ 燒烤場 · Common Rm", style: "cafe", gcpIcon: "gemma" },
  ];

  const gates = [
    { col: 16, row: 36, w: 4, h: 1, targetScene: "ridge", targetCol: 15, targetRow: 3, label: "▼ HKDI LIFT · 8/F 八樓平台" },
  ];

  return {
    id: "sanctuary",
    name: "9–10/F Roof · 天台球場",
    floorCode: "9–10/F",
    badgeName: "Summit Badge 巔峰徽章",
    accent: "#f43f5e",
    courtType: "tennis",
    buildingHeaders: [
      { col: 3, wCols: 27, text: "HKDI ROOFTOP · 九至十樓天台 (D1039 CONF.)" },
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
      { id: "lm-lw998", col: 41, row: 12, svc: "vertexai", label: "LW998 Tennis Court · 天台網球場", note: "Cross the 9/F Link-Bridge east into IVE (LWL) 9/F Rooftop Tennis Court & BBQ Area (LW998) — the Championship Arena!" },
      { id: "lm-d1039", col: 10, row: 27, svc: "monitoring", label: "D1039 HKDI Conf. · 會議室", note: "10/F HKDI Conference Room (D1039) & Meeting Rooms — master Cloud Monitoring & SLOs!" },
      { id: "lm-depts", col: 24, row: 12, svc: "logging", label: "9–10/F Depts · 學系辦公室", note: "Language Centre (B940), PID (C936), FID (D938), DFS (B1041), and CDM (C1038)." },
    ],
    npc: {
      name: "SUMMIT SAGE",
      sprite: "./assets/firered/characters/nurse.png",
      col: 20,
      row: 22,
      dialogue:
        "9–10/F Rooftop Summit! Cross the 9/F Link-Bridge (九樓連接天橋) east to reach the IVE LW998 Tennis Court & BBQ Arena!",
    },
  };
}

export const SCENES = {
  cloudstarter: buildCampusGF(),
  route1: buildCampus1F2F(),
  tower_a: buildTowerA(),
  tower_b: buildTowerB(),
  tower_c: buildTowerC(),
  tower_d: buildTowerD(),
  harbor: buildCampus3F4F(),
  forest: buildCampus5F7F(),
  ridge: buildCampus8F(),
  sanctuary: buildCampus9F10F(),
};

export const SCENE_ORDER = [
  "cloudstarter",
  "route1",
  "tower_a",
  "tower_b",
  "tower_c",
  "tower_d",
  "harbor",
  "forest",
  "ridge",
  "sanctuary",
];

export const BADGE_SCENE_ORDER = [
  "cloudstarter",
  "route1",
  "harbor",
  "forest",
  "ridge",
  "sanctuary",
];
