// HKDI & IVE (Lee Wai Lee) Campus — 6-scene bilingual (EN/TC) RPG world
// Architectural layout inspired by Coldefy & Associés' "Floating White Sheet" (飄浮的白紙):
//   West: HKDI 4 Towers (A / B / C / D) around the central plaza & iconic Sky Escalator (天梯)
//   East: IVE (Lee Wai Lee) Wing (LW*) connected by skybridges (天橋)
// Each scene is 50 cols x 38 rows (2400 x 1824 px at TILE_SIZE = 48).

export const SCENE_COLS = 50;
export const SCENE_ROWS = 38;
export const TILE_SIZE = 48;

function createBaseGrid() {
  const g = Array.from({ length: SCENE_ROWS }, () => Array(SCENE_COLS).fill("."));
  for (let r = 0; r < SCENE_ROWS; r++) {
    for (let c = 0; c < SCENE_COLS; c++) {
      if (r === 0 || r === SCENE_ROWS - 1 || c === 0 || c === SCENE_COLS - 1) {
        g[r][c] = "T";
      }
    }
  }
  return g;
}

function fillRect(g, c1, r1, c2, r2, ch) {
  for (let r = Math.max(1, r1); r <= Math.min(SCENE_ROWS - 2, r2); r++) {
    for (let c = Math.max(1, c1); c <= Math.min(SCENE_COLS - 2, c2); c++) {
      g[r][c] = ch;
    }
  }
}

// Shared campus spine: 4-Tower HKDI courtyards + Design Boulevard + East IVE (LWL) Skybridges
function stampCampusSpine(g, { withGrass = true, withPool = false } = {}) {
  // West Design Boulevard (設計大道) connecting Towers A/B (north) & D/C (south)
  fillRect(g, 17, 3, 20, 34, ":");
  fillRect(g, 5, 17, 46, 20, ":");
  // East IVE (Lee Wai Lee) Wing spine (李惠利大樓走廊)
  fillRect(g, 38, 4, 41, 33, ":");
  // Skybridge plazas linking HKDI Towers B/C to IVE (LWL)
  fillRect(g, 31, 10, 38, 12, ":");
  fillRect(g, 31, 25, 38, 27, ":");

  // Subtle decorative landscaping & planters
  fillRect(g, 13, 15, 15, 16, "F");
  fillRect(g, 22, 22, 25, 23, "F");
  fillRect(g, 14, 29, 16, 29, "f");
  fillRect(g, 22, 8, 26, 8, "f");
  g[16][21] = "s";
  g[21][16] = "s";

  if (withPool) {
    // 1/F Swimming Pool (D114 游泳池)
    fillRect(g, 5, 26, 12, 32, "W");
  }

  if (withGrass) {
    // Courtyard lawns / study alcoves (encounter tall grass)
    fillRect(g, 5, 22, 12, 25, "t");
    fillRect(g, 23, 28, 32, 32, "t");
    fillRect(g, 23, 5, 32, 9, "t");
    fillRect(g, 43, 22, 47, 29, "t");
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

// 1. G/F Plaza · 地下廣場 (Starter Hub + MTR A2 + Express Sky Escalator)
function buildCampusGF() {
  const g = createBaseGrid();
  stampCampusSpine(g);
  // Central Plaza welcome flowers (中央廣場)
  fillRect(g, 14, 21, 16, 23, "F");
  fillRect(g, 22, 14, 26, 16, "F");
  // Sloping podium lawn near King Ling Rd / MTR Exit A2
  fillRect(g, 4, 4, 9, 10, "t");

  const buildings = [
    { img: "house", col: 7, row: 7, wCols: 5, hRows: 5, label: "Tower A · A004 Auditorium 綜藝館", gcpIcon: "gcp-cloud" },
    { img: "center", col: 21, row: 10, wCols: 4, hRows: 5, label: "Tower B · B002 Cafeteria 飯堂", gcpIcon: "iam" },
    { img: "mart", col: 7, row: 26, wCols: 4, hRows: 5, label: "Tower D · D001 HKDI Gallery 展館", gcpIcon: "gemma" },
    { img: "house", col: 39, row: 6, wCols: 5, hRows: 5, label: "IVE LWL · LW007 Food+ 餐廳", gcpIcon: "workflows" },
  ];

  const gates = [
    { col: 17, row: 1, w: 4, h: 1, targetScene: "route1", targetCol: 18, targetRow: 35, label: "▲ 1–2/F STUDIOS · 一至二樓" },
    { col: 48, row: 17, w: 1, h: 4, targetScene: "harbor", targetCol: 2, targetRow: 18, label: "► 3–4/F LABS · 三至四樓" },
    { col: 23, row: 1, w: 4, h: 1, targetScene: "forest", targetCol: 24, targetRow: 35, label: "▲ 天梯 ESCALATOR · 7/F LRC" },
  ];

  return {
    id: "cloudstarter",
    name: "G/F Plaza · 地下廣場",
    badgeName: "Campus Badge 校園徽章",
    accent: "#38bdf8",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 19, row: 21 },
    cloudStop: { id: "stop-cloudstarter", name: "Food+ / Cafeteria Stop 飯堂補給站", col: 26, row: 19 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 12, row: 18, svc: "gcp-cloud", label: "MTR TKL Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 (調景嶺站 A2 出口): Footbridge leads straight into the HKDI & IVE (LWL) Design Boulevard." },
      { id: "lm-gallery", col: 12, row: 28, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery & d-mart (D001–D002): Public contemporary design exhibition space at the base of Tower D." },
      { id: "lm-escalator", col: 24, row: 12, svc: "workflows", label: "Sky Escalator · 天梯 (1–7/F)", note: "Iconic 51–60m outdoor diagonal Sky Escalator (全港最長室外天梯): Express link from G/F Plaza to 7/F LRC, like Cloud Workflows orchestrating each phase!" },
      { id: "lm-lw007", col: 36, row: 18, svc: "iam", label: "LW007 Food+ & M/F Admin", note: "IVE (Lee Wai Lee) Ground Wing (LW001–LW007 & M/F): Lecture Theatre, First Aid, Secretariat, and Food+ café." },
    ],
    npc: {
      name: "PROF. CLOUD",
      sprite: "./assets/firered/characters/prof.png",
      col: 18,
      row: 19,
      dialogue:
        "Welcome to HKDI & IVE (Lee Wai Lee) · 歡迎來到知專及李惠利校園! Connect your GCP Project, then take the Sky Escalator (天梯) to 7/F LRC or explore 1–2/F Studios!",
    },
  };
}

// 2. 1–2/F Studios · 一至二樓 (Student Life, Pool, Basketball, Apple Shop)
function buildCampus1F2F() {
  const g = createBaseGrid();
  stampCampusSpine(g, { withGrass: true, withPool: true });

  const buildings = [
    { img: "mart", col: 8, row: 6, wCols: 4, hRows: 5, label: "Tower A · A112 Apple Shop 蘋果中心", gcpIcon: "compute" },
    { img: "center", col: 22, row: 10, wCols: 4, hRows: 5, label: "Tower B · B115 Fitness 健身室", gcpIcon: "run" },
    { img: "house", col: 28, row: 25, wCols: 5, hRows: 5, label: "Tower C · C112 Basketball 籃球場", gcpIcon: "pubsub" },
    { img: "house", col: 40, row: 7, wCols: 5, hRows: 5, label: "IVE LWL · LW113 Career 發展中心", gcpIcon: "scheduler" },
  ];

  const gates = [
    { col: 17, row: 36, w: 4, h: 1, targetScene: "cloudstarter", targetCol: 19, targetRow: 3, label: "▼ G/F PLAZA · 地下廣場" },
    { col: 17, row: 1, w: 4, h: 1, targetScene: "harbor", targetCol: 19, targetRow: 35, label: "▲ 3–4/F LABS · 三至四樓" },
    { col: 48, row: 17, w: 1, h: 4, targetScene: "forest", targetCol: 2, targetRow: 18, label: "► 5–7/F LRC · 五至七樓" },
  ];

  return {
    id: "route1",
    name: "1–2/F Studios · 一至二樓",
    badgeName: "Studio Badge 設計徽章",
    accent: "#22c55e",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 19, row: 20 },
    cloudStop: { id: "stop-route1", name: "A111 SAO Stop 學生事務補給站", col: 15, row: 18 },
    gcpLandmarks: [
      { id: "lm-sao", col: 13, row: 12, svc: "compute", label: "A111 Student Affairs · 學生事務處", note: "A111 SAO & A112 Apple Shop (Computer Service Centre): Campus hub for student life, devices, and starter compute labs." },
      { id: "lm-pool", col: 13, row: 28, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Indoor Swimming Pool & D215 Knitwear Workshop: Flows smoothly like async Pub/Sub event streams." },
      { id: "lm-bball", col: 26, row: 28, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C112 Basketball Court & C213 Wood Workshop: High-energy arena mirroring serverless Cloud Run autoscaling." },
      { id: "lm-lw113", col: 37, row: 12, svc: "scheduler", label: "LW113–221 IVE Wing · 李惠利翼", note: "LW113 Career Dev Centre, LW214 Optical Shop & LW216 Ceramic/Kiln Workshop." },
    ],
    npc: {
      name: "RANGER MEI",
      sprite: "./assets/firered/characters/ranger.png",
      col: 21,
      row: 19,
      dialogue:
        "1–2/F Studios · 一至二樓 is packed with Pub/Sub & Compute CloudMon! Pass A112 Apple Shop, D114 Pool, and head up to 3–4/F Labs!",
    },
  };
}

// 3. 3–4/F Labs · 三至四樓 (Digital Studios, Computer Labs, MIT Office LW333)
function buildCampus3F4F() {
  const g = createBaseGrid();
  stampCampusSpine(g);

  const buildings = [
    { img: "house", col: 7, row: 6, wCols: 5, hRows: 5, label: "Tower A · A327 Media / A433 Lab", gcpIcon: "storage" },
    { img: "center", col: 22, row: 10, wCols: 4, hRows: 5, label: "Tower B · B320 Web Lab 網頁室", gcpIcon: "vpc" },
    { img: "mart", col: 28, row: 25, wCols: 4, hRows: 5, label: "Tower C · C316 Rapid Proto 快速原型", gcpIcon: "artifactregistry" },
    { img: "house", col: 40, row: 7, wCols: 5, hRows: 5, label: "IVE LWL · LW322–333 MIT 電腦室", gcpIcon: "nat" },
  ];

  const gates = [
    { col: 1, row: 17, w: 1, h: 4, targetScene: "cloudstarter", targetCol: 46, targetRow: 18, label: "◄ G/F PLAZA · 地下廣場" },
    { col: 17, row: 36, w: 4, h: 1, targetScene: "route1", targetCol: 19, targetRow: 3, label: "▼ 1–2/F STUDIOS · 一至二樓" },
    { col: 17, row: 1, w: 4, h: 1, targetScene: "ridge", targetCol: 19, targetRow: 35, label: "▲ 8/F SERVER & MIT · 八樓" },
    { col: 48, row: 17, w: 1, h: 4, targetScene: "forest", targetCol: 2, targetRow: 18, label: "► 5–7/F LRC · 五至七樓" },
  ];

  return {
    id: "harbor",
    name: "3–4/F Labs · 三至四樓",
    badgeName: "Lab Badge 實驗徽章",
    accent: "#0ea5e9",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 19, row: 19 },
    cloudStop: { id: "stop-harbor", name: "B320 Web Lab Stop 網頁室補給站", col: 26, row: 18 },
    gcpLandmarks: [
      { id: "lm-a433", col: 13, row: 12, svc: "storage", label: "A327/A433 Labs · 互動媒體及電腦室", note: "Interactive Media Lab (A327), Digital Audio/Music Studios (A321–329, A430–432), and Computer Lab (A433)." },
      { id: "lm-b320", col: 25, row: 16, svc: "vpc", label: "B320 Multimedia Web Lab · 多媒體室", note: "Tower B (B319–320, B421): Web networking, VPC routing, firewall rules, and Cloud NAT challenges." },
      { id: "lm-c316", col: 26, row: 28, svc: "artifactregistry", label: "C316/D317 Workshops · 原型及時裝", note: "Rapid Prototyping (C316), Plastic/Spray Workshops (C317, C418), and Fashion Tech Labs (D317–318, D419–420)." },
      { id: "lm-lw333", col: 37, row: 12, svc: "nat", label: "LW322–333 Computer Lab & MIT", note: "IVE LWL 3–4/F: Computer Labs (LW322–332), MIT Staff Office (LW333), and BA Dept (LW441–442)." },
    ],
    npc: {
      name: "ENGINEER KAI",
      sprite: "./assets/firered/characters/worker.png",
      col: 21,
      row: 20,
      dialogue:
        "3–4/F Labs · 三至四樓 connects Tower A/B/C/D studios with IVE MIT Labs (LW322–333)! Great spot for Storage & VPC missions!",
    },
  };
}

// 4. 5–7/F LRC · 五至七樓 (Trades, Optics, Watch Tech, D724 Learning Resources Centre)
function buildCampus5F7F() {
  const g = createBaseGrid();
  stampCampusSpine(g);

  const buildings = [
    { img: "center", col: 10, row: 25, wCols: 5, hRows: 5, label: "Tower D · D724 LRC 學習資源中心", gcpIcon: "bigquery" },
    { img: "house", col: 7, row: 6, wCols: 5, hRows: 5, label: "Tower A · A701–707 Studios 設計室", gcpIcon: "firestore" },
    { img: "mart", col: 22, row: 10, wCols: 4, hRows: 5, label: "Tower B · B708–712 / C714–720", gcpIcon: "iam" },
    { img: "house", col: 40, row: 7, wCols: 5, hRows: 5, label: "IVE LWL · LW663 Optics / LW779", gcpIcon: "pubsub" },
  ];

  const gates = [
    { col: 23, row: 36, w: 4, h: 1, targetScene: "cloudstarter", targetCol: 24, targetRow: 3, label: "▼ 天梯 ESCALATOR · G/F PLAZA" },
    { col: 1, row: 17, w: 1, h: 4, targetScene: "harbor", targetCol: 46, targetRow: 18, label: "◄ 3–4/F LABS · 三至四樓" },
    { col: 48, row: 17, w: 1, h: 4, targetScene: "ridge", targetCol: 2, targetRow: 18, label: "► 8/F SERVER & MIT · 八樓" },
  ];

  return {
    id: "forest",
    name: "5–7/F LRC · 五至七樓",
    badgeName: "LRC Badge 資源徽章",
    accent: "#14b8a6",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 19, row: 20 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 16, row: 24 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 16, row: 27, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Floating Sky Platform (空中平台) sea-view library — query knowledge here like BigQuery analytics & Firestore indexes!" },
      { id: "lm-lw663", col: 36, row: 12, svc: "iam", label: "LW545–663 Engineering & Optics", note: "IVE LWL 5–6/F: CAE/Machine Workshops (LW543–545), Applied Optics Lab (LW663), CAD/CAM (LW654), Optical Fab (LW657)." },
      { id: "lm-watch", col: 36, row: 24, svc: "firestore", label: "LW6M66 Watch & LW779 Jewellery", note: "IVE LWL 6M–7/F: Watch Tech Workshop (LW6M66), EMT Office (LW6M74–75), and Jewellery Casting/RP (LW776–782)." },
    ],
    npc: {
      name: "MINER LEO",
      sprite: "./assets/firered/characters/engineer.png",
      col: 21,
      row: 19,
      dialogue:
        "Welcome to the Floating Platform (5–7/F LRC · 空中平台)! Check D724 LRC for BigQuery, Firestore & IAM CloudMon, then cross East to 8/F Server & MIT!",
    },
  };
}

// 5. 8/F Server & MIT · 八樓 (Central Server Room B817, FM 200 B818, MIT HQ LW896-897)
function buildCampus8F() {
  const g = createBaseGrid();
  stampCampusSpine(g);

  const buildings = [
    { img: "center", col: 21, row: 10, wCols: 5, hRows: 5, label: "Tower B · B817 Server Room 伺服器房", gcpIcon: "run" },
    { img: "house", col: 7, row: 6, wCols: 5, hRows: 5, label: "Tower A · A801–810 Design 設計室", gcpIcon: "gke" },
    { img: "mart", col: 7, row: 25, wCols: 5, hRows: 5, label: "Tower D · D829 Fashion Archive 檔案庫", gcpIcon: "secrets" },
    { img: "house", col: 39, row: 7, wCols: 6, hRows: 5, label: "IVE LWL · LW896–897 MIT HQ", gcpIcon: "bigquery" },
  ];

  const gates = [
    { col: 17, row: 36, w: 4, h: 1, targetScene: "harbor", targetCol: 19, targetRow: 3, label: "▼ 3–4/F LABS · 三至四樓" },
    { col: 1, row: 17, w: 1, h: 4, targetScene: "forest", targetCol: 46, targetRow: 18, label: "◄ 5–7/F LRC · 五至七樓" },
    { col: 17, row: 1, w: 4, h: 1, targetScene: "sanctuary", targetCol: 19, targetRow: 35, label: "▲ 9–10/F ROOF · 天台球場" },
  ];

  return {
    id: "ridge",
    name: "8/F Server & MIT · 八樓",
    badgeName: "MIT Badge 科技徽章",
    accent: "#6366f1",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 19, row: 20 },
    cloudStop: { id: "stop-ridge", name: "B817 Server Stop 伺服器補給站", col: 27, row: 18 },
    gcpLandmarks: [
      { id: "lm-b817", col: 23, row: 16, svc: "run", label: "B817 Central Server · 中央伺服器房", note: "Central Server Room (B817) & FM 200 Cylinder Room (B818): Heart of campus IT — Cloud Run, GKE & security!" },
      { id: "lm-mit-hq", col: 36, row: 12, svc: "gke", label: "LW896–897 MIT Dept HQ · 資訊科技系", note: "Department of Multimedia & Internet Technology (MIT) Staff HQ (LW896–897) & classrooms (LW883–895)." },
      { id: "lm-d829", col: 13, row: 27, svc: "secrets", label: "D829 Fashion Archive · 時裝檔案庫", note: "D829 Fashion Archive, D830 Gallery & C819 HKDI Principal/PID Offices." },
    ],
    npc: {
      name: "LEADER SORA",
      sprite: "./assets/firered/characters/leader.png",
      col: 21,
      row: 19,
      dialogue:
        "You reached 8/F Server & MIT (B817 中央伺服器房 · LW896 MIT)! Purify Cloud Run & Secret Manager CloudMon here, then climb to the 9–10/F Rooftop Arena!",
    },
  };
}

// 6. 9–10/F Roof · 天台球場 (Tennis Court LW998, BBQ Area, Conf D1039 — Final Boss Arena)
function buildCampus9F10F() {
  const g = createBaseGrid();
  stampCampusSpine(g);
  // Highlight rooftop BBQ & Tennis Court plaza (LW998 網球場及燒烤場)
  fillRect(g, 38, 12, 46, 22, "F");

  const buildings = [
    { img: "center", col: 21, row: 8, wCols: 5, hRows: 5, label: "Tower D · D1039 HKDI Conf. 會議室", gcpIcon: "agentplatform" },
    { img: "house", col: 7, row: 7, wCols: 5, hRows: 5, label: "Tower B/C · B1041 DFS / C1038 CDM", gcpIcon: "monitoring" },
    { img: "mart", col: 7, row: 25, wCols: 5, hRows: 5, label: "9/F · C936 PID / D938 FID", gcpIcon: "logging" },
    { img: "house", col: 39, row: 6, wCols: 6, hRows: 5, label: "IVE LWL · LW998 Tennis 網球場", gcpIcon: "gemma" },
  ];

  const gates = [
    { col: 17, row: 36, w: 4, h: 1, targetScene: "ridge", targetCol: 19, targetRow: 3, label: "▼ 8/F SERVER & MIT · 八樓" },
  ];

  return {
    id: "sanctuary",
    name: "9–10/F Roof · 天台球場",
    badgeName: "Summit Badge 巔峰徽章",
    accent: "#f43f5e",
    grid: finalizeGrid(g, gates),
    buildings,
    gates,
    spawn: { col: 19, row: 21 },
    cloudStop: { id: "stop-sanctuary", name: "LW999 Common Room Stop 休息室補給", col: 27, row: 18 },
    gcpLandmarks: [
      { id: "lm-lw998", col: 36, row: 12, svc: "agentplatform", label: "LW998 Tennis & BBQ · 網球場及燒烤場", note: "IVE LWL 9/F Rooftop Tennis Court & BBQ Area (LW998–999): The ultimate HKDI/LWL boss arena!" },
      { id: "lm-d1039", col: 23, row: 14, svc: "monitoring", label: "D1039 HKDI Conference · 會議室", note: "10/F HKDI Conference Room (D1039): Executive view over Tseung Kwan O — master Cloud Monitoring & Logging here!" },
      { id: "lm-depts", col: 13, row: 12, svc: "logging", label: "9–10/F Depts · 各學系辦公室", note: "Language Centre (B940), PID (C936), FID (D938), DFS (B1041), and CDM (C1038)." },
    ],
    npc: {
      name: "SUMMIT SAGE",
      sprite: "./assets/firered/characters/nurse.png",
      col: 21,
      row: 19,
      dialogue:
        "Welcome to the 9–10/F Rooftop Summit (LW998 網球場 · D1039 會議室)! Conquer Cloud Monitoring & Logging to claim the final Summit Badge!",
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
