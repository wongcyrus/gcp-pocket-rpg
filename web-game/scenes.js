// HKDI & IVE (Lee Wai Lee) Campus — True Floorplan-Accurate Bilingual (EN/TC) World
// Every single floor (31 scenes) faithfully reproduces the exact room-by-room layout
// from the official HKDI & IVE (Lee Wai Lee) campus directory floorplans:
//   - G/F Plaza: Ground courtyard (NO bridge) + all individual rooms A001–A008, B001–B004, C001–C008, D001–D006, LW001–LW007
//   - 1/F Podium: Solid podium deck + D114 Swimming Pool + C112 Basketball Court + 1/F Link-Bridge + LW110–LW113
//   - 2/F–6/F: 4 independent square HKDI pillars (A/B/C/D) + IVE wing (LW3–LW6M) with exact individual rooms & vertical lift shafts
//              (ONLY 2C connects via the 2/F Link-Bridge to LW2; 2A, 2B, 2D & 3/F–6M/F have ZERO horizontal crossing!)
//   - 7/F & 8/F Floating Tabletop (空中平台): All 27 rooms on 7/F & all 40 rooms on 8/F + Link-Bridges to IVE
//   - 9/F Roof: HKDI B940/C936/D938 + 9/F Link-Bridge + IVE LW998 Tennis Court & BBQ Area
//   - 10/F Top: HKDI B1041 DFS, C1038 CDM, D1039 Conference Room (IVE ends at 9/F)
// Grid: 76 cols x 54 rows (3648 x 2592 px at TILE_SIZE = 48).

export const SCENE_COLS = 76;
export const SCENE_ROWS = 54;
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

function sanitizeTour3dUrl(url) {
  return typeof url === "string" && /^https:\/\/[^\s]+$/.test(url.trim()) ? url.trim() : null;
}

// Stamp a real walled room with doorway(s) AND register its architectural room plaque
function addRoom(g, rooms, { c1, r1, c2, r2, tower, code, title = "", style = "studio", gcpIcon = "gcp-cloud", doors = [], studyZone = false, floorOverride = null, tour3dUrl = null, tour3dUrlTc = null, tour3dEmbeddable = false }) {
  const floorCh = floorOverride || tower;
  stampRoom(g, c1, r1, c2, r2, floorCh, doors);
  const wCols = c2 - c1 - 1;
  const hRows = r2 - r1 - 1;
  if (studyZone && wCols >= 4 && hRows >= 4 && !floorOverride) {
    fillRect(g, c1 + 2, r1 + 2, c2 - 2, r2 - 2, "t");
  }
  if (wCols > 0 && hRows > 0) {
    const safeTourUrl = sanitizeTour3dUrl(tour3dUrl);
    const safeTourUrlTc = sanitizeTour3dUrl(tour3dUrlTc);
    const roomObj = {
      col: c1 + 1,
      row: r1 + 1,
      wCols,
      hRows,
      tower,
      code,
      title,
      style,
      gcpIcon,
    };
    if (safeTourUrl) {
      roomObj.tour3dUrl = safeTourUrl;
      if (safeTourUrlTc) roomObj.tour3dUrlTc = safeTourUrlTc;
      roomObj.tour3dEmbeddable = Boolean(tour3dEmbeddable);
    }
    rooms.push(roomObj);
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

// Default lobby spawn inside each independent pillar / IVE wing
function getPillarLobbySpawn(towerCode) {
  if (towerCode === "A") return { col: 25, row: 25 };
  if (towerCode === "B" || towerCode === "D") return { col: 49, row: 26 };
  if (towerCode === "C") return { col: 37, row: 11 };
  return { col: 37, row: 26 }; // IVE (L)
}

// ===========================================================================
// Reusable Custom Pillar Shell (2A–6D):
// Draws ONE solid single-color pillar surrounded by dark # sky, places the
// real PDF Lift Lobby on the exact side (A=West, B/D=East, C=North), and lets
// each floor draw its EXACT individual rooms from the official floorplans!
// ===========================================================================
function buildCustomPillarScene({
  id,
  apiScene,
  towerCode,
  floorLabel,
  name,
  accent,
  headerText,
  bounds,
  lobbyRect,
  upScene,
  upLabel,
  upCol,
  upRow,
  downScene,
  downLabel,
  downCol,
  downRow,
  upGate,
  downGate,
  spawn,
  stop,
  landmark,
  npc,
  lobbyLabelPos,
  buildRooms,
}) {
  const g = createVoidGrid("#");
  const defaultLobby = getPillarLobbySpawn(towerCode);
  const rooms = [];

  stampRoom(g, bounds.c1, bounds.r1, bounds.c2, bounds.r2, towerCode, []);
  fillRect(g, lobbyRect.c1, lobbyRect.r1, lobbyRect.c2, lobbyRect.r2, ":");
  buildRooms(g, rooms);

  const gates = [];
  if (upScene) {
    gates.push({ ...upGate, targetScene: upScene, targetCol: upCol ?? defaultLobby.col, targetRow: upRow ?? defaultLobby.row, label: upLabel });
  }
  if (downScene) {
    gates.push({ ...downGate, targetScene: downScene, targetCol: downCol ?? defaultLobby.col, targetRow: downRow ?? defaultLobby.row, label: downLabel });
  }
  // Recess every pillar lift gate flush against a solid north structural wall
  for (const gate of gates) {
    const northRow = gate.row - 1;
    let allWall = true;
    for (let c = gate.col; c < gate.col + gate.w; c++) {
      if (g[northRow]?.[c] !== "=" && g[northRow]?.[c] !== "#") allWall = false;
    }
    if (!allWall && northRow >= bounds.r1) {
      fillRect(g, gate.col, northRow, gate.col + gate.w - 1, northRow, "=");
    }
  }

  return {
    id,
    apiScene,
    building: towerCode === "L" ? "IVE" : "HKDI",
    shafts: [towerCode === "L" ? "LW" : towerCode],
    pillarShaft: towerCode === "L" ? "LW" : towerCode,
    name,
    floorCode: floorLabel,
    badgeName: `${floorLabel} Badge`,
    accent,
    courtType: null,
    buildingHeaders: [{ col: bounds.c1, wCols: bounds.c2 - bounds.c1 + 1, text: headerText }],
    bridgeLabels: [{ col: lobbyLabelPos.col, row: lobbyLabelPos.row, text: `${floorLabel} LIFT LOBBY\n獨立垂直柱` }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn,
    cloudStop: { id: `stop-${id}`, name: `${floorLabel} Lift Stop 補給站`, col: stop.col, row: stop.row },
    gcpLandmarks: [landmark],
    npc,
  };
}

// Helper for IVE (Lee Wai Lee) Tall Rectangular Wing (LW3, LW4, LW5, LW6, LW6M)
// Exact PDF architecture: West classroom column + Central N-S corridor + East classroom column
function buildIveWingScene({
  id,
  apiScene,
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
  westRooms,
  eastRooms,
  landmark,
  extraLandmarks = [],
  npc,
}) {
  const g = createVoidGrid("#");
  const rooms = [];
  // IVE Wing shell: cols 19..56, rows 3..50 (central corridor cols 36..39)
  stampRoom(g, 19, 3, 56, 50, "L", []);
  fillRect(g, 36, 4, 39, 49, ":");

  // Stamp exact West column rooms (doors open East into col 36 corridor)
  for (const r of westRooms) {
    const midR = Math.floor((r.r1 + r.r2) / 2);
    addRoom(g, rooms, {
      c1: 20, r1: r.r1, c2: 36, r2: r.r2,
      tower: "L", code: r.code, title: r.title || "", style: r.style || "lab", gcpIcon: r.gcpIcon || "storage",
      doors: [{ c1: 36, r1: Math.max(r.r1 + 1, midR - 1), c2: 36, r2: Math.min(r.r2 - 1, midR + 1) }],
      studyZone: Boolean(r.studyZone),
      tour3dUrl: r.tour3dUrl || null,
      tour3dUrlTc: r.tour3dUrlTc || null,
      tour3dEmbeddable: Boolean(r.tour3dEmbeddable),
    });
  }
  // Stamp exact East column rooms (doors open West into col 39 corridor)
  for (const r of eastRooms) {
    const midR = Math.floor((r.r1 + r.r2) / 2);
    addRoom(g, rooms, {
      c1: 39, r1: r.r1, c2: 55, r2: r.r2,
      tower: "L", code: r.code, title: r.title || "", style: r.style || "lab", gcpIcon: r.gcpIcon || "vpc",
      doors: [{ c1: 39, r1: Math.max(r.r1 + 1, midR - 1), c2: 39, r2: Math.min(r.r2 - 1, midR + 1) }],
      studyZone: Boolean(r.studyZone),
      tour3dUrl: r.tour3dUrl || null,
      tour3dUrlTc: r.tour3dUrlTc || null,
      tour3dEmbeddable: Boolean(r.tour3dEmbeddable),
    });
  }

  // Official PDF IVE (LWL) Lift Core: recessed in the central-south structural alcove
  // separating the North room wing (r2 < 38) from the South offices (r1 >= 38), keeping
  // the central N-S corridor (cols 36..39) 100% open and unobstructed.
  const upperEastEnd = Math.max(...eastRooms.filter((r) => r.r2 < 38).map((r) => r.r2));
  const liftRow = upperEastEnd + 1;
  fillRect(g, 39, liftRow, 54, 37, ":");

  const defaultIve = getPillarLobbySpawn("L");
  const gates = [];
  if (upScene) {
    gates.push({ col: 42, row: liftRow, w: 3, h: 2, targetScene: upScene, targetCol: upCol ?? defaultIve.col, targetRow: upRow ?? defaultIve.row, label: upLabel });
  }
  if (downScene) {
    gates.push({ col: 48, row: liftRow, w: 3, h: 2, targetScene: downScene, targetCol: downCol ?? defaultIve.col, targetRow: downRow ?? defaultIve.row, label: downLabel });
  }

  return {
    id,
    apiScene,
    building: "IVE",
    shafts: ["LW"],
    pillarShaft: "LW",
    name,
    floorCode: floorLabel,
    badgeName: `${floorLabel} Badge`,
    accent,
    courtType: null,
    buildingHeaders: [{ col: 19, wCols: 38, text: headerText }],
    bridgeLabels: [{ col: 37.5, row: 22, text: `${floorLabel} IVE CORRIDOR\n李惠利獨立翼` }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 37, row: 26 },
    cloudStop: { id: `stop-${id}`, name: `${floorLabel} Lift Stop 補給站`, col: 37, row: 19 },
    gcpLandmarks: [{ ...landmark, col: 38, row: 24 }, ...extraLandmarks],
    npc: { ...npc, col: 38, row: 30 },
  };
}

// ===========================================================================
// 1. G/F Plaza · 地下廣場 (Exact PDF 65938564.jpg Top-Left — Open Courtyard, NO Bridge)
// ===========================================================================
function buildCampusGF() {
  const g = createVoidGrid(".");
  fillRect(g, 0, 0, 75, 0, "#");
  fillRect(g, 0, 53, 75, 53, "#");
  fillRect(g, 0, 0, 0, 53, "#");
  fillRect(g, 75, 0, 75, 53, "#");

  // Stamp ALL corridors & walkways FIRST (before addRoom) so zero room perimeter walls are ever erased!
  fillRect(g, 2, 22, 48, 29, ":");   // Main E-W Design Boulevard concourse
  fillRect(g, 11, 2, 20, 14, ":");   // Tower A inner hallway (A007/A008/A005 -> central concourse)
  fillRect(g, 22, 12, 30, 29, ":");  // Central N-S concourse (A004 -> plaza)
  fillRect(g, 35, 9, 41, 22, ":");   // Tower B public hallway (concourse -> B004/B003/B001)
  fillRect(g, 17, 30, 19, 41, ":");  // Walkway between D001 & D002
  fillRect(g, 28, 29, 31, 41, ":");  // Central N-S walkway between D002 & C001
  fillRect(g, 3, 41, 48, 41, ":");   // South E-W hallway between D001/D002/C001/C003 & D005..C004
  fillRect(g, 13, 41, 13, 52, ":");  // Vertical hallway between D005/D006 & D004/D004a
  fillRect(g, 31, 41, 31, 52, ":");  // Vertical hallway between C007/C008 & C005
  fillRect(g, 49, 1, 53, 52, ".");   // Open-air ground courtyard (NO bridge on G/F!)

  const rooms = [];
  // --- Tower A (NW): A007, A008, A001, A005, A002, A003, A004 VTC Auditorium ---
  addRoom(g, rooms, { c1: 2, r1: 2, c2: 10, r2: 7, tower: "A", code: "A007", title: "Digital Interm.", style: "lab", gcpIcon: "gcp-cloud", doors: [{ c1: 10, r1: 4, c2: 10, r2: 5 }] });
  addRoom(g, rooms, { c1: 2, r1: 7, c2: 10, r2: 13, tower: "A", code: "A008", title: "Colour Grading", style: "lab", gcpIcon: "compute", doors: [{ c1: 10, r1: 9, c2: 10, r2: 10 }] });
  addRoom(g, rooms, { c1: 2, r1: 13, c2: 10, r2: 22, tower: "A", code: "A001", title: "Lecture Theatre", style: "auditorium", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 5, r1: 22, c2: 7, r2: 22 }] });
  addRoom(g, rooms, { c1: 12, r1: 2, c2: 19, r2: 9, tower: "A", code: "A005", title: "HDTV Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 14, r1: 9, c2: 16, r2: 9 }] });
  addRoom(g, rooms, { c1: 12, r1: 14, c2: 17, r2: 22, tower: "A", code: "A002", title: "Function", style: "hall", gcpIcon: "iam", doors: [{ c1: 14, r1: 22, c2: 15, r2: 22 }] });
  addRoom(g, rooms, { c1: 17, r1: 14, c2: 22, r2: 22, tower: "A", code: "A003", title: "Function", style: "hall", gcpIcon: "iam", doors: [{ c1: 19, r1: 22, c2: 20, r2: 22 }] });
  addRoom(g, rooms, { c1: 20, r1: 2, c2: 33, r2: 12, tower: "A", code: "A004", title: "VTC Auditorium 綜藝館", style: "auditorium", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 24, r1: 12, c2: 27, r2: 12 }] });

  // --- Tower B (NE): B004, B003, B002 Pacific Coffee, B001 Secretariat ---
  addRoom(g, rooms, {
    c1: 34, r1: 2, c2: 47, r2: 9, tower: "B", code: "B004",
    title: "Multimedia Entertainment Studio 多媒體娛樂工作室",
    style: "studio", gcpIcon: "run", studyZone: true,
    doors: [{ c1: 37, r1: 9, c2: 39, r2: 9 }],
    tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_MultimediaEntertainmentStudio/",
    tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_MultimediaEntertainmentStudio/",
    tour3dEmbeddable: true,
  });
  addRoom(g, rooms, { c1: 41, r1: 9, c2: 47, r2: 16, tower: "B", code: "B003", title: "Digital Output", style: "lab", gcpIcon: "storage", doors: [{ c1: 41, r1: 12, c2: 41, r2: 13 }] });
  addRoom(g, rooms, { c1: 30, r1: 12, c2: 35, r2: 22, tower: "B", code: "B001", title: "Secretariat 服務處", style: "office", gcpIcon: "iam", doors: [{ c1: 32, r1: 22, c2: 33, r2: 22 }, { c1: 35, r1: 14, c2: 35, r2: 15 }] });
  addRoom(g, rooms, { c1: 37, r1: 16, c2: 47, r2: 22, tower: "B", code: "B002", title: "Pacific Coffee 太平洋咖啡", style: "cafe", gcpIcon: "iam", studyZone: true, doors: [{ c1: 40, r1: 22, c2: 42, r2: 22 }] });

  // --- Tower D (SW): D001 HKDI Gallery, D002 d-mart, D005, D006, D004, D004a ---
  addRoom(g, rooms, { c1: 3, r1: 30, c2: 17, r2: 40, tower: "D", code: "D001", title: "HKDI Gallery 知專展館", style: "gallery", gcpIcon: "gemma", studyZone: true, doors: [{ c1: 9, r1: 30, c2: 11, r2: 30 }, { c1: 17, r1: 34, c2: 17, r2: 36 }] });
  addRoom(g, rooms, { c1: 19, r1: 30, c2: 28, r2: 40, tower: "D", code: "D002", title: "d-mart 商店", style: "gallery", gcpIcon: "storage", doors: [{ c1: 22, r1: 30, c2: 24, r2: 30 }, { c1: 28, r1: 34, c2: 28, r2: 36 }] });
  addRoom(g, rooms, { c1: 4, r1: 42, c2: 12, r2: 47, tower: "D", code: "D005", title: "Textile 紡織", style: "workshop", gcpIcon: "gke", doors: [{ c1: 7, r1: 42, c2: 9, r2: 42 }] });
  addRoom(g, rooms, { c1: 4, r1: 47, c2: 12, r2: 52, tower: "D", code: "D006", title: "Fabric 布料", style: "workshop", gcpIcon: "gke", doors: [{ c1: 12, r1: 49, c2: 12, r2: 50 }] });
  addRoom(g, rooms, { c1: 14, r1: 42, c2: 22, r2: 47, tower: "D", code: "D004", title: "Colour 色彩", style: "lab", gcpIcon: "monitoring", doors: [{ c1: 17, r1: 42, c2: 19, r2: 42 }] });
  addRoom(g, rooms, { c1: 14, r1: 47, c2: 22, r2: 52, tower: "D", code: "D004a", title: "Printing 印刷", style: "lab", gcpIcon: "monitoring", doors: [{ c1: 14, r1: 49, c2: 14, r2: 50 }] });

  // --- Tower C (SE): C001, C002, C003, C007, C008, C005, C004 Multi-purpose Hall ---
  addRoom(g, rooms, { c1: 31, r1: 30, c2: 39, r2: 40, tower: "C", code: "C001", title: "SFX Studio 特效", style: "studio", gcpIcon: "workflows", studyZone: true, doors: [{ c1: 34, r1: 30, c2: 36, r2: 30 }, { c1: 31, r1: 34, c2: 31, r2: 36 }] });
  addRoom(g, rooms, { c1: 40, r1: 30, c2: 48, r2: 35, tower: "C", code: "C002", title: "Experience 體驗", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 43, r1: 30, c2: 45, r2: 30 }] });
  addRoom(g, rooms, { c1: 40, r1: 35, c2: 48, r2: 40, tower: "C", code: "C003", title: "Dancing 舞蹈", style: "studio", gcpIcon: "run", doors: [{ c1: 48, r1: 37, c2: 48, r2: 38 }] });
  addRoom(g, rooms, { c1: 23, r1: 42, c2: 30, r2: 47, tower: "C", code: "C007", title: "Dark Rm 黑房", style: "lab", gcpIcon: "secretmanager", doors: [{ c1: 26, r1: 42, c2: 28, r2: 42 }] });
  addRoom(g, rooms, { c1: 23, r1: 47, c2: 30, r2: 52, tower: "C", code: "C008", title: "Packaging 包裝", style: "studio", gcpIcon: "artifactregistry", doors: [{ c1: 30, r1: 49, c2: 30, r2: 50 }] });
  addRoom(g, rooms, { c1: 32, r1: 42, c2: 38, r2: 52, tower: "C", code: "C005", title: "Photo 攝影", style: "studio", gcpIcon: "storage", doors: [{ c1: 34, r1: 42, c2: 36, r2: 42 }, { c1: 32, r1: 49, c2: 32, r2: 50 }] });
  addRoom(g, rooms, { c1: 38, r1: 42, c2: 48, r2: 52, tower: "C", code: "C004", title: "Multi-purpose Hall 禮堂", style: "hall", gcpIcon: "workflows", studyZone: true, doors: [{ c1: 42, r1: 42, c2: 44, r2: 42 }] });

  // --- Open-Air Ground Courtyard (East of HKDI -> Portal to IVE G/F, NO bridge!) ---
  fillRect(g, 49, 1, 63, 52, ".");

  // Structural lift-core wall for Tower C/D South M/F Lift (flush against C002 NE corner)
  fillRect(g, 49, 30, 51, 30, "=");

  const gates = [
    // Tower B SE structural lift core wall (flush against B002 south wall row 22)
    { col: 37, row: 23, w: 3, h: 2, targetScene: "floor_mf_b", targetCol: 48, targetRow: 32, label: "▲ LIFT B · M/F 閣樓" },
    { col: 44, row: 23, w: 3, h: 2, targetScene: "route1", targetCol: 34, targetRow: 22, label: "▲ HKDI LIFT · 1/F 一樓平台" },
    // Tower C/D South M/F lift core (flush against C002 NE core wall row 30)
    { col: 49, row: 31, w: 3, h: 2, targetScene: "floor_mf_cd", targetCol: 44, targetRow: 30, label: "▲ LIFT C·D · M/F 企業中心" },
    // Stage 1 Sky Escalator directly below Tower A letter (G/F -> 1/F vertical N-S bridge)
    { col: 11, row: 24, w: 3, h: 2, gateType: "escalator", targetScene: "route1", targetCol: 11, targetRow: 25, label: "↗ 天梯(1段) · 1/F 一樓平台" },
    // East Open Courtyard Portal to IVE (Lee Wai Lee) G/F (NO bridge on G/F!)
    { col: 57, row: 25, w: 3, h: 2, gateType: "courtyard", targetScene: "ive_gf", targetCol: 11, targetRow: 26, label: "🚶 往 IVE 李惠利 · G/F 地面廣場" },
  ];

  return {
    id: "cloudstarter", building: "HKDI", shafts: ["A", "B", "C", "D"], pillarShaft: "HKDI",
    name: "G/F HKDI Plaza · 知專地下廣場", floorCode: "G/F",
    badgeName: "Campus Badge 校園徽章", accent: "#38bdf8", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 46, text: "HKDI BUILDING · 香港知專設計學院 (G/F — A001–A008 · B001–B004 · C001–C008 · D001–D006)" },
      { col: 49, wCols: 15, text: "OPEN PLAZA → IVE (LWL)" },
    ],
    bridgeLabels: [{ col: 55, row: 23, text: "OPEN COURTYARD\n無天橋 · 步行往李惠利" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 26, row: 26 },
    cloudStop: { id: "stop-cloudstarter", name: "HKDI Plaza Stop 廣場補給站", col: 51, row: 27 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 4, row: 25, svc: "gcp-cloud", label: "MTR Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 entrance leading into HKDI & IVE (LWL)." },
      { id: "lm-gallery", col: 18, row: 32, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery (D001) & d-mart (D002)." },
      { id: "lm-escalator", col: 9, row: 25, svc: "workflows", label: "Sky Escalator · 60m 天梯 (1段)", note: "HKDI 2-stage 60m Sky Escalator directly below Tower A: Stage 1 climbs from G/F Plaza to the 1/F vertical Escalator Bridge, then Stage 2 continues straight up to 7/F!" },
      {
        id: "lm-b004", col: 40, row: 7, roomCode: "B004", svc: "run",
        label: "B004 Multimedia Entertainment Studio · 多媒體娛樂工作室",
        note: "HKIIT Multimedia Entertainment Studio (B004 · 多媒體娛樂工作室) — black-box theatre studio with stage lighting boards, digital audio mixing consoles, surround sound & intelligent moving-head stage rigs.",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_MultimediaEntertainmentStudio/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_MultimediaEntertainmentStudio/",
        tour3dEmbeddable: true,
      },
    ],
    npc: {
      name: "PROF. CLOUD", sprite: "./assets/firered/characters/prof.png", col: 29, row: 26,
      dialogue: "歡迎嚟到 HKDI 香港知專設計學院地下廣場！搭 HKDI 升降機或 60 米天梯可以上各層，向東行過地面廣場就可以步行進入 IVE (李惠利) 大樓！",
    },
  };
}

// ===========================================================================
// 1a-IVE. G/F IVE (LWL) · 李惠利地下 (Spacious Standalone Building — LW001–LW007)
// ===========================================================================
function buildIveGF() {
  const g = createVoidGrid(".");
  fillRect(g, 0, 0, 75, 0, "#");
  fillRect(g, 0, 53, 75, 53, "#");
  fillRect(g, 0, 0, 0, 53, "#");
  fillRect(g, 75, 0, 75, 53, "#");

  const rooms = [];
  // Spacious IVE (Lee Wai Lee) Ground Floor Building (cols 19..62, rows 3..50)
  stampRoom(g, 19, 3, 62, 50, ":", [
    { c1: 19, r1: 7, c2: 19, r2: 9 },
    { c1: 19, r1: 14, c2: 19, r2: 16 },
    { c1: 19, r1: 21, c2: 19, r2: 23 },
    { c1: 19, r1: 26, c2: 19, r2: 28 },
    { c1: 19, r1: 45, c2: 19, r2: 47 },
  ]);

  // Lecture Theatres 1–3 (wide 3-tile doors on BOTH West foyer & East corridor)
  addRoom(g, rooms, {
    c1: 23, r1: 4, c2: 41, r2: 11, tower: "L", code: "LW001", title: "Lecture Theatre 1", style: "lecture", gcpIcon: "gcp-cloud",
    doors: [{ c1: 23, r1: 7, c2: 23, r2: 9 }, { c1: 41, r1: 7, c2: 41, r2: 9 }],
  });
  addRoom(g, rooms, {
    c1: 23, r1: 11, c2: 41, r2: 18, tower: "L", code: "LW002", title: "Lecture Theatre 2", style: "lecture", gcpIcon: "iam",
    doors: [{ c1: 23, r1: 14, c2: 23, r2: 16 }, { c1: 41, r1: 14, c2: 41, r2: 16 }],
  });
  addRoom(g, rooms, {
    c1: 23, r1: 18, c2: 41, r2: 25, tower: "L", code: "LW003", title: "Lecture Theatre 3", style: "lecture", gcpIcon: "compute",
    doors: [{ c1: 23, r1: 21, c2: 23, r2: 23 }, { c1: 41, r1: 21, c2: 41, r2: 23 }, { c1: 31, r1: 25, c2: 33, r2: 25 }],
  });

  // South Administrative Block (LW004, LW004b, LW005, LW004c) + Spacious LW007 Food+
  addRoom(g, rooms, { c1: 21, r1: 30, c2: 33, r2: 37, tower: "L", code: "LW004", title: "Campus Secretariat 秘書處", style: "office", gcpIcon: "iam", doors: [{ c1: 26, r1: 30, c2: 28, r2: 30 }] });
  addRoom(g, rooms, { c1: 33, r1: 30, c2: 44, r2: 37, tower: "L", code: "LW004b", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "iam", doors: [{ c1: 37, r1: 30, c2: 39, r2: 30 }] });
  addRoom(g, rooms, { c1: 21, r1: 37, c2: 33, r2: 44, tower: "L", code: "LW005", title: "First Aid 急救室", style: "office", gcpIcon: "monitoring", doors: [{ c1: 26, r1: 44, c2: 28, r2: 44 }] });
  addRoom(g, rooms, { c1: 33, r1: 37, c2: 44, r2: 44, tower: "L", code: "LW004c", title: "Meeting Room 會議室", style: "office", gcpIcon: "scheduler", doors: [{ c1: 37, r1: 44, c2: 39, r2: 44 }] });
  addRoom(g, rooms, { c1: 45, r1: 30, c2: 61, r2: 49, tower: "L", code: "LW007", title: "Food+ 餐廳", style: "cafe", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 51, r1: 30, c2: 54, r2: 30 }, { c1: 45, r1: 45, c2: 45, r2: 47 }] });

  // Structural lift-core wall extending east of LW003 south wall (row 25)
  fillRect(g, 42, 25, 52, 25, "=");

  const gates = [
    // West Open Courtyard Portal back to HKDI G/F (NO bridge!)
    { col: 6, row: 25, w: 3, h: 2, gateType: "courtyard", targetScene: "cloudstarter", targetCol: 55, targetRow: 26, label: "🚶 往 HKDI · G/F 地下廣場" },
    // IVE G/F Twin Lift Core (flush against row 25 structural core wall)
    { col: 43, row: 26, w: 3, h: 2, targetScene: "floor_mf_ive", targetCol: 37, targetRow: 26, label: "▲ IVE LIFT · M/F 閣樓" },
    { col: 48, row: 26, w: 3, h: 2, targetScene: "ive_1f", targetCol: 46, targetRow: 25, label: "▲ IVE LIFT · 1/F 李惠利" },
  ];

  return {
    id: "ive_gf", apiScene: "cloudstarter", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "G/F IVE LWL · 李惠利地下", floorCode: "G/F (IVE)",
    badgeName: "IVE Ground Badge 李惠利徽章", accent: "#0ea5e9", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 16, text: "← OPEN PLAZA (HKDI)" },
      { col: 19, wCols: 44, text: "IVE (LEE WAI LEE) · 李惠利分校 G/F (LW001–LW007 · Food+ 餐廳)" },
    ],
    bridgeLabels: [{ col: 11, row: 23, text: "OPEN COURTYARD\n無天橋 · 往 HKDI 廣場" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 14, row: 26 },
    cloudStop: { id: "stop-ive-gf", name: "Food+ Stop 李惠利補給站", col: 36, row: 27 },
    gcpLandmarks: [
      { id: "lm-lw007", col: 48, row: 29, svc: "iam", label: "LW007 Food+ & LW004 Secretariat", note: "IVE (Lee Wai Lee) Ground Floor: LW001–LW003 Lecture Theatres, LW004/4b/4c Secretariat, LW005 First Aid, LW007 Food+." },
    ],
    npc: {
      name: "IVE AMBASSADOR", sprite: "./assets/firered/characters/scout.png", col: 28, row: 27,
      dialogue: "歡迎嚟到 IVE (李惠利) 地下！呢幢獨立大樓有 LW001–003 演講廳、LW004 秘書處同 LW007 Food+ 餐廳；搭李惠利升降機可以直上 M/F 至 9/F！",
    },
  };
}

// ===========================================================================
// 1b. M/F Mezzanine Floor · 閣樓 (Exact PDF media_1798621490087_79b6799a.png)
//   3 Unconnected Zones (Tower A strictly skips M/F; NO bridge between HKDI & IVE!):
//   - floor_mf_b  (pillarShaft "B"):  BM06, BM07, BM08, BM09 + VTC Auditorium upper void (#)
//   - floor_mf_cd (pillarShaft "CD"): DM11 Enterprise Centre (Tower C & D lifts)
//   - floor_mf_ive (pillarShaft "LW"): LWM08, LWM09, LWM09b, LWM09g (FSO), LWM09k
// ===========================================================================
function buildCampusMFB() {
  const g = createVoidGrid("#");
  const rooms = [];

  stampRoom(g, 20, 6, 62, 42, ":", []);
  // Double-height upper void (#) of VTC Auditorium directly west of Tower B M/F
  fillRect(g, 22, 8, 35, 22, "#");

  addRoom(g, rooms, { c1: 38, r1: 8, c2: 49, r2: 16, tower: "B", code: "BM08", title: "Student Record 學生檔案室", style: "office", gcpIcon: "storage", doors: [{ c1: 38, r1: 11, c2: 38, r2: 13 }] });
  addRoom(g, rooms, { c1: 49, r1: 8, c2: 61, r2: 16, tower: "B", code: "BM07", title: "Planning Office 策劃辦公室", style: "office", gcpIcon: "scheduler", doors: [{ c1: 54, r1: 16, c2: 56, r2: 16 }] });
  addRoom(g, rooms, { c1: 38, r1: 19, c2: 49, r2: 28, tower: "B", code: "BM09", title: "Meeting Room 會議室", style: "office", gcpIcon: "iam", doors: [{ c1: 42, r1: 28, c2: 45, r2: 28 }] });
  addRoom(g, rooms, { c1: 49, r1: 19, c2: 61, r2: 28, tower: "B", code: "BM06", title: "Multimedia Prod. 1 多媒體製作室 1", style: "lab", gcpIcon: "run", studyZone: true, doors: [{ c1: 54, r1: 19, c2: 56, r2: 19 }, { c1: 54, r1: 28, c2: 56, r2: 28 }] });

  const gates = [
    // Tower B SE Twin Lift Core (flush against BM06 south wall row 28)
    { col: 50, row: 29, w: 3, h: 2, targetScene: "route1", targetCol: 34, targetRow: 22, label: "▲ LIFT B · 1/F 一樓" },
    { col: 58, row: 29, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 45, targetRow: 25, label: "▼ LIFT B · G/F 地下" },
  ];

  return {
    id: "floor_mf_b", apiScene: "cloudstarter", building: "HKDI", shafts: ["B"], pillarShaft: "B",
    name: "M/F Tower B · B座閣樓", floorCode: "M/F (B)",
    badgeName: "Mezzanine B Badge 閣樓徽章", accent: "#3b82f6", courtType: null,
    buildingHeaders: [
      { col: 20, wCols: 43, text: "HKDI TOWER B · M/F 閣樓 (BM06–BM09 — 獨立區域，A座無閣樓)" },
    ],
    bridgeLabels: [{ col: 28.5, row: 15, text: "AUDITORIUM UPPER VOID\n綜藝館挑空上層" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 48, row: 32 },
    cloudStop: { id: "stop-mf-b", name: "M/F Tower B Stop 補給站", col: 40, row: 32 },
    gcpLandmarks: [
      { id: "lm-bm06", col: 55, row: 32, svc: "run", label: "BM06–BM09 · B座閣樓多媒體及辦公室", note: "Tower B M/F: BM06 Multimedia Production Studio 1, BM07 Planning, BM08 Student Record, BM09 Meeting Room (Tower A skips M/F!)." },
    ],
    npc: {
      name: "MEDIA PLANNER", sprite: "./assets/firered/characters/prof.png", col: 45, row: 34,
      dialogue: "歡迎嚟到 B座閣樓 (M/F Tower B)！呢個區域獨立設有 BM06 多媒體製作室、BM07 策劃、BM08 檔案同 BM09 會議室——留意 A座升降機係唔停 M/F 㗎！",
    },
  };
}

function buildCampusMFCD() {
  const g = createVoidGrid("#");
  const rooms = [];

  stampRoom(g, 12, 12, 62, 46, ":", []);
  // Upper open atrium void (#) along the north-center edge
  fillRect(g, 24, 15, 48, 23, "#");

  addRoom(g, rooms, { c1: 14, r1: 26, c2: 38, r2: 44, tower: "D", code: "DM11", title: "Enterprise Centre 企業中心", style: "office", gcpIcon: "compute", studyZone: true, doors: [{ c1: 24, r1: 26, c2: 28, r2: 26 }, { c1: 38, r1: 34, c2: 38, r2: 36 }] });

  const gates = [
    // Tower D Lift Core (flush against north outer wall row 12)
    { col: 15, row: 13, w: 3, h: 2, targetScene: "route1", targetCol: 25, targetRow: 35, label: "▲ LIFT D · 1/F 一樓" },
    { col: 19, row: 13, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 45, targetRow: 25, label: "▼ LIFT D · G/F 地下" },
    // Tower C Lift Core (flush against north outer wall row 12)
    { col: 51, row: 13, w: 3, h: 2, targetScene: "route1", targetCol: 45, targetRow: 34, label: "▲ LIFT C · 1/F 一樓" },
    { col: 56, row: 13, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 45, targetRow: 25, label: "▼ LIFT C · G/F 地下" },
  ];

  return {
    id: "floor_mf_cd", apiScene: "cloudstarter", building: "HKDI", shafts: ["C", "D"], pillarShaft: "CD",
    name: "M/F Tower C·D · 南翼閣樓", floorCode: "M/F (CD)",
    badgeName: "Enterprise Badge 企業徽章", accent: "#ea580c", courtType: null,
    buildingHeaders: [
      { col: 12, wCols: 51, text: "HKDI SOUTH M/F · 南翼閣樓 (DM11 ENTERPRISE CENTRE — C/D座升降機直達)" },
    ],
    bridgeLabels: [{ col: 36, row: 19, text: "PLAZA UPPER VOID\n廣場挑空上層" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 44, row: 30 },
    cloudStop: { id: "stop-mf-cd", name: "DM11 Stop 企業中心補給站", col: 44, row: 35 },
    gcpLandmarks: [
      { id: "lm-dm11", col: 41, row: 35, svc: "compute", label: "DM11 Enterprise Centre · 企業中心", note: "HKDI South M/F Mezzanine: DM11 Enterprise Centre served by Tower C & Tower D lifts (no connection to Tower B or IVE M/F)." },
    ],
    npc: {
      name: "ENTERPRISE LEAD", sprite: "./assets/firered/characters/leader.png", col: 46, row: 30,
      dialogue: "呢度係 HKDI 南翼閣樓 (M/F C/D) — DM11 企業中心！由 C座或 D座升降機都可以直達，但係同 B座閣樓及李惠利閣樓並唔相通！",
    },
  };
}

function buildCampusMFIve() {
  return buildIveWingScene({
    id: "floor_mf_ive", apiScene: "cloudstarter", floorLabel: "M/F",
    name: "M/F IVE · 李惠利閣樓", accent: "#0284c7",
    headerText: "IVE (LWL) · M/F 閣樓 (LWM08 · LWM09 校務處 · LWM09b 院長室 · LWM09g FSO · LWM09k)",
    upScene: "ive_1f", upLabel: "▲ IVE LIFT · 1/F 一樓", upCol: 46, upRow: 25,
    downScene: "ive_gf", downLabel: "▼ IVE LIFT · G/F 地下", downCol: 46, downRow: 28,
    westRooms: [
      { r1: 4, r2: 18, code: "LWM08", title: "Conference Room 會議室", style: "auditorium", gcpIcon: "iam", studyZone: true },
      { r1: 18, r2: 32, code: "LWM09k", title: "Foundation Design Office 基礎設計室", style: "office", gcpIcon: "scheduler" },
      { r1: 38, r2: 49, code: "LWM09g", title: "Finance & Supplies (FSO) 財務及物資供應處", style: "office", gcpIcon: "storage", studyZone: true },
    ],
    eastRooms: [
      { r1: 4, r2: 18, code: "LWM09", title: "Campus Secretariat 校務處", style: "office", gcpIcon: "iam", studyZone: true },
      { r1: 18, r2: 32, code: "LWM09b", title: "IVE (LWL) Principal Office 院長室", style: "office", gcpIcon: "gcp-cloud" },
    ],
    landmark: { id: "lm-mf-ive-1", svc: "iam", label: "LWM08–LWM09 · 李惠利閣樓及行政處", note: "IVE (LWL) M/F Mezzanine Wing: LWM08 Conference Room, LWM09 Campus Secretariat, LWM09b Principal Office, LWM09g FSO, LWM09k Foundation Design Office." },
    npc: { name: "FSO OFFICER", sprite: "./assets/firered/characters/scout.png", dialogue: "歡迎嚟到李惠利閣樓 (IVE M/F)！呢層有 LWM08 會議室、LWM09 校務處、LWM09b 院長室、LWM09g 財務及物資供應處 (FSO) 同 LWM09k 基礎設計室！" },
  });
}

// ===========================================================================
// 2. 1/F Podium & Vertical Escalator Bridge · 一樓平台及空中天梯橋
// Exact match to official 1/F PDF (media_1798620794950_e0057396.jpg):
//   - Vertical N-S Escalator Bridge (cols 10..12, rows 21..31) below A111/A112
//     with Stage 1 (G/F <-> 1/F) on its West side & Stage 2 (1/F <-> 7/F) on its East side
//   - Huge open double-height atrium void (#) between Tower A/B (north) & Tower D/C (south)
//   - Narrow horizontal sky-corridor (rows 19..21) between A112 & B115-116 + north link (rows 3..4)
//   - South Podium Deck (D113/D112/D114 Pool, SW To Shopping Mall bridge, C110/C111/C112)
//   - Lowered 1/F Link-Bridge (rows 28..30) aligned with C110 into IVE between LW112 & LW113
// ===========================================================================
function buildCampus1F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // 1. North Tower Decks (Tower A NW & Tower B NE separated by open atrium void cols 26..31)
  fillRect(g, 3, 3, 16, 21, ":");
  fillRect(g, 14, 11, 25, 21, ":");
  fillRect(g, 31, 3, 47, 22, ":");

  // Narrow horizontal sky-links between Tower A & Tower B (keeping cols 26..31 rows 5..18 as # void!)
  fillRect(g, 17, 3, 30, 4, "K");   // North edge link (A111c <-> Tower B)
  fillRect(g, 26, 19, 30, 21, "K"); // Real PDF horizontal sky-corridor between A112 & B115-116

  // 2. Vertical N-S Escalator Bridge (由上至下嘅一條橋, cols 10..12, rows 21..31)
  // Surrounded by HUGE open double-height atrium void (#) on West & East (cols 16..48, rows 23..27)!
  fillRect(g, 10, 21, 12, 31, "K");
  fillRect(g, 7, 24, 9, 25, "K");   // West landing for Stage 1 Escalator (G/F <-> 1/F)
  fillRect(g, 13, 23, 15, 24, "K"); // East landing for Stage 2 Escalator (1/F <-> 7/F)

  // 3. South Podium Deck (rows 28..50: Tower D, Central Podium Court, Tower C + SW Shopping Mall bridge)
  fillRect(g, 4, 30, 31, 40, ":");
  fillRect(g, 5, 41, 23, 50, ":");
  fillRect(g, 2, 36, 6, 40, "K");   // SW To Shopping Mall / Metro Town footbridge beside D113 & D114
  fillRect(g, 2, 41, 4, 41, "K");
  fillRect(g, 27, 28, 47, 40, ":");
  fillRect(g, 24, 41, 47, 50, ":");

  // --- Tower A (NW): A111c, A111 SAO, A112 Apple Shop ---
  addRoom(g, rooms, { c1: 3, r1: 3, c2: 14, r2: 10, tower: "A", code: "A111c", title: "Student Union 學生會", style: "office", gcpIcon: "iam", doors: [{ c1: 14, r1: 6, c2: 14, r2: 8 }] });
  addRoom(g, rooms, { c1: 3, r1: 10, c2: 14, r2: 19, tower: "A", code: "A111", title: "SAO 學生事務處", style: "office", gcpIcon: "compute", studyZone: true, doors: [{ c1: 14, r1: 13, c2: 14, r2: 16 }] });
  addRoom(g, rooms, { c1: 14, r1: 11, c2: 25, r2: 20, tower: "A", code: "A112", title: "Apple Shop 蘋果中心", style: "lab", gcpIcon: "compute", studyZone: true, doors: [{ c1: 18, r1: 20, c2: 21, r2: 20 }, { c1: 14, r1: 13, c2: 14, r2: 16 }] });

  // --- Tower B (NE): B114, B115-116 Fitness Centre, B113 ---
  addRoom(g, rooms, { c1: 32, r1: 3, c2: 40, r2: 11, tower: "B", code: "B114", title: "Activity Rm 活動室", style: "studio", gcpIcon: "run", doors: [{ c1: 32, r1: 6, c2: 32, r2: 8 }, { c1: 40, r1: 6, c2: 40, r2: 8 }] });
  addRoom(g, rooms, { c1: 40, r1: 3, c2: 47, r2: 11, tower: "B", code: "B113", title: "Multimedia 2", style: "lab", gcpIcon: "vpc", doors: [{ c1: 40, r1: 6, c2: 40, r2: 8 }] });
  addRoom(g, rooms, { c1: 32, r1: 12, c2: 47, r2: 20, tower: "B", code: "B115–116", title: "Fitness Centre 健身室", style: "gym", gcpIcon: "run", studyZone: true, doors: [{ c1: 37, r1: 20, c2: 41, r2: 20 }, { c1: 32, r1: 14, c2: 32, r2: 17 }] });

  // --- Tower D (SW): D113, D112, D114 Swimming Pool ---
  addRoom(g, rooms, { c1: 7, r1: 32, c2: 15, r2: 39, tower: "D", code: "D113", title: "Accessories 飾物", style: "studio", gcpIcon: "storage", doors: [{ c1: 10, r1: 32, c2: 12, r2: 32 }] });
  addRoom(g, rooms, { c1: 15, r1: 32, c2: 23, r2: 39, tower: "D", code: "D112", title: "QA Lab 品檢室", style: "lab", gcpIcon: "pubsub", doors: [{ c1: 18, r1: 32, c2: 20, r2: 32 }] });
  addRoom(g, rooms, { c1: 5, r1: 41, c2: 23, r2: 50, tower: "D", code: "D114", title: "Swimming Pool 游泳池", style: "pool_deck", gcpIcon: "pubsub", doors: [{ c1: 12, r1: 41, c2: 16, r2: 41 }] });
  fillRect(g, 7, 44, 21, 48, "W"); // Real water swimming pool inside D114!

  // --- Tower C (SE): C110, C111, C112 Basketball Court (rows 28..29 walkway along north of C110) ---
  addRoom(g, rooms, { c1: 32, r1: 30, c2: 43, r2: 35, tower: "C", code: "C110", title: "Locker Rm 儲物室", style: "office", gcpIcon: "storage", doors: [{ c1: 32, r1: 32, c2: 32, r2: 33 }] });
  addRoom(g, rooms, { c1: 32, r1: 35, c2: 43, r2: 40, tower: "C", code: "C111", title: "Metal Workshop 金工", style: "workshop", gcpIcon: "artifactregistry", studyZone: true, doors: [{ c1: 32, r1: 37, c2: 32, r2: 38 }] });
  addRoom(g, rooms, { c1: 24, r1: 41, c2: 47, r2: 50, tower: "C", code: "C112", title: "Basketball Court 籃球場", style: "court", gcpIcon: "run", doors: [{ c1: 27, r1: 41, c2: 31, r2: 41 }] });
  fillRect(g, 26, 44, 45, 48, "Q"); // Real Basketball Court inside C112!

  // --- East Lowered 1/F Link-Bridge (rows 28..30, aligned with C110) -> Portal to IVE 1/F ---
  fillRect(g, 48, 28, 57, 30, "K");

  // Structural lift-core walls for Tower C (NE of C110 below lowered bridge) & Tower D (East of D112)
  fillRect(g, 44, 31, 46, 31, "=");
  fillRect(g, 24, 32, 26, 32, "=");
  fillRect(g, 24, 36, 26, 36, "=");

  const gates = [
    // Tower B SE lift core (flush against B115-116 south wall row 20)
    { col: 33, row: 21, w: 3, h: 2, targetScene: "cloudstarter", targetCol: 45, targetRow: 25, label: "▼ LIFT · G/F 地下廣場" },
    // Tower A lower-west lift core (flush against A111 south wall row 19)
    { col: 4, row: 20, w: 3, h: 2, targetScene: "floor_2f", targetCol: 10, targetRow: 26, label: "▲ LIFT A · 2A·2B 北平台" },
    // Tower B east/SE lift core (flush against B115-116 SE wall row 20)
    { col: 43, row: 21, w: 3, h: 2, targetScene: "floor_2f", targetCol: 33, targetRow: 21, label: "▲ LIFT B · 2B·2A 北平台" },
    // Real 1/F <-> 2/F staircase just NE of C110 leading up to 2/F connected north deck
    { col: 44, row: 28, w: 3, h: 2, gateType: "stairs", targetScene: "floor_2f", targetCol: 39, targetRow: 30, label: "▲ STAIRS · 2/F 北平台" },
    // Tower C NE lift core (flush against C110 east core wall row 31)
    { col: 44, row: 32, w: 3, h: 2, targetScene: "f2_c", targetCol: 37, targetRow: 11, label: "▲ LIFT C · 2C" },
    // Tower D east/NE lift core (flush against D112 east core walls row 32 & row 36)
    { col: 24, row: 33, w: 3, h: 2, targetScene: "f2_d", targetCol: 49, targetRow: 26, label: "▲ LIFT D · 2D" },
    { col: 24, row: 37, w: 3, h: 2, targetScene: "floor_mf_cd", targetCol: 17, targetRow: 15, label: "▼ LIFT C/D · M/F (DM11)" },
    // Vertical N-S Escalator Bridge: Stage 1 (West, G/F <-> 1/F) & Stage 2 (East, 1/F <-> 7/F)
    { col: 7, row: 24, w: 3, h: 2, gateType: "escalator", targetScene: "cloudstarter", targetCol: 12, targetRow: 26, label: "↙ 天梯(1段) · G/F 地下" },
    { col: 13, row: 23, w: 3, h: 2, gateType: "escalator", targetScene: "forest", targetCol: 24, targetRow: 26, label: "↗ 天梯(2段) · 7/F 平台" },
    // East 1/F Link-Bridge Portal to IVE 1/F
    { col: 53, row: 28, w: 3, h: 2, gateType: "bridge", targetScene: "ive_1f", targetCol: 14, targetRow: 26, label: "🌉 1/F 天橋 → IVE 1/F" },
  ];

  return {
    id: "route1", building: "HKDI", shafts: ["A", "B", "C", "D"], pillarShaft: "HKDI",
    name: "1/F HKDI Podium · 知專一樓平台", floorCode: "1/F",
    badgeName: "Podium Badge 平台徽章", accent: "#22c55e", courtType: "basketball",
    buildingHeaders: [
      { col: 2, wCols: 46, text: "HKDI 1/F SPLIT-LEVEL PODIUM · 一樓高低台平台 (AB北翼較低 · CD南翼較高)" },
      { col: 49, wCols: 10, text: "1/F BRIDGE → IVE" },
    ],
    bridgeLabels: [
      { col: 11, row: 27.5, text: "1/F ESCALATOR BRIDGE\n高低台天梯橋 (AB較低 ↗ CD較高)" },
      { col: 28, row: 22.8, text: "AB 北翼平台較低\n(LOWER DECK · 通D114泳池)" },
      { col: 36, row: 29.2, text: "CD 南翼平台較高\n(UPPER DECK · 接DM11/天橋)" },
      { col: 4, row: 38.5, text: "← TO SHOPPING MALL\n往都會駅商場 / 港鐵站" },
      { col: 52, row: 26.8, text: "1/F LINK BRIDGE\nC/D高台天橋 → IVE 1/F" },
    ],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 11, row: 25 },
    cloudStop: { id: "stop-route1", name: "1/F Podium Stop 一樓平台補給站", col: 28, row: 31 },
    gcpLandmarks: [
      { id: "lm-sao", col: 19, row: 21, svc: "compute", label: "A112 Apple Shop · 蘋果中心", note: "A/B North Lower Deck (北翼平台較低): A111 SAO, A111c Student Union & A112 Apple Shop." },
      { id: "lm-pool", col: 14, row: 42, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Swimming Pool (connected from lower A/B side), D112 QA Lab & D113 Accessories Studio." },
      { id: "lm-bball", col: 29, row: 42, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C/D South Upper Deck (南翼平台較高): C112 Basketball Court, C111 Metal Workshop, DM11 lift & 1/F IVE Bridge." },
    ],
    npc: {
      name: "RANGER MEI", sprite: "./assets/firered/characters/scout.png", col: 29, row: 31,
      dialogue: "歡迎嚟到 HKDI 一樓高低台平台！真實設計上 A/B 北翼平台較低（直通 D114 泳池），C/D 南翼平台較高（接 M/F DM11 企業中心及 C110 籃球場東邊 1/F 天橋往 IVE 一樓）！中間天梯橋西邊落第1段返 G/F，東邊上第2段直達 7/F！",
    },
  };
}

// ===========================================================================
// 2-IVE. 1/F IVE (LWL) · 李惠利一樓 (Spacious Standalone Building — LW110–LW113)
// ===========================================================================
function buildIve1F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // West 1/F Link-Bridge (cols 8..19, rows 25..28) -> IVE 1/F Building (cols 19..59, rows 3..50)
  fillRect(g, 8, 25, 19, 28, "K");
  stampRoom(g, 19, 3, 59, 50, ":", [{ c1: 19, r1: 25, c2: 19, r2: 28 }]);

  addRoom(g, rooms, { c1: 20, r1: 4, c2: 37, r2: 22, tower: "L", code: "LW110", title: "Foundation 基礎設計", style: "studio", gcpIcon: "scheduler", studyZone: true, doors: [{ c1: 37, r1: 12, c2: 37, r2: 15 }] });
  addRoom(g, rooms, { c1: 41, r1: 4, c2: 58, r2: 12, tower: "L", code: "LW111", title: "Design Studio", style: "studio", gcpIcon: "storage", doors: [{ c1: 41, r1: 7, c2: 41, r2: 9 }] });
  addRoom(g, rooms, { c1: 41, r1: 12, c2: 58, r2: 22, tower: "L", code: "LW112", title: "Design Studio", style: "studio", gcpIcon: "vpc", doors: [{ c1: 41, r1: 16, c2: 41, r2: 18 }] });
  addRoom(g, rooms, { c1: 22, r1: 31, c2: 57, r2: 48, tower: "L", code: "LW113", title: "Career Dev 發展中心", style: "office", gcpIcon: "scheduler", studyZone: true, doors: [{ c1: 37, r1: 31, c2: 41, r2: 31 }] });

  const gates = [
    // West 1/F Link-Bridge Portal back to HKDI 1/F C110 / Basketball Court
    { col: 9, row: 26, w: 3, h: 2, gateType: "bridge", targetScene: "route1", targetCol: 50, targetRow: 29, label: "🌉 1/F 天橋 → HKDI 籃球場/C110" },
    // IVE 1/F Twin Lift Core (flush against LW112 south wall row 22)
    { col: 43, row: 23, w: 3, h: 2, targetScene: "ive_gf", targetCol: 46, targetRow: 28, label: "▼ IVE LIFT · G/F 地下" },
    { col: 49, row: 23, w: 3, h: 2, targetScene: "ive_2f", targetCol: 46, targetRow: 34, label: "▲ IVE LIFT · 2/F 二樓" },
  ];

  return {
    id: "ive_1f", apiScene: "route1", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "1/F IVE LWL · 李惠利一樓", floorCode: "1/F (IVE)",
    badgeName: "IVE 1/F Badge 一樓徽章", accent: "#0ea5e9", courtType: null,
    buildingHeaders: [
      { col: 8, wCols: 11, text: "← 1/F BRIDGE (HKDI)" },
      { col: 19, wCols: 41, text: "IVE (LEE WAI LEE) · 李惠利分校 1/F (LW110–LW113)" },
    ],
    bridgeLabels: [{ col: 13.5, row: 24, text: "1/F LINK BRIDGE\n往 HKDI 籃球場" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 24, row: 26 },
    cloudStop: { id: "stop-ive-1f", name: "LW113 Stop 發展中心補給站", col: 36, row: 26 },
    gcpLandmarks: [
      { id: "lm-lw113", col: 39, row: 29, svc: "scheduler", label: "LW110–113 · 李惠利一樓", note: "IVE (LWL) 1/F: LW110 Foundation Design, LW111–112 Design Studios, LW113 Career Development Centre." },
    ],
    npc: {
      name: "CAREER COACH", sprite: "./assets/firered/characters/scout.png", col: 32, row: 27,
      dialogue: "呢度係 IVE (李惠利) 一樓！有 LW110 基礎設計室、LW111–112 設計室同 LW113 學生發展中心，向西過 1/F 天橋直達 HKDI 籃球場！",
    },
  };
}

// ===========================================================================
// 2/F: Exact PDF media_1798621513154_52e7e326.png!
//   - floor_2f (pillarShaft "AB+LW"): Connected North Deck 2A + 2B <-> 2/F Link-Bridge <-> IVE LW2 + SE Stairs down to 1/F C110
//   - f2_c     (pillarShaft "C"):     Standalone Tower C (C213 Wood Workshop)
//   - f2_d     (pillarShaft "D"):     Standalone Tower D (D215 Knitwear Workshop)
// ===========================================================================
function build2C() {
  return buildCustomPillarScene({
    id: "f2_c", apiScene: "forest", towerCode: "C", floorLabel: "2C",
    name: "2/F Tower C · C座二樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 2/F (獨立四方柱 — C213 木工工場 WOOD WORKSHOP)",
    bounds: { c1: 25, r1: 8, c2: 50, r2: 44 },
    lobbyRect: { c1: 26, r1: 9, c2: 49, r2: 14 },
    upScene: "f3_c", upLabel: "▲ LIFT C · 3C (三樓)",
    downScene: "route1", downLabel: "▼ LIFT C · 1/F 一樓", downCol: 45, downRow: 34,
    upGate: { col: 28, row: 9, w: 3, h: 2 },
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-c213", col: 37, row: 13, svc: "artifactregistry", label: "2C Wood Workshop · C213", note: "Standalone 2/F Tower C pillar: C213 Wood Workshop (separate from the 2A·2B↔LW2 north deck)." },
    npc: { name: "WOODMASTER", sprite: "./assets/firered/characters/rival.png", col: 40, row: 11, dialogue: "跟足 2/F 平面圖：C座二樓 (2C) 係獨立四方柱 C213 木工工場！北面嘅 2A 同 2B 先係連住二樓天橋去李惠利 LW2！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 45, 15, 49, 43, ":");
      addRoom(g, rooms, { c1: 26, r1: 15, c2: 45, r2: 43, tower: "C", code: "C213", title: "Wood Workshop 木工工場", style: "workshop", gcpIcon: "artifactregistry", studyZone: true, doors: [{ c1: 45, r1: 27, c2: 45, r2: 31 }] });
    },
  });
}

function build2D() {
  return buildCustomPillarScene({
    id: "f2_d", apiScene: "ridge", towerCode: "D", floorLabel: "2D",
    name: "2/F Tower D · D座二樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 2/F (獨立四方柱 — D215 針織工場 KNITWEAR WORKSHOP)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "f3_d", upLabel: "▲ LIFT D · 3D (三樓)",
    downScene: "route1", downLabel: "▼ LIFT D · 1/F 一樓", downCol: 25, downRow: 35,
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-2d-1", col: 48, row: 24, svc: "secretmanager", label: "2D Knitwear · D215", note: "2/F Tower D consists of one large Knitwear Workshop (D215)." },
    npc: { name: "KNIT TUTOR", sprite: "./assets/firered/characters/leader.png", col: 49, row: 30, dialogue: "D座二樓 (2D) 全層係一間大型針織工場 D215！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 45, r2: 37, tower: "D", code: "D215", title: "Knitwear Workshop 針織工場", style: "workshop", gcpIcon: "secretmanager", studyZone: true, doors: [{ c1: 33, r1: 18, c2: 37, r2: 18 }, { c1: 45, r1: 25, c2: 45, r2: 28 }] });
    },
  });
}

function build2AB() {
  const g = createVoidGrid("#");
  const rooms = [];

  // Connected HKDI 2/F North Podium Deck (Tower A + Tower B: cols 3..43, rows 4..27)
  stampRoom(g, 3, 4, 43, 27, ":", [
    { c1: 43, r1: 19, c2: 43, r2: 22 },
    { c1: 37, r1: 27, c2: 41, r2: 27 },
  ]);
  // SE Staircase Spur Corridor down to 1/F C110 (cols 36..42, rows 27..36)
  stampRoom(g, 36, 27, 42, 36, ":", [{ c1: 37, r1: 27, c2: 41, r2: 27 }]);
  // East 2/F Link-Bridge (cols 43..54, rows 19..22) -> Portal to IVE 2/F
  fillRect(g, 43, 19, 54, 22, "K");

  // --- Tower A (NW): A216, A217, A219, A220 ---
  addRoom(g, rooms, { c1: 4, r1: 5, c2: 12, r2: 14, tower: "A", code: "A216", title: "Surround Sound 環迴立體聲", style: "lab", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 7, r1: 14, c2: 9, r2: 14 }] });
  addRoom(g, rooms, { c1: 12, r1: 5, c2: 19, r2: 14, tower: "A", code: "A217", title: "Multi-track 錄音", style: "lab", gcpIcon: "compute", studyZone: true, doors: [{ c1: 14, r1: 14, c2: 16, r2: 14 }] });
  addRoom(g, rooms, { c1: 19, r1: 5, c2: 24, r2: 14, tower: "A", code: "A219", title: "Audio Equip", style: "studio", gcpIcon: "storage", doors: [{ c1: 21, r1: 14, c2: 22, r2: 14 }] });
  addRoom(g, rooms, { c1: 4, r1: 17, c2: 24, r2: 23, tower: "A", code: "A220", title: "Music Practice 1 音樂練習室", style: "studio", gcpIcon: "run", studyZone: true, doors: [{ c1: 13, r1: 17, c2: 15, r2: 17 }, { c1: 16, r1: 23, c2: 19, r2: 23 }] });

  // --- Tower B (NE): B218, B217 ---
  addRoom(g, rooms, { c1: 26, r1: 5, c2: 34, r2: 18, tower: "B", code: "B218", title: "Multimedia Screening 放映室", style: "auditorium", gcpIcon: "run", studyZone: true, doors: [{ c1: 30, r1: 18, c2: 32, r2: 18 }] });
  addRoom(g, rooms, { c1: 34, r1: 5, c2: 42, r2: 18, tower: "B", code: "B217", title: "Digital VFX 數碼特效", style: "lab", gcpIcon: "vpc", studyZone: true, doors: [{ c1: 35, r1: 18, c2: 37, r2: 18 }] });

  const gates = [
    // Tower A Lift Core (flush against A220 south wall row 23)
    { col: 5, row: 24, w: 3, h: 2, targetScene: "f3_a", targetCol: 25, targetRow: 25, label: "▲ LIFT A · 3A" },
    { col: 10, row: 24, w: 3, h: 2, targetScene: "route1", targetCol: 8, targetRow: 21, label: "▼ LIFT A · 1/F" },
    // Tower B Lift Core (flush against B218/B217 south wall row 18)
    { col: 26, row: 19, w: 3, h: 2, targetScene: "f3_b", targetCol: 49, targetRow: 26, label: "▲ LIFT B · 3B" },
    { col: 39, row: 19, w: 3, h: 2, targetScene: "route1", targetCol: 42, targetRow: 22, label: "▼ LIFT B · 1/F" },
    // Real SE staircase down to 1/F C110
    { col: 38, row: 32, w: 3, h: 2, gateType: "stairs", targetScene: "route1", targetCol: 42, targetRow: 29, label: "▼ STAIRS · 1/F C110" },
    // East 2/F Link-Bridge Portal to IVE 2/F
    { col: 50, row: 20, w: 3, h: 2, gateType: "bridge", targetScene: "ive_2f", targetCol: 14, targetRow: 25, label: "🌉 2/F 天橋 → IVE 2/F" },
  ];

  return {
    id: "floor_2f", apiScene: "route1", building: "HKDI", shafts: ["A", "B"], pillarShaft: "AB",
    name: "2/F HKDI 2A·2B · 知專二樓北平台", floorCode: "2A·2B",
    badgeName: "Studio Badge 設計徽章", accent: "#10b981", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 41, text: "HKDI 2/F NORTH DECK · 2A (A216–220) + 2B (B217–218) + ↓1/F 樓梯" },
      { col: 44, wCols: 11, text: "2/F BRIDGE → IVE" },
    ],
    bridgeLabels: [{ col: 48.5, row: 18.2, text: "2/F LINK BRIDGE\n往 IVE 二樓天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 33, row: 22 },
    cloudStop: { id: "stop-2f", name: "2/F Bridge Stop 二樓天橋補給站", col: 45, row: 21 },
    gcpLandmarks: [
      { id: "lm-2a-1", col: 22, row: 25, svc: "pubsub", label: "2A Audio · A216–A220", note: "2/F Tower A connected deck: A216 Surround Sound, A217 Recording, A219 Audio Equip, A220 Music Practice." },
      { id: "lm-2b-1", col: 34, row: 21, svc: "vpc", label: "2B VFX · B217 & B218", note: "2/F Tower B connected deck: B218 Multimedia Screening & B217 Digital VFX + SE Stairs down to 1/F C110." },
    ],
    npc: {
      name: "VFX MENTOR", sprite: "./assets/firered/characters/hiker.png", col: 36, row: 22,
      dialogue: "歡迎嚟到 HKDI 二樓北平台 (2A + 2B)！東南角有樓梯落 1/F，向東過 2/F 天橋就可以直達 IVE (李惠利) 二樓 LW2！",
    },
  };
}

// ===========================================================================
// 2-IVE. 2/F IVE (LWL) · 李惠利二樓 (Spacious Standalone Building — LW214–LW221)
// ===========================================================================
function buildIve2F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // West 2/F Link-Bridge (cols 8..19, rows 24..27) -> IVE 2/F Building (cols 19..59, rows 3..50)
  fillRect(g, 8, 24, 19, 27, "K");
  stampRoom(g, 19, 3, 59, 50, ":", [{ c1: 19, r1: 24, c2: 19, r2: 27 }]);

  // West column rooms (cols 20..36, doors East into central corridor cols 37..40)
  addRoom(g, rooms, { c1: 20, r1: 4, c2: 36, r2: 10, tower: "L", code: "LW216", title: "Ceramic 陶藝", style: "workshop", gcpIcon: "scheduler", doors: [{ c1: 36, r1: 6, c2: 36, r2: 8 }] });
  addRoom(g, rooms, { c1: 20, r1: 10, c2: 36, r2: 16, tower: "L", code: "LW215", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 36, r1: 12, c2: 36, r2: 14 }] });
  addRoom(g, rooms, { c1: 20, r1: 16, c2: 36, r2: 22, tower: "L", code: "LW214", title: "Optical Shop 光學", style: "lab", gcpIcon: "storage", studyZone: true, doors: [{ c1: 36, r1: 18, c2: 36, r2: 20 }] });
  addRoom(g, rooms, { c1: 20, r1: 33, c2: 36, r2: 48, tower: "L", code: "LW221", title: "Activity Rm 活動室", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 36, r1: 39, c2: 36, r2: 42 }] });

  // East column rooms (cols 41..58, doors West into central corridor cols 37..40)
  addRoom(g, rooms, { c1: 41, r1: 4, c2: 58, r2: 9, tower: "L", code: "LW216a", title: "Kiln Rm 窯房", style: "workshop", gcpIcon: "scheduler", doors: [{ c1: 41, r1: 6, c2: 41, r2: 7 }] });
  addRoom(g, rooms, { c1: 41, r1: 9, c2: 58, r2: 14, tower: "L", code: "LW217", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 41, r1: 11, c2: 41, r2: 12 }] });
  addRoom(g, rooms, { c1: 41, r1: 14, c2: 58, r2: 19, tower: "L", code: "LW218", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 41, r1: 16, c2: 41, r2: 17 }] });
  addRoom(g, rooms, { c1: 41, r1: 19, c2: 58, r2: 25, tower: "L", code: "LW219", title: "Classroom", style: "studio", gcpIcon: "iam", doors: [{ c1: 41, r1: 21, c2: 41, r2: 23 }] });
  addRoom(g, rooms, { c1: 41, r1: 25, c2: 58, r2: 31, tower: "L", code: "LW220", title: "Classroom", style: "studio", gcpIcon: "iam", doors: [{ c1: 41, r1: 27, c2: 41, r2: 29 }] });

  const gates = [
    // West 2/F Link-Bridge Portal back to HKDI 2/F North Deck (2A+2B)
    { col: 9, row: 25, w: 3, h: 2, gateType: "bridge", targetScene: "floor_2f", targetCol: 47, targetRow: 20, label: "🌉 2/F 天橋 → HKDI B座平台" },
    // IVE 2/F Twin Lift Core (flush against LW220 south wall row 31)
    { col: 44, row: 32, w: 3, h: 2, targetScene: "harbor", targetCol: 37, targetRow: 26, label: "▲ IVE LIFT · LW3 三樓" },
    { col: 50, row: 32, w: 3, h: 2, targetScene: "ive_1f", targetCol: 46, targetRow: 25, label: "▼ IVE LIFT · 1/F 一樓" },
  ];

  return {
    id: "ive_2f", apiScene: "route1", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "2/F IVE LWL · 李惠利二樓", floorCode: "LW2",
    badgeName: "IVE 2/F Badge 陶藝徽章", accent: "#0ea5e9", courtType: null,
    buildingHeaders: [
      { col: 8, wCols: 11, text: "← 2/F BRIDGE (HKDI)" },
      { col: 19, wCols: 41, text: "IVE (LEE WAI LEE) · 李惠利分校 2/F (LW214 光學 · LW216 陶藝 · LW215–221)" },
    ],
    bridgeLabels: [{ col: 13.5, row: 23, text: "2/F LINK BRIDGE\n往 HKDI B座平台" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 24, row: 25 },
    cloudStop: { id: "stop-ive-2f", name: "LW2 Atrium Stop 旋轉樓梯補給站", col: 32, row: 25 },
    gcpLandmarks: [
      { id: "lm-lw216", col: 38, row: 20, svc: "scheduler", label: "LW214–221 · 光學 / 陶藝 / 窯房", note: "IVE LWL 2/F: LW214 Optical Shop, LW216 Ceramic Studio, LW216a Kiln Room, LW215–221." },
      { id: "lm-lw2-stair", col: 27, row: 27, svc: "vpc", label: "LW2 Circular Stairwell · 旋轉樓梯大堂", note: "Iconic IVE (LWL) 2/F west foyer & circular stairwell landing beside the 2/F Link-Bridge." },
    ],
    npc: {
      name: "CERAMIC TUTOR", sprite: "./assets/firered/characters/rival.png", col: 38, row: 26,
      dialogue: "歡迎嚟到寬敞嘅 IVE (李惠利) 二樓 LW2！有 LW214 光學店、LW216 陶藝室、LW216a 窯房同經典旋轉樓梯大堂，向西過 2/F 天橋直達 HKDI B座！",
    },
  };
}

// ===========================================================================
// 3/F: Exact PDF 65938564.jpg Top-Right Rooms! (3A, 3B, 3C, 3D, LW3)
// ===========================================================================
function build3A() {
  return buildCustomPillarScene({
    id: "f3_a", apiScene: "route1", towerCode: "A", floorLabel: "3A",
    name: "3/F Tower A · A座三樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 3/F (A321 · A323 · A324 · A325 · A326 · A327 · A328 · A329)",
    bounds: { c1: 22, r1: 8, c2: 54, r2: 43 },
    lobbyRect: { c1: 23, r1: 9, c2: 27, r2: 42 },
    upScene: "f4_a", upLabel: "▲ LIFT A · 4A (四樓)",
    downScene: "floor_2f", downLabel: "▼ LIFT A · 2A↔2B↔LW2", downCol: 6, downRow: 26,
    upGate: { col: 23, row: 9, w: 3, h: 2 },
    downGate: { col: 23, row: 41, w: 3, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-3a-1", col: 26, row: 23, svc: "compute", label: "3A Audio & Media · A321–329", note: "All 8 real 3/F Tower A studios: A321, A323, A324, A325, A326, A327, A328, A329." },
    npc: { name: "AUDIO MENTOR", sprite: "./assets/firered/characters/scout.png", col: 25, row: 30, dialogue: "A座三樓 (3A) 完整劃出全部 8 間音訊及互動媒體房：A321、A323、A324、A325、A326、A327、A328、A329！" },
    buildRooms: (g, rooms) => {
      // Narrow vertical inner corridor (cols 40..42) between middle column & east column
      fillRect(g, 28, 24, 42, 26, ":");
      fillRect(g, 40, 9, 42, 42, ":");
      addRoom(g, rooms, { c1: 28, r1: 9, c2: 39, r2: 18, tower: "A", code: "A323", title: "Dubbing 配音", style: "lab", gcpIcon: "pubsub", doors: [{ c1: 39, r1: 13, c2: 39, r2: 15 }] });
      addRoom(g, rooms, { c1: 28, r1: 18, c2: 39, r2: 24, tower: "A", code: "A321", title: "Audio Edit", style: "lab", gcpIcon: "compute", doors: [{ c1: 39, r1: 20, c2: 39, r2: 22 }] });
      addRoom(g, rooms, { c1: 28, r1: 27, c2: 39, r2: 42, tower: "A", code: "A329", title: "Mastering 母帶", style: "studio", gcpIcon: "run", studyZone: true, doors: [{ c1: 39, r1: 33, c2: 39, r2: 36 }] });

      addRoom(g, rooms, { c1: 43, r1: 9, c2: 53, r2: 15, tower: "A", code: "A326", title: "Vocal 錄音", style: "studio", gcpIcon: "storage", doors: [{ c1: 43, r1: 11, c2: 43, r2: 13 }] });
      addRoom(g, rooms, { c1: 43, r1: 15, c2: 53, r2: 21, tower: "A", code: "A324", title: "HDTV Audio", style: "lab", gcpIcon: "compute", doors: [{ c1: 43, r1: 17, c2: 43, r2: 19 }] });
      addRoom(g, rooms, { c1: 43, r1: 21, c2: 53, r2: 27, tower: "A", code: "A325", title: "Keyboard", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 43, r1: 23, c2: 43, r2: 25 }] });
      addRoom(g, rooms, { c1: 43, r1: 27, c2: 53, r2: 34, tower: "A", code: "A327", title: "Interactive Media", style: "lab", gcpIcon: "run", studyZone: true, doors: [{ c1: 43, r1: 30, c2: 43, r2: 32 }] });
      addRoom(g, rooms, { c1: 43, r1: 34, c2: 53, r2: 42, tower: "A", code: "A328", title: "Music 2 音樂室", style: "studio", gcpIcon: "storage", doors: [{ c1: 43, r1: 37, c2: 43, r2: 39 }] });
    },
  });
}

function build3B() {
  return buildCustomPillarScene({
    id: "f3_b", apiScene: "harbor", towerCode: "B", floorLabel: "3B",
    name: "3/F Tower B · B座三樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 3/F (獨立四方柱 — B320 網頁室 · B319 數碼娛樂室)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "f4_b", upLabel: "▲ LIFT B · 4B (四樓)",
    downScene: "floor_2f", downLabel: "▼ LIFT B · 2B↔2A↔LW2", downCol: 27, downRow: 21,
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-3b-1", col: 48, row: 24, svc: "vpc", label: "3B Labs · B319 & B320", note: "3/F Tower B: Multimedia Web Lab (B320) & Digital Entertainment Studio (B319)." },
    npc: { name: "WEB ARCHITECT", sprite: "./assets/firered/characters/hiker.png", col: 49, row: 30, dialogue: "B座三樓 (3B) 跟足平面圖得兩間室：B320 多媒體網頁室同 B319 數碼娛樂室！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 34, 46, 37, ":");
      addRoom(g, rooms, { c1: 23, r1: 15, c2: 37, r2: 34, tower: "B", code: "B320", title: "Multimedia Web Lab 網頁室", style: "lab", gcpIcon: "nat", studyZone: true, doors: [{ c1: 29, r1: 34, c2: 32, r2: 34 }] });
      addRoom(g, rooms, { c1: 37, r1: 15, c2: 45, r2: 34, tower: "B", code: "B319", title: "Digital Ent. 娛樂室", style: "lab", gcpIcon: "vpc", studyZone: true, doors: [{ c1: 40, r1: 34, c2: 42, r2: 34 }] });
    },
  });
}

function build3C() {
  return buildCustomPillarScene({
    id: "f3_c", apiScene: "forest", towerCode: "C", floorLabel: "3C",
    name: "3/F Tower C · C座三樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 3/F (獨立四方柱 — C316 快速原型 · C317 塑膠工場)",
    bounds: { c1: 25, r1: 8, c2: 50, r2: 44 },
    lobbyRect: { c1: 26, r1: 9, c2: 49, r2: 14 },
    upScene: "f4_c", upLabel: "▲ LIFT C · 4C (四樓)",
    downScene: "f2_c", downLabel: "▼ LIFT C · 2C (二樓)", downCol: 37, downRow: 11,
    upGate: { col: 28, row: 9, w: 3, h: 2 },
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-3c-1", col: 37, row: 13, svc: "artifactregistry", label: "3C Workshops · C316 & C317", note: "3/F Tower C: Rapid Prototyping (C316) above Plastic Workshop (C317)." },
    npc: { name: "MAKER CHEN", sprite: "./assets/firered/characters/rival.png", col: 40, row: 11, dialogue: "C座三樓 (3C) 上下兩間房：上面 C316 快速原型工場、下面 C317 塑膠工場！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 45, 15, 49, 43, ":");
      addRoom(g, rooms, { c1: 26, r1: 15, c2: 45, r2: 29, tower: "C", code: "C316", title: "Rapid Prototyping 快速原型", style: "workshop", gcpIcon: "artifactregistry", studyZone: true, doors: [{ c1: 45, r1: 21, c2: 45, r2: 23 }] });
      addRoom(g, rooms, { c1: 26, r1: 29, c2: 45, r2: 43, tower: "C", code: "C317", title: "Plastic Workshop 塑膠工場", style: "workshop", gcpIcon: "iam", studyZone: true, doors: [{ c1: 45, r1: 35, c2: 45, r2: 37 }] });
    },
  });
}

function build3D() {
  return buildCustomPillarScene({
    id: "f3_d", apiScene: "ridge", towerCode: "D", floorLabel: "3D",
    name: "3/F Tower D · D座三樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 3/F (獨立四方柱 — D318 時裝科技 1 · D317 紙樣工場)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "f4_d", upLabel: "▲ LIFT D · 4D (四樓)",
    downScene: "f2_d", downLabel: "▼ LIFT D · 2D (二樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-3d-1", col: 48, row: 24, svc: "secretmanager", label: "3D Fashion · D318 & D317", note: "3/F Tower D: Fashion Tech 1 (D318) on left & Pattern Workshop (D317) on right." },
    npc: { name: "STYLIST LIN", sprite: "./assets/firered/characters/leader.png", col: 49, row: 30, dialogue: "D座三樓 (3D) 左右兩間房：左邊 D318 時裝科技 1、右邊 D317 紙樣工場！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 34, r2: 37, tower: "D", code: "D318", title: "Fashion Tech 1 時裝科技", style: "studio", gcpIcon: "run", studyZone: true, doors: [{ c1: 28, r1: 18, c2: 30, r2: 18 }] });
      addRoom(g, rooms, { c1: 34, r1: 18, c2: 45, r2: 37, tower: "D", code: "D317", title: "Pattern Workshop 紙樣", style: "studio", gcpIcon: "secretmanager", studyZone: true, doors: [{ c1: 38, r1: 18, c2: 41, r2: 18 }] });
    },
  });
}

function buildLW3() {
  return buildIveWingScene({
    id: "harbor", apiScene: "harbor", floorLabel: "LW3",
    name: "3/F IVE LWL · 李惠利三樓", accent: "#0ea5e9",
    headerText: "IVE (LWL) / HKIIT · 3/F (LW322–326 · LW329–331 · LW332 雲端創新應用中心 · LW333 MIT · LW334 LC)",
    upScene: "lw4", upLabel: "▲ IVE LIFT · LW4 四樓",
    downScene: "ive_2f", downLabel: "▼ IVE LIFT · LW2 二樓", downCol: 46, downRow: 34,
    westRooms: [
      { r1: 4, r2: 10, code: "LW326", title: "Computer Lab", style: "lab", gcpIcon: "storage" },
      { r1: 10, r2: 16, code: "LW325", title: "Computer Lab", style: "lab", gcpIcon: "storage" },
      { r1: 16, r2: 22, code: "LW324", title: "Computer Lab", style: "lab", gcpIcon: "vpc", studyZone: true },
      { r1: 22, r2: 28, code: "LW323", title: "Computer Lab", style: "lab", gcpIcon: "vpc" },
      { r1: 28, r2: 35, code: "LW322", title: "Computer Lab", style: "lab", gcpIcon: "nat" },
      { r1: 38, r2: 49, code: "LW334", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    eastRooms: [
      { r1: 4, r2: 11, code: "LW329", title: "Computer Lab", style: "lab", gcpIcon: "vpc" },
      { r1: 11, r2: 18, code: "LW330", title: "Computer Lab", style: "lab", gcpIcon: "storage", studyZone: true },
      { r1: 18, r2: 25, code: "LW331", title: "Computer Lab", style: "lab", gcpIcon: "nat" },
      {
        r1: 25, r2: 32, code: "LW332",
        title: "Cloud Innovation Centre 雲端創新應用中心",
        style: "lab", gcpIcon: "gcp-cloud",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_CloudInnovationCentre/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_CloudInnovationCentre/",
        tour3dEmbeddable: true,
      },
      { r1: 38, r2: 49, code: "LW333", title: "MIT Dept Office 資訊科技", style: "office", gcpIcon: "gke", studyZone: true },
    ],
    landmark: { id: "lm-lw3-1", svc: "storage", label: "LW322–334 · HKIIT 雲端創新應用中心 & MIT", note: "All 11 individual rooms on IVE (LWL) / HKIIT 3/F: LW322–326, LW329–331, LW332 Cloud Innovation Centre (雲端創新應用中心), LW333 MIT, LW334 LC." },
    extraLandmarks: [
      {
        id: "lm-lw332", col: 42, row: 28, roomCode: "LW332", svc: "gcp-cloud",
        label: "LW332 Cloud Innovation Centre · 雲端創新應用中心",
        note: "HKIIT Cloud Innovation Centre (LW332 · 雲端創新應用中心) — WorldSkills HK Cloud Computing Lab featuring cobalt-blue workstation pods, Blade Servers, VMware Workstations, Network Routers, Switches & Firewalls.",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_CloudInnovationCentre/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_CloudInnovationCentre/",
        tour3dEmbeddable: true,
      },
    ],
    npc: { name: "ENGINEER KAI", sprite: "./assets/firered/characters/hiker.png", dialogue: "李惠利三樓 (LW3) 齊晒全部 11 間房！右邊 LW332 係 HKIIT 雲端創新應用中心（Cloud Innovation Centre，世界技能大賽香港代表選拔賽雲端運算訓練場地），行入去就可以開啟 360° 實景參觀！" },
  });
}

// ===========================================================================
// 4/F: Exact PDF 65938564.jpg Bottom-Right Rooms! (4A, 4B, 4C, 4D, LW4)
// ===========================================================================
function build4A() {
  return buildCustomPillarScene({
    id: "f4_a", apiScene: "route1", towerCode: "A", floorLabel: "4A",
    name: "4/F Tower A · A座四樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 4/F (獨立四方柱 — A430 · A431 · A432 · A433)",
    bounds: { c1: 22, r1: 10, c2: 53, r2: 41 },
    lobbyRect: { c1: 23, r1: 11, c2: 27, r2: 40 },
    upScene: "f5_a", upLabel: "▲ LIFT A · 5A (五樓)",
    downScene: "f3_a", downLabel: "▼ LIFT A · 3A (三樓)",
    upGate: { col: 23, row: 11, w: 3, h: 2 },
    downGate: { col: 23, row: 39, w: 3, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-4a-1", col: 26, row: 23, svc: "compute", label: "4A Studios · A430–A433", note: "4/F Tower A: A430 (center) + A431, A432, A433 stacked on the right." },
    npc: { name: "LAB TUTOR A", sprite: "./assets/firered/characters/scout.png", col: 25, row: 30, dialogue: "A座四樓 (4A) 中間係 A430 數碼音訊，右邊由上到下係 A431、A432 定格動畫、A433 電腦室！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 38, 11, 40, 40, ":");
      fillRect(g, 28, 37, 40, 40, ":");
      addRoom(g, rooms, { c1: 28, r1: 11, c2: 38, r2: 36, tower: "A", code: "A430", title: "Digital Audio 數碼音訊", style: "lab", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 38, r1: 22, c2: 38, r2: 25 }] });
      addRoom(g, rooms, { c1: 41, r1: 11, c2: 52, r2: 21, tower: "A", code: "A431", title: "Digital Music 數碼音樂", style: "lab", gcpIcon: "run", studyZone: true, doors: [{ c1: 41, r1: 15, c2: 41, r2: 17 }] });
      addRoom(g, rooms, { c1: 41, r1: 21, c2: 52, r2: 31, tower: "A", code: "A432", title: "Stop Motion 定格動畫", style: "studio", gcpIcon: "storage", doors: [{ c1: 41, r1: 25, c2: 41, r2: 27 }] });
      addRoom(g, rooms, { c1: 41, r1: 31, c2: 52, r2: 40, tower: "A", code: "A433", title: "Computer Lab 電腦室", style: "lab", gcpIcon: "compute", studyZone: true, doors: [{ c1: 41, r1: 35, c2: 41, r2: 37 }] });
    },
  });
}

function build4B() {
  return buildCustomPillarScene({
    id: "f4_b", apiScene: "harbor", towerCode: "B", floorLabel: "4B",
    name: "4/F Tower B · B座四樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 4/F (獨立四方柱 — B421 多媒體廣告室)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "f5_b", upLabel: "▲ LIFT B · 5B (五樓)",
    downScene: "f3_b", downLabel: "▼ LIFT B · 3B (三樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-4b-1", col: 48, row: 24, svc: "vpc", label: "4B Studio · B421", note: "4/F Tower B consists of one full Multimedia Advertising Studio (B421)." },
    npc: { name: "AD DIRECTOR", sprite: "./assets/firered/characters/hiker.png", col: 49, row: 30, dialogue: "B座四樓 (4B) 全層係 B421 多媒體廣告室！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 34, 46, 37, ":");
      addRoom(g, rooms, { c1: 23, r1: 15, c2: 45, r2: 34, tower: "B", code: "B421", title: "Multimedia Advertising 多媒體廣告室", style: "studio", gcpIcon: "vpc", studyZone: true, doors: [{ c1: 33, r1: 34, c2: 37, r2: 34 }] });
    },
  });
}

function build4C() {
  return buildCustomPillarScene({
    id: "f4_c", apiScene: "forest", towerCode: "C", floorLabel: "4C",
    name: "4/F Tower C · C座四樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 4/F (獨立四方柱 — C418 噴漆工場 SPRAY WORKSHOP)",
    bounds: { c1: 25, r1: 8, c2: 50, r2: 44 },
    lobbyRect: { c1: 26, r1: 9, c2: 49, r2: 14 },
    upScene: "f5_c", upLabel: "▲ LIFT C · 5C (五樓)",
    downScene: "f3_c", downLabel: "▼ LIFT C · 3C (三樓)",
    upGate: { col: 28, row: 9, w: 3, h: 2 },
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-4c-1", col: 37, row: 13, svc: "artifactregistry", label: "4C Spray · C418", note: "4/F Tower C consists of one full Spray Workshop (C418)." },
    npc: { name: "WORKSHOP TECH", sprite: "./assets/firered/characters/rival.png", col: 40, row: 11, dialogue: "C座四樓 (4C) 全層係 C418 噴漆工場！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 45, 15, 49, 43, ":");
      addRoom(g, rooms, { c1: 26, r1: 15, c2: 45, r2: 43, tower: "C", code: "C418", title: "Spray Workshop 噴漆工場", style: "workshop", gcpIcon: "artifactregistry", studyZone: true, doors: [{ c1: 45, r1: 27, c2: 45, r2: 31 }] });
    },
  });
}

function build4D() {
  return buildCustomPillarScene({
    id: "f4_d", apiScene: "ridge", towerCode: "D", floorLabel: "4D",
    name: "4/F Tower D · D座四樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 4/F (獨立四方柱 — D420 時裝科技 2 · D419 專題室)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "f5_d", upLabel: "▲ LIFT D · 5D (五樓)",
    downScene: "f3_d", downLabel: "▼ LIFT D · 3D (三樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-4d-1", col: 48, row: 24, svc: "run", label: "4D Fashion · D420 & D419", note: "4/F Tower D: Fashion Tech 2 (D420) on left & Fashion Project Studio (D419) on right." },
    npc: { name: "DESIGN MENTOR", sprite: "./assets/firered/characters/leader.png", col: 49, row: 30, dialogue: "D座四樓 (4D) 左邊 D420 時裝科技 2、右邊 D419 時裝專題室！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 34, r2: 37, tower: "D", code: "D420", title: "Fashion Tech 2 時裝科技", style: "studio", gcpIcon: "run", studyZone: true, doors: [{ c1: 28, r1: 18, c2: 30, r2: 18 }] });
      addRoom(g, rooms, { c1: 34, r1: 18, c2: 45, r2: 37, tower: "D", code: "D419", title: "Fashion Project 專題室", style: "studio", gcpIcon: "secretmanager", studyZone: true, doors: [{ c1: 38, r1: 18, c2: 41, r2: 18 }] });
    },
  });
}

function buildLW4() {
  return buildIveWingScene({
    id: "lw4", apiScene: "harbor", floorLabel: "LW4",
    name: "4/F IVE LWL · 李惠利四樓", accent: "#0ea5e9",
    headerText: "IVE (LWL) · 4/F (LW435–440 · LW441–442 工商管理系 BA)",
    upScene: "lw5", upLabel: "▲ IVE LIFT · LW5 五樓",
    downScene: "harbor", downLabel: "▼ IVE LIFT · LW3 三樓",
    westRooms: [
      { r1: 4, r2: 14, code: "LW437", title: "Precision & Instrument", style: "workshop", gcpIcon: "compute", studyZone: true },
      { r1: 14, r2: 24, code: "LW436", title: "Applied Mechanics 力學", style: "workshop", gcpIcon: "compute", studyZone: true },
      { r1: 24, r2: 34, code: "LW435", title: "Model Office 模擬辦公", style: "office", gcpIcon: "nat" },
      { r1: 38, r2: 49, code: "LW442", title: "BA Dept 工商管理系", style: "office", gcpIcon: "vpc" },
    ],
    eastRooms: [
      { r1: 4, r2: 14, code: "LW438", title: "Marketing Workshop 市場", style: "studio", gcpIcon: "storage", studyZone: true },
      { r1: 14, r2: 24, code: "LW439", title: "Sales Mart 銷售實習", style: "studio", gcpIcon: "storage" },
      { r1: 24, r2: 34, code: "LW440", title: "Creative Studio 創意室", style: "studio", gcpIcon: "pubsub" },
      { r1: 38, r2: 44, code: "LW441", title: "BA Dept Office 工商管理系", style: "office", gcpIcon: "vpc" },
      { r1: 44, r2: 49, code: "LW441a", title: "Head BA 工商管理系主任", style: "office", gcpIcon: "iam" },
    ],
    landmark: { id: "lm-lw4-1", svc: "vpc", label: "LW435–442 · 力學及工商管理", note: "All 8 individual rooms on IVE (LWL) 4/F: LW435–442." },
    npc: { name: "BA LECTURER", sprite: "./assets/firered/characters/prof.png", dialogue: "李惠利四樓 (LW4) 全部 8 間房：LW435–437 模擬辦公及應用力學、LW438–440 市場創意、LW441–442 工商管理系！" },
  });
}

// ===========================================================================
// 5/F: EXACT Match to Zoomed Floorplan media_1798612631619_8bba5d81.png!
//   5A (A535 + A536), 5B (B523,525), 5C (C520 + C522), 5D (D523 + D521), LW5 (10 real rooms)
// ===========================================================================
function build5A() {
  return buildCustomPillarScene({
    id: "f5_a", apiScene: "route1", towerCode: "A", floorLabel: "5A",
    name: "5/F Tower A · A座五樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 5/F (獨立四方柱 — A535 · A536)",
    bounds: { c1: 22, r1: 10, c2: 53, r2: 41 },
    lobbyRect: { c1: 23, r1: 11, c2: 27, r2: 40 },
    upScene: "f6_a", upLabel: "▲ LIFT A · 6A (六樓)",
    downScene: "f4_a", downLabel: "▼ LIFT A · 4A (四樓)",
    upGate: { col: 23, row: 11, w: 3, h: 2 },
    downGate: { col: 23, row: 39, w: 3, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-5a-1", col: 26, row: 23, svc: "pubsub", label: "5A Studios · A535 & A536", note: "Exact 5/F Tower A layout: A535 (middle) and A536 (right wide studio)." },
    npc: { name: "STUDIO TUTOR A", sprite: "./assets/firered/characters/scout.png", col: 25, row: 30, dialogue: "跟足你張 5/F 放大圖：A座五樓 (5A) 就係中間 A535 同右邊大間 A536 兩間房！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 28, 37, 52, 40, ":");
      addRoom(g, rooms, { c1: 28, r1: 11, c2: 38, r2: 37, tower: "A", code: "A535", title: "Design Studio 設計室", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 28, r1: 23, c2: 28, r2: 26 }, { c1: 32, r1: 37, c2: 35, r2: 37 }] });
      addRoom(g, rooms, { c1: 38, r1: 11, c2: 52, r2: 37, tower: "A", code: "A536", title: "Design Studio 大設計室", style: "studio", gcpIcon: "compute", studyZone: true, doors: [{ c1: 43, r1: 37, c2: 47, r2: 37 }] });
    },
  });
}

function build5B() {
  return buildCustomPillarScene({
    id: "f5_b", apiScene: "harbor", towerCode: "B", floorLabel: "5B",
    name: "5/F Tower B · B座五樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 5/F (獨立四方柱 — B523, 525)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "f6_b", upLabel: "▲ LIFT B · 6B (六樓)",
    downScene: "f4_b", downLabel: "▼ LIFT B · 4B (四樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-5b-1", col: 48, row: 24, svc: "vpc", label: "5B Studio · B523, 525", note: "Exact 5/F Tower B layout: B523, 525 with East Lift Lobby." },
    npc: { name: "MEDIA TUTOR B", sprite: "./assets/firered/characters/hiker.png", col: 49, row: 30, dialogue: "跟足 5/F 平面圖：B座五樓 (5B) 係 B523, 525 一間大工作室加右邊升降機大堂！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 34, 46, 37, ":");
      addRoom(g, rooms, { c1: 23, r1: 15, c2: 45, r2: 34, tower: "B", code: "B523, 525", title: "Digital Studio 數碼室", style: "lab", gcpIcon: "vpc", studyZone: true, doors: [{ c1: 33, r1: 34, c2: 37, r2: 34 }] });
    },
  });
}

function build5C() {
  return buildCustomPillarScene({
    id: "f5_c", apiScene: "forest", towerCode: "C", floorLabel: "5C",
    name: "5/F Tower C · C座五樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 5/F (獨立四方柱 — C520 · C522)",
    bounds: { c1: 25, r1: 8, c2: 50, r2: 44 },
    lobbyRect: { c1: 26, r1: 9, c2: 49, r2: 14 },
    upScene: "f6_c", upLabel: "▲ LIFT C · 6C (六樓)",
    downScene: "f4_c", downLabel: "▼ LIFT C · 4C (四樓)",
    upGate: { col: 28, row: 9, w: 3, h: 2 },
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-5c-1", col: 37, row: 13, svc: "bigquery", label: "5C Studios · C520 & C522", note: "Exact 5/F Tower C layout: C520 stacked above C522 with North Lift Lobby." },
    npc: { name: "PRODUCT TUTOR", sprite: "./assets/firered/characters/rival.png", col: 40, row: 11, dialogue: "跟足 5/F 平面圖：C座五樓 (5C) 上面 C520、下面 C522 兩間房！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 45, 15, 49, 43, ":");
      addRoom(g, rooms, { c1: 26, r1: 15, c2: 45, r2: 29, tower: "C", code: "C520", title: "Product Studio 產品設計", style: "studio", gcpIcon: "bigquery", studyZone: true, doors: [{ c1: 45, r1: 21, c2: 45, r2: 23 }] });
      addRoom(g, rooms, { c1: 26, r1: 29, c2: 45, r2: 43, tower: "C", code: "C522", title: "Interior Studio 室內設計", style: "studio", gcpIcon: "firestore", studyZone: true, doors: [{ c1: 45, r1: 35, c2: 45, r2: 37 }] });
    },
  });
}

function build5D() {
  return buildCustomPillarScene({
    id: "f5_d", apiScene: "ridge", towerCode: "D", floorLabel: "5D",
    name: "5/F Tower D · D座五樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 5/F (獨立四方柱 — D523 · D521)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "f6_d", upLabel: "▲ LIFT D · 6D (六樓)",
    downScene: "f4_d", downLabel: "▼ LIFT D · 4D (四樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-5d-1", col: 48, row: 24, svc: "gke", label: "5D Fashion · D523 & D521", note: "Exact 5/F Tower D layout: D523 (left) and D521 (right) beside East Lift Lobby." },
    npc: { name: "FASHION TUTOR", sprite: "./assets/firered/characters/leader.png", col: 49, row: 30, dialogue: "跟足 5/F 平面圖：D座五樓 (5D) 左邊 D523、右邊 D521 兩間相連大房！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 34, r2: 37, tower: "D", code: "D523", title: "Fashion Studio 時裝", style: "studio", gcpIcon: "secretmanager", studyZone: true, doors: [{ c1: 28, r1: 18, c2: 30, r2: 18 }] });
      addRoom(g, rooms, { c1: 34, r1: 18, c2: 45, r2: 37, tower: "D", code: "D521", title: "Image Studio 形象", style: "studio", gcpIcon: "gke", studyZone: true, doors: [{ c1: 38, r1: 18, c2: 41, r2: 18 }] });
    },
  });
}

function buildLW5() {
  return buildIveWingScene({
    id: "lw5", apiScene: "harbor", floorLabel: "LW5",
    name: "5/F IVE LWL · 李惠利五樓", accent: "#0ea5e9",
    headerText: "IVE (LWL) · 5/F (LW543–545 · LW547–551 · LW552 印刷 · LW553 LC)",
    upScene: "lw6", upLabel: "▲ IVE LIFT · LW6 六樓",
    downScene: "lw4", downLabel: "▼ IVE LIFT · LW4 四樓",
    westRooms: [
      { r1: 4, r2: 16, code: "LW545", title: "CAE Workshop 電腦輔助", style: "workshop", gcpIcon: "compute", studyZone: true },
      { r1: 16, r2: 27, code: "LW544", title: "Machine Workshop 機械", style: "workshop", gcpIcon: "nat", studyZone: true },
      { r1: 27, r2: 34, code: "LW543", title: "Machine 機械", style: "workshop", gcpIcon: "storage" },
      { r1: 39, r2: 49, code: "LW553", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    eastRooms: [
      { r1: 4, r2: 10, code: "LW547", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 10, r2: 15, code: "LW548", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 15, r2: 20, code: "LW549", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 20, r2: 25, code: "LW550", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 25, r2: 31, code: "LW551", title: "Classroom", style: "lab", gcpIcon: "nat" },
      { r1: 38, r2: 49, code: "LW552", title: "Print Making 印刷室", style: "studio", gcpIcon: "artifactregistry", studyZone: true },
    ],
    landmark: { id: "lm-lw5-1", svc: "compute", label: "LW543–553 · 機械與印刷工場", note: "Exact 10 individual rooms from 5/F IVE plan: LW545, LW544, LW543, LW553 LC, LW547–551, LW552." },
    npc: { name: "CAE ENGINEER", sprite: "./assets/firered/characters/hiker.png", dialogue: "跟足 5/F 平面圖：左邊 LW545/544/543 機械工場同 LW553 語文中心，右邊 LW547–551 五間課室同 LW552 印刷室！" },
  });
}

// ===========================================================================
// 6/F & 6M/F: Exact PDF d176f75b.jpg Left Column Rooms! (6A–6D, LW6, LW6M)
// ===========================================================================
function build6A() {
  return buildCustomPillarScene({
    id: "f6_a", apiScene: "route1", towerCode: "A", floorLabel: "6A",
    name: "6/F Tower A · A座六樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 6/F (獨立四方柱 — A638 · A639 · A640 · A641)",
    bounds: { c1: 22, r1: 10, c2: 53, r2: 41 },
    lobbyRect: { c1: 23, r1: 11, c2: 27, r2: 40 },
    upScene: "forest", upLabel: "▲ LIFT A · 7/F 七樓平台", upCol: 14, upRow: 21,
    downScene: "f5_a", downLabel: "▼ LIFT A · 5A (五樓)",
    upGate: { col: 23, row: 11, w: 3, h: 2 },
    downGate: { col: 23, row: 39, w: 3, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-6a-1", col: 26, row: 23, svc: "pubsub", label: "6A Studios · A638–A641", note: "6/F Tower A: A638 (center) + A639, A640, A641 stacked on the right." },
    npc: { name: "TUTOR A6", sprite: "./assets/firered/characters/scout.png", col: 25, row: 30, dialogue: "A座六樓 (6A) 中間 A638，右邊由上到下 A639、A640、A641！再上一層就係 7/F 空中平台！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 38, 11, 40, 40, ":");
      fillRect(g, 28, 37, 40, 40, ":");
      addRoom(g, rooms, { c1: 28, r1: 11, c2: 38, r2: 36, tower: "A", code: "A638", title: "Studio A638 設計室", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 38, r1: 22, c2: 38, r2: 25 }] });
      addRoom(g, rooms, { c1: 41, r1: 11, c2: 52, r2: 21, tower: "A", code: "A639", title: "Studio A639", style: "studio", gcpIcon: "compute", studyZone: true, doors: [{ c1: 41, r1: 15, c2: 41, r2: 17 }] });
      addRoom(g, rooms, { c1: 41, r1: 21, c2: 52, r2: 31, tower: "A", code: "A640", title: "Studio A640", style: "studio", gcpIcon: "storage", doors: [{ c1: 41, r1: 25, c2: 41, r2: 27 }] });
      addRoom(g, rooms, { c1: 41, r1: 31, c2: 52, r2: 40, tower: "A", code: "A641", title: "Studio A641", style: "studio", gcpIcon: "run", doors: [{ c1: 41, r1: 35, c2: 41, r2: 37 }] });
    },
  });
}

function build6B() {
  return buildCustomPillarScene({
    id: "f6_b", apiScene: "harbor", towerCode: "B", floorLabel: "6B",
    name: "6/F Tower B · B座六樓", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 6/F (獨立四方柱 — B627 · B626)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "forest", upLabel: "▲ LIFT B · 7/F 七樓平台", upCol: 45, upRow: 10,
    downScene: "f5_b", downLabel: "▼ LIFT B · 5B (五樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-6b-1", col: 48, row: 24, svc: "vpc", label: "6B Studios · B627 & B626", note: "6/F Tower B: B627 (left) & B626 (top-right)." },
    npc: { name: "TUTOR B6", sprite: "./assets/firered/characters/hiker.png", col: 49, row: 30, dialogue: "B座六樓 (6B) 兩間房 B627 同 B626！上一層就係 7/F 空中平台。" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 34, 46, 37, ":");
      addRoom(g, rooms, { c1: 23, r1: 15, c2: 37, r2: 34, tower: "B", code: "B627", title: "Studio B627 設計室", style: "lab", gcpIcon: "vpc", studyZone: true, doors: [{ c1: 29, r1: 34, c2: 32, r2: 34 }] });
      addRoom(g, rooms, { c1: 37, r1: 15, c2: 45, r2: 34, tower: "B", code: "B626", title: "Studio B626", style: "lab", gcpIcon: "nat", studyZone: true, doors: [{ c1: 40, r1: 34, c2: 42, r2: 34 }] });
    },
  });
}

function build6C() {
  return buildCustomPillarScene({
    id: "f6_c", apiScene: "forest", towerCode: "C", floorLabel: "6C",
    name: "6/F Tower C · C座六樓", accent: "#16a34a",
    headerText: "HKDI TOWER C · 6/F (獨立四方柱 — C623)",
    bounds: { c1: 25, r1: 8, c2: 50, r2: 44 },
    lobbyRect: { c1: 26, r1: 9, c2: 49, r2: 14 },
    upScene: "forest", upLabel: "▲ LIFT C · 7/F 七樓平台", upCol: 44, upRow: 24,
    downScene: "f5_c", downLabel: "▼ LIFT C · 5C (五樓)",
    upGate: { col: 28, row: 9, w: 3, h: 2 },
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-6c-1", col: 37, row: 13, svc: "bigquery", label: "6C Studio · C623", note: "6/F Tower C consists of one full Design Studio (C623)." },
    npc: { name: "TUTOR C6", sprite: "./assets/firered/characters/rival.png", col: 40, row: 11, dialogue: "C座六樓 (6C) 全層係 C623 設計室！上一層就係 7/F 空中平台。" },
    buildRooms: (g, rooms) => {
      fillRect(g, 45, 15, 49, 43, ":");
      addRoom(g, rooms, { c1: 26, r1: 15, c2: 45, r2: 43, tower: "C", code: "C623", title: "Design Studio C623 設計室", style: "studio", gcpIcon: "bigquery", studyZone: true, doors: [{ c1: 45, r1: 27, c2: 45, r2: 31 }] });
    },
  });
}

function build6D() {
  return buildCustomPillarScene({
    id: "f6_d", apiScene: "ridge", towerCode: "D", floorLabel: "6D",
    name: "6/F Tower D · D座六樓", accent: "#ea580c",
    headerText: "HKDI TOWER D · 6/F (獨立四方柱 — D624–625)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    upScene: "forest", upLabel: "▲ LIFT D · 7/F 七樓平台", upCol: 5, upRow: 32,
    downScene: "f5_d", downLabel: "▼ LIFT D · 5D (五樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-6d-1", col: 48, row: 24, svc: "gke", label: "6D Studio · D624–625", note: "6/F Tower D: D624–625 wide Fashion Studio." },
    npc: { name: "TUTOR D6", sprite: "./assets/firered/characters/leader.png", col: 49, row: 30, dialogue: "D座六樓 (6D) 全層係 D624–625 大型工作室！上一層就係 7/F D724 圖書館。" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 45, r2: 37, tower: "D", code: "D624–625", title: "Fashion Studio 時裝設計室", style: "studio", gcpIcon: "gke", studyZone: true, doors: [{ c1: 33, r1: 18, c2: 37, r2: 18 }] });
    },
  });
}

function buildLW6() {
  return buildIveWingScene({
    id: "lw6", apiScene: "harbor", floorLabel: "LW6",
    name: "6/F IVE LWL · 李惠利六樓", accent: "#0ea5e9",
    headerText: "IVE (LWL) · 6/F (LW654–657 光學 · LW658–662 教室 · LW663 應用光學 · LW664 LC)",
    upScene: "lw6m", upLabel: "▲ IVE LIFT · LW6M 六樓閣樓",
    downScene: "lw5", downLabel: "▼ IVE LIFT · LW5 五樓",
    westRooms: [
      { r1: 4, r2: 11, code: "LW657", title: "Optical Fab 光學製造", style: "lab", gcpIcon: "storage", studyZone: true },
      { r1: 11, r2: 18, code: "LW656", title: "Lens Glazing 配鏡", style: "workshop", gcpIcon: "nat" },
      { r1: 18, r2: 25, code: "LW655", title: "Electro-optics 電光", style: "lab", gcpIcon: "vpc" },
      { r1: 25, r2: 32, code: "LW654", title: "CAD/CAM Studio", style: "lab", gcpIcon: "compute" },
      { r1: 38, r2: 49, code: "LW664", title: "Language Centre 語文", style: "office", gcpIcon: "iam" },
    ],
    eastRooms: [
      { r1: 4, r2: 10, code: "LW658", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 10, r2: 16, code: "LW659", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 16, r2: 22, code: "LW660", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 22, r2: 27, code: "LW661", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 27, r2: 33, code: "LW662", title: "Classroom", style: "lab", gcpIcon: "nat" },
      { r1: 38, r2: 49, code: "LW663", title: "Applied Optics 應用光學", style: "workshop", gcpIcon: "nat", studyZone: true },
    ],
    landmark: { id: "lm-lw6-1", svc: "nat", label: "LW654–664 · 應用光學樓層", note: "All 11 real rooms on IVE 6/F: LW654–664." },
    npc: { name: "OPTICS EXPERT", sprite: "./assets/firered/characters/hiker.png", dialogue: "李惠利六樓 (LW6) 齊晒全部 11 間光學實驗室同教室（LW654–664）！上一層係 LW6M 鐘錶閣樓。" },
  });
}

function buildLW6M() {
  return buildIveWingScene({
    id: "lw6m", apiScene: "forest", floorLabel: "LW6M",
    name: "6M/F IVE LWL · 李惠利六樓閣樓", accent: "#14b8a6",
    headerText: "IVE (LWL) · 6M/F (LW6M65–66 鐘錶 · LW6M67–73 教室 · LW6M74–75 EMT)",
    upScene: "ive_7f", upLabel: "▲ IVE LIFT · 7/F 珠寶翼", upCol: 46, upRow: 25,
    downScene: "lw6", downLabel: "▼ IVE LIFT · LW6 六樓",
    westRooms: [
      { r1: 4, r2: 14, code: "LW6M67", title: "Classroom", style: "lab", gcpIcon: "bigquery" },
      { r1: 14, r2: 24, code: "LW6M66", title: "Watch Tech 鐘錶工場", style: "workshop", gcpIcon: "firestore", studyZone: true },
      { r1: 24, r2: 34, code: "LW6M65", title: "Watch PDC 鐘錶中心", style: "workshop", gcpIcon: "firestore", studyZone: true },
      { r1: 38, r2: 49, code: "LW6M75", title: "EMT · Jewellery 珠寶", style: "office", gcpIcon: "pubsub" },
    ],
    eastRooms: [
      { r1: 4, r2: 10, code: "LW6M69", title: "Classroom", style: "lab", gcpIcon: "bigquery" },
      { r1: 10, r2: 16, code: "LW6M70", title: "Classroom", style: "lab", gcpIcon: "bigquery" },
      { r1: 16, r2: 21, code: "LW6M71", title: "Classroom", style: "lab", gcpIcon: "iam" },
      { r1: 21, r2: 27, code: "LW6M72", title: "Classroom", style: "lab", gcpIcon: "iam" },
      { r1: 27, r2: 33, code: "LW6M73", title: "Classroom", style: "lab", gcpIcon: "pubsub" },
      { r1: 38, r2: 44, code: "LW6M74", title: "EMT Dept 工程管理系", style: "office", gcpIcon: "iam" },
      { r1: 44, r2: 49, code: "LW6M74a", title: "Head EMT 工程管理系主任", style: "office", gcpIcon: "firestore" },
    ],
    landmark: { id: "lm-lw6m-1", svc: "firestore", label: "LW6M65–75 · 鐘錶及工程管理", note: "All 10 real rooms on IVE 6M/F: LW6M65–67, LW6M69–75." },
    npc: { name: "WATCHMASTER", sprite: "./assets/firered/characters/rival.png", dialogue: "李惠利 6M/F 齊晒全部 10 間鐘錶工場同 EMT 課室（LW6M65–75）！上一層就係 7/F 珠寶翼！" },
  });
}

// ===========================================================================
// 7/F Floating Tabletop · 七樓空中平台
// EXACT Match to Zoomed Floorplan media_1798612617859_5a8f8bad.jpg (Top)!
// All 27 individual real rooms: A701–A707, B708–B712, C714–C719, D721–D724, LW776–LW782!
// ===========================================================================
function buildCampus7F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // HKDI 7/F Floating Tabletop Slab (cols 2..49, rows 2..51)
  stampRoom(g, 2, 2, 49, 51, ":", [{ c1: 49, r1: 21, c2: 49, r2: 24 }]);

  // --- Top Perimeter Row: A702, A701, B708 ---
  addRoom(g, rooms, { c1: 3, r1: 3, c2: 11, r2: 7, tower: "A", code: "A702", title: "Studio", style: "studio", gcpIcon: "firestore", doors: [{ c1: 6, r1: 7, c2: 8, r2: 7 }] });
  addRoom(g, rooms, { c1: 11, r1: 3, c2: 26, r2: 7, tower: "A", code: "A701", title: "Design Studio 設計室", style: "studio", gcpIcon: "firestore", doors: [{ c1: 17, r1: 7, c2: 20, r2: 7 }] });
  addRoom(g, rooms, { c1: 26, r1: 3, c2: 47, r2: 7, tower: "B", code: "B708", title: "Design Studio 北翼設計室", style: "studio", gcpIcon: "iam", doors: [{ c1: 35, r1: 7, c2: 39, r2: 7 }] });

  // --- West Perimeter Column: A703, A704, A705, A706 ---
  addRoom(g, rooms, { c1: 3, r1: 9, c2: 8, r2: 14, tower: "A", code: "A703", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 8, r1: 11, c2: 8, r2: 12 }] });
  addRoom(g, rooms, { c1: 3, r1: 14, c2: 8, r2: 19, tower: "A", code: "A704", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 8, r1: 16, c2: 8, r2: 17 }] });
  addRoom(g, rooms, { c1: 3, r1: 19, c2: 8, r2: 24, tower: "A", code: "A705", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 8, r1: 21, c2: 8, r2: 22 }] });
  addRoom(g, rooms, { c1: 3, r1: 24, c2: 8, r2: 29, tower: "A", code: "A706", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 8, r1: 26, c2: 8, r2: 27 }] });

  // --- Tower A Inner Core: A707 ---
  addRoom(g, rooms, { c1: 13, r1: 10, c2: 23, r2: 18, tower: "A", code: "A707", title: "Central Studio", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 17, r1: 18, c2: 19, r2: 18 }] });

  // --- Tower B Inner Core: B709, B710, B711 stacked + B712 horizontal ---
  addRoom(g, rooms, { c1: 26, r1: 9, c2: 33, r2: 13, tower: "B", code: "B709", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 26, r1: 11, c2: 26, r2: 11 }] });
  addRoom(g, rooms, { c1: 26, r1: 13, c2: 33, r2: 17, tower: "B", code: "B710", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 26, r1: 15, c2: 26, r2: 15 }] });
  addRoom(g, rooms, { c1: 26, r1: 17, c2: 33, r2: 21, tower: "B", code: "B711", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 26, r1: 19, c2: 26, r2: 19 }] });
  addRoom(g, rooms, { c1: 35, r1: 17, c2: 47, r2: 21, tower: "B", code: "B712", title: "Studio B712", style: "studio", gcpIcon: "vpc", doors: [{ c1: 40, r1: 21, c2: 42, r2: 21 }] });

  // --- Tower D (SW): D721, D722, D723 LRC, D724 Learning Resources Centre ---
  addRoom(g, rooms, { c1: 11, r1: 33, c2: 21, r2: 38, tower: "D", code: "D721", title: "Study Rm", style: "library", gcpIcon: "bigquery", doors: [{ c1: 11, r1: 35, c2: 11, r2: 36 }] });
  addRoom(g, rooms, { c1: 11, r1: 38, c2: 21, r2: 43, tower: "D", code: "D722", title: "Study Rm", style: "library", gcpIcon: "bigquery", doors: [{ c1: 11, r1: 40, c2: 11, r2: 41 }] });
  addRoom(g, rooms, { c1: 3, r1: 44, c2: 21, r2: 50, tower: "D", code: "D723", title: "LRC Reading", style: "library", gcpIcon: "bigquery", doors: [{ c1: 9, r1: 44, c2: 11, r2: 44 }] });
  addRoom(g, rooms, { c1: 21, r1: 34, c2: 33, r2: 50, tower: "D", code: "D724", title: "LRC 學習資源中心 (Library)", style: "library", gcpIcon: "bigquery", studyZone: true, doors: [{ c1: 25, r1: 34, c2: 29, r2: 34 }, { c1: 33, r1: 45, c2: 33, r2: 48 }] });

  // --- Tower C (SE): C715, C717, C719 stacked + C714 bottom-right ---
  addRoom(g, rooms, { c1: 38, r1: 28, c2: 47, r2: 33, tower: "C", code: "C715", title: "Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 38, r1: 30, c2: 38, r2: 31 }] });
  addRoom(g, rooms, { c1: 38, r1: 33, c2: 47, r2: 38, tower: "C", code: "C717", title: "Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 38, r1: 35, c2: 38, r2: 36 }] });
  addRoom(g, rooms, { c1: 38, r1: 38, c2: 47, r2: 43, tower: "C", code: "C719", title: "Studio", style: "studio", gcpIcon: "firestore", studyZone: true, doors: [{ c1: 38, r1: 40, c2: 38, r2: 41 }] });
  addRoom(g, rooms, { c1: 38, r1: 44, c2: 48, r2: 50, tower: "C", code: "C714", title: "Corner Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 38, r1: 46, c2: 38, r2: 48 }] });

  // Real PDF white atrium/lightwell voids (#) framing Sky Escalator, A707, B710/B711 & D721
  fillRect(g, 13, 23, 18, 28, "#");
  fillRect(g, 33, 12, 36, 15, "#");
  fillRect(g, 20, 29, 25, 31, "#");

  // --- East 7/F Link-Bridge (cols 49..58, rows 21..24) -> Portal to IVE 7/F ---
  fillRect(g, 49, 21, 58, 24, "K");

  const gates = [
    { col: 23, row: 24, w: 3, h: 2, gateType: "escalator", targetScene: "route1", targetCol: 12, targetRow: 25, label: "↙ 天梯(2段) · 1/F 天橋" },
    // Tower A lift core (flush against A707 south wall row 18, beside A705/A706/A707)
    { col: 13, row: 19, w: 3, h: 2, targetScene: "f6_a", targetCol: 25, targetRow: 25, label: "▼ LIFT A · 6A" },
    // Tower B NE lift core (flush against B708 south wall row 7, above B712)
    { col: 44, row: 8, w: 3, h: 2, targetScene: "f6_b", targetCol: 49, targetRow: 26, label: "▼ LIFT B · 6B" },
    // Tower C north lift core (flush against B712 south wall row 21, directly north of C715)
    { col: 43, row: 22, w: 3, h: 2, targetScene: "f6_c", targetCol: 37, targetRow: 11, label: "▼ LIFT C · 6C" },
    // Tower D west/north lift core (flush against A706 south wall row 29, beside D721/D722)
    { col: 4, row: 30, w: 3, h: 2, targetScene: "f6_d", targetCol: 49, targetRow: 26, label: "▼ LIFT D · 6D" },
    // Tower B NE upper lift core (flush against B708 south wall row 7)
    { col: 40, row: 8, w: 3, h: 2, targetScene: "ridge", targetCol: 35, targetRow: 10, label: "▲ HKDI LIFT · 8/F 八樓" },
    // East 7/F Link-Bridge Portal to IVE 7/F Jewellery Wing
    { col: 54, row: 22, w: 3, h: 2, gateType: "bridge", targetScene: "ive_7f", targetCol: 14, targetRow: 24, label: "🌉 7/F 天橋 → IVE 7/F" },
  ];

  return {
    id: "forest", building: "HKDI", shafts: ["A", "B", "C", "D"], pillarShaft: "HKDI",
    name: "7/F HKDI Tabletop · 知專七樓空中平台", floorCode: "7/F",
    badgeName: "LRC Badge 資源徽章", accent: "#14b8a6", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 47, text: "HKDI 7/F FLOATING TABLETOP · 七樓空中平台 (A701–707 · B708–712 · C714–719 · D721–724 LRC)" },
      { col: 49, wCols: 11, text: "7/F BRIDGE → IVE" },
    ],
    bridgeLabels: [{ col: 53.5, row: 20, text: "7/F LINK BRIDGE\n往 IVE 七樓珠寶翼" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 28, row: 24 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 31, row: 28 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 27, row: 36, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Exact 7/F Tabletop floorplan: A701–707, B708–712, C714–719, D721–724 LRC." },
    ],
    npc: {
      name: "MINER LEO", sprite: "./assets/firered/characters/rival.png", col: 33, row: 24,
      dialogue: "七樓空中平台 (HKDI 7/F Tabletop) 齊晒 D724 LRC 圖書館同各座設計室，向東行過 7/F 天橋就可以入去 IVE 七樓珠寶翼！",
    },
  };
}

// ===========================================================================
// 7-IVE. 7/F IVE (LWL) · 李惠利七樓珠寶翼 (Spacious Standalone Building — LW776–LW782a)
// ===========================================================================
function buildIve7F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // West 7/F Link-Bridge (cols 8..19, rows 23..26) -> IVE 7/F Building (cols 19..59, rows 3..50)
  fillRect(g, 8, 23, 19, 26, "K");
  stampRoom(g, 19, 3, 59, 50, ":", [{ c1: 19, r1: 23, c2: 19, r2: 26 }]);

  // West column rooms (cols 20..36)
  addRoom(g, rooms, { c1: 20, r1: 4, c2: 36, r2: 14, tower: "L", code: "LW777", title: "Jewellery 珠寶", style: "workshop", gcpIcon: "firestore", studyZone: true, doors: [{ c1: 36, r1: 8, c2: 36, r2: 10 }] });
  addRoom(g, rooms, { c1: 20, r1: 14, c2: 36, r2: 21, tower: "L", code: "LW776", title: "Jewellery RP", style: "workshop", gcpIcon: "firestore", doors: [{ c1: 36, r1: 17, c2: 36, r2: 18 }] });
  addRoom(g, rooms, { c1: 20, r1: 31, c2: 36, r2: 40, tower: "L", code: "LW782", title: "Pro-Act 珠寶中心", style: "office", gcpIcon: "iam", doors: [{ c1: 36, r1: 35, c2: 36, r2: 36 }] });
  addRoom(g, rooms, { c1: 20, r1: 40, c2: 36, r2: 48, tower: "L", code: "LW782a", title: "Centre Manager 珠寶中心經理", style: "office", gcpIcon: "iam", doors: [{ c1: 36, r1: 43, c2: 36, r2: 45 }] });

  // East column rooms (cols 41..58)
  addRoom(g, rooms, { c1: 41, r1: 4, c2: 58, r2: 10, tower: "L", code: "LW778", title: "Apparatus", style: "lab", gcpIcon: "storage", doors: [{ c1: 41, r1: 6, c2: 41, r2: 8 }] });
  addRoom(g, rooms, { c1: 41, r1: 10, c2: 58, r2: 16, tower: "L", code: "LW779", title: "Casting 鑄造", style: "workshop", gcpIcon: "firestore", doors: [{ c1: 41, r1: 12, c2: 41, r2: 14 }] });
  addRoom(g, rooms, { c1: 41, r1: 16, c2: 58, r2: 22, tower: "L", code: "LW780", title: "Jewellery", style: "workshop", gcpIcon: "iam", doors: [{ c1: 41, r1: 18, c2: 41, r2: 20 }] });
  addRoom(g, rooms, { c1: 41, r1: 31, c2: 58, r2: 48, tower: "L", code: "LW781", title: "Jewellery", style: "workshop", gcpIcon: "iam", studyZone: true, doors: [{ c1: 41, r1: 38, c2: 41, r2: 41 }] });

  const gates = [
    // West 7/F Link-Bridge Portal back to HKDI 7/F LRC
    { col: 9, row: 24, w: 3, h: 2, gateType: "bridge", targetScene: "forest", targetCol: 51, targetRow: 22, label: "🌉 7/F 天橋 → HKDI 7/F LRC" },
    // IVE 7/F Twin Lift Core (flush against LW780 south wall row 22)
    { col: 44, row: 23, w: 3, h: 2, targetScene: "ive_8f", targetCol: 46, targetRow: 30, label: "▲ IVE LIFT · 8/F 八樓" },
    { col: 50, row: 23, w: 3, h: 2, targetScene: "lw6m", targetCol: 37, targetRow: 26, label: "▼ IVE LIFT · 6M/F 閣樓" },
  ];

  return {
    id: "ive_7f", apiScene: "forest", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "7/F IVE LWL · 李惠利七樓珠寶翼", floorCode: "7/F (IVE)",
    badgeName: "Jewellery Badge 珠寶徽章", accent: "#14b8a6", courtType: null,
    buildingHeaders: [
      { col: 8, wCols: 11, text: "← 7/F BRIDGE (HKDI)" },
      { col: 19, wCols: 41, text: "IVE (LEE WAI LEE) · 李惠利分校 7/F 珠寶翼 (LW776–LW782a)" },
    ],
    bridgeLabels: [{ col: 13.5, row: 22, text: "7/F LINK BRIDGE\n往 HKDI 7/F LRC" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 24, row: 24 },
    cloudStop: { id: "stop-ive-7f", name: "LW779 Jewellery Stop 珠寶補給站", col: 38, row: 25 },
    gcpLandmarks: [
      { id: "lm-lw779", col: 38, row: 22, svc: "firestore", label: "LW776–782a · 珠寶設計及鑄造工場", note: "IVE LWL 7/F Jewellery Wing: LW776–781 workshops, LW782 Pro-Act Jewellery Centre & LW782a Centre Manager." },
    ],
    npc: {
      name: "JEWELLERY MASTER", sprite: "./assets/firered/characters/rival.png", col: 38, row: 28,
      dialogue: "歡迎嚟到寬敞嘅 IVE (李惠利) 七樓珠寶翼！有 LW776–781 珠寶鑄造工場同 LW782 Pro-Act 珠寶中心，向西過 7/F 天橋就係 HKDI 圖書館！",
    },
  };
}

// ===========================================================================
// 8/F Floating Tabletop · 八樓空中平台
// EXACT Match to Zoomed Floorplan media_1798612617859_5a8f8bad.jpg (Bottom)!
// All 40 individual real rooms: A801–810, B812–818, C819–822, D823–833, LW883–897!
// ===========================================================================
function buildCampus8F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // HKDI 8/F Floating Tabletop Slab (cols 2..49, rows 2..51)
  stampRoom(g, 2, 2, 49, 51, ":", [{ c1: 49, r1: 27, c2: 49, r2: 29 }]);
  // Real PDF central lightwell voids (#) between A809/B817 and D827/D830
  fillRect(g, 13, 23, 18, 28, "#");
  fillRect(g, 20, 24, 24, 27, "#");

  // --- Top Perimeter Row: A804, A803, A802, A801, B814, B813, B812 ---
  addRoom(g, rooms, { c1: 3, r1: 3, c2: 9, r2: 7, tower: "A", code: "A804", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 6, r1: 7, c2: 7, r2: 7 }] });
  addRoom(g, rooms, { c1: 9, r1: 3, c2: 15, r2: 7, tower: "A", code: "A803", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 12, r1: 7, c2: 13, r2: 7 }] });
  addRoom(g, rooms, { c1: 15, r1: 3, c2: 21, r2: 7, tower: "A", code: "A802", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 18, r1: 7, c2: 19, r2: 7 }] });
  addRoom(g, rooms, { c1: 21, r1: 3, c2: 27, r2: 7, tower: "A", code: "A801", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 24, r1: 7, c2: 25, r2: 7 }] });
  addRoom(g, rooms, { c1: 27, r1: 3, c2: 34, r2: 7, tower: "B", code: "B814", title: "", style: "studio", gcpIcon: "run", doors: [{ c1: 30, r1: 7, c2: 31, r2: 7 }] });
  addRoom(g, rooms, { c1: 34, r1: 3, c2: 41, r2: 7, tower: "B", code: "B813", title: "", style: "studio", gcpIcon: "run", doors: [{ c1: 37, r1: 7, c2: 38, r2: 7 }] });
  addRoom(g, rooms, { c1: 41, r1: 3, c2: 48, r2: 7, tower: "B", code: "B812", title: "", style: "studio", gcpIcon: "run", doors: [{ c1: 44, r1: 7, c2: 45, r2: 7 }] });

  // --- West Perimeter Column: A805–A808 + D823–D826 ---
  addRoom(g, rooms, { c1: 3, r1: 9, c2: 8, r2: 14, tower: "A", code: "A805", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 8, r1: 11, c2: 8, r2: 12 }] });
  addRoom(g, rooms, { c1: 3, r1: 14, c2: 8, r2: 19, tower: "A", code: "A806", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 8, r1: 16, c2: 8, r2: 17 }] });
  addRoom(g, rooms, { c1: 3, r1: 19, c2: 8, r2: 24, tower: "A", code: "A807", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 8, r1: 21, c2: 8, r2: 22 }] });
  addRoom(g, rooms, { c1: 3, r1: 24, c2: 8, r2: 29, tower: "A", code: "A808", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 8, r1: 26, c2: 8, r2: 27 }] });
  addRoom(g, rooms, { c1: 3, r1: 29, c2: 8, r2: 35, tower: "D", code: "D823", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 8, r1: 31, c2: 8, r2: 33 }] });
  addRoom(g, rooms, { c1: 3, r1: 35, c2: 8, r2: 41, tower: "D", code: "D824", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 8, r1: 37, c2: 8, r2: 39 }] });
  addRoom(g, rooms, { c1: 3, r1: 41, c2: 8, r2: 46, tower: "D", code: "D825", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 8, r1: 43, c2: 8, r2: 44 }] });
  addRoom(g, rooms, { c1: 3, r1: 46, c2: 9, r2: 50, tower: "D", code: "D826", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 6, r1: 46, c2: 7, r2: 46 }] });

  // --- Tower A Core: A809, A810 ---
  addRoom(g, rooms, { c1: 12, r1: 10, c2: 17, r2: 19, tower: "A", code: "A809", title: "Drawing", style: "studio", gcpIcon: "gke", doors: [{ c1: 14, r1: 19, c2: 15, r2: 19 }] });
  addRoom(g, rooms, { c1: 17, r1: 10, c2: 23, r2: 19, tower: "A", code: "A810", title: "Studio", style: "studio", gcpIcon: "gke", studyZone: true, doors: [{ c1: 18, r1: 19, c2: 19, r2: 19 }] });

  // --- Tower B Core: B815, B816, B817 Server Room, B818 FM200 ---
  addRoom(g, rooms, { c1: 26, r1: 9, c2: 33, r2: 13, tower: "B", code: "B815", title: "Design", style: "studio", gcpIcon: "run", doors: [{ c1: 26, r1: 11, c2: 26, r2: 11 }] });
  addRoom(g, rooms, { c1: 26, r1: 13, c2: 33, r2: 17, tower: "B", code: "B816", title: "Animation", style: "lab", gcpIcon: "run", doors: [{ c1: 26, r1: 15, c2: 26, r2: 15 }] });
  addRoom(g, rooms, { c1: 26, r1: 17, c2: 33, r2: 22, tower: "B", code: "B817", title: "Server 伺服器", style: "server", gcpIcon: "run", studyZone: true, doors: [{ c1: 26, r1: 19, c2: 26, r2: 20 }] });
  addRoom(g, rooms, { c1: 31, r1: 22, c2: 36, r2: 26, tower: "B", code: "B818", title: "FM200", style: "server", gcpIcon: "secretmanager", doors: [{ c1: 36, r1: 23, c2: 36, r2: 24 }] });

  // --- Tower D Core: D827, D829 Archive, D830, D832, D833 ---
  addRoom(g, rooms, { c1: 11, r1: 34, c2: 18, r2: 43, tower: "D", code: "D827", title: "Design", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 11, r1: 38, c2: 11, r2: 40 }] });
  addRoom(g, rooms, { c1: 18, r1: 37, c2: 24, r2: 43, tower: "D", code: "D829", title: "Archive 檔案", style: "gallery", gcpIcon: "secretmanager", doors: [{ c1: 20, r1: 43, c2: 22, r2: 43 }] });
  addRoom(g, rooms, { c1: 27, r1: 30, c2: 34, r2: 34, tower: "D", code: "D830", title: "Gallery", style: "gallery", gcpIcon: "storage", doors: [{ c1: 27, r1: 32, c2: 27, r2: 32 }] });
  addRoom(g, rooms, { c1: 27, r1: 34, c2: 34, r2: 38, tower: "D", code: "D832", title: "Image 2", style: "studio", gcpIcon: "storage", doors: [{ c1: 27, r1: 36, c2: 27, r2: 36 }] });
  addRoom(g, rooms, { c1: 27, r1: 38, c2: 34, r2: 43, tower: "D", code: "D833", title: "Image 3", style: "studio", gcpIcon: "gke", studyZone: true, doors: [{ c1: 27, r1: 40, c2: 27, r2: 41 }] });

  // --- Tower C Core: C820, C822 + Bottom C819 HKDI Staff/Principal ---
  addRoom(g, rooms, { c1: 38, r1: 30, c2: 46, r2: 36, tower: "C", code: "C820", title: "Total Model", style: "studio", gcpIcon: "run", doors: [{ c1: 38, r1: 32, c2: 38, r2: 34 }] });
  addRoom(g, rooms, {
    c1: 38, r1: 36, c2: 46, r2: 43, tower: "C", code: "C822",
    title: "Interactive Media Studio 互動媒體工作室",
    style: "lab", gcpIcon: "pubsub", studyZone: true,
    doors: [{ c1: 38, r1: 39, c2: 38, r2: 41 }],
    tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_InteractiveMediaStudio/",
    tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_InteractiveMediaStudio/",
    tour3dEmbeddable: true,
  });
  addRoom(g, rooms, { c1: 10, r1: 46, c2: 48, r2: 50, tower: "C", code: "C819", title: "HKDI Principal & Staff Office 院長及教職員", style: "office", gcpIcon: "run", doors: [{ c1: 25, r1: 46, c2: 30, r2: 46 }] });

  // --- East 8/F Link-Bridge (cols 49..58, rows 27..29) -> Portal to IVE 8/F ---
  fillRect(g, 49, 27, 58, 29, "K");

  const gates = [
    // Tower A lift core (flush against A810 south wall row 19)
    { col: 20, row: 20, w: 3, h: 2, targetScene: "sanctuary", targetCol: 19, targetRow: 21, label: "▲ LIFT A · 9/F 九樓天台" },
    // Tower B east/NE lift core (flush against B813/B812 south wall row 7)
    { col: 34, row: 8, w: 3, h: 2, targetScene: "forest", targetCol: 41, targetRow: 10, label: "▼ LIFT B · 7/F 七樓平台" },
    { col: 40, row: 8, w: 3, h: 2, targetScene: "sanctuary", targetCol: 34, targetRow: 21, label: "▲ LIFT B · 9/F 九樓天台" },
    // Tower C lift core (flush against C822 south wall row 43)
    { col: 42, row: 44, w: 3, h: 2, targetScene: "sanctuary", targetCol: 36, targetRow: 49, label: "▲ LIFT C · 9/F 九樓天台" },
    // Tower D lift core (flush against D833 south wall row 43)
    { col: 29, row: 44, w: 3, h: 2, targetScene: "forest", targetCol: 5, targetRow: 32, label: "▼ LIFT D · 7/F 七樓平台" },
    // East 8/F Link-Bridge Portal to IVE 8/F MIT Wing
    { col: 54, row: 27, w: 3, h: 2, gateType: "bridge", targetScene: "ive_8f", targetCol: 14, targetRow: 29, label: "🌉 8/F 天橋 → IVE 8/F" },
  ];

  return {
    id: "ridge", building: "HKDI", shafts: ["A", "B", "C", "D"], pillarShaft: "HKDI",
    name: "8/F HKDI Tabletop · 知專八樓空中平台", floorCode: "8/F",
    badgeName: "MIT Badge 科技徽章", accent: "#6366f1", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 47, text: "HKDI 8/F TABLETOP · 八樓 (A801–810 · B812–818 SERVER · C819–822 · D823–833)" },
      { col: 49, wCols: 11, text: "8/F BRIDGE → IVE" },
    ],
    bridgeLabels: [{ col: 53.5, row: 26, text: "8/F LINK BRIDGE\n往 IVE 八樓 MIT" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 34, row: 25 },
    cloudStop: { id: "stop-ridge", name: "B817 Server Stop 伺服器補給站", col: 39, row: 23 },
    gcpLandmarks: [
      { id: "lm-b817", col: 25, row: 20, svc: "run", label: "B817 Server & B818 FM200", note: "HKDI Tower B Central Server Room (B817) & FM 200 Room (B818)." },
      { id: "lm-d829", col: 21, row: 44, svc: "secretmanager", label: "D829 Fashion Archive · 檔案庫", note: "D829 Fashion Archive & C819 HKDI Principal." },
      {
        id: "lm-c822", col: 41, row: 40, roomCode: "C822", svc: "pubsub",
        label: "C822 Interactive Media Studio · 互動媒體工作室",
        note: "HKIIT Interactive Media Studio (C822 · 互動媒體工作室) — featuring an interactive 3×3 video wall system, live broadcasting production setup, cinematic VR camera & 3D/Unity workstations.",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_InteractiveMediaStudio/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_InteractiveMediaStudio/",
        tour3dEmbeddable: true,
      },
    ],
    npc: {
      name: "LEADER SORA", sprite: "./assets/firered/characters/leader.png", col: 38, row: 26,
      dialogue: "八樓空中平台 (HKDI 8/F Tabletop) 有 B817 中央伺服器房、C822 互動媒體工作室 (3D 實景參觀) 同 D829 檔案庫，向東過八樓天橋就係 IVE 八樓 MIT！",
    },
  };
}

// ===========================================================================
// 8-IVE. 8/F IVE (LWL) · 李惠利八樓 MIT (Spacious Standalone Building — LW883–LW897)
// ===========================================================================
function buildIve8F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // West 8/F Link-Bridge (cols 8..19, rows 28..31) -> IVE 8/F Building (cols 19..59, rows 3..50)
  fillRect(g, 8, 28, 19, 31, "K");
  stampRoom(g, 19, 3, 59, 50, ":", [{ c1: 19, r1: 28, c2: 19, r2: 31 }]);

  // West column: 7 spacious individual rooms LW889, LW888..LW883 + LW897
  addRoom(g, rooms, { c1: 20, r1: 4, c2: 36, r2: 8, tower: "L", code: "LW889", title: "Drawing", style: "studio", gcpIcon: "bigquery", doors: [{ c1: 36, r1: 5, c2: 36, r2: 6 }] });
  addRoom(g, rooms, { c1: 20, r1: 8, c2: 36, r2: 11, tower: "L", code: "LW888", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 36, r1: 9, c2: 36, r2: 9 }] });
  addRoom(g, rooms, { c1: 20, r1: 11, c2: 36, r2: 14, tower: "L", code: "LW887", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 36, r1: 12, c2: 36, r2: 12 }] });
  addRoom(g, rooms, { c1: 20, r1: 14, c2: 36, r2: 17, tower: "L", code: "LW886", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 36, r1: 15, c2: 36, r2: 15 }] });
  addRoom(g, rooms, { c1: 20, r1: 17, c2: 36, r2: 20, tower: "L", code: "LW885", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 36, r1: 18, c2: 36, r2: 18 }] });
  addRoom(g, rooms, { c1: 20, r1: 20, c2: 36, r2: 23, tower: "L", code: "LW884", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 36, r1: 21, c2: 36, r2: 21 }] });
  addRoom(g, rooms, { c1: 20, r1: 23, c2: 36, r2: 27, tower: "L", code: "LW883", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 36, r1: 24, c2: 36, r2: 25 }] });
  addRoom(g, rooms, { c1: 20, r1: 34, c2: 36, r2: 49, tower: "L", code: "LW897", title: "MIT Staff", style: "server", gcpIcon: "gke", doors: [{ c1: 36, r1: 40, c2: 36, r2: 43 }] });

  // East column: LW891–LW895 + LW896, LW896a, LW896b
  addRoom(g, rooms, { c1: 41, r1: 4, c2: 58, r2: 9, tower: "L", code: "LW891", title: "Drawing", style: "studio", gcpIcon: "bigquery", doors: [{ c1: 41, r1: 6, c2: 41, r2: 7 }] });
  addRoom(g, rooms, { c1: 41, r1: 9, c2: 58, r2: 13, tower: "L", code: "LW892", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 41, r1: 11, c2: 41, r2: 11 }] });
  addRoom(g, rooms, { c1: 41, r1: 13, c2: 58, r2: 17, tower: "L", code: "LW893", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 41, r1: 15, c2: 41, r2: 15 }] });
  addRoom(g, rooms, { c1: 41, r1: 17, c2: 58, r2: 22, tower: "L", code: "LW894", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 41, r1: 19, c2: 41, r2: 20 }] });
  addRoom(g, rooms, { c1: 41, r1: 22, c2: 58, r2: 27, tower: "L", code: "LW895", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 41, r1: 24, c2: 41, r2: 25 }] });
  addRoom(g, rooms, { c1: 41, r1: 34, c2: 58, r2: 40, tower: "L", code: "LW896", title: "MIT HQ 資訊科技系", style: "server", gcpIcon: "gke", studyZone: true, doors: [{ c1: 41, r1: 36, c2: 41, r2: 38 }] });
  addRoom(g, rooms, { c1: 41, r1: 40, c2: 58, r2: 44, tower: "L", code: "LW896a", title: "Head MIT 系主任", style: "office", gcpIcon: "gke", doors: [{ c1: 41, r1: 41, c2: 41, r2: 42 }] });
  addRoom(g, rooms, { c1: 41, r1: 44, c2: 58, r2: 49, tower: "L", code: "LW896b", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "iam", doors: [{ c1: 41, r1: 46, c2: 41, r2: 47 }] });

  const gates = [
    // West 8/F Link-Bridge Portal back to HKDI 8/F
    { col: 9, row: 29, w: 3, h: 2, gateType: "bridge", targetScene: "ridge", targetCol: 51, targetRow: 28, label: "🌉 8/F 天橋 → HKDI 8/F" },
    // IVE 8/F Twin Lift Core (flush against LW895 south wall row 27)
    { col: 44, row: 28, w: 3, h: 2, targetScene: "ive_7f", targetCol: 46, targetRow: 25, label: "▼ IVE LIFT · 7/F 珠寶翼" },
    { col: 50, row: 28, w: 3, h: 2, targetScene: "ive_9f", targetCol: 46, targetRow: 33, label: "▲ IVE LIFT · 9/F 網球場" },
  ];

  return {
    id: "ive_8f", apiScene: "ridge", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "8/F IVE LWL · 李惠利八樓 MIT", floorCode: "8/F (IVE)",
    badgeName: "IVE MIT Badge 資訊科技徽章", accent: "#6366f1", courtType: null,
    buildingHeaders: [
      { col: 8, wCols: 11, text: "← 8/F BRIDGE (HKDI)" },
      { col: 19, wCols: 41, text: "IVE (LEE WAI LEE) · 李惠利分校 8/F MIT (LW883–LW897 · LW896a/b)" },
    ],
    bridgeLabels: [{ col: 13.5, row: 27, text: "8/F LINK BRIDGE\n往 HKDI 八樓" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 24, row: 29 },
    cloudStop: { id: "stop-ive-8f", name: "LW896 MIT Stop 補給站", col: 38, row: 31 },
    gcpLandmarks: [
      { id: "lm-mit-hq", col: 38, row: 36, svc: "gke", label: "LW896–897 MIT HQ · 資訊科技系", note: "IVE LWL 8/F MIT Dept: individual LW883–889, LW891–895, LW896/896a/896b & LW897." },
    ],
    npc: {
      name: "MIT ARCHITECT", sprite: "./assets/firered/characters/leader.png", col: 38, row: 29,
      dialogue: "歡迎嚟到寬敞嘅 IVE (李惠利) 八樓 MIT 樓層！齊晒 LW883–888 六間獨立導修室同 LW896/896a/896b 資訊科技系辦公室，向西過 8/F 天橋返回 HKDI！",
    },
  };
}

// ===========================================================================
// 9/F Roof · 九樓天台球場 (Exact PDF d176f75b.jpg Top-Right)
// ===========================================================================
function buildCampus9F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // HKDI 9/F Rooftop Terrace (cols 2..49, rows 2..51)
  stampRoom(g, 2, 2, 49, 51, ".", [{ c1: 49, r1: 22, c2: 49, r2: 25 }]);
  fillRect(g, 24, 3, 30, 50, ":");
  fillRect(g, 3, 22, 48, 26, ":");
  // Real roof skylight/lightwell voids (#) shown as white rectangles on 9/F PDF
  fillRect(g, 25, 11, 29, 17, "#");
  fillRect(g, 11, 27, 21, 31, "#");
  fillRect(g, 25, 27, 29, 31, "#");

  addRoom(g, rooms, { c1: 7, r1: 6, c2: 22, r2: 18, tower: "A", code: "A9F", title: "Tower A Roof Pavilion A座天台大樓", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 13, r1: 18, c2: 16, r2: 18 }] });
  addRoom(g, rooms, { c1: 32, r1: 6, c2: 46, r2: 18, tower: "B", code: "B940", title: "Language Centre 語文中心", style: "office", gcpIcon: "monitoring", studyZone: true, doors: [{ c1: 37, r1: 18, c2: 40, r2: 18 }] });
  addRoom(g, rooms, { c1: 7, r1: 33, c2: 22, r2: 46, tower: "D", code: "D938", title: "FID 時裝及形象設計系", style: "office", gcpIcon: "vertexai", studyZone: true, doors: [{ c1: 13, r1: 33, c2: 16, r2: 33 }] });
  addRoom(g, rooms, { c1: 32, r1: 33, c2: 46, r2: 46, tower: "C", code: "C936", title: "PID 產品及室內設計系", style: "office", gcpIcon: "logging", studyZone: true, doors: [{ c1: 32, r1: 38, c2: 32, r2: 40 }] });

  // --- East 9/F Link-Bridge (cols 49..58, rows 22..25) -> Portal to IVE 9/F Tennis & BBQ ---
  fillRect(g, 49, 22, 58, 25, "K");

  const gates = [
    // Tower A lift core (flush against A9F south wall row 18)
    { col: 8, row: 19, w: 3, h: 2, targetScene: "f10_a", targetCol: 25, targetRow: 25, label: "▲ LIFT A · 10A 頂層" },
    { col: 18, row: 19, w: 3, h: 2, targetScene: "ridge", targetCol: 21, targetRow: 22, label: "▼ LIFT A · 8/F 八樓" },
    // Tower B east/south lift core (flush against B940 south wall row 18)
    { col: 33, row: 19, w: 3, h: 2, targetScene: "ridge", targetCol: 41, targetRow: 10, label: "▼ LIFT B · 8/F 八樓" },
    { col: 42, row: 19, w: 3, h: 2, targetScene: "f10_b", targetCol: 49, targetRow: 26, label: "▲ LIFT B · 10B DFS" },
    // Tower D lift core (flush against D938 south wall row 46)
    { col: 17, row: 47, w: 3, h: 2, targetScene: "f10_d", targetCol: 49, targetRow: 26, label: "▲ LIFT D · 10D 會議室" },
    // Tower C lift core (flush against C936 south wall row 46)
    { col: 35, row: 47, w: 3, h: 2, targetScene: "f10_c", targetCol: 37, targetRow: 11, label: "▲ LIFT C · 10C CDM" },
    // East 9/F Link-Bridge Portal to IVE 9/F Rooftop Tennis Court & BBQ
    { col: 54, row: 23, w: 3, h: 2, gateType: "bridge", targetScene: "ive_9f", targetCol: 14, targetRow: 26, label: "🌉 9/F 天橋 → IVE 9/F 網球場" },
  ];

  return {
    id: "sanctuary", building: "HKDI", shafts: ["A", "B", "C", "D"], pillarShaft: "HKDI",
    name: "9/F HKDI Roof · 知專九樓天台", floorCode: "9/F",
    badgeName: "Summit Badge 巔峰徽章", accent: "#f43f5e", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 47, text: "HKDI 9/F ROOFTOP · 九樓天台 (A9F · B940 LC · C936 PID · D938 FID)" },
      { col: 49, wCols: 11, text: "9/F BRIDGE → IVE" },
    ],
    bridgeLabels: [{ col: 53.5, row: 21, text: "9/F LINK BRIDGE\n往 IVE 網球場/BBQ" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 28, row: 24 },
    cloudStop: { id: "stop-sanctuary", name: "9/F Bridge Stop 天橋補給站", col: 51, row: 24 },
    gcpLandmarks: [
      { id: "lm-9f-depts", col: 36, row: 23, svc: "monitoring", label: "9/F Towers · A9F / B940 / C936 / D938", note: "9/F HKDI 4 Symmetric Rooftop Towers: Tower A Pavilion (A9F), LC (B940), PID (C936), FID (D938)." },
    ],
    npc: {
      name: "SUMMIT SAGE", sprite: "./assets/firered/characters/nurse.png", col: 31, row: 24,
      dialogue: "九樓天台 (HKDI 9/F Roof) 四座天台大樓對稱排列：A9F、B940、C936、D938，向東行過九樓天橋就可以入去 IVE 寬敞嘅 LW998 網球場同 BBQ 燒烤場！",
    },
  };
}

// ===========================================================================
// 9-IVE. 9/F IVE (LWL) · 李惠利九樓天台球場 (Spacious LW998 Tennis Court + BBQ + LW999)
// ===========================================================================
function buildIve9F() {
  const g = createVoidGrid("#");
  const rooms = [];

  // West 9/F Link-Bridge (cols 8..19, rows 25..28) -> IVE 9/F Rooftop (cols 19..62, rows 3..50)
  fillRect(g, 8, 25, 19, 28, "K");
  stampRoom(g, 19, 3, 62, 50, ":", [{ c1: 19, r1: 25, c2: 19, r2: 28 }]);

  // Spacious LW998 Tennis Court (cols 21..43, rows 5..24) with solid center net 'N' & walkable sidelines
  addRoom(g, rooms, { c1: 21, r1: 5, c2: 43, r2: 24, tower: "L", code: "LW998", title: "Tennis Court 網球場", style: "court", gcpIcon: "vertexai", doors: [{ c1: 30, r1: 24, c2: 34, r2: 24 }] });
  fillRect(g, 23, 7, 41, 22, "Q");
  fillRect(g, 24, 15, 40, 15, "N"); // Solid tennis net across center line (walk around via col 23 / col 41 sidelines)

  // Spacious BBQ Area (cols 45..60, rows 8..24) with 2 compact solid grills 'P' + wide walkway
  addRoom(g, rooms, { c1: 45, r1: 8, c2: 60, r2: 24, tower: "L", code: "BBQ", title: "BBQ 燒烤場", style: "cafe", gcpIcon: "gemma", doors: [{ c1: 50, r1: 24, c2: 54, r2: 24 }] });
  g[13][57] = "P";
  g[19][57] = "P";

  // Spacious LW999 Staff Common Room
  addRoom(g, rooms, { c1: 37, r1: 35, c2: 60, r2: 48, tower: "L", code: "LW999", title: "Staff Common Rm", style: "office", gcpIcon: "gemma", studyZone: true, doors: [{ c1: 37, r1: 40, c2: 37, r2: 43 }] });

  // Structural IVE 9/F Twin Lift Core wall above LW999 (row 30)
  fillRect(g, 42, 30, 56, 30, "=");

  const gates = [
    // West 9/F Link-Bridge Portal back to HKDI 9/F Rooftop
    { col: 9, row: 26, w: 3, h: 2, gateType: "bridge", targetScene: "sanctuary", targetCol: 51, targetRow: 24, label: "🌉 9/F 天橋 → HKDI 9/F 天台" },
    // IVE 9/F Twin Lift Core (flush against row 30 structural core wall)
    { col: 44, row: 31, w: 3, h: 2, targetScene: "ive_8f", targetCol: 46, targetRow: 30, label: "▼ IVE LIFT · 8/F 八樓" },
    { col: 50, row: 31, w: 3, h: 2, targetScene: "ive_gf", targetCol: 46, targetRow: 28, label: "▼ IVE LIFT · G/F 地下" },
  ];

  return {
    id: "ive_9f", apiScene: "sanctuary", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "9/F IVE LWL · 李惠利九樓天台球場", floorCode: "9/F (IVE)",
    badgeName: "Rooftop Court Badge 球場徽章", accent: "#f43f5e", courtType: "tennis",
    buildingHeaders: [
      { col: 8, wCols: 11, text: "← 9/F BRIDGE (HKDI)" },
      { col: 19, wCols: 44, text: "IVE (LEE WAI LEE) · 李惠利分校 9/F 天台 (LW998 網球場 · BBQ 燒烤場 · LW999 — IVE 頂層)" },
    ],
    bridgeLabels: [{ col: 13.5, row: 24, text: "9/F LINK BRIDGE\n往 HKDI 九樓天台" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 24, row: 27 },
    cloudStop: { id: "stop-ive-9f", name: "LW998 Court Stop 網球場補給站", col: 32, row: 28 },
    gcpLandmarks: [
      { id: "lm-lw998", col: 36, row: 26, svc: "vertexai", label: "LW998 Tennis & BBQ · 天台網球場", note: "IVE LWL 9/F Rooftop Tennis Court (solid net!), BBQ Area (solid grills!) & LW999 Staff Common Room." },
    ],
    npc: {
      name: "TENNIS CAPTAIN", sprite: "./assets/firered/characters/scout.png", col: 28, row: 27,
      dialogue: "歡迎嚟到寬敞嘅 IVE (李惠利) 九樓天台！有標準 LW998 網球場（記得繞過中間球網！）同 BBQ 燒烤場，留意李惠利大樓止於 9/F！",
    },
  };
}

// ===========================================================================
// 10/F HKDI Top · 十樓 4 座獨立頂層大樓 (Exact PDF media_1798621621004_27c66989.png)
//   4 completely standalone rooftop pavilions (10A, 10B, 10C, 10D) — ZERO horizontal crossing!
//   IVE ends at 9/F!
// ===========================================================================
function build10A() {
  return buildCustomPillarScene({
    id: "f10_a", apiScene: "sanctuary", towerCode: "A", floorLabel: "10A",
    name: "10/F Tower A · A座十樓", accent: "#eab308",
    headerText: "HKDI TOWER A · 10/F (獨立頂層大樓 — A10F TOWER A TOP PAVILION · IVE ENDS 9/F)",
    bounds: { c1: 22, r1: 10, c2: 53, r2: 41 },
    lobbyRect: { c1: 23, r1: 11, c2: 27, r2: 40 },
    downScene: "sanctuary", downLabel: "▼ LIFT A · 9/F 九樓天台", downCol: 9, downRow: 21,
    downGate: { col: 23, row: 39, w: 3, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-10a-1", col: 26, row: 23, svc: "compute", label: "10A Top Pavilion · A10F", note: "10/F Tower A standalone top pavilion (no horizontal crossing to 10B/10C/10D; descend to 9/F)." },
    npc: { name: "TOWER A CURATOR", sprite: "./assets/firered/characters/scout.png", col: 25, row: 30, dialogue: "A座十樓 (10A) 係獨立頂層大樓 A10F！十樓四座大樓各自獨立唔相通，要搭升降機落返 9/F 天台先可以行去其他座。" },
    buildRooms: (g, rooms) => {
      fillRect(g, 28, 37, 52, 40, ":");
      addRoom(g, rooms, { c1: 28, r1: 11, c2: 52, r2: 37, tower: "A", code: "A10F", title: "Tower A Top Pavilion A座頂層", style: "studio", gcpIcon: "compute", studyZone: true, doors: [{ c1: 28, r1: 23, c2: 28, r2: 26 }, { c1: 38, r1: 37, c2: 42, r2: 37 }] });
    },
  });
}

function build10B() {
  return buildCustomPillarScene({
    id: "f10_b", apiScene: "sanctuary", towerCode: "B", floorLabel: "10B",
    name: "10/F Tower B · B座十樓 DFS", accent: "#3b82f6",
    headerText: "HKDI TOWER B · 10/F (獨立頂層大樓 — B1041 DFS · B1041b Head · B1041c PL)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    downScene: "sanctuary", downLabel: "▼ LIFT B · 9/F 九樓天台", downCol: 43, downRow: 21,
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-b1041", col: 48, row: 24, svc: "monitoring", label: "10B DFS · B1041 / B1041b / B1041c", note: "10/F Tower B standalone pavilion: B1041 Dept of Foundation Studies (DFS), B1041b Head DFS, B1041c Principal Lecturer." },
    npc: { name: "DFS HEAD", sprite: "./assets/firered/characters/prof.png", col: 49, row: 30, dialogue: "B座十樓 (10B) 係獨立頂層大樓：B1041 設計基礎學系 (DFS)、B1041b 系主任室同 B1041c 首席講師室！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 34, 46, 37, ":");
      addRoom(g, rooms, { c1: 23, r1: 15, c2: 36, r2: 34, tower: "B", code: "B1041", title: "DFS 設計基礎學系", style: "office", gcpIcon: "monitoring", studyZone: true, doors: [{ c1: 28, r1: 34, c2: 31, r2: 34 }] });
      addRoom(g, rooms, { c1: 36, r1: 15, c2: 45, r2: 24, tower: "B", code: "B1041b", title: "Head DFS 系主任室", style: "office", gcpIcon: "iam", doors: [{ c1: 45, r1: 19, c2: 45, r2: 21 }] });
      addRoom(g, rooms, { c1: 36, r1: 24, c2: 45, r2: 34, tower: "B", code: "B1041c", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "monitoring", doors: [{ c1: 40, r1: 34, c2: 42, r2: 34 }] });
    },
  });
}

function build10C() {
  return buildCustomPillarScene({
    id: "f10_c", apiScene: "sanctuary", towerCode: "C", floorLabel: "10C",
    name: "10/F Tower C · C座十樓 CDM", accent: "#16a34a",
    headerText: "HKDI TOWER C · 10/F (獨立頂層大樓 — C1038 CDM · C1038a/b/c)",
    bounds: { c1: 25, r1: 8, c2: 50, r2: 44 },
    lobbyRect: { c1: 26, r1: 9, c2: 49, r2: 14 },
    downScene: "sanctuary", downLabel: "▼ LIFT C · 9/F 九樓天台", downCol: 36, downRow: 49,
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-c1038", col: 37, row: 13, svc: "logging", label: "10C CDM · C1038 / a / b / c", note: "10/F Tower C standalone pavilion: C1038 CDM Office, C1038a Head CDM, C1038b Meeting Room, C1038c Principal Lecturer." },
    npc: { name: "CDM DIRECTOR", sprite: "./assets/firered/characters/rival.png", col: 40, row: 11, dialogue: "C座十樓 (10C) 係獨立頂層大樓：C1038 傳意設計及數碼媒體系 (CDM)、C1038a 系主任、C1038b 會議室同 C1038c 首席講師室！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 45, 15, 49, 43, ":");
      addRoom(g, rooms, { c1: 26, r1: 15, c2: 45, r2: 26, tower: "C", code: "C1038", title: "CDM 傳意及數碼媒體系", style: "office", gcpIcon: "logging", studyZone: true, doors: [{ c1: 45, r1: 20, c2: 45, r2: 22 }] });
      addRoom(g, rooms, { c1: 26, r1: 26, c2: 45, r2: 32, tower: "C", code: "C1038a", title: "Head CDM 系主任", style: "office", gcpIcon: "iam", doors: [{ c1: 45, r1: 28, c2: 45, r2: 30 }] });
      addRoom(g, rooms, { c1: 26, r1: 32, c2: 45, r2: 38, tower: "C", code: "C1038b", title: "Meeting Rm 會議室", style: "office", gcpIcon: "scheduler", doors: [{ c1: 45, r1: 34, c2: 45, r2: 36 }] });
      addRoom(g, rooms, { c1: 26, r1: 38, c2: 45, r2: 43, tower: "C", code: "C1038c", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "logging", doors: [{ c1: 45, r1: 40, c2: 45, r2: 41 }] });
    },
  });
}

function build10D() {
  return buildCustomPillarScene({
    id: "f10_d", apiScene: "sanctuary", towerCode: "D", floorLabel: "10D",
    name: "10/F Tower D · D座十樓會議室", accent: "#ec4899",
    headerText: "HKDI TOWER D · 10/F (獨立頂層大樓 — D1039 CONFERENCE · D1039e–f MEETING)",
    bounds: { c1: 22, r1: 14, c2: 53, r2: 38 },
    lobbyRect: { c1: 46, r1: 15, c2: 52, r2: 37 },
    downScene: "sanctuary", downLabel: "▼ LIFT D · 9/F 九樓天台", downCol: 18, downRow: 49,
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-d1039", col: 48, row: 24, svc: "vertexai", label: "10D Conference · D1039 & D1039e–f", note: "10/F Tower D standalone pavilion: D1039 HKDI Conference Room & D1039e–f Meeting Room." },
    npc: { name: "HKDI DEAN", sprite: "./assets/firered/characters/prof.png", col: 49, row: 30, dialogue: "D座十樓 (10D) 係獨立頂層大樓：D1039 HKDI 會議室同 D1039e–f 會議室！搭升降機落返 9/F 天台。" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 36, r2: 37, tower: "D", code: "D1039", title: "HKDI Conference Room 會議室", style: "auditorium", gcpIcon: "vertexai", studyZone: true, doors: [{ c1: 28, r1: 18, c2: 31, r2: 18 }] });
      addRoom(g, rooms, { c1: 36, r1: 18, c2: 45, r2: 37, tower: "D", code: "D1039e–f", title: "Meeting Room 會議室", style: "office", gcpIcon: "scheduler", studyZone: true, doors: [{ c1: 39, r1: 18, c2: 42, r2: 18 }, { c1: 45, r1: 26, c2: 45, r2: 28 }] });
    },
  });
}

// Single source of truth for all 6 physical cross-building links between HKDI (West) & IVE (East)
export const CROSS_BUILDING_LINKS = Object.freeze([
  { id: "gf-plaza", type: "courtyard", hkdi: "cloudstarter", ive: "ive_gf", label: "G/F Open Courtyard · 地面廣場 (無天橋)", elevationNote: "Open-air ground plaza between HKDI & IVE (LWL)" },
  { id: "bridge-1f", type: "bridge", hkdi: "route1", ive: "ive_1f", label: "1/F Link-Bridge · 一樓天橋", elevationNote: "Connects HKDI 1/F C110/Basketball Court to IVE 1/F between LW112 & LW113" },
  { id: "bridge-2f", type: "bridge", hkdi: "floor_2f", ive: "ive_2f", label: "2/F Link-Bridge · 二樓天橋", elevationNote: "Connects HKDI 2/F North Deck (2A+2B) East of Tower B to IVE 2/F LW2" },
  { id: "bridge-7f", type: "bridge", hkdi: "forest", ive: "ive_7f", label: "7/F Link-Bridge · 七樓天橋", elevationNote: "Connects HKDI 7/F Tabletop East of B712/C715 to IVE 7/F Jewellery Wing" },
  { id: "bridge-8f", type: "bridge", hkdi: "ridge", ive: "ive_8f", label: "8/F Link-Bridge · 八樓天橋", elevationNote: "Connects HKDI 8/F Tabletop to IVE 8/F MIT Wing" },
  { id: "bridge-9f", type: "bridge", hkdi: "sanctuary", ive: "ive_9f", label: "9/F Link-Bridge · 九樓天橋", elevationNote: "Connects HKDI 9/F Rooftop Terrace to IVE 9/F LW998 Tennis Court & BBQ" },
]);

export const SCENES = {
  cloudstarter: buildCampusGF(),
  ive_gf: buildIveGF(),
  floor_mf_b: buildCampusMFB(),
  floor_mf_cd: buildCampusMFCD(),
  floor_mf_ive: buildCampusMFIve(),
  route1: buildCampus1F(),
  ive_1f: buildIve1F(),
  floor_2f: build2AB(), f2_c: build2C(), f2_d: build2D(), ive_2f: buildIve2F(),
  f3_a: build3A(), f3_b: build3B(), f3_c: build3C(), f3_d: build3D(), harbor: buildLW3(),
  f4_a: build4A(), f4_b: build4B(), f4_c: build4C(), f4_d: build4D(), lw4: buildLW4(),
  f5_a: build5A(), f5_b: build5B(), f5_c: build5C(), f5_d: build5D(), lw5: buildLW5(),
  f6_a: build6A(), f6_b: build6B(), f6_c: build6C(), f6_d: build6D(), lw6: buildLW6(),
  lw6m: buildLW6M(),
  forest: buildCampus7F(),
  ive_7f: buildIve7F(),
  ridge: buildCampus8F(),
  ive_8f: buildIve8F(),
  sanctuary: buildCampus9F(),
  ive_9f: buildIve9F(),
  f10_a: build10A(), f10_b: build10B(), f10_c: build10C(), f10_d: build10D(),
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

// True Two-Building Cross-Section Lift Matrix (42 scenes: 30 HKDI + 12 IVE):
//   - Left 4 columns: HKDI Building (Towers A, B, C, D)
//   - Center indicator: Physical Link-Bridge (🌉) or Open Courtyard (🚶) from CROSS_BUILDING_LINKS
//   - Right column: IVE (Lee Wai Lee) Building (LW shaft, ends at 9/F)
export const CAMPUS_LIFT_ROWS = [
  { floor: "10/F", span: "hkdi_towers", cells: { A: "f10_a", B: "f10_b", C: "f10_c", D: "f10_d" }, iveNote: "IVE 止於 9/F" },
  { floor: "9/F", span: "dual", hkdiSceneId: "sanctuary", hkdiLabel: "HKDI 9/F · A9F·B940·C936·D938 天台", iveSceneId: "ive_9f", iveLabel: "IVE 9/F · LW998 網球場·BBQ", linkId: "bridge-9f", linkType: "bridge" },
  { floor: "8/F", span: "dual", hkdiSceneId: "ridge", hkdiLabel: "HKDI 8/F · B817 伺服器·C822 互動", iveSceneId: "ive_8f", iveLabel: "IVE 8/F · LW883–897 MIT", linkId: "bridge-8f", linkType: "bridge" },
  { floor: "7/F", span: "dual", hkdiSceneId: "forest", hkdiLabel: "HKDI 7/F · D724 LRC·天梯頂", iveSceneId: "ive_7f", iveLabel: "IVE 7/F · LW776–782a 珠寶翼", linkId: "bridge-7f", linkType: "bridge" },
  { floor: "6M/F", span: "ive_only", sceneId: "lw6m", label: "6M/F IVE LWL · 鐘錶技術 · EMT" },
  { floor: "6/F", span: "towers", cells: { A: "f6_a", B: "f6_b", C: "f6_c", D: "f6_d", LW: "lw6" } },
  { floor: "5/F", span: "towers", cells: { A: "f5_a", B: "f5_b", C: "f5_c", D: "f5_d", LW: "lw5" } },
  { floor: "4/F", span: "towers", cells: { A: "f4_a", B: "f4_b", C: "f4_c", D: "f4_d", LW: "lw4" } },
  { floor: "3/F", span: "towers", cells: { A: "f3_a", B: "f3_b", C: "f3_c", D: "f3_d", LW: "harbor" } },
  { floor: "2/F", span: "towers", cells: { A: "floor_2f", B: "floor_2f", C: "f2_c", D: "f2_d", LW: "ive_2f" }, linkId: "bridge-2f", linkType: "bridge" },
  { floor: "1/F", span: "dual", hkdiSceneId: "route1", hkdiLabel: "HKDI 1/F · 天梯橋·泳池·籃球場", iveSceneId: "ive_1f", iveLabel: "IVE 1/F · LW110–113", linkId: "bridge-1f", linkType: "bridge" },
  { floor: "M/F", span: "mf_towers", cells: { A: null, B: "floor_mf_b", C: "floor_mf_cd", D: "floor_mf_cd", LW: "floor_mf_ive" } },
  { floor: "G/F", span: "dual", hkdiSceneId: "cloudstarter", hkdiLabel: "HKDI G/F · 綜藝館·Pacific Coffee·B004", iveSceneId: "ive_gf", iveLabel: "IVE G/F · LW001–007 Food+", linkId: "gf-plaza", linkType: "courtyard" },
];

// Strict Two-Building Vertical Lift Rule:
// ZERO cross-building lift teleports ever (HKDI <-> IVE always false).
// Within the same building, lifts travel vertically iff from & to share at least one tower shaft.
export function canLiftReachScene(fromSceneId, toSceneId) {
  if (fromSceneId === toSceneId) return true;
  const from = SCENES[fromSceneId];
  const to = SCENES[toSceneId];
  if (!from || !to) return false;
  if (from.building !== to.building) return false;
  const fShafts = from.shafts || [];
  const tShafts = to.shafts || [];
  return fShafts.some((s) => tShafts.includes(s));
}

export function getLiftShaftNotice(sceneId) {
  const sc = SCENES[sceneId];
  if (!sc) return "";
  if (sc.building === "IVE") {
    return "🏢 IVE 李惠利大樓電梯槽 — 可垂直前往 G/F–9/F（含 M/F、6M/F）；如要往 HKDI 請行地面廣場或 1/F、2/F、7/F–9/F 天橋！";
  }
  const shafts = sc.shafts || [];
  if (shafts.length === 4) {
    return `🏢 HKDI 連通樓層（${sc.floorCode} · A/B/C/D 電梯槽）— 可乘 HKDI 各座升降機垂直上落；如要往 IVE 李惠利請行東邊廣場或天橋！`;
  }
  if (shafts.join("") === "AB") {
    return "🌉 HKDI 2A·2B 北平台 — 可搭 A 座或 B 座升降機垂直上落（或行東南角樓梯落 1/F / 過東邊 2/F 天橋往 IVE）！";
  }
  if (shafts.join("") === "CD") {
    return "🔒 HKDI 南翼閣樓（M/F C/D · DM11）— 只可搭 C 座或 D 座升降機垂直上落（A 座不設閣樓）；往其他座或 IVE 請先去 G/F 或 1/F。";
  }
  return `🔒 HKDI ${shafts[0]} 座獨立柱（${sc.floorCode}）— 只可搭 ${shafts[0]} 座升降機垂直上落，不能跨座或直達 IVE！請先去 G/F、1/F 或 7/F–9/F 轉𨋢或過橋。`;
}
