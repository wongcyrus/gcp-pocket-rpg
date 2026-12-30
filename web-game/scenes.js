// HKDI & IVE (Lee Wai Lee) Campus — Authentic 6-Floor Bilingual (EN/TC) Architectural Map
// Redrawn directly from the official HKDI & IVE (LWL) floorplans (G/F–10/F):
//   - West: HKDI 4 Towers — Tower A (Yellow), Tower B (Blue), Tower C (Green), Tower D (Peach)
//   - Center: Coldefy & Associés white steel diagrid atrium void (#) & diagonal Sky Escalator (天梯)
//   - East: IVE (Lee Wai Lee) Building (LW* wing, crisp architectural white/slate) connected by Skybridges (K)
// Grid: 50 cols x 38 rows (2400 x 1824 px at TILE_SIZE = 48).
//
// Tile Legend:
//   '#' = Atrium void / Coldefy white steel diagrid exterior (impassable)
//   '=' = Architectural wall / glass facade (impassable)
//   '.' = Open-air concrete plaza / rooftop terrace (walkable)
//   ':' = Interior terrazzo corridor / Design Boulevard (walkable)
//   'A' = HKDI Tower A floor — Yellow (walkable)
//   'B' = HKDI Tower B floor — Blue (walkable)
//   'C' = HKDI Tower C floor — Green (walkable)
//   'D' = HKDI Tower D floor — Peach/Coral (walkable)
//   'L' = IVE (Lee Wai Lee) wing floor — White/Slate (walkable)
//   'K' = Suspended Glass & Steel Skybridge / Footbridge (walkable)
//   'E' = Iconic Diagonal Sky Escalator 天梯 (walkable)
//   'W' = D114 Swimming Pool with swim lanes (impassable)
//   'Q' = Sports Court — C112 Basketball or LW998 Tennis Court (walkable)
//   't' = Encounter Zone — landscaped podium lawn (G/F) or interactive study/lab zone (walkable)
//   'G' = Lift / Escalator Floor Transfer Gate (walkable)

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

// Stamp a walled architectural room with an open doorway on one or more sides
function stampRoom(g, c1, r1, c2, r2, floorCh, doors = []) {
  fillRect(g, c1, r1, c2, r2, "=");
  fillRect(g, c1 + 1, r1 + 1, c2 - 1, r2 - 1, floorCh);
  for (const d of doors) {
    fillRect(g, d.c1, d.r1, d.c2, d.r2, floorCh);
  }
}

// Draw the iconic HKDI diagonal Express Escalator (天梯) between two points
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
//    MTR Tiu Keng Leng Exit A2 Footbridge (West) -> Diagonal Sky Escalator (Center)
//    Tower A (A001-008, VTC Auditorium A004), Tower B (B001-005, Cafeteria B002),
//    Tower D (D001 HKDI Gallery, D002 d-mart), Tower C (C001-008, Multi-purpose Hall C004),
//    East Wing: IVE (LWL) LW001-007 (Lecture Theatres, Secretariat, Food+)
// ===========================================================================
function buildCampusGF() {
  const g = createVoidGrid(".");

  // Outer campus perimeter boundary
  fillRect(g, 0, 0, 49, 0, "#");
  fillRect(g, 0, 37, 49, 37, "#");
  fillRect(g, 0, 0, 0, 37, "#");
  fillRect(g, 49, 0, 49, 37, "#");

  // Main Design Boulevard (設計大道) & Central Plaza
  fillRect(g, 1, 16, 48, 21, ":");
  fillRect(g, 17, 2, 22, 35, ":");
  fillRect(g, 33, 2, 36, 35, ":");

  // Tower A (Top-Left, Yellow): A001-A008 + VTC Auditorium A004
  stampRoom(g, 3, 2, 18, 15, "A", [
    { c1: 11, r1: 15, c2: 14, r2: 15 },
    { c1: 18, r1: 8, c2: 18, r2: 11 },
  ]);

  // Tower B (Top-Center, Blue): B001-B005 + B002 Cafeteria
  stampRoom(g, 22, 2, 32, 15, "B", [
    { c1: 25, r1: 15, c2: 28, r2: 15 },
    { c1: 22, r1: 8, c2: 22, r2: 11 },
    { c1: 32, r1: 8, c2: 32, r2: 11 },
  ]);

  // Tower D (Bottom-Left, Peach): D001 HKDI Gallery, D002 d-mart, D004-D006
  stampRoom(g, 3, 22, 20, 35, "D", [
    { c1: 10, r1: 22, c2: 14, r2: 22 },
    { c1: 20, r1: 26, c2: 20, r2: 29 },
  ]);

  // Tower C (Bottom-Center, Green): C001-C008 + C004 Multi-purpose Hall
  stampRoom(g, 22, 22, 33, 35, "C", [
    { c1: 26, r1: 22, c2: 29, r2: 22 },
    { c1: 22, r1: 26, c2: 22, r2: 29 },
    { c1: 33, r1: 26, c2: 33, r2: 29 },
  ]);

  // East Wing: IVE (Lee Wai Lee) Building (LW001-LW007 + M/F Admin)
  stampRoom(g, 37, 3, 47, 34, "L", [
    { c1: 37, r1: 10, c2: 37, r2: 13 },
    { c1: 37, r1: 17, c2: 37, r2: 20 },
    { c1: 37, r1: 26, c2: 37, r2: 29 },
  ]);

  // Skybridges connecting HKDI to IVE (LWL) & West MTR Exit A2 Footbridge
  fillRect(g, 1, 17, 6, 20, "K");
  fillRect(g, 32, 17, 37, 20, "K");

  // Iconic diagonal Express Escalator (天梯: G/F Entrance A -> 1/F & 7/F)
  stampDiagonalEscalator(g, 7, 21, 18, 16);

  // Sloping landscaped podium lawns (encounter areas)
  fillRect(g, 5, 11, 10, 14, "t");
  fillRect(g, 24, 11, 29, 14, "t");
  fillRect(g, 6, 24, 12, 28, "t");
  fillRect(g, 24, 24, 30, 28, "t");
  fillRect(g, 39, 22, 45, 27, "t");

  const rooms = [
    { col: 4, row: 3, wCols: 13, hRows: 7, tower: "A", code: "A001–A008", title: "VTC Auditorium 綜藝館", style: "auditorium", gcpIcon: "gcp-cloud" },
    { col: 23, row: 3, wCols: 8, hRows: 7, tower: "B", code: "B001–B005", title: "Cafeteria 飯堂", style: "cafe", gcpIcon: "iam" },
    { col: 4, row: 29, wCols: 15, hRows: 5, tower: "D", code: "D001–D006", title: "HKDI Gallery 展館 · d-mart", style: "gallery", gcpIcon: "gemma" },
    { col: 23, row: 29, wCols: 9, hRows: 5, tower: "C", code: "C001–C008", title: "Multi-purpose Hall 禮堂", style: "hall", gcpIcon: "workflows" },
    { col: 38, row: 4, wCols: 8, hRows: 12, tower: "L", code: "LW001–LW007", title: "IVE LWL · Food+ 餐廳", style: "lecture", gcpIcon: "gcp-cloud" },
  ];

  const gates = [
    { col: 18, row: 1, w: 4, h: 1, targetScene: "route1", targetCol: 19, targetRow: 34, label: "▲ 1–2/F STUDIOS · 一至二樓" },
    { col: 14, row: 16, w: 3, h: 2, targetScene: "forest", targetCol: 20, targetRow: 24, label: "↗ 天梯 SKY ESCALATOR · 7/F LRC" },
    { col: 47, row: 17, w: 2, h: 4, targetScene: "harbor", targetCol: 19, targetRow: 19, label: "► LIFT 電梯 · 3–4/F LABS" },
  ];

  return {
    id: "cloudstarter",
    name: "G/F Plaza · 地下廣場",
    floorCode: "G/F",
    badgeName: "Campus Badge 校園徽章",
    accent: "#38bdf8",
    courtType: null,
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 19, row: 19 },
    cloudStop: { id: "stop-cloudstarter", name: "B002/LW007 Food+ Stop 補給站", col: 34, row: 19 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 3, row: 19, svc: "gcp-cloud", label: "MTR Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 Footbridge (調景嶺站 A2 出口天橋) leading directly into HKDI & IVE (LWL) Design Boulevard." },
      { id: "lm-gallery", col: 15, row: 25, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery & d-mart (D001–D002): Public contemporary design exhibition space under Tower D." },
      { id: "lm-escalator", col: 12, row: 19, svc: "workflows", label: "Sky Escalator · 60m 天梯", note: "Coldefy's signature 51–60m outdoor diagonal escalator (全港最長室外天梯) connecting G/F Plaza straight to 7/F LRC!" },
      { id: "lm-lw007", col: 41, row: 19, svc: "iam", label: "LW007 Food+ & Secretariat", note: "IVE (Lee Wai Lee) Ground Wing: Lecture Theatres (LW001–003), Secretariat (LW004), First Aid (LW005), and Food+ (LW007)." },
    ],
    npc: {
      name: "PROF. CLOUD",
      sprite: "./assets/firered/characters/prof.png",
      col: 21,
      row: 18,
      dialogue:
        "Welcome to HKDI & IVE (Lee Wai Lee) G/F Plaza (地下廣場)! Ride the diagonal Sky Escalator (天梯) straight to 7/F LRC or take the Lift to any floor!",
    },
  };
}

// ===========================================================================
// 2. 1–2/F Studios · 一至二樓 (PDF p.4 Top-Middle & Bottom-Middle)
//    Tower A (A111 SAO, A112 Apple Shop, A111c SU), Tower B (B114-116 Fitness),
//    Tower D (D114 Swimming Pool — real lanes!), Tower C (C112 Basketball Court!),
//    Diagonal Sky Escalator across open atrium void, East Wing LW110-113 & LW214-221
// ===========================================================================
function buildCampus1F2F() {
  const g = createVoidGrid("#");

  // Main Podium Corridor & Open-Air Courtyard
  fillRect(g, 2, 16, 47, 20, ":");
  fillRect(g, 17, 2, 21, 35, ":");
  fillRect(g, 33, 3, 36, 34, ":");

  // Tower A (Yellow, Top-Left): A111 SAO, A112 Apple Shop, A111c Student Union
  stampRoom(g, 3, 3, 16, 15, "A", [
    { c1: 10, r1: 15, c2: 13, r2: 15 },
    { c1: 16, r1: 9, c2: 16, r2: 12 },
  ]);

  // Tower B (Blue, Top-Center): B113-B116 Fitness Centre & Activity Room
  stampRoom(g, 22, 3, 32, 15, "B", [
    { c1: 26, r1: 15, c2: 29, r2: 15 },
    { c1: 22, r1: 9, c2: 22, r2: 12 },
  ]);

  // Tower D (Peach, Bottom-Left): D112 QA Lab, D113 Accessories + D114 SWIMMING POOL!
  stampRoom(g, 3, 21, 18, 35, "D", [
    { c1: 10, r1: 21, c2: 14, r2: 21 },
    { c1: 18, r1: 25, c2: 18, r2: 28 },
  ]);
  // Real D114 Swimming Pool basin (blue lane-lined water!)
  fillRect(g, 5, 27, 16, 33, "W");

  // Tower C (Green, Bottom-Center): C110 Lockers, C111 Metal + C112 BASKETBALL COURT!
  stampRoom(g, 21, 21, 34, 35, "C", [
    { c1: 26, r1: 21, c2: 29, r2: 21 },
    { c1: 21, r1: 25, c2: 21, r2: 28 },
  ]);
  // Real C112 Basketball Court (walkable court!)
  fillRect(g, 23, 27, 32, 33, "Q");

  // East Wing: IVE (LWL) 1–2/F (LW110-113 Career Dev, LW214-221 Ceramic/Optical)
  stampRoom(g, 37, 3, 47, 34, "L", [
    { c1: 37, r1: 17, c2: 37, r2: 20 },
    { c1: 37, r1: 26, c2: 37, r2: 29 },
  ]);

  // Skybridges linking HKDI to IVE (LWL)
  fillRect(g, 32, 17, 37, 20, "K");
  fillRect(g, 34, 26, 37, 29, "K");

  // Iconic diagonal Sky Escalator passing through 1/F podium
  stampDiagonalEscalator(g, 7, 20, 17, 16);

  // Encounter study/activity zones
  fillRect(g, 5, 10, 11, 14, "t");
  fillRect(g, 24, 10, 30, 14, "t");
  fillRect(g, 39, 12, 45, 16, "t");
  fillRect(g, 39, 23, 45, 29, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 11, hRows: 5, tower: "A", code: "A111–A112", title: "SAO · Apple Shop 蘋果中心", style: "lab", gcpIcon: "compute" },
    { col: 23, row: 4, wCols: 8, hRows: 5, tower: "B", code: "B113–B116", title: "Fitness Centre 健身室", style: "gym", gcpIcon: "run" },
    { col: 4, row: 22, wCols: 13, hRows: 4, tower: "D", code: "D112–D114", title: "Swimming Pool 游泳池", style: "pool_deck", gcpIcon: "pubsub" },
    { col: 22, row: 22, wCols: 11, hRows: 4, tower: "C", code: "C110–C112", title: "Basketball Court 籃球場", style: "court", gcpIcon: "run" },
    { col: 38, row: 4, wCols: 8, hRows: 7, tower: "L", code: "LW110–221", title: "Career Dev · Ceramic 陶藝", style: "studio", gcpIcon: "scheduler" },
  ];

  const gates = [
    { col: 17, row: 36, w: 4, h: 1, targetScene: "cloudstarter", targetCol: 19, targetRow: 3, label: "▼ G/F PLAZA · 地下廣場" },
    { col: 17, row: 1, w: 4, h: 1, targetScene: "harbor", targetCol: 19, targetRow: 34, label: "▲ 3–4/F LABS · 三至四樓" },
    { col: 12, row: 16, w: 3, h: 2, targetScene: "forest", targetCol: 20, targetRow: 24, label: "↗ 天梯 ESCALATOR · 7/F LRC" },
  ];

  return {
    id: "route1",
    name: "1–2/F Studios · 一至二樓",
    floorCode: "1–2/F",
    badgeName: "Studio Badge 設計徽章",
    accent: "#22c55e",
    courtType: "basketball",
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 19, row: 19 },
    cloudStop: { id: "stop-route1", name: "A111 SAO Stop 學生事務補給站", col: 15, row: 19 },
    gcpLandmarks: [
      { id: "lm-sao", col: 9, row: 13, svc: "compute", label: "A112 Apple Shop · 蘋果中心", note: "A111 Student Affairs Office, A111c Student Union & A112 Apple Shop (Computer Service Centre)." },
      { id: "lm-pool", col: 11, row: 25, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Indoor Swimming Pool & D215 Knitwear Workshop — smooth async flow like Pub/Sub topics!" },
      { id: "lm-bball", col: 27, row: 30, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C112 Basketball Court, C111 Metal & C213 Wood Workshop — fast scaling like Cloud Run!" },
      { id: "lm-lw113", col: 42, row: 18, svc: "scheduler", label: "LW113 Career & LW214–221", note: "IVE LWL 1–2/F: Foundation Design (LW110–112), Career Dev Centre (LW113), Model Optical Shop (LW214), Kiln/Ceramic (LW216)." },
    ],
    npc: {
      name: "RANGER MEI",
      sprite: "./assets/firered/characters/ranger.png",
      col: 21,
      row: 18,
      dialogue:
        "1–2/F Studios (一至二樓): Check out D114 Swimming Pool, C112 Basketball Court & A112 Apple Shop! Take the Sky Escalator up to 7/F or climb to 3–4/F Labs!",
    },
  };
}

// ===========================================================================
// 3. 3–4/F Labs · 三至四樓 (PDF p.4 Right Column — 4 Floating Towers + Skybridges!)
//    Notice on the real floorplan: Towers A, B, C, D are 4 DISTINCT floating steel
//    diagrid towers surrounded by open atrium void (#), connected by Skybridges (K)
//    to each other and to the East IVE (LWL) Computer Lab & MIT Office (LW322–333)!
// ===========================================================================
function buildCampus3F4F() {
  const g = createVoidGrid("#");

  // Tower A (Yellow, Floating NW Tower): A321-329 Audio/Media, A433 Computer Lab
  stampRoom(g, 4, 3, 16, 15, "A", [
    { c1: 16, r1: 8, c2: 16, r2: 11 },
    { c1: 9, r1: 15, c2: 12, r2: 15 },
  ]);

  // Tower B (Blue, Floating N-Center Tower): B319-320 Multimedia Web Lab, B421
  stampRoom(g, 21, 3, 32, 15, "B", [
    { c1: 21, r1: 8, c2: 21, r2: 11 },
    { c1: 32, r1: 8, c2: 32, r2: 11 },
    { c1: 25, r1: 15, c2: 28, r2: 15 },
  ]);

  // Tower D (Peach, Floating SW Tower): D317-318 Fashion Tech 1, D419-420 Fashion Tech 2
  stampRoom(g, 4, 22, 16, 34, "D", [
    { c1: 9, r1: 22, c2: 12, r2: 22 },
    { c1: 16, r1: 26, c2: 16, r2: 29 },
  ]);

  // Tower C (Green, Floating S-Center Tower): C316 Rapid Prototyping, C317 Plastic, C418 Spray
  stampRoom(g, 21, 22, 32, 34, "C", [
    { c1: 25, r1: 22, c2: 28, r2: 22 },
    { c1: 21, r1: 26, c2: 21, r2: 29 },
    { c1: 32, r1: 26, c2: 32, r2: 29 },
  ]);

  // East Wing: IVE (LWL) 3–4/F (LW322-332 Computer Labs, LW333 MIT, LW441-442 BA)
  stampRoom(g, 37, 3, 47, 34, "L", [
    { c1: 37, r1: 8, c2: 37, r2: 11 },
    { c1: 37, r1: 17, c2: 37, r2: 20 },
    { c1: 37, r1: 26, c2: 37, r2: 29 },
  ]);

  // Glass & Steel Skybridges (天橋) linking the 4 floating towers & East IVE wing
  fillRect(g, 16, 8, 21, 11, "K");   // Tower A <-> Tower B
  fillRect(g, 32, 8, 37, 11, "K");   // Tower B <-> IVE LWL
  fillRect(g, 9, 15, 12, 22, "K");   // Tower A <-> Tower D
  fillRect(g, 25, 15, 28, 22, "K");  // Tower B <-> Tower C
  fillRect(g, 16, 26, 21, 29, "K");  // Tower D <-> Tower C
  fillRect(g, 32, 26, 37, 29, "K");  // Tower C <-> IVE LWL
  fillRect(g, 17, 17, 37, 20, "K");  // Central Cross-Bridge
  fillRect(g, 17, 1, 20, 36, "K");   // Vertical Lift Core Corridor

  // Interactive lab encounter zones inside each tower
  fillRect(g, 6, 10, 14, 14, "t");
  fillRect(g, 23, 10, 30, 14, "t");
  fillRect(g, 6, 24, 14, 28, "t");
  fillRect(g, 23, 24, 30, 28, "t");
  fillRect(g, 39, 14, 45, 22, "t");

  const rooms = [
    { col: 5, row: 4, wCols: 10, hRows: 5, tower: "A", code: "A327 / A433", title: "Interactive Media · Computer Lab", style: "lab", gcpIcon: "storage" },
    { col: 22, row: 4, wCols: 9, hRows: 5, tower: "B", code: "B319–B421", title: "Multimedia Web Lab 網頁室", style: "lab", gcpIcon: "vpc" },
    { col: 5, row: 29, wCols: 10, hRows: 4, tower: "D", code: "D317–D420", title: "Fashion Tech Lab 時裝科技", style: "studio", gcpIcon: "storage" },
    { col: 22, row: 29, wCols: 9, hRows: 4, tower: "C", code: "C316–C418", title: "Rapid Prototyping 快速原型", style: "workshop", gcpIcon: "artifactregistry" },
    { col: 38, row: 4, wCols: 8, hRows: 9, tower: "L", code: "LW322–LW333", title: "Computer Labs · MIT 系辦公室", style: "lab", gcpIcon: "nat" },
    { col: 38, row: 24, wCols: 8, hRows: 9, tower: "L", code: "LW435–LW442", title: "Applied Mech · BA 工商管理", style: "studio", gcpIcon: "vpc" },
  ];

  const gates = [
    { col: 17, row: 36, w: 4, h: 1, targetScene: "route1", targetCol: 19, targetRow: 3, label: "▼ 1–2/F STUDIOS · 一至二樓" },
    { col: 17, row: 1, w: 4, h: 1, targetScene: "ridge", targetCol: 22, targetRow: 34, label: "▲ 8/F SERVER & MIT · 八樓" },
    { col: 47, row: 17, w: 2, h: 4, targetScene: "forest", targetCol: 4, targetRow: 18, label: "► 5–7/F LRC · 五至七樓" },
  ];

  return {
    id: "harbor",
    name: "3–4/F Labs · 三至四樓",
    floorCode: "3–4/F",
    badgeName: "Lab Badge 實驗徽章",
    accent: "#0ea5e9",
    courtType: null,
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 19, row: 18 },
    cloudStop: { id: "stop-harbor", name: "B320 Web Lab Stop 補給站", col: 26, row: 18 },
    gcpLandmarks: [
      { id: "lm-a433", col: 10, row: 12, svc: "storage", label: "A327/A433 Labs · 電腦及音訊室", note: "Tower A (3–4/F): Digital Audio/Dubbing (A321–329), Stop Motion (A432), and Computer Lab (A433)." },
      { id: "lm-b320", col: 26, row: 12, svc: "vpc", label: "B320 Web Lab · 網頁實驗室", note: "Tower B (B319–320, B421): Cross the skybridges between towers just like VPC Peering & Cloud NAT!" },
      { id: "lm-c316", col: 26, row: 26, svc: "artifactregistry", label: "C316 Rapid Proto · 快速原型", note: "Tower C (C316–317, C418): Rapid Prototyping, Plastic & Spray Workshops." },
      { id: "lm-lw333", col: 42, row: 18, svc: "nat", label: "LW322–333 MIT Labs · 電腦室", note: "IVE LWL 3–4/F: Computer Labs (LW322–332), MIT Office (LW333), Language Centre (LW334), and BA Dept (LW441–442)." },
    ],
    npc: {
      name: "ENGINEER KAI",
      sprite: "./assets/firered/characters/worker.png",
      col: 21,
      row: 19,
      dialogue:
        "3–4/F Labs (三至四樓) — walk across the steel skybridges (天橋) linking the 4 floating HKDI towers to IVE MIT Labs (LW322–333)!",
    },
  };
}

// ===========================================================================
// 4. 5–7/F LRC · 五至七樓 (PDF p.5 Top-Middle — THE FLOATING PLATFORM "空中平台"!)
//    On 7/F, the 4 towers merge into Coldefy's iconic Floating White Sheet!
//    Huge L-shaped Learning Resources Centre (D724 LRC), A701-707 (Yellow),
//    B708-712 (Blue), C714-720 (Green), Sky Escalator landing right at LRC,
//    plus East Wing IVE LWL 5-7/F (CAE, Applied Optics LW663, Watch LW6M66, Jewellery LW779)!
// ===========================================================================
function buildCampus5F7F() {
  const g = createVoidGrid("#");

  // Main 7/F Floating Platform Deck (空中平台) — continuous glazed floorplate!
  fillRect(g, 2, 2, 34, 35, ":");

  // Central sky-well light court (iconic atrium void visible on PDF p.5 7/F)
  fillRect(g, 14, 15, 22, 21, "#");

  // Diagonal Sky Escalator (天梯) landing right into the 7/F LRC belly!
  stampDiagonalEscalator(g, 14, 21, 22, 16);

  // Tower A zone (North-West, Yellow): A701-A707
  stampRoom(g, 3, 3, 15, 14, "A", [
    { c1: 8, r1: 14, c2: 12, r2: 14 },
    { c1: 15, r1: 8, c2: 15, r2: 11 },
  ]);

  // Tower B zone (North-Center, Blue): B708-B712
  stampRoom(g, 18, 3, 33, 14, "B", [
    { c1: 18, r1: 8, c2: 18, r2: 11 },
    { c1: 24, r1: 14, c2: 28, r2: 14 },
  ]);

  // Tower C zone (South-Center, Green): C714-C720
  stampRoom(g, 24, 17, 33, 34, "C", [
    { c1: 24, r1: 23, c2: 24, r2: 27 },
    { c1: 27, r1: 17, c2: 30, r2: 17 },
  ]);

  // Tower D zone (South-West L-shape, Peach): D721-D724 LEARNING RESOURCES CENTRE (LRC)!
  stampRoom(g, 3, 22, 23, 34, "D", [
    { c1: 10, r1: 22, c2: 14, r2: 22 },
    { c1: 23, r1: 24, c2: 23, r2: 28 },
  ]);

  // East Wing: IVE (LWL) 5-7/F (CAE LW545, Optics LW663, Watch LW6M66, Jewellery LW776-782)
  stampRoom(g, 37, 3, 47, 34, "L", [
    { c1: 37, r1: 10, c2: 37, r2: 13 },
    { c1: 37, r1: 24, c2: 37, r2: 27 },
  ]);

  // Skybridges linking Floating Platform to East IVE Wing
  fillRect(g, 33, 10, 37, 13, "K");
  fillRect(g, 33, 24, 37, 27, "K");

  // Encounter study alcoves
  fillRect(g, 5, 10, 12, 13, "t");
  fillRect(g, 20, 10, 29, 13, "t");
  fillRect(g, 5, 24, 14, 28, "t");
  fillRect(g, 26, 20, 31, 26, "t");
  fillRect(g, 39, 14, 45, 22, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 10, hRows: 5, tower: "A", code: "A701–A707", title: "7/F Design Studios 設計室", style: "studio", gcpIcon: "firestore" },
    { col: 19, row: 4, wCols: 13, hRows: 5, tower: "B", code: "B708–B712", title: "Floating Platform North 空中北翼", style: "studio", gcpIcon: "iam" },
    { col: 4, row: 29, wCols: 18, hRows: 4, tower: "D", code: "D721–D724", title: "LRC 學習資源中心 (Library)", style: "library", gcpIcon: "bigquery" },
    { col: 25, row: 28, wCols: 7, hRows: 5, tower: "C", code: "C714–C720", title: "South Studios 南翼室", style: "studio", gcpIcon: "pubsub" },
    { col: 38, row: 4, wCols: 8, hRows: 9, tower: "L", code: "LW545–LW663", title: "CAE · Applied Optics 光學室", style: "workshop", gcpIcon: "iam" },
    { col: 38, row: 24, wCols: 8, hRows: 9, tower: "L", code: "LW6M66 / LW779", title: "Watch 鐘錶 · Jewellery 珠寶", style: "workshop", gcpIcon: "firestore" },
  ];

  const gates = [
    { col: 17, row: 20, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 14, targetRow: 19, label: "↙ 天梯 SKY ESCALATOR · G/F" },
    { col: 1, row: 16, w: 2, h: 4, targetScene: "harbor", targetCol: 45, targetRow: 18, label: "◄ 3–4/F LABS · 三至四樓" },
    { col: 47, row: 17, w: 2, h: 4, targetScene: "ridge", targetCol: 4, targetRow: 18, label: "► 8/F SERVER & MIT · 八樓" },
  ];

  return {
    id: "forest",
    name: "5–7/F LRC · 五至七樓",
    floorCode: "5–7/F",
    badgeName: "LRC Badge 資源徽章",
    accent: "#14b8a6",
    courtType: null,
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 17, row: 24 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 21, row: 26 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 15, row: 26, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Sea-view Learning Resources Centre (D724) inside Coldefy's Floating White Sheet — query BigQuery & Firestore like a pro!" },
      { id: "lm-lw663", col: 42, row: 13, svc: "iam", label: "LW545–663 Optics & CAE · 光學", note: "IVE LWL 5–6/F: CAE/Machine Workshops (LW543–545), Applied Optics (LW663), CAD/CAM (LW654), Optical Fab (LW657)." },
      { id: "lm-watch", col: 42, row: 22, svc: "firestore", label: "LW6M66 Watch & LW779 Jewellery", note: "IVE LWL 6M–7/F: Watch Tech Workshop (LW6M66), EMT Office (LW6M74–75), and Jewellery Casting/RP (LW776–782)." },
    ],
    npc: {
      name: "MINER LEO",
      sprite: "./assets/firered/characters/engineer.png",
      col: 13,
      row: 23,
      dialogue:
        "You rode the Sky Escalator (天梯) up to the 7/F Floating Platform (空中平台)! Explore D724 LRC & IVE Optics/Jewellery, then head East to 8/F Server & MIT!",
    },
  };
}

// ===========================================================================
// 5. 8/F Server & MIT · 八樓 (PDF p.5 Bottom-Middle — Full Connected Platform!)
//    Tower A (A801-810 Yellow), Tower B (B812-816, B817 CENTRAL SERVER ROOM, B818 FM200),
//    Tower D (D823-834, D829 Fashion Archive), Tower C (C819 Principal/Staff, C820-822),
//    East IVE LWL Wing: LW883-895 Classrooms + LW896-897 MIT DEPT HQ!
// ===========================================================================
function buildCampus8F() {
  const g = createVoidGrid("#");

  // Full 8/F Floating Platform Perimeter (mirrors PDF p.5 8/F!)
  fillRect(g, 2, 2, 34, 35, ":");

  // Two symmetric architectural light-well courtyards (visible on PDF p.5 8/F!)
  fillRect(g, 9, 16, 15, 20, "#");
  fillRect(g, 23, 18, 26, 22, "#");

  // Tower A (Yellow, West-North): A801-A810 Design & Drawing Studios
  stampRoom(g, 3, 3, 16, 14, "A", [
    { c1: 16, r1: 8, c2: 16, r2: 11 },
    { c1: 5, r1: 14, c2: 8, r2: 14 },
  ]);

  // Tower B (Blue, Center-North): B812-B816 + B817 CENTRAL SERVER ROOM + B818 FM 200!
  stampRoom(g, 18, 3, 33, 16, "B", [
    { c1: 18, r1: 8, c2: 18, r2: 11 },
    { c1: 20, r1: 16, c2: 24, r2: 16 },
    { c1: 33, r1: 9, c2: 33, r2: 12 },
  ]);

  // Tower D (Peach, West-South): D823-D834, D829 Fashion Archive, D830 Gallery
  stampRoom(g, 3, 22, 21, 34, "D", [
    { c1: 5, r1: 22, c2: 8, r2: 22 },
    { c1: 16, r1: 22, c2: 19, r2: 22 },
    { c1: 21, r1: 27, c2: 21, r2: 30 },
  ]);

  // Tower C (Green, Center-South): C819 HKDI Principal/Staff, C820 Total Modeling, C822
  stampRoom(g, 23, 23, 33, 34, "C", [
    { c1: 23, r1: 27, c2: 23, r2: 30 },
    { c1: 27, r1: 23, c2: 30, r2: 23 },
    { c1: 33, r1: 27, c2: 33, r2: 30 },
  ]);

  // East Wing: IVE (LWL) 8/F — LW883-895 Classrooms & LW896-897 MIT DEPT HQ!
  stampRoom(g, 37, 3, 47, 34, "L", [
    { c1: 37, r1: 9, c2: 37, r2: 12 },
    { c1: 37, r1: 27, c2: 37, r2: 30 },
  ]);

  // East Skybridges into MIT Department Wing
  fillRect(g, 33, 9, 37, 12, "K");
  fillRect(g, 33, 27, 37, 30, "K");

  // Encounter zones (cyber-ops labs)
  fillRect(g, 5, 10, 14, 13, "t");
  fillRect(g, 20, 11, 29, 15, "t");
  fillRect(g, 6, 24, 15, 28, "t");
  fillRect(g, 25, 25, 31, 28, "t");
  fillRect(g, 39, 14, 45, 23, "t");

  const rooms = [
    { col: 4, row: 4, wCols: 11, hRows: 5, tower: "A", code: "A801–A810", title: "Design & Drawing 設計室", style: "studio", gcpIcon: "gke" },
    { col: 19, row: 4, wCols: 13, hRows: 6, tower: "B", code: "B817 / B818", title: "Central Server Room 中央伺服器房", style: "server", gcpIcon: "run" },
    { col: 4, row: 29, wCols: 16, hRows: 4, tower: "D", code: "D823–D834", title: "D829 Fashion Archive 時裝檔案庫", style: "gallery", gcpIcon: "secrets" },
    { col: 24, row: 29, wCols: 8, hRows: 4, tower: "C", code: "C819–C822", title: "HKDI Principal · C822 Media", style: "office", gcpIcon: "run" },
    { col: 38, row: 4, wCols: 8, hRows: 9, tower: "L", code: "LW883–LW895", title: "MIT Classrooms · Drawing 教室", style: "lab", gcpIcon: "bigquery" },
    { col: 38, row: 25, wCols: 8, hRows: 8, tower: "L", code: "LW896–LW897", title: "MIT Dept HQ 資訊科技系辦公室", style: "server", gcpIcon: "gke" },
  ];

  const gates = [
    { col: 1, row: 17, w: 2, h: 4, targetScene: "forest", targetCol: 45, targetRow: 18, label: "◄ 5–7/F LRC · 五至七樓" },
    { col: 17, row: 36, w: 4, h: 1, targetScene: "harbor", targetCol: 19, targetRow: 3, label: "▼ 3–4/F LABS · 三至四樓" },
    { col: 17, row: 1, w: 4, h: 1, targetScene: "sanctuary", targetCol: 19, targetRow: 34, label: "▲ 9–10/F ROOF · 天台球場" },
  ];

  return {
    id: "ridge",
    name: "8/F Server & MIT · 八樓",
    floorCode: "8/F",
    badgeName: "MIT Badge 科技徽章",
    accent: "#6366f1",
    courtType: null,
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 19, row: 19 },
    cloudStop: { id: "stop-ridge", name: "B817 Server Stop 伺服器補給站", col: 21, row: 17 },
    gcpLandmarks: [
      { id: "lm-b817", col: 25, row: 13, svc: "run", label: "B817 Server & B818 FM200", note: "Central Server Room (B817), Server Staff Office (B817a) & FM 200 Cylinder Room (B818) — campus IT core!" },
      { id: "lm-mit-hq", col: 42, row: 23, svc: "gke", label: "LW896–897 MIT HQ · 資訊科技系", note: "Department of Multimedia & Internet Technology (MIT) Staff HQ (LW896–897, Head LW896a, PL LW896b)." },
      { id: "lm-d829", col: 12, row: 26, svc: "secrets", label: "D829 Fashion Archive · 檔案庫", note: "D829 Fashion Archive, D830 Fashion Gallery & C819 HKDI Principal / PID Offices." },
    ],
    npc: {
      name: "LEADER SORA",
      sprite: "./assets/firered/characters/leader.png",
      col: 18,
      row: 19,
      dialogue:
        "8/F Server & MIT (B817 中央伺服器房 · LW896 MIT 系)! Purify Cloud Run & Secret Manager CloudMon here, then head up to the 9–10/F Rooftop Tennis Arena!",
    },
  };
}

// ===========================================================================
// 6. 9–10/F Roof · 天台球場 (PDF p.5 Right Column — Rooftop Pavilions + Tennis & BBQ!)
//    HKDI Rooftop Terrace with skylight grids (#) + B940/B1041 (Blue), C936/C1038 (Green),
//    D938/D1039 HKDI Conference Room (Peach), linked via rooftop bridge to
//    IVE LWL 9/F: LW998 TENNIS COURT (real tournament court!) + BBQ Area + LW999!
// ===========================================================================
function buildCampus9F10F() {
  const g = createVoidGrid(".");

  // Outer roof parapet
  fillRect(g, 0, 0, 49, 0, "#");
  fillRect(g, 0, 37, 49, 37, "#");
  fillRect(g, 0, 0, 0, 37, "#");
  fillRect(g, 49, 0, 49, 37, "#");

  // Rooftop skylight voids over 8/F (visible as gridded skylights on PDF p.5 9/F–10/F!)
  fillRect(g, 4, 4, 15, 13, "#");
  fillRect(g, 11, 16, 17, 20, "#");

  // Main Rooftop Promenade
  fillRect(g, 17, 3, 21, 35, ":");
  fillRect(g, 3, 21, 35, 24, ":");

  // Tower B Roof Pavilion (Blue): B940 LC & B1041 DFS Dept
  stampRoom(g, 20, 3, 32, 14, "B", [
    { c1: 24, r1: 14, c2: 28, r2: 14 },
    { c1: 32, r1: 8, c2: 32, r2: 11 },
  ]);

  // Tower D Roof Pavilion (Peach): D938 FID & D1039 HKDI Conference Room
  stampRoom(g, 4, 25, 18, 35, "D", [
    { c1: 9, r1: 25, c2: 13, r2: 25 },
    { c1: 18, r1: 28, c2: 18, r2: 31 },
  ]);

  // Tower C Roof Pavilion (Green): C936 PID & C1038 CDM Dept
  stampRoom(g, 22, 25, 33, 35, "C", [
    { c1: 26, r1: 25, c2: 29, r2: 25 },
    { c1: 22, r1: 28, c2: 22, r2: 31 },
  ]);

  // East Wing Rooftop: IVE (LWL) 9/F — LW998 TENNIS COURT + BBQ AREA + LW999!
  stampRoom(g, 36, 3, 47, 34, "L", [
    { c1: 36, r1: 10, c2: 36, r2: 13 },
    { c1: 36, r1: 21, c2: 36, r2: 24 },
  ]);
  // Real LW998 Rooftop Tennis Court (walkable tournament blue-green court!)
  fillRect(g, 38, 5, 45, 20, "Q");

  // Rooftop Skybridge to Tennis Court & BBQ Deck
  fillRect(g, 32, 10, 36, 13, "K");
  fillRect(g, 33, 21, 36, 24, "K");

  // Rooftop garden encounter zones & BBQ terrace
  fillRect(g, 22, 16, 31, 20, "t");
  fillRect(g, 5, 16, 9, 20, "t");
  fillRect(g, 38, 22, 45, 26, "t");

  const rooms = [
    { col: 21, row: 4, wCols: 10, hRows: 6, tower: "B", code: "B940 / B1041", title: "LC · DFS 設計基礎學系", style: "office", gcpIcon: "monitoring" },
    { col: 5, row: 29, wCols: 12, hRows: 5, tower: "D", code: "D938 / D1039", title: "FID · HKDI Conf. 會議室", style: "office", gcpIcon: "agentplatform" },
    { col: 23, row: 29, wCols: 9, hRows: 5, tower: "C", code: "C936 / C1038", title: "PID · CDM 傳意設計系", style: "office", gcpIcon: "logging" },
    { col: 38, row: 28, wCols: 8, hRows: 5, tower: "L", code: "LW998–LW999", title: "BBQ Area 燒烤場 · Common Rm", style: "cafe", gcpIcon: "gemma" },
  ];

  const gates = [
    { col: 17, row: 36, w: 4, h: 1, targetScene: "ridge", targetCol: 17, targetRow: 3, label: "▼ 8/F SERVER & MIT · 八樓" },
  ];

  return {
    id: "sanctuary",
    name: "9–10/F Roof · 天台球場",
    floorCode: "9–10/F",
    badgeName: "Summit Badge 巔峰徽章",
    accent: "#f43f5e",
    courtType: "tennis",
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 19, row: 23 },
    cloudStop: { id: "stop-sanctuary", name: "LW999 Rooftop Stop 天台補給站", col: 34, row: 22 },
    gcpLandmarks: [
      { id: "lm-lw998", col: 41, row: 12, svc: "agentplatform", label: "LW998 Tennis Court · 天台網球場", note: "IVE LWL 9/F Rooftop Tennis Court & BBQ Area (LW998) — the Championship Boss Arena overlooking Tseung Kwan O!" },
      { id: "lm-d1039", col: 11, row: 27, svc: "monitoring", label: "D1039 HKDI Conf. · 會議室", note: "10/F HKDI Conference Room (D1039) & Meeting Rooms (D1039e–f) — master Cloud Monitoring & SLOs!" },
      { id: "lm-depts", col: 26, row: 12, svc: "logging", label: "9–10/F Depts · 學系辦公室", note: "Language Centre (B940), PID (C936), FID (D938), DFS (B1041), and CDM (C1038)." },
    ],
    npc: {
      name: "SUMMIT SAGE",
      sprite: "./assets/firered/characters/nurse.png",
      col: 21,
      row: 22,
      dialogue:
        "Welcome to the 9–10/F Rooftop Arena (LW998 天台網球場 · D1039 會議室)! Defeat the final Cloud Monitoring & Logging bosses for the Summit Badge!",
    },
  };
}

export const SCENES = {
  cloudstarter: buildCampusGF(),
  route1: buildCampus1F2F(),
  harbor: buildCampus3F4F(),
  forest: buildCampus5F7F(),
  ridge: buildCampus8F(),
  sanctuary: buildCampus9F10F(),
};

export const SCENE_ORDER = ["cloudstarter", "route1", "harbor", "forest", "ridge", "sanctuary"];
