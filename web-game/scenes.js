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
  return { col: 38, row: 26 }; // IVE (L) central corridor
}

// ===========================================================================
// Reusable Custom Pillar Shell (2A–6D):
// Draws ONE solid single-color pillar surrounded by dark # sky, places the
// real PDF Lift Lobby on the exact side (A=West, B/D=East, C=North), and lets
// each floor draw its EXACT individual rooms from the official floorplans!
// ===========================================================================
const SHAFT_LIFT_LABELS = Object.freeze({
  A:  "🛗 LIFT A · A座升降機",
  B:  "🛗 LIFT B · B座升降機",
  C:  "🛗 LIFT C · C座升降機",
  D:  "🛗 LIFT D · D座升降機",
  LW: "🛗 IVE LIFT · 李惠利升降機",
});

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

  const shaft = towerCode === "L" ? "LW" : towerCode;
  const baseGate = upGate || downGate;
  const gates = [];
  if (baseGate && (upScene || downScene)) {
    const targetScene = upScene || downScene;
    const targetCol = upScene ? (upCol ?? defaultLobby.col) : (downCol ?? defaultLobby.col);
    const targetRow = upScene ? (upRow ?? defaultLobby.row) : (downRow ?? defaultLobby.row);
    // Exact PDF single directional pillar lift placement & facing:
    //   A: mid-west wall facing east; B: SE/mid-east wall facing west;
    //   D: mid-east wall facing west; C: north-east edge facing south
    let liftCol = baseGate.col;
    let liftRow = baseGate.row;
    let liftFacing = "south";
    if (towerCode === "A") {
      liftCol = bounds.c1 + 1;
      liftRow = 24;
      liftFacing = "east";
    } else if (towerCode === "B") {
      liftCol = bounds.c2 - 2;
      liftRow = 28;
      liftFacing = "west";
    } else if (towerCode === "D") {
      liftCol = bounds.c2 - 2;
      liftRow = 25;
      liftFacing = "west";
    } else if (towerCode === "C") {
      liftCol = 39;
      liftRow = bounds.r1 + 1;
      liftFacing = "south";
    }
    gates.push({
      col: liftCol, row: liftRow, w: 2, h: 2,
      gateType: "lift", shaft, facing: liftFacing,
      targetScene, targetCol, targetRow,
      label: SHAFT_LIFT_LABELS[shaft],
    });
  }
  // Ensure every south-facing pillar lift gate backs flush against a solid north structural wall
  for (const gate of gates) {
    if (gate.facing !== "south") continue;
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

// Helper for IVE (Lee Wai Lee) Tall Slender Wing (M/F IVE, LW3, LW4, LW5, LW6, LW6M)
// Exact official PDF architecture (media_1798621524002_edeaad54.png):
//   - Pure "#" exterior void (ZERO stray unwalled "L" strips!)
//   - Slender wing footprint: West column (cols 26..36) | Central N-S Corridor (cols 37..39) | East column (cols 40..50)
//   - Tight shared 1-tile interior partition walls between stacked labs/classrooms
//   - IVE Lift Core flush directly against upper-east lab south wall right beside corridor (col 41, row upperEastEnd + 1)
//   - Authentic West & East restroom/service recesses (#) + SE office stepped 2 rows lower than SW office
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

  const allSpecs = [...westRooms, ...eastRooms];
  const minTop = Math.min(...allSpecs.map((r) => r.r1));
  const maxWestR2 = Math.max(...westRooms.map((r) => r.r2));
  const maxEastR2 = Math.max(...eastRooms.map((r) => r.r2));
  const maxDoorEnd = Math.max(
    ...allSpecs.map((r) => {
      const midR = Math.floor((r.r1 + r.r2) / 2);
      return Math.min(r.r2 - 1, midR + 1);
    })
  );
  // Central N-S corridor ends cleanly between SW & SE offices with ZERO stray corridor tail
  const corridorEnd = Math.min(Math.max(maxWestR2, maxEastR2), Math.max(Math.min(maxWestR2, maxEastR2), maxDoorEnd + 1));

  // Compute exact IVE Lift Lobby right below upper-east room block (r2 < 36)
  const upperEastEnd = Math.max(...eastRooms.filter((r) => r.r2 < 36).map((r) => r.r2));
  const southEastRooms = eastRooms.filter((r) => r.r1 >= 36);
  const southEastStart = southEastRooms.length ? Math.min(...southEastRooms.map((r) => r.r1)) : 49;
  const liftRow = upperEastEnd + 1;
  const liftLobbyEnd = Math.min(liftRow + 4, southEastStart);

  // 1. Stamp enclosed central N-S corridor (cols 37..39 interior, = walls on col 36 & col 40)
  stampRoom(g, 36, minTop, 40, corridorEnd, ":", []);
  // 2. Stamp compact IVE Lift Lobby (cols 40..45, rows liftRow..liftLobbyEnd - 1) opening West into corridor
  stampRoom(g, 40, liftRow - 1, 45, liftLobbyEnd, ":", [
    { c1: 40, r1: liftRow, c2: 40, r2: liftLobbyEnd - 1 },
  ]);

  // 3. Stamp West column rooms (default cols 26..36, optional per-room c1/c2; doors open East on col 36 into central corridor)
  for (const r of westRooms) {
    const midR = Math.floor((r.r1 + r.r2) / 2);
    const c1 = r.c1 ?? 26;
    const c2 = r.c2 ?? 36;
    addRoom(g, rooms, {
      c1, r1: r.r1, c2, r2: r.r2,
      tower: "L", code: r.code, title: r.title || "", style: r.style || "lab", gcpIcon: r.gcpIcon || "storage",
      doors: [{ c1: c2, r1: Math.max(r.r1 + 1, midR - 1), c2: c2, r2: Math.min(r.r2 - 1, midR + 1) }],
      studyZone: Boolean(r.studyZone),
      tour3dUrl: r.tour3dUrl || null,
      tour3dUrlTc: r.tour3dUrlTc || null,
      tour3dEmbeddable: Boolean(r.tour3dEmbeddable),
    });
  }
  // 4. Stamp East column rooms (default cols 40..50, optional per-room c1/c2 for real stepped East facade; doors open West on col 40)
  for (const r of eastRooms) {
    const midR = Math.floor((r.r1 + r.r2) / 2);
    const c1 = r.c1 ?? 40;
    const c2 = r.c2 ?? 50;
    addRoom(g, rooms, {
      c1, r1: r.r1, c2, r2: r.r2,
      tower: "L", code: r.code, title: r.title || "", style: r.style || "lab", gcpIcon: r.gcpIcon || "vpc",
      doors: [{ c1, r1: Math.max(r.r1 + 1, midR - 1), c2: c1, r2: Math.min(r.r2 - 1, midR + 1) }],
      studyZone: Boolean(r.studyZone),
      tour3dUrl: r.tour3dUrl || null,
      tour3dUrlTc: r.tour3dUrlTc || null,
      tour3dEmbeddable: Boolean(r.tour3dEmbeddable),
    });
  }
  // Re-open the Lift Lobby West entry (col 40) cleanly after eastRooms (in case an upper room shared row liftRow-1)
  fillRect(g, 40, liftRow, 40, liftLobbyEnd - 1, ":");

  const minC1 = Math.min(...westRooms.map((r) => r.c1 ?? 26));
  const maxC2 = Math.max(...eastRooms.map((r) => r.c2 ?? 50));

  const defaultIve = getPillarLobbySpawn("L");
  const gates = [];
  if (upScene || downScene) {
    const targetScene = upScene || downScene;
    const targetCol = upScene ? (upCol ?? defaultIve.col) : (downCol ?? defaultIve.col);
    const targetRow = upScene ? (upRow ?? defaultIve.row) : (downRow ?? defaultIve.row);
    // Single IVE Lift door flush directly against upper-east room south wall right beside corridor!
    gates.push({
      col: 41, row: liftRow, w: 2, h: 2,
      gateType: "lift", shaft: "LW", facing: "south",
      targetScene, targetCol, targetRow,
      label: SHAFT_LIFT_LABELS.LW,
    });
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
    buildingHeaders: [{ col: minC1, wCols: maxC2 - minC1 + 1, text: headerText }],
    bridgeLabels: [{ col: 38, row: 21, text: `${floorLabel} IVE CORRIDOR\n李惠利獨立翼` }],
    grid: finalizeGrid(g, gates),
    buildings: [],
    rooms,
    gates,
    spawn: { col: 38, row: liftRow + 2 },
    cloudStop: { id: `stop-${id}`, name: `${floorLabel} Lift Stop 補給站`, col: 38, row: 19 },
    gcpLandmarks: [{ ...landmark, col: 38, row: 24 }, ...extraLandmarks],
    npc: { ...npc, col: 38, row: liftRow + 3 },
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
  fillRect(g, 11, 2, 13, 22, ":");   // Tower A straight N-S Entrance A indoor corridor
  fillRect(g, 13, 10, 21, 14, ":");  // Tower A cross-corridor between A005 & A002/A003
  fillRect(g, 33, 9, 42, 22, ":");   // Tower B Entrance B indoor corridor & lobby (between B001 & B002/B003)
  fillRect(g, 18, 30, 20, 52, ":");  // Tower D straight N-S Entrance D indoor corridor (D001|D002 & D004/4a|C007/008)
  fillRect(g, 2, 41, 19, 41, ":");   // West E-W hallway between D001 & D005/D004
  fillRect(g, 20, 42, 48, 42, ":");  // East E-W hallway between D002/C001/C003 & C007/C005/C004
  fillRect(g, 32, 29, 41, 42, ":");  // Tower C Entrance C indoor lobby & corridor (between C001 & C002/C003)
  fillRect(g, 49, 1, 53, 52, ".");   // Open-air ground courtyard (NO bridge on G/F!)

  const rooms = [];
  // --- Tower A (NW): A007/A008/A001 west of Entrance A; A005 & A002/A003 east; A004 VTC Auditorium to Boulevard ---
  addRoom(g, rooms, { c1: 2, r1: 2, c2: 10, r2: 7, tower: "A", code: "A007", title: "Digital Interm.", style: "lab", gcpIcon: "gcp-cloud", doors: [{ c1: 10, r1: 4, c2: 10, r2: 5 }] });
  addRoom(g, rooms, { c1: 2, r1: 7, c2: 10, r2: 13, tower: "A", code: "A008", title: "Colour Grading", style: "lab", gcpIcon: "compute", doors: [{ c1: 10, r1: 9, c2: 10, r2: 10 }] });
  addRoom(g, rooms, { c1: 2, r1: 13, c2: 10, r2: 22, tower: "A", code: "A001", title: "Lecture Theatre", style: "auditorium", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 5, r1: 22, c2: 7, r2: 22 }] });
  addRoom(g, rooms, { c1: 14, r1: 2, c2: 22, r2: 10, tower: "A", code: "A005", title: "HDTV Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 17, r1: 10, c2: 19, r2: 10 }] });
  addRoom(g, rooms, { c1: 14, r1: 14, c2: 18, r2: 22, tower: "A", code: "A002", title: "Function", style: "hall", gcpIcon: "iam", doors: [{ c1: 16, r1: 22, c2: 16, r2: 22 }] });
  addRoom(g, rooms, { c1: 18, r1: 14, c2: 22, r2: 22, tower: "A", code: "A003", title: "Function", style: "hall", gcpIcon: "iam", doors: [{ c1: 20, r1: 22, c2: 20, r2: 22 }] });
  addRoom(g, rooms, { c1: 22, r1: 2, c2: 32, r2: 21, tower: "A", code: "A004", title: "VTC Auditorium 綜藝館", style: "auditorium", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 26, r1: 21, c2: 29, r2: 21 }] });

  // --- Tower B (NE): B004 north, B001 Secretariat west of Entrance B, B003 & B002 Pacific Coffee east ---
  addRoom(g, rooms, {
    c1: 33, r1: 2, c2: 47, r2: 9, tower: "B", code: "B004",
    title: "Multimedia Entertainment Studio 多媒體娛樂工作室",
    style: "studio", gcpIcon: "run", studyZone: true,
    doors: [{ c1: 36, r1: 9, c2: 38, r2: 9 }],
    tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_MultimediaEntertainmentStudio/",
    tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_MultimediaEntertainmentStudio/",
    tour3dEmbeddable: true,
  });
  addRoom(g, rooms, { c1: 33, r1: 13, c2: 38, r2: 22, tower: "B", code: "B001", title: "Secretariat 服務處", style: "office", gcpIcon: "iam", doors: [{ c1: 35, r1: 22, c2: 36, r2: 22 }, { c1: 38, r1: 16, c2: 38, r2: 18 }] });
  addRoom(g, rooms, { c1: 42, r1: 9, c2: 47, r2: 17, tower: "B", code: "B003", title: "Digital Output", style: "lab", gcpIcon: "storage", doors: [{ c1: 42, r1: 12, c2: 42, r2: 14 }] });
  addRoom(g, rooms, { c1: 41, r1: 17, c2: 47, r2: 22, tower: "B", code: "B002", title: "Pacific Coffee 太平洋咖啡", style: "cafe", gcpIcon: "iam", studyZone: true, doors: [{ c1: 43, r1: 22, c2: 45, r2: 22 }] });

  // --- Tower D (SW): D001 Gallery west of Entrance D, D002 d-mart east, crisp 2x2 D005/D004/D006/D004a south ---
  addRoom(g, rooms, { c1: 2, r1: 30, c2: 17, r2: 40, tower: "D", code: "D001", title: "HKDI Gallery 知專展館", style: "gallery", gcpIcon: "gemma", studyZone: true, doors: [{ c1: 8, r1: 30, c2: 11, r2: 30 }, { c1: 17, r1: 37, c2: 17, r2: 38 }] });
  addRoom(g, rooms, { c1: 21, r1: 30, c2: 31, r2: 41, tower: "D", code: "D002", title: "d-mart 商店", style: "gallery", gcpIcon: "storage", doors: [{ c1: 25, r1: 30, c2: 27, r2: 30 }, { c1: 21, r1: 35, c2: 21, r2: 37 }] });
  addRoom(g, rooms, { c1: 2, r1: 42, c2: 10, r2: 47, tower: "D", code: "D005", title: "Textile 紡織", style: "workshop", gcpIcon: "gke", doors: [{ c1: 5, r1: 42, c2: 7, r2: 42 }, { c1: 5, r1: 47, c2: 7, r2: 47 }] });
  addRoom(g, rooms, { c1: 10, r1: 42, c2: 17, r2: 47, tower: "D", code: "D004", title: "Colour 色彩", style: "lab", gcpIcon: "monitoring", doors: [{ c1: 13, r1: 42, c2: 15, r2: 42 }] });
  addRoom(g, rooms, { c1: 2, r1: 47, c2: 10, r2: 52, tower: "D", code: "D006", title: "Fabric 布料", style: "workshop", gcpIcon: "gke", doors: [{ c1: 5, r1: 47, c2: 7, r2: 47 }] });
  addRoom(g, rooms, { c1: 10, r1: 47, c2: 17, r2: 52, tower: "D", code: "D004a", title: "Printing 印刷", style: "lab", gcpIcon: "monitoring", doors: [{ c1: 17, r1: 49, c2: 17, r2: 50 }] });

  // --- Tower C (SE): C001 SFX Studio with North-facing Lift C, C002/C003 east, C007/C008/C005/C004 south ---
  addRoom(g, rooms, { c1: 32, r1: 32, c2: 39, r2: 41, tower: "C", code: "C001", title: "SFX Studio 特效", style: "studio", gcpIcon: "workflows", studyZone: true, doors: [{ c1: 33, r1: 32, c2: 35, r2: 32 }, { c1: 39, r1: 36, c2: 39, r2: 38 }] });
  addRoom(g, rooms, { c1: 41, r1: 30, c2: 47, r2: 36, tower: "C", code: "C002", title: "Experience 體驗", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 43, r1: 30, c2: 45, r2: 30 }, { c1: 41, r1: 32, c2: 41, r2: 34 }] });
  addRoom(g, rooms, { c1: 41, r1: 36, c2: 47, r2: 41, tower: "C", code: "C003", title: "Dancing 舞蹈", style: "studio", gcpIcon: "run", doors: [{ c1: 41, r1: 38, c2: 41, r2: 39 }] });
  addRoom(g, rooms, { c1: 21, r1: 43, c2: 29, r2: 47, tower: "C", code: "C007", title: "Dark Rm 黑房", style: "lab", gcpIcon: "secretmanager", doors: [{ c1: 24, r1: 43, c2: 26, r2: 43 }] });
  addRoom(g, rooms, { c1: 21, r1: 47, c2: 29, r2: 52, tower: "C", code: "C008", title: "Packaging 包裝", style: "studio", gcpIcon: "artifactregistry", doors: [{ c1: 21, r1: 49, c2: 21, r2: 50 }] });
  addRoom(g, rooms, { c1: 30, r1: 43, c2: 37, r2: 52, tower: "C", code: "C005", title: "Photo 攝影", style: "studio", gcpIcon: "storage", doors: [{ c1: 33, r1: 43, c2: 35, r2: 43 }] });
  addRoom(g, rooms, { c1: 37, r1: 43, c2: 47, r2: 52, tower: "C", code: "C004", title: "Multi-purpose Hall 禮堂", style: "hall", gcpIcon: "workflows", studyZone: true, doors: [{ c1: 41, r1: 43, c2: 43, r2: 43 }] });

  // --- IVE (Lee Wai Lee) Ground Wing (East): LW001–LW003 NW, Wide Foyer, LW004–005 West & LW007 Food+ East ---
  stampRoom(g, 54, 3, 73, 50, ":", [
    { c1: 54, r1: 6, c2: 54, r2: 8 },
    { c1: 54, r1: 12, c2: 54, r2: 14 },
    { c1: 54, r1: 18, c2: 54, r2: 20 },
    { c1: 54, r1: 24, c2: 54, r2: 26 },
    { c1: 54, r1: 45, c2: 54, r2: 47 },
  ]);
  addRoom(g, rooms, {
    c1: 55, r1: 4, c2: 67, r2: 10, tower: "L", code: "LW001", title: "Lecture Theatre 1", style: "lecture", gcpIcon: "gcp-cloud",
    doors: [{ c1: 55, r1: 6, c2: 55, r2: 8 }, { c1: 67, r1: 6, c2: 67, r2: 8 }],
  });
  addRoom(g, rooms, {
    c1: 55, r1: 10, c2: 67, r2: 16, tower: "L", code: "LW002", title: "Lecture Theatre 2", style: "lecture", gcpIcon: "iam",
    doors: [{ c1: 55, r1: 12, c2: 55, r2: 14 }, { c1: 67, r1: 12, c2: 67, r2: 14 }],
  });
  addRoom(g, rooms, {
    c1: 55, r1: 16, c2: 68, r2: 22, tower: "L", code: "LW003", title: "Lecture Theatre 3", style: "lecture", gcpIcon: "compute",
    doors: [{ c1: 55, r1: 18, c2: 55, r2: 20 }, { c1: 68, r1: 18, c2: 68, r2: 20 }, { c1: 59, r1: 22, c2: 61, r2: 22 }],
  });
  addRoom(g, rooms, { c1: 55, r1: 29, c2: 63, r2: 34, tower: "L", code: "LW004", title: "Campus Secretariat 秘書處", style: "office", gcpIcon: "iam", doors: [{ c1: 58, r1: 29, c2: 60, r2: 29 }] });
  addRoom(g, rooms, { c1: 55, r1: 34, c2: 63, r2: 39, tower: "L", code: "LW004b", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "iam", doors: [{ c1: 63, r1: 36, c2: 63, r2: 37 }] });
  addRoom(g, rooms, { c1: 55, r1: 39, c2: 63, r2: 44, tower: "L", code: "LW004c", title: "Meeting Room 會議室", style: "office", gcpIcon: "scheduler", doors: [{ c1: 63, r1: 41, c2: 63, r2: 42 }] });
  addRoom(g, rooms, { c1: 55, r1: 44, c2: 63, r2: 49, tower: "L", code: "LW005", title: "First Aid 急救室", style: "office", gcpIcon: "monitoring", doors: [{ c1: 63, r1: 46, c2: 63, r2: 47 }] });
  addRoom(g, rooms, { c1: 65, r1: 29, c2: 72, r2: 49, tower: "L", code: "LW007", title: "Food+ 餐廳", style: "cafe", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 65, r1: 44, c2: 65, r2: 47 }, { c1: 67, r1: 29, c2: 70, r2: 29 }] });

  // Structural north backing wall for Entrance B Lift (Shafts A, C, D & LW back directly onto A001, C001, D001 & LW003!)
  fillRect(g, 39, 12, 40, 12, "="); // Tower B indoor shaft backing wall

  const gates = [
    // 5 Single Directional Lifts (2x2 each) — stepping in opens the Shaft Floor Picker (#modal-lift):
    { col: 11, row: 14, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "east", targetScene: "route1", targetCol: 13, targetRow: 14, label: SHAFT_LIFT_LABELS.A },
    { col: 39, row: 13, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "floor_mf_b", targetCol: 43, targetRow: 22, label: SHAFT_LIFT_LABELS.B },
    { col: 37, row: 30, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "north", targetScene: "floor_mf_cd", targetCol: 44, targetRow: 19, label: SHAFT_LIFT_LABELS.C },
    { col: 18, row: 34, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "floor_mf_cd", targetCol: 23, targetRow: 28, label: SHAFT_LIFT_LABELS.D },
    // Stage 1 Sky Escalator directly below Tower A (G/F -> 1/F vertical N-S bridge)
    { col: 11, row: 24, w: 3, h: 2, gateType: "escalator", targetScene: "route1", targetCol: 11, targetRow: 25, label: "↗ 天梯(1段) · 1/F 一樓平台" },
    // Shaft LW: inside IVE G/F foyer south of LW003, facing SOUTH (↓)
    { col: 66, row: 23, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "floor_mf_ive", targetCol: 41, targetRow: 26, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "cloudstarter", building: "BOTH", iveSplitCol: 53,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "G/F Plaza · 地下廣場", floorCode: "G/F",
    badgeName: "Campus Badge 校園徽章", accent: "#38bdf8", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 46, text: "HKDI BUILDING · 香港知專設計學院 (G/F — A001–A008 · B001–B004 · C001–C008 · D001–D006)" },
      { col: 54, wCols: 20, text: "IVE (LWL) · G/F (LW001–007)" },
    ],
    bridgeLabels: [
      { col: 51, row: 25, text: "OPEN PLAZA\n無天橋 · 地面廣場" },
    ],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 26, row: 26 },
    iveSpawn: { col: 66, row: 26 },
    cloudStop: { id: "stop-cloudstarter", name: "Food+ / Plaza Stop 廣場補給站", col: 51, row: 27 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 4, row: 25, svc: "gcp-cloud", label: "MTR Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 entrance leading into HKDI & IVE (LWL)." },
      { id: "lm-gallery", col: 19, row: 31, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery (D001), Entrance D Lift Lobby & d-mart (D002)." },
      { id: "lm-escalator", col: 9, row: 25, svc: "workflows", label: "Sky Escalator · 60m 天梯 (1段)", note: "HKDI 2-stage 60m Sky Escalator directly below Tower A: Stage 1 climbs from G/F Plaza to the 1/F vertical Escalator Bridge, then Stage 2 continues straight up to 7/F!" },
      { id: "lm-lw007", col: 69, row: 26, svc: "iam", label: "LW007 Food+ & LW004 Secretariat", note: "IVE (Lee Wai Lee) Ground Wing: LW001–LW007." },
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
      dialogue: "歡迎嚟到 HKDI & IVE (李惠利) 地下廣場！搭升降機要行入 A、B、C、D 座或者 IVE 嘅室內大堂，每個電梯槽都由 G/F 垂直對齊直上高層，亦可以直接搭 60 米天梯上樓！",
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

  // Exact official M/F NE Tower B block (West cols 18..32 stay pure "#" VTC Auditorium double-height void!)
  stampRoom(g, 33, 9, 55, 34, ":", []);

  addRoom(g, rooms, { c1: 47, r1: 10, c2: 54, r2: 33, tower: "B", code: "BM06", title: "Multimedia Prod. 1 多媒體製作室 1", style: "lab", gcpIcon: "run", studyZone: true, doors: [{ c1: 47, r1: 17, c2: 47, r2: 19 }] });
  addRoom(g, rooms, { c1: 34, r1: 13, c2: 42, r2: 22, tower: "B", code: "BM08", title: "Student Record 學生檔案室", style: "office", gcpIcon: "storage", doors: [{ c1: 42, r1: 16, c2: 42, r2: 18 }] });
  addRoom(g, rooms, { c1: 34, r1: 25, c2: 41, r2: 33, tower: "B", code: "BM09", title: "Meeting Room 會議室", style: "office", gcpIcon: "iam", doors: [{ c1: 36, r1: 25, c2: 38, r2: 25 }] });
  addRoom(g, rooms, { c1: 41, r1: 25, c2: 47, r2: 33, tower: "B", code: "BM07", title: "Planning Office 策劃辦公室", style: "office", gcpIcon: "scheduler", doors: [{ c1: 43, r1: 25, c2: 45, r2: 25 }] });

  // Structural north backing wall for center-east LIFT B
  fillRect(g, 43, 19, 44, 19, "=");

  const gates = [
    // Tower B single lift door in center-east lobby (facing south)
    { col: 43, row: 20, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "route1", targetCol: 39, targetRow: 14, label: SHAFT_LIFT_LABELS.B },
  ];

  return {
    id: "floor_mf_b", apiScene: "cloudstarter", building: "HKDI", shafts: ["B"], pillarShaft: "B",
    name: "M/F Tower B · B座閣樓", floorCode: "M/F (B)",
    badgeName: "Mezzanine B Badge 閣樓徽章", accent: "#3b82f6", courtType: null,
    buildingHeaders: [
      { col: 33, wCols: 23, text: "HKDI TOWER B · M/F 閣樓 (BM06–BM09 — 獨立區域，A座無閣樓)" },
    ],
    bridgeLabels: [{ col: 25, row: 20, text: "AUDITORIUM UPPER VOID\n綜藝館挑空上層" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 44, row: 23 },
    cloudStop: { id: "stop-mf-b", name: "M/F Tower B Stop 補給站", col: 45, row: 14 },
    gcpLandmarks: [
      { id: "lm-bm06", col: 45, row: 23, svc: "run", label: "BM06–BM09 · B座閣樓多媒體及辦公室", note: "Tower B M/F: BM06 Multimedia Production Studio 1 (East), BM07 Planning, BM08 Student Record, BM09 Meeting Room (Tower A skips M/F!)." },
    ],
    npc: {
      name: "MEDIA PLANNER", sprite: "./assets/firered/characters/prof.png", col: 41, row: 23,
      dialogue: "歡迎嚟到 B座閣樓 (M/F Tower B)！呢個區域獨立設有 BM06 多媒體製作室、BM07 策劃、BM08 檔案同 BM09 會議室——留意 A座升降機係唔停 M/F 㗎！",
    },
  };
}

function buildCampusMFCD() {
  const g = createVoidGrid("#");
  const rooms = [];

  // Exact official M/F South C/D block: DM11 centered middle-south, LIFT D west foyer, LIFT C NE
  stampRoom(g, 20, 16, 52, 44, ":", []);

  addRoom(g, rooms, { c1: 26, r1: 24, c2: 48, r2: 42, tower: "D", code: "DM11", title: "Enterprise Centre 企業中心", style: "office", gcpIcon: "compute", studyZone: true, doors: [{ c1: 26, r1: 28, c2: 26, r2: 30 }, { c1: 35, r1: 24, c2: 39, r2: 24 }] });

  const gates = [
    // Tower D single lift door flush on west foyer wall (col 20), facing east toward DM11!
    { col: 21, row: 28, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "route1", targetCol: 23, targetRow: 33, label: SHAFT_LIFT_LABELS.D },
    // Tower C single lift door on north-east wall (row 16), facing south!
    { col: 44, row: 17, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "route1", targetCol: 40, targetRow: 34, label: SHAFT_LIFT_LABELS.C },
  ];

  return {
    id: "floor_mf_cd", apiScene: "cloudstarter", building: "HKDI", shafts: ["C", "D"], pillarShaft: "CD",
    name: "M/F Tower C·D · 南翼閣樓", floorCode: "M/F (CD)",
    badgeName: "Enterprise Badge 企業徽章", accent: "#ea580c", courtType: null,
    buildingHeaders: [
      { col: 20, wCols: 33, text: "HKDI SOUTH M/F · 南翼閣樓 (DM11 ENTERPRISE CENTRE — C/D座升降機直達)" },
    ],
    bridgeLabels: [{ col: 36, row: 12, text: "PLAZA UPPER VOID\n廣場挑空上層" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 36, row: 20 },
    cloudStop: { id: "stop-mf-cd", name: "DM11 Stop 企業中心補給站", col: 32, row: 20 },
    gcpLandmarks: [
      { id: "lm-dm11", col: 37, row: 22, svc: "compute", label: "DM11 Enterprise Centre · 企業中心", note: "HKDI South M/F Mezzanine: DM11 Enterprise Centre served by Tower C & Tower D lifts (no connection to Tower B or IVE M/F)." },
    ],
    npc: {
      name: "ENTERPRISE LEAD", sprite: "./assets/firered/characters/leader.png", col: 40, row: 20,
      dialogue: "呢度係 HKDI 南翼閣樓 (M/F C/D) — DM11 企業中心！由 C座或 D座升降機都可以直達，但係同 B座閣樓及李惠利閣樓並唔相通！",
    },
  };
}

function buildCampusMFIve() {
  // Exact official M/F IVE PDF silhouette (media_1798621490087_79b6799a.png — NOT a symmetric rectangle!):
  //   - Top-West (NW): EMPTY DOUBLE-HEIGHT VOID (#) above LW001–LW003 Lecture Theatres!
  //   - Top-East (NE): ONLY LWM08 Conference Room (cols 40..49, rows 6..23)
  //   - Central corridor (cols 37..39) running along LWM08 west wall down to IVE LIFT (41, 24) flush on LWM08 south wall
  //   - South block: LWM09k (mid-west), LWM09g FSO (mid-east), LWM09 Secretariat (bottom-west), LWM09b Principal (stepped SE!)
  const g = createVoidGrid("#");
  const rooms = [];

  // 1. Enclosed central N-S corridor (cols 37..39 interior, rows 6..46) + compact Lift Lobby (cols 40..45, rows 24..28)
  stampRoom(g, 36, 6, 40, 46, ":", []);
  stampRoom(g, 40, 23, 45, 29, ":", [{ c1: 40, r1: 24, c2: 40, r2: 28 }]);

  // 2. Top-East (NE) ONLY: LWM08 Conference Room (NW stays pure "#" void above LW001–LW003!)
  addRoom(g, rooms, { c1: 40, r1: 6, c2: 49, r2: 23, tower: "L", code: "LWM08", title: "Conference Room 會議室", style: "auditorium", gcpIcon: "iam", studyZone: true, doors: [{ c1: 40, r1: 13, c2: 40, r2: 15 }] });

  // 3. South block below the Lift Lobby (stepped non-rectangular silhouette)
  addRoom(g, rooms, { c1: 27, r1: 29, c2: 36, r2: 36, tower: "L", code: "LWM09k", title: "Foundation Design Office 基礎設計室", style: "office", gcpIcon: "scheduler", doors: [{ c1: 36, r1: 32, c2: 36, r2: 33 }] });
  addRoom(g, rooms, { c1: 27, r1: 36, c2: 36, r2: 46, tower: "L", code: "LWM09", title: "Campus Secretariat 校務處", style: "office", gcpIcon: "iam", studyZone: true, doors: [{ c1: 36, r1: 40, c2: 36, r2: 42 }] });
  addRoom(g, rooms, { c1: 40, r1: 30, c2: 49, r2: 40, tower: "L", code: "LWM09g", title: "Finance & Supplies (FSO) 財務及物資供應處", style: "office", gcpIcon: "storage", studyZone: true, doors: [{ c1: 40, r1: 34, c2: 40, r2: 36 }] });
  addRoom(g, rooms, { c1: 40, r1: 40, c2: 47, r2: 48, tower: "L", code: "LWM09b", title: "IVE (LWL) Principal Office 院長室", style: "office", gcpIcon: "gcp-cloud", doors: [{ c1: 40, r1: 43, c2: 40, r2: 45 }] });

  // Re-open Lift Lobby West entry cleanly into corridor
  fillRect(g, 40, 24, 40, 28, ":");

  const gates = [
    // Single IVE Lift door flush directly against LWM08 south wall row 23!
    { col: 41, row: 24, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "route1", targetCol: 67, targetRow: 25, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "floor_mf_ive", apiScene: "cloudstarter", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "M/F IVE · 李惠利閣樓", floorCode: "M/F",
    badgeName: "M/F Badge", accent: "#0284c7", courtType: null,
    buildingHeaders: [{ col: 27, wCols: 23, text: "IVE (LWL) · M/F 閣樓 (LWM08 · LWM09 校務處 · LWM09b 院長室 · LWM09g FSO · LWM09k)" }],
    bridgeLabels: [
      { col: 31, row: 15, text: "LT UPPER VOID\nLW001–003 挑空" },
      { col: 38, row: 20, text: "M/F IVE CORRIDOR\n李惠利閣樓" },
    ],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 38, row: 26 },
    cloudStop: { id: "stop-floor_mf_ive", name: "M/F Lift Stop 補給站", col: 38, row: 18 },
    gcpLandmarks: [
      { id: "lm-mf-ive-1", col: 38, row: 32, svc: "iam", label: "LWM08–LWM09 · 李惠利閣樓及行政處", note: "IVE (LWL) M/F Mezzanine Wing: LWM08 Conference Room (NE), NW double-height void above LW001–003, LWM09k, LWM09g FSO, LWM09 Secretariat, LWM09b Principal." },
    ],
    npc: {
      name: "FSO OFFICER", sprite: "./assets/firered/characters/scout.png", col: 38, row: 28,
      dialogue: "歡迎嚟到李惠利閣樓 (IVE M/F)！西北面係 LW001–003 演講廳挑空空間，東北有 LWM08 會議室，南面有 LWM09k、LWM09g FSO、LWM09 校務處同 LWM09b 院長室！",
    },
  };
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
  fillRect(g, 3, 3, 17, 21, ":");
  fillRect(g, 14, 11, 25, 21, ":");
  fillRect(g, 31, 3, 47, 22, ":");

  // Narrow horizontal sky-links between Tower A & Tower B (keeping cols 26..31 rows 5..18 as # void!)
  fillRect(g, 18, 3, 30, 4, "K");   // North edge link (A111c <-> Tower B)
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

  // --- Tower A (NW): A111c, A111 SAO, Tower A Indoor Lift Lobby (cols 11..17), A112 Apple Shop ---
  addRoom(g, rooms, { c1: 3, r1: 3, c2: 14, r2: 10, tower: "A", code: "A111c", title: "Student Union 學生會", style: "office", gcpIcon: "iam", doors: [{ c1: 14, r1: 6, c2: 14, r2: 8 }] });
  addRoom(g, rooms, { c1: 3, r1: 10, c2: 10, r2: 19, tower: "A", code: "A111", title: "SAO 學生事務處", style: "office", gcpIcon: "compute", studyZone: true, doors: [{ c1: 10, r1: 16, c2: 10, r2: 18 }] });
  addRoom(g, rooms, { c1: 18, r1: 14, c2: 25, r2: 20, tower: "A", code: "A112", title: "Apple Shop 蘋果中心", style: "lab", gcpIcon: "compute", studyZone: true, doors: [{ c1: 21, r1: 20, c2: 23, r2: 20 }, { c1: 18, r1: 16, c2: 18, r2: 18 }] });

  // --- Tower B (NE): B114, B113, Tower B Indoor Lift Lobby (rows 12..14), B115-116 Fitness Centre ---
  addRoom(g, rooms, { c1: 32, r1: 3, c2: 40, r2: 11, tower: "B", code: "B114", title: "Activity Rm 活動室", style: "studio", gcpIcon: "run", doors: [{ c1: 32, r1: 6, c2: 32, r2: 8 }, { c1: 40, r1: 6, c2: 40, r2: 8 }] });
  addRoom(g, rooms, { c1: 40, r1: 3, c2: 47, r2: 11, tower: "B", code: "B113", title: "Multimedia 2", style: "lab", gcpIcon: "vpc", doors: [{ c1: 40, r1: 6, c2: 40, r2: 8 }] });
  addRoom(g, rooms, { c1: 32, r1: 15, c2: 47, r2: 21, tower: "B", code: "B115–116", title: "Fitness Centre 健身室", style: "gym", gcpIcon: "run", studyZone: true, doors: [{ c1: 37, r1: 15, c2: 41, r2: 15 }, { c1: 32, r1: 17, c2: 32, r2: 19 }] });

  // --- Tower D (SW): D113, D112, D114 Swimming Pool + Aligned Shaft D East of D112 ---
  addRoom(g, rooms, { c1: 7, r1: 32, c2: 14, r2: 39, tower: "D", code: "D113", title: "Accessories 飾物", style: "studio", gcpIcon: "storage", doors: [{ c1: 10, r1: 32, c2: 11, r2: 32 }] });
  addRoom(g, rooms, { c1: 14, r1: 32, c2: 20, r2: 39, tower: "D", code: "D112", title: "QA Lab 品檢室", style: "lab", gcpIcon: "pubsub", doors: [{ c1: 16, r1: 32, c2: 18, r2: 32 }] });
  addRoom(g, rooms, { c1: 5, r1: 42, c2: 23, r2: 50, tower: "D", code: "D114", title: "Swimming Pool 游泳池", style: "pool_deck", gcpIcon: "pubsub", doors: [{ c1: 12, r1: 42, c2: 16, r2: 42 }] });
  fillRect(g, 7, 45, 21, 48, "W"); // Real water swimming pool inside D114!

  // --- Tower C (SE): C110, C111, C112 Basketball Court + Aligned Shaft C East of C110 ---
  addRoom(g, rooms, { c1: 30, r1: 30, c2: 38, r2: 35, tower: "C", code: "C110", title: "Locker Rm 儲物室", style: "office", gcpIcon: "storage", doors: [{ c1: 30, r1: 32, c2: 30, r2: 33 }] });
  addRoom(g, rooms, { c1: 30, r1: 35, c2: 38, r2: 40, tower: "C", code: "C111", title: "Metal Workshop 金工", style: "workshop", gcpIcon: "artifactregistry", studyZone: true, doors: [{ c1: 30, r1: 37, c2: 30, r2: 38 }] });
  addRoom(g, rooms, { c1: 24, r1: 42, c2: 47, r2: 50, tower: "C", code: "C112", title: "Basketball Court 籃球場", style: "court", gcpIcon: "run", doors: [{ c1: 27, r1: 42, c2: 31, r2: 42 }] });
  fillRect(g, 26, 45, 45, 48, "Q"); // Real Basketball Court inside C112!

  // --- Lowered 1/F Link-Bridge (rows 30..32, beside C110 below 2/F stairs) -> DIRECTLY into IVE LW113 ---
  stampRoom(g, 54, 3, 73, 50, ":", [{ c1: 54, r1: 30, c2: 54, r2: 32 }]);
  fillRect(g, 48, 30, 54, 32, "K");
  addRoom(g, rooms, { c1: 55, r1: 4, c2: 63, r2: 21, tower: "L", code: "LW110", title: "Foundation 基礎設計", style: "studio", gcpIcon: "scheduler", studyZone: true, doors: [{ c1: 63, r1: 12, c2: 63, r2: 15 }] });
  addRoom(g, rooms, { c1: 65, r1: 4, c2: 72, r2: 10, tower: "L", code: "LW111", title: "Design Studio", style: "studio", gcpIcon: "storage", doors: [{ c1: 65, r1: 6, c2: 65, r2: 8 }] });
  addRoom(g, rooms, { c1: 65, r1: 10, c2: 72, r2: 22, tower: "L", code: "LW112", title: "Design Studio", style: "studio", gcpIcon: "vpc", doors: [{ c1: 65, r1: 14, c2: 65, r2: 17 }] });
  addRoom(g, rooms, {
    c1: 55, r1: 29, c2: 72, r2: 48, tower: "L", code: "LW113", title: "Career Dev 發展中心", style: "office", gcpIcon: "scheduler", studyZone: true,
    doors: [{ c1: 55, r1: 30, c2: 55, r2: 32 }, { c1: 63, r1: 29, c2: 66, r2: 29 }],
  });

  // Structural 3D-aligned lift-core backing wall for Shaft C (Shaft A backs onto A111 east col 10; Shaft B onto B114/113 row 11; Shaft D onto D112 east col 20; Shaft LW onto LW112 row 22!)
  fillRect(g, 40, 31, 41, 31, "="); // Shaft C north backing wall

  const gates = [
    // 5 Single Directional Lifts (2x2 each) — 3D-aligned with G/F..9/F:
    { col: 11, row: 14, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "east", targetScene: "floor_2f", targetCol: 11, targetRow: 17, label: SHAFT_LIFT_LABELS.A },
    { col: 39, row: 12, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "floor_2f", targetCol: 38, targetRow: 18, label: SHAFT_LIFT_LABELS.B },
    // Real 1/F <-> 2/F staircase just NE of C110 leading up to 2/F connected north deck
    { col: 44, row: 28, w: 3, h: 2, gateType: "stairs", targetScene: "floor_2f", targetCol: 38, targetRow: 30, label: "▲ STAIRS · 2/F 北平台" },
    { col: 40, row: 32, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "f2_c", targetCol: 39, targetRow: 11, label: SHAFT_LIFT_LABELS.C },
    { col: 21, row: 33, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "f2_d", targetCol: 50, targetRow: 25, label: SHAFT_LIFT_LABELS.D },
    // Vertical N-S Escalator Bridge: Stage 1 (West, G/F <-> 1/F) & Stage 2 (East, 1/F <-> 7/F)
    { col: 7, row: 24, w: 3, h: 2, gateType: "escalator", targetScene: "cloudstarter", targetCol: 12, targetRow: 26, label: "↙ 天梯(1段) · G/F 地下" },
    { col: 13, row: 23, w: 3, h: 2, gateType: "escalator", targetScene: "forest", targetCol: 24, targetRow: 26, label: "↗ 天梯(2段) · 7/F 平台" },
    { col: 67, row: 23, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "floor_2f", targetCol: 66, targetRow: 30, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "route1", building: "BOTH", iveSplitCol: 53,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "1/F Podium · 一樓平台", floorCode: "1/F",
    badgeName: "Podium Badge 平台徽章", accent: "#22c55e", courtType: "basketball",
    buildingHeaders: [
      { col: 2, wCols: 46, text: "HKDI 1/F SPLIT-LEVEL PODIUM · 一樓高低台平台 (AB北翼較低 · CD南翼較高)" },
      { col: 54, wCols: 20, text: "IVE (LWL) · 1/F (LW110–113)" },
    ],
    bridgeLabels: [
      { col: 11, row: 27.5, text: "1/F ESCALATOR BRIDGE\n高低台天梯橋 (AB較低 ↗ CD較高)" },
      { col: 28, row: 22.8, text: "AB 北翼平台較低\n(LOWER DECK · 通D114泳池)" },
      { col: 36, row: 29.2, text: "CD 南翼平台較高\n(UPPER DECK · 接DM11/天橋)" },
      { col: 4, row: 38.5, text: "← TO SHOPPING MALL\n往都會駅商場 / 港鐵站" },
      { col: 51, row: 31, text: "1/F LINK BRIDGE\n往 LW113" },
    ],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 11, row: 25 },
    iveSpawn: { col: 67, row: 25 },
    cloudStop: { id: "stop-route1", name: "1/F Podium Stop 一樓平台補給站", col: 28, row: 31 },
    gcpLandmarks: [
      { id: "lm-sao", col: 19, row: 21, svc: "compute", label: "A112 Apple Shop · 蘋果中心", note: "A/B North Lower Deck (北翼平台較低): A111 SAO, A111c Student Union & A112 Apple Shop." },
      { id: "lm-pool", col: 14, row: 43, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Swimming Pool (connected from lower A/B side), D112 QA Lab & D113 Accessories Studio." },
      { id: "lm-bball", col: 29, row: 43, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C/D South Upper Deck (南翼平台較高): C112 Basketball Court, C111 Metal Workshop, DM11 lift & 1/F IVE Bridge." },
      { id: "lm-lw113", col: 60, row: 31, svc: "scheduler", label: "1/F LINK BRIDGE · 往 LW113", note: "1/F Link-Bridge from C/D upper podium enters directly into LW113 Career Development Centre, connecting north to IVE 1/F Lifts & LW110–112." },
    ],
    npc: {
      name: "RANGER MEI", sprite: "./assets/firered/characters/scout.png", col: 29, row: 31,
      dialogue: "歡迎嚟到 HKDI 一樓高低台平台！真實設計上 A/B 北翼平台較低（直通 D114 泳池），C/D 南翼平台較高（接 M/F DM11 企業中心及 C110 籃球場東邊 1/F 天橋往 IVE 一樓）！中間天梯橋西邊落第1段返 G/F，東邊上第2段直達 7/F！",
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
    downScene: "route1", downLabel: "▼ LIFT C · 1/F 一樓", downCol: 41, downRow: 34,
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
    downScene: "route1", downLabel: "▼ LIFT D · 1/F 一樓", downCol: 23, downRow: 35,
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

function build2ABLW2() {
  const g = createVoidGrid("#");
  const rooms = [];

  // Connected HKDI 2/F North Podium Deck with open North Rooftop Promenade (rows 3..4 wrapping above A216..B217!)
  stampRoom(g, 3, 2, 43, 27, ":", [
    { c1: 43, r1: 19, c2: 43, r2: 22 },
    { c1: 36, r1: 27, c2: 40, r2: 27 },
  ]);
  // SE Staircase Spur Corridor down to 1/F C110 (aligned east of C213)
  stampRoom(g, 35, 27, 41, 36, ":", [{ c1: 36, r1: 27, c2: 40, r2: 27 }]);

  // --- Tower A (NW): A216, A217, A219, A220 + Aligned Shaft A (rows 15..16) ---
  addRoom(g, rooms, { c1: 4, r1: 5, c2: 12, r2: 14, tower: "A", code: "A216", title: "Surround Sound 環迴立體聲", style: "lab", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 6, r1: 14, c2: 8, r2: 14 }] });
  addRoom(g, rooms, { c1: 12, r1: 5, c2: 19, r2: 14, tower: "A", code: "A217", title: "Multi-track 錄音", style: "lab", gcpIcon: "compute", studyZone: true, doors: [{ c1: 17, r1: 14, c2: 18, r2: 14 }] });
  addRoom(g, rooms, { c1: 19, r1: 5, c2: 24, r2: 14, tower: "A", code: "A219", title: "Audio Equip", style: "studio", gcpIcon: "storage", doors: [{ c1: 21, r1: 14, c2: 22, r2: 14 }] });
  addRoom(g, rooms, { c1: 4, r1: 18, c2: 24, r2: 24, tower: "A", code: "A220", title: "Music Practice 1 音樂練習室", style: "studio", gcpIcon: "run", studyZone: true, doors: [{ c1: 13, r1: 18, c2: 15, r2: 18 }, { c1: 16, r1: 24, c2: 19, r2: 24 }] });

  // --- Tower B (NE): B218, B217 + Aligned Shaft B (row 16) ---
  addRoom(g, rooms, { c1: 26, r1: 5, c2: 34, r2: 15, tower: "B", code: "B218", title: "Multimedia Screening 放映室", style: "auditorium", gcpIcon: "run", studyZone: true, doors: [{ c1: 28, r1: 15, c2: 30, r2: 15 }] });
  addRoom(g, rooms, { c1: 34, r1: 5, c2: 42, r2: 15, tower: "B", code: "B217", title: "Digital VFX 數碼特效", style: "lab", gcpIcon: "vpc", studyZone: true, doors: [{ c1: 35, r1: 15, c2: 36, r2: 15 }] });

  // --- 2/F Link-Bridge (cols 43..48, rows 19..22) + IVE (LWL) 2/F (LW214–LW221) ---
  fillRect(g, 43, 19, 48, 22, "K");
  stampRoom(g, 48, 4, 73, 49, ":", [{ c1: 48, r1: 19, c2: 48, r2: 22 }]);

  addRoom(g, rooms, { c1: 49, r1: 5, c2: 59, r2: 10, tower: "L", code: "LW216", title: "Ceramic 陶藝", style: "workshop", gcpIcon: "scheduler", doors: [{ c1: 59, r1: 7, c2: 59, r2: 8 }] });
  addRoom(g, rooms, { c1: 49, r1: 10, c2: 59, r2: 14, tower: "L", code: "LW215", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 59, r1: 12, c2: 59, r2: 12 }] });
  addRoom(g, rooms, { c1: 49, r1: 14, c2: 59, r2: 18, tower: "L", code: "LW214", title: "Optical Shop 光學", style: "lab", gcpIcon: "storage", studyZone: true, doors: [{ c1: 59, r1: 16, c2: 59, r2: 16 }] });
  addRoom(g, rooms, { c1: 49, r1: 34, c2: 59, r2: 47, tower: "L", code: "LW221", title: "Activity Rm 活動室", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 59, r1: 39, c2: 59, r2: 42 }] });

  addRoom(g, rooms, { c1: 63, r1: 5, c2: 72, r2: 9, tower: "L", code: "LW216a", title: "Kiln Rm 窯房", style: "workshop", gcpIcon: "scheduler", doors: [{ c1: 63, r1: 7, c2: 63, r2: 7 }] });
  addRoom(g, rooms, { c1: 63, r1: 9, c2: 72, r2: 13, tower: "L", code: "LW217", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 63, r1: 11, c2: 63, r2: 11 }] });
  addRoom(g, rooms, { c1: 63, r1: 13, c2: 72, r2: 17, tower: "L", code: "LW218", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 63, r1: 15, c2: 63, r2: 15 }] });
  addRoom(g, rooms, { c1: 63, r1: 17, c2: 72, r2: 22, tower: "L", code: "LW219", title: "Classroom", style: "studio", gcpIcon: "iam", doors: [{ c1: 63, r1: 19, c2: 63, r2: 20 }] });
  addRoom(g, rooms, { c1: 63, r1: 22, c2: 72, r2: 27, tower: "L", code: "LW220", title: "Classroom", style: "studio", gcpIcon: "iam", doors: [{ c1: 63, r1: 24, c2: 63, r2: 25 }] });

  const gates = [
    // 3 Single Directional Lifts (2x2 each) — Shafts A, B & LW (2C & 2D are standalone):
    { col: 11, row: 15, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "south", targetScene: "f3_a", targetCol: 25, targetRow: 24, label: SHAFT_LIFT_LABELS.A },
    { col: 38, row: 16, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "f3_b", targetCol: 50, targetRow: 28, label: SHAFT_LIFT_LABELS.B },
    // Real SE staircase down to 1/F C110 (aligned with source ↓ 1/F stairs east of C213)
    { col: 37, row: 32, w: 3, h: 2, gateType: "stairs", targetScene: "route1", targetCol: 42, targetRow: 29, label: "▼ STAIRS · 1/F C110" },
    { col: 66, row: 28, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "harbor", targetCol: 41, targetRow: 31, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "floor_2f", apiScene: "route1", building: "BOTH", iveSplitCol: 47,
    hkdiShafts: ["A", "B"], iveShafts: ["LW"], pillarShaft: "AB+LW",
    name: "2/F 2A·2B ↔ LW2 · 二樓北平台及李惠利", floorCode: "2A↔2B↔LW2",
    badgeName: "Studio Badge 設計徽章", accent: "#10b981", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 41, text: "HKDI 2/F NORTH DECK · 2A (A216–220) + 2B (B217–218) + ↓1/F 樓梯" },
      { col: 48, wCols: 26, text: "IVE (LWL) · LW2 (LW214–LW221)" },
    ],
    bridgeLabels: [{ col: 45.5, row: 20.5, text: "2/F LINK BRIDGE\n2A·2B ↔ 李惠利天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 33, row: 22 },
    iveSpawn: { col: 66, row: 30 },
    cloudStop: { id: "stop-2f", name: "2/F Bridge Stop 二樓天橋補給站", col: 45, row: 21 },
    gcpLandmarks: [
      { id: "lm-2a-1", col: 22, row: 25, svc: "pubsub", label: "2A Audio · A216–A220", note: "2/F Tower A connected deck: A216 Surround Sound, A217 Recording, A219 Audio Equip, A220 Music Practice." },
      { id: "lm-2b-1", col: 34, row: 21, svc: "vpc", label: "2B VFX · B217 & B218", note: "2/F Tower B connected deck: B218 Multimedia Screening & B217 Digital VFX + SE Stairs down to 1/F C110." },
      { id: "lm-lw216", col: 61, row: 21, svc: "scheduler", label: "LW214–221 · 光學 / 陶藝 / 教室", note: "IVE LWL 2/F across the 2/F Link-Bridge: LW214 Optical Shop, LW216 Ceramic, LW216a Kiln, LW215–221." },
    ],
    npc: {
      name: "CERAMIC TUTOR", sprite: "./assets/firered/characters/rival.png", col: 61, row: 25,
      dialogue: "跟足 2/F 平面圖：2A 音訊室同 2B 特效放映室係相連嘅北平台，東南角有樓梯落 1/F，向東過 2/F 天橋直達李惠利 LW214–LW221！",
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
    downScene: "floor_2f", downLabel: "▼ LIFT A · 2A↔2B↔LW2", downCol: 12, downRow: 17,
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
    downScene: "floor_2f", downLabel: "▼ LIFT B · 2B↔2A↔LW2", downCol: 39, downRow: 18,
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
    headerText: "IVE (LWL) / HKIIT · 3/F (LW322–326 · LW329–331 · LW332 雲端創新應用中心 · LW333 HKIIT · LW334 LC)",
    upScene: "lw4", upLabel: "▲ IVE LIFT · LW4 四樓",
    downScene: "floor_2f", downLabel: "▼ IVE LIFT · LW2 二樓", downCol: 67, downRow: 30,
    westRooms: [
      { r1: 4, r2: 10, code: "LW326", title: "Computer Lab", style: "lab", gcpIcon: "storage" },
      { r1: 10, r2: 16, code: "LW325", title: "Computer Lab", style: "lab", gcpIcon: "storage" },
      { r1: 16, r2: 22, code: "LW324", title: "Computer Lab", style: "lab", gcpIcon: "vpc", studyZone: true },
      { r1: 22, r2: 28, code: "LW323", title: "Computer Lab", style: "lab", gcpIcon: "vpc" },
      { r1: 28, r2: 34, code: "LW322", title: "Computer Lab", style: "lab", gcpIcon: "nat" },
      { r1: 36, r2: 46, code: "LW334", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    eastRooms: [
      { r1: 4, r2: 10, c2: 52, code: "LW329", title: "Computer Lab", style: "lab", gcpIcon: "vpc" },
      { r1: 10, r2: 16, c2: 49, code: "LW330", title: "Computer Lab", style: "lab", gcpIcon: "storage", studyZone: true },
      { r1: 16, r2: 22, c2: 49, code: "LW331", title: "Computer Lab", style: "lab", gcpIcon: "nat" },
      {
        r1: 22, r2: 28, c2: 52, code: "LW332",
        title: "Cloud Innovation Centre 雲端創新應用中心",
        style: "lab", gcpIcon: "gcp-cloud",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_CloudInnovationCentre/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_CloudInnovationCentre/",
        tour3dEmbeddable: true,
      },
      { r1: 38, r2: 49, c2: 51, code: "LW333", title: "HKIIT Dept Office 資訊科技", style: "office", gcpIcon: "gke", studyZone: true },
    ],
    landmark: { id: "lm-lw3-1", svc: "storage", label: "LW322–334 · HKIIT 雲端創新應用中心 & 學院辦公室", note: "All 11 individual rooms on IVE (LWL) / HKIIT 3/F: LW322–326, LW329–331, LW332 Cloud Innovation Centre (雲端創新應用中心), LW333 HKIIT, LW334 LC." },
    extraLandmarks: [
      {
        id: "lm-lw332", col: 45, row: 25, roomCode: "LW332", svc: "gcp-cloud",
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
      { r1: 37, r2: 47, code: "LW442", title: "BA Dept 工商管理系", style: "office", gcpIcon: "vpc" },
    ],
    eastRooms: [
      { r1: 4, r2: 13, c2: 52, code: "LW438", title: "Marketing Workshop 市場", style: "studio", gcpIcon: "storage", studyZone: true },
      { r1: 13, r2: 22, c2: 49, code: "LW439", title: "Sales Mart 銷售實習", style: "studio", gcpIcon: "storage" },
      { r1: 22, r2: 31, c2: 52, code: "LW440", title: "Creative Studio 創意室", style: "studio", gcpIcon: "pubsub" },
      { r1: 39, r2: 44, c2: 51, code: "LW441", title: "BA Dept Office 工商管理系", style: "office", gcpIcon: "vpc" },
      { r1: 44, r2: 49, c1: 40, c2: 46, code: "LW441a", title: "Head BA 工商管理系主任", style: "office", gcpIcon: "iam" },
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
      { r1: 4, r2: 15, code: "LW545", title: "CAE Workshop 電腦輔助", style: "workshop", gcpIcon: "compute", studyZone: true },
      { r1: 15, r2: 25, code: "LW544", title: "Machine Workshop 機械", style: "workshop", gcpIcon: "nat", studyZone: true },
      { r1: 25, r2: 34, code: "LW543", title: "Machine 機械", style: "workshop", gcpIcon: "storage" },
      { r1: 37, r2: 47, code: "LW553", title: "Language Centre 語文中心", style: "office", gcpIcon: "iam" },
    ],
    eastRooms: [
      { r1: 4, r2: 10, c2: 52, code: "LW547", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 10, r2: 15, c2: 49, code: "LW548", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 15, r2: 20, c2: 49, code: "LW549", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 20, r2: 25, c2: 49, code: "LW550", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 25, r2: 30, c2: 52, code: "LW551", title: "Classroom", style: "lab", gcpIcon: "nat" },
      { r1: 39, r2: 49, c2: 51, code: "LW552", title: "Print Making 印刷室", style: "studio", gcpIcon: "artifactregistry", studyZone: true },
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
    upScene: "forest", upLabel: "▲ LIFT A · 7/F 七樓平台", upCol: 14, upRow: 18,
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
    upScene: "forest", upLabel: "▲ LIFT B · 7/F 七樓平台", upCol: 40, upRow: 14,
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
    upScene: "forest", upLabel: "▲ LIFT C · 7/F 七樓平台", upCol: 38, upRow: 33,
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
    upScene: "forest", upLabel: "▲ LIFT D · 7/F 七樓平台", upCol: 21, upRow: 34,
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
      { r1: 25, r2: 33, code: "LW654", title: "CAD/CAM Studio", style: "lab", gcpIcon: "compute" },
      { r1: 37, r2: 47, code: "LW664", title: "Language Centre 語文", style: "office", gcpIcon: "iam" },
    ],
    eastRooms: [
      { r1: 4, r2: 10, c2: 52, code: "LW658", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 10, r2: 16, c2: 49, code: "LW659", title: "Classroom", style: "lab", gcpIcon: "vpc" },
      { r1: 16, r2: 22, c2: 49, code: "LW660", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 22, r2: 27, c2: 52, code: "LW661", title: "Classroom", style: "lab", gcpIcon: "storage" },
      { r1: 27, r2: 32, c2: 52, code: "LW662", title: "Classroom", style: "lab", gcpIcon: "nat" },
      { r1: 39, r2: 49, c2: 51, code: "LW663", title: "Applied Optics 應用光學", style: "workshop", gcpIcon: "nat", studyZone: true },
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
    upScene: "forest", upLabel: "▲ IVE LIFT · 7/F 七樓平台", upCol: 67, upRow: 26,
    downScene: "lw6", downLabel: "▼ IVE LIFT · LW6 六樓",
    westRooms: [
      { r1: 4, r2: 14, code: "LW6M67", title: "Classroom", style: "lab", gcpIcon: "bigquery" },
      { r1: 14, r2: 24, code: "LW6M66", title: "Watch Tech 鐘錶工場", style: "workshop", gcpIcon: "firestore", studyZone: true },
      { r1: 24, r2: 34, code: "LW6M65", title: "Watch PDC 鐘錶中心", style: "workshop", gcpIcon: "firestore", studyZone: true },
      { r1: 37, r2: 47, code: "LW6M75", title: "EMT · Jewellery 珠寶", style: "office", gcpIcon: "pubsub" },
    ],
    eastRooms: [
      { r1: 4, r2: 10, c2: 52, code: "LW6M69", title: "Classroom", style: "lab", gcpIcon: "bigquery" },
      { r1: 10, r2: 16, c2: 49, code: "LW6M70", title: "Classroom", style: "lab", gcpIcon: "bigquery" },
      { r1: 16, r2: 21, c2: 49, code: "LW6M71", title: "Classroom", style: "lab", gcpIcon: "iam" },
      { r1: 21, r2: 27, c2: 49, code: "LW6M72", title: "Classroom", style: "lab", gcpIcon: "iam" },
      { r1: 27, r2: 33, c2: 52, code: "LW6M73", title: "Classroom", style: "lab", gcpIcon: "pubsub" },
      { r1: 39, r2: 44, c2: 51, code: "LW6M74", title: "EMT Dept 工程管理系", style: "office", gcpIcon: "iam" },
      { r1: 44, r2: 49, c1: 40, c2: 46, code: "LW6M74a", title: "Head EMT 工程管理系主任", style: "office", gcpIcon: "firestore" },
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

  // --- Tower A Inner Core: A707 + Aligned Shaft A (row 16) ---
  addRoom(g, rooms, { c1: 13, r1: 10, c2: 23, r2: 15, tower: "A", code: "A707", title: "Central Studio", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 19, r1: 15, c2: 21, r2: 15 }] });

  // --- Tower B Inner Core: B709, B710, B711 stacked + B712 horizontal ---
  addRoom(g, rooms, { c1: 26, r1: 9, c2: 33, r2: 13, tower: "B", code: "B709", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 26, r1: 11, c2: 26, r2: 11 }] });
  addRoom(g, rooms, { c1: 26, r1: 13, c2: 33, r2: 17, tower: "B", code: "B710", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 26, r1: 15, c2: 26, r2: 15 }] });
  addRoom(g, rooms, { c1: 26, r1: 17, c2: 33, r2: 21, tower: "B", code: "B711", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 26, r1: 19, c2: 26, r2: 19 }] });
  addRoom(g, rooms, { c1: 35, r1: 17, c2: 47, r2: 21, tower: "B", code: "B712", title: "Studio B712", style: "studio", gcpIcon: "vpc", doors: [{ c1: 40, r1: 21, c2: 42, r2: 21 }] });

  // --- Tower D (SW): D721, D722, D723 LRC, D724 Learning Resources Centre + Aligned Shaft D (col 20, row 32) ---
  addRoom(g, rooms, { c1: 9, r1: 33, c2: 19, r2: 38, tower: "D", code: "D721", title: "Study Rm", style: "library", gcpIcon: "bigquery", doors: [{ c1: 9, r1: 35, c2: 9, r2: 36 }] });
  addRoom(g, rooms, { c1: 9, r1: 38, c2: 19, r2: 43, tower: "D", code: "D722", title: "Study Rm", style: "library", gcpIcon: "bigquery", doors: [{ c1: 9, r1: 40, c2: 9, r2: 41 }] });
  addRoom(g, rooms, { c1: 3, r1: 44, c2: 21, r2: 50, tower: "D", code: "D723", title: "LRC Reading", style: "library", gcpIcon: "bigquery", doors: [{ c1: 5, r1: 44, c2: 7, r2: 44 }, { c1: 21, r1: 46, c2: 21, r2: 48 }] });
  addRoom(g, rooms, { c1: 24, r1: 34, c2: 35, r2: 50, tower: "D", code: "D724", title: "LRC 學習資源中心 (Library)", style: "library", gcpIcon: "bigquery", studyZone: true, doors: [{ c1: 28, r1: 34, c2: 31, r2: 34 }, { c1: 35, r1: 45, c2: 35, r2: 48 }] });

  // --- Tower C (SE): C715, C717, C719 stacked + C714 bottom-right + Aligned Shaft C (col 38, row 31) ---
  addRoom(g, rooms, { c1: 42, r1: 28, c2: 48, r2: 33, tower: "C", code: "C715", title: "Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 42, r1: 30, c2: 42, r2: 31 }] });
  addRoom(g, rooms, { c1: 42, r1: 33, c2: 48, r2: 38, tower: "C", code: "C717", title: "Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 42, r1: 35, c2: 42, r2: 36 }] });
  addRoom(g, rooms, { c1: 42, r1: 38, c2: 48, r2: 43, tower: "C", code: "C719", title: "Studio", style: "studio", gcpIcon: "firestore", studyZone: true, doors: [{ c1: 42, r1: 40, c2: 42, r2: 41 }] });
  addRoom(g, rooms, { c1: 38, r1: 44, c2: 48, r2: 50, tower: "C", code: "C714", title: "Corner Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 38, r1: 46, c2: 38, r2: 48 }] });

  // Real PDF white atrium/lightwell voids (#) framing Sky Escalator, A707, B710/B711 & D721
  fillRect(g, 13, 23, 17, 27, "#");
  fillRect(g, 19, 23, 21, 26, "#");
  fillRect(g, 33, 12, 36, 15, "#");
  fillRect(g, 20, 29, 25, 31, "#");

  // --- 7/F Link-Bridge + IVE (LWL) 7/F Jewellery Wing: LW776–LW782a ---
  stampRoom(g, 54, 4, 73, 46, ":", [{ c1: 54, r1: 21, c2: 54, r2: 24 }]);
  fillRect(g, 49, 21, 54, 24, "K");
  addRoom(g, rooms, { c1: 55, r1: 5, c2: 63, r2: 16, tower: "L", code: "LW777", title: "Jewellery 珠寶", style: "workshop", gcpIcon: "firestore", studyZone: true, doors: [{ c1: 63, r1: 10, c2: 63, r2: 12 }] });
  addRoom(g, rooms, { c1: 55, r1: 16, c2: 63, r2: 21, tower: "L", code: "LW776", title: "Jewellery RP", style: "workshop", gcpIcon: "firestore", doors: [{ c1: 63, r1: 18, c2: 63, r2: 19 }] });
  addRoom(g, rooms, { c1: 55, r1: 31, c2: 63, r2: 38, tower: "L", code: "LW782", title: "Pro-Act 珠寶中心", style: "office", gcpIcon: "iam", doors: [{ c1: 63, r1: 34, c2: 63, r2: 35 }] });
  addRoom(g, rooms, { c1: 55, r1: 38, c2: 63, r2: 44, tower: "L", code: "LW782a", title: "Centre Manager 珠寶中心經理", style: "office", gcpIcon: "iam", doors: [{ c1: 63, r1: 40, c2: 63, r2: 42 }] });
  addRoom(g, rooms, { c1: 65, r1: 5, c2: 72, r2: 10, tower: "L", code: "LW778", title: "Apparatus", style: "lab", gcpIcon: "storage", doors: [{ c1: 65, r1: 7, c2: 65, r2: 8 }] });
  addRoom(g, rooms, { c1: 65, r1: 10, c2: 72, r2: 16, tower: "L", code: "LW779", title: "Casting 鑄造", style: "workshop", gcpIcon: "firestore", doors: [{ c1: 65, r1: 12, c2: 65, r2: 14 }] });
  addRoom(g, rooms, { c1: 65, r1: 16, c2: 72, r2: 23, tower: "L", code: "LW780", title: "Jewellery", style: "workshop", gcpIcon: "iam", doors: [{ c1: 65, r1: 18, c2: 65, r2: 20 }] });
  addRoom(g, rooms, { c1: 65, r1: 31, c2: 72, r2: 44, tower: "L", code: "LW781", title: "Jewellery", style: "workshop", gcpIcon: "iam", studyZone: true, doors: [{ c1: 65, r1: 36, c2: 65, r2: 39 }] });

  // Structural 3D-aligned lift-core north walls for Shaft B & Shaft C (Shaft A flush against A707 row 15; Shaft D flush against lightwell row 31; Shaft LW flush against LW780 row 23)
  fillRect(g, 39, 11, 40, 11, "="); // Shaft B core wall
  fillRect(g, 38, 30, 39, 30, "="); // Shaft C core wall

  const gates = [
    { col: 23, row: 24, w: 3, h: 2, gateType: "escalator", targetScene: "route1", targetCol: 12, targetRow: 25, label: "↙ 天梯(2段) · 1/F 天橋" },
    // 5 Single Directional Lifts (2x2 each) — 3D-aligned with G/F..9/F:
    { col: 13, row: 16, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "south", targetScene: "ridge", targetCol: 13, targetRow: 19, label: SHAFT_LIFT_LABELS.A },
    { col: 39, row: 12, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "ridge", targetCol: 39, targetRow: 14, label: SHAFT_LIFT_LABELS.B },
    { col: 38, row: 31, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "ridge", targetCol: 38, targetRow: 33, label: SHAFT_LIFT_LABELS.C },
    { col: 21, row: 32, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "south", targetScene: "ridge", targetCol: 21, targetRow: 34, label: SHAFT_LIFT_LABELS.D },
    { col: 67, row: 24, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "ridge", targetCol: 67, targetRow: 31, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "forest", building: "BOTH", iveSplitCol: 53,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "7/F Tabletop · 七樓空中平台", floorCode: "7/F",
    badgeName: "LRC Badge 資源徽章", accent: "#14b8a6", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 47, text: "HKDI 7/F FLOATING TABLETOP · 七樓空中平台 (A701–707 · B708–712 · C714–719 · D721–724 LRC)" },
      { col: 54, wCols: 20, text: "IVE 7/F (LW776–782)" },
    ],
    bridgeLabels: [{ col: 51.5, row: 22, text: "7/F LINK BRIDGE\n七樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 28, row: 24 },
    iveSpawn: { col: 67, row: 26 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 31, row: 28 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 28, row: 36, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Exact 7/F Tabletop floorplan: A701–707, B708–712, C714–719, D721–724 LRC." },
      { id: "lm-lw779", col: 63, row: 23, svc: "firestore", label: "LW776–782 · 珠寶工場", note: "IVE LWL 7/F Jewellery Wing across the 7/F Link-Bridge." },
    ],
    npc: {
      name: "MINER LEO", sprite: "./assets/firered/characters/rival.png", col: 33, row: 24,
      dialogue: "七樓空中平台 (7/F Tabletop) 跟足放大平面圖劃出全部 27 間房（A701–707、B708–712、C714–719、D721–724 LRC、LW776–782）！",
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

  // --- Tower A Core: A809, A810 + Aligned Shaft A (row 17) ---
  addRoom(g, rooms, { c1: 12, r1: 10, c2: 17, r2: 16, tower: "A", code: "A809", title: "Drawing", style: "studio", gcpIcon: "gke", doors: [{ c1: 12, r1: 13, c2: 12, r2: 14 }] });
  addRoom(g, rooms, { c1: 17, r1: 10, c2: 23, r2: 16, tower: "A", code: "A810", title: "Studio", style: "studio", gcpIcon: "gke", studyZone: true, doors: [{ c1: 19, r1: 16, c2: 20, r2: 16 }] });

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

  // --- Tower C Core: C820, C822 + Bottom C819 HKDI Staff/Principal + Aligned Shaft C (col 37, row 31) ---
  addRoom(g, rooms, { c1: 42, r1: 30, c2: 48, r2: 36, tower: "C", code: "C820", title: "Total Model", style: "studio", gcpIcon: "run", doors: [{ c1: 42, r1: 32, c2: 42, r2: 34 }] });
  addRoom(g, rooms, {
    c1: 42, r1: 36, c2: 48, r2: 43, tower: "C", code: "C822",
    title: "Interactive Media Studio 互動媒體工作室",
    style: "lab", gcpIcon: "pubsub", studyZone: true,
    doors: [{ c1: 42, r1: 39, c2: 42, r2: 41 }],
    tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_InteractiveMediaStudio/",
    tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_InteractiveMediaStudio/",
    tour3dEmbeddable: true,
  });
  addRoom(g, rooms, { c1: 10, r1: 46, c2: 48, r2: 50, tower: "C", code: "C819", title: "HKDI Principal & Staff Office 院長及教職員", style: "office", gcpIcon: "run", doors: [{ c1: 25, r1: 46, c2: 30, r2: 46 }] });

  // --- 8/F Link-Bridge + IVE (LWL) 8/F HKIIT Wing: Real PDF 2x3 Tutorial Grid (LW883–888) below LW889 ---
  stampRoom(g, 53, 3, 74, 51, ":", [{ c1: 53, r1: 27, c2: 53, r2: 29 }]);
  fillRect(g, 49, 27, 53, 29, "K");
  // Top-West Drawing Studio: LW889 (9x4 interior)
  addRoom(g, rooms, { c1: 54, r1: 4, c2: 64, r2: 9, tower: "L", code: "LW889", title: "Drawing", style: "studio", gcpIcon: "bigquery", doors: [{ c1: 64, r1: 6, c2: 64, r2: 7 }] });
  // Real 2-Column x 3-Row Tutorial Room Grid (inner hallway col 59 connecting south into 8/F Bridge/Lobby!)
  addRoom(g, rooms, { c1: 54, r1: 9, c2: 58, r2: 15, tower: "L", code: "LW887", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 58, r1: 11, c2: 58, r2: 13 }] });
  addRoom(g, rooms, { c1: 54, r1: 15, c2: 58, r2: 21, tower: "L", code: "LW885", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 58, r1: 17, c2: 58, r2: 19 }] });
  addRoom(g, rooms, { c1: 54, r1: 21, c2: 58, r2: 26, tower: "L", code: "LW883", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 58, r1: 23, c2: 58, r2: 24 }] });
  addRoom(g, rooms, { c1: 60, r1: 9, c2: 64, r2: 15, tower: "L", code: "LW888", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 64, r1: 11, c2: 64, r2: 13 }] });
  addRoom(g, rooms, { c1: 60, r1: 15, c2: 64, r2: 21, tower: "L", code: "LW886", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 64, r1: 17, c2: 64, r2: 19 }] });
  addRoom(g, rooms, { c1: 60, r1: 21, c2: 64, r2: 26, tower: "L", code: "LW884", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 64, r1: 23, c2: 64, r2: 24 }] });
  addRoom(g, rooms, { c1: 54, r1: 34, c2: 64, r2: 49, tower: "L", code: "LW897", title: "HKIIT Staff", style: "server", gcpIcon: "gke", doors: [{ c1: 64, r1: 40, c2: 64, r2: 42 }] });

  // East Classroom Column (main corridor cols 65..66)
  addRoom(g, rooms, { c1: 67, r1: 4, c2: 73, r2: 9, tower: "L", code: "LW891", title: "Drawing", style: "studio", gcpIcon: "bigquery", doors: [{ c1: 67, r1: 6, c2: 67, r2: 7 }] });
  addRoom(g, rooms, { c1: 67, r1: 9, c2: 73, r2: 14, tower: "L", code: "LW892", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 67, r1: 11, c2: 67, r2: 12 }] });
  addRoom(g, rooms, { c1: 67, r1: 14, c2: 73, r2: 19, tower: "L", code: "LW893", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 67, r1: 16, c2: 67, r2: 17 }] });
  addRoom(g, rooms, { c1: 67, r1: 19, c2: 73, r2: 24, tower: "L", code: "LW894", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 67, r1: 21, c2: 67, r2: 22 }] });
  addRoom(g, rooms, { c1: 67, r1: 24, c2: 73, r2: 28, tower: "L", code: "LW895", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 67, r1: 25, c2: 67, r2: 26 }] });
  addRoom(g, rooms, { c1: 67, r1: 34, c2: 73, r2: 40, tower: "L", code: "LW896", title: "HKIIT HQ 資訊科技學院", style: "server", gcpIcon: "gke", studyZone: true, doors: [{ c1: 67, r1: 36, c2: 67, r2: 38 }] });
  addRoom(g, rooms, { c1: 67, r1: 40, c2: 73, r2: 45, tower: "L", code: "LW896a", title: "Head HKIIT 系主任", style: "office", gcpIcon: "gke", doors: [{ c1: 67, r1: 42, c2: 67, r2: 43 }] });
  addRoom(g, rooms, { c1: 67, r1: 45, c2: 73, r2: 50, tower: "L", code: "LW896b", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "iam", doors: [{ c1: 67, r1: 47, c2: 67, r2: 48 }] });

  // Structural 3D-aligned lift-core north walls for Shafts B, C & D (Shaft A flush against A809 row 16; Shaft LW flush against LW895 row 28)
  fillRect(g, 39, 11, 40, 11, "="); // Shaft B core wall
  fillRect(g, 38, 30, 39, 30, "="); // Shaft C core wall
  fillRect(g, 21, 31, 22, 31, "="); // Shaft D core wall

  const gates = [
    // 5 Single Directional Lifts (2x2 each) — 3D-aligned with G/F..9/F:
    { col: 13, row: 17, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "south", targetScene: "sanctuary", targetCol: 9, targetRow: 19, label: SHAFT_LIFT_LABELS.A },
    { col: 39, row: 12, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "sanctuary", targetCol: 41, targetRow: 18, label: SHAFT_LIFT_LABELS.B },
    { col: 38, row: 31, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "sanctuary", targetCol: 38, targetRow: 32, label: SHAFT_LIFT_LABELS.C },
    { col: 21, row: 32, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "south", targetScene: "sanctuary", targetCol: 22, targetRow: 34, label: SHAFT_LIFT_LABELS.D },
    { col: 67, row: 29, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "sanctuary", targetCol: 67, targetRow: 30, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "ridge", building: "BOTH", iveSplitCol: 52,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "8/F Tabletop · 八樓空中平台", floorCode: "8/F",
    badgeName: "HKIIT Badge 科技徽章", accent: "#6366f1", courtType: null,
    buildingHeaders: [
      { col: 2, wCols: 47, text: "HKDI 8/F TABLETOP · 八樓 (A801–810 · B812–818 SERVER · C819–822 · D823–833)" },
      { col: 53, wCols: 22, text: "IVE 8/F HKIIT (LW883–897)" },
    ],
    bridgeLabels: [{ col: 51, row: 28, text: "8/F LINK BRIDGE\n八樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 34, row: 25 },
    iveSpawn: { col: 67, row: 31 },
    cloudStop: { id: "stop-ridge", name: "B817 Server Stop 伺服器補給站", col: 39, row: 23 },
    gcpLandmarks: [
      { id: "lm-b817", col: 25, row: 20, svc: "run", label: "B817 Server & B818 FM200", note: "HKDI Tower B Central Server Room (B817) & FM 200 Room (B818)." },
      { id: "lm-mit-hq", col: 65, row: 32, svc: "gke", label: "LW896–897 HKIIT HQ · 香港資訊科技學院", note: "IVE LWL 8/F HKIIT Staff HQ across the 8/F Link-Bridge." },
      { id: "lm-d829", col: 21, row: 44, svc: "secretmanager", label: "D829 Fashion Archive · 檔案庫", note: "D829 Fashion Archive & C819 HKDI Principal." },
      {
        id: "lm-c822", col: 44, row: 40, roomCode: "C822", svc: "pubsub",
        label: "C822 Interactive Media Studio · 互動媒體工作室",
        note: "HKIIT Interactive Media Studio (C822 · 互動媒體工作室) — featuring an interactive 3×3 video wall system, live broadcasting production setup, cinematic VR camera & 3D/Unity workstations.",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_InteractiveMediaStudio/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_InteractiveMediaStudio/",
        tour3dEmbeddable: true,
      },
    ],
    npc: {
      name: "LEADER SORA", sprite: "./assets/firered/characters/leader.png", col: 38, row: 26,
      dialogue: "八樓空中平台 (8/F Tabletop) 跟足放大圖劃齊 40 間房：西邊有 A801–810、B817 中央伺服器房、D829 檔案庫，過八樓天橋係李惠利 LW883–897 HKIIT！",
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

  addRoom(g, rooms, { c1: 7, r1: 6, c2: 22, r2: 16, tower: "A", code: "A9F", title: "Tower A Roof Pavilion A座天台大樓", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 18, r1: 16, c2: 20, r2: 16 }] });
  addRoom(g, rooms, { c1: 32, r1: 6, c2: 46, r2: 15, tower: "B", code: "B940", title: "Language Centre 語文中心", style: "office", gcpIcon: "monitoring", studyZone: true, doors: [{ c1: 33, r1: 15, c2: 35, r2: 15 }] });
  addRoom(g, rooms, { c1: 7, r1: 33, c2: 19, r2: 46, tower: "D", code: "D938", title: "FID 時裝及形象設計系", style: "office", gcpIcon: "vertexai", studyZone: true, doors: [{ c1: 12, r1: 33, c2: 15, r2: 33 }] });
  addRoom(g, rooms, { c1: 32, r1: 35, c2: 46, r2: 48, tower: "C", code: "C936", title: "PID 產品及室內設計系", style: "office", gcpIcon: "logging", studyZone: true, doors: [{ c1: 32, r1: 40, c2: 32, r2: 42 }] });

  // 9/F Link-Bridge + IVE 9/F Rooftop: LW998 Tennis Court, BBQ Area, LW999 Common Rm
  stampRoom(g, 54, 4, 73, 47, ":", [{ c1: 54, r1: 22, c2: 54, r2: 25 }]);
  fillRect(g, 49, 22, 54, 25, "K");
  addRoom(g, rooms, { c1: 55, r1: 5, c2: 66, r2: 24, tower: "L", code: "LW998", title: "Tennis Court 網球場", style: "court", gcpIcon: "vertexai", doors: [{ c1: 59, r1: 24, c2: 62, r2: 24 }] });
  fillRect(g, 57, 8, 64, 22, "Q");
  fillRect(g, 58, 15, 63, 15, "N"); // Solid tennis net across center line (walk around via col 57 / col 64 sidelines)
  addRoom(g, rooms, { c1: 66, r1: 10, c2: 72, r2: 24, tower: "L", code: "BBQ", title: "BBQ 燒烤場", style: "cafe", gcpIcon: "gemma", doors: [{ c1: 68, r1: 24, c2: 70, r2: 24 }] });
  // 2 compact solid BBQ grill obstacles on East side (leaving cols 67..69 + surrounding tiles wide open)
  g[14][70] = "P";
  g[19][70] = "P";
  addRoom(g, rooms, { c1: 62, r1: 33, c2: 72, r2: 45, tower: "L", code: "LW999", title: "Staff Common Rm", style: "office", gcpIcon: "gemma", studyZone: true, doors: [{ c1: 62, r1: 38, c2: 62, r2: 41 }] });

  // Structural 3D-aligned lift-core wall for Shaft LW (Shaft A backs onto A9F row 16; Shaft B onto B940 row 15; Shaft C onto C936 north wall row 35; Shaft D onto D938 east wall col 19!)
  fillRect(g, 66, 27, 69, 27, "="); // Shaft LW above LW999

  const gates = [
    // 5 Single Directional Lifts (2x2 each) — 3D-aligned within ±3 tiles of CANONICAL_SHAFTS:
    { col: 9, row: 17, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "south", targetScene: "f10_a", targetCol: 25, targetRow: 24, label: SHAFT_LIFT_LABELS.A },
    { col: 41, row: 16, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "f10_b", targetCol: 50, targetRow: 28, label: SHAFT_LIFT_LABELS.B },
    { col: 20, row: 34, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "f10_d", targetCol: 50, targetRow: 25, label: SHAFT_LIFT_LABELS.D },
    { col: 38, row: 33, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "north", targetScene: "f10_c", targetCol: 39, targetRow: 11, label: SHAFT_LIFT_LABELS.C },
    { col: 67, row: 28, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "ridge", targetCol: 67, targetRow: 31, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "sanctuary", building: "BOTH", iveSplitCol: 53,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "9/F Roof · 九樓天台球場", floorCode: "9/F",
    badgeName: "Summit Badge 巔峰徽章", accent: "#f43f5e", courtType: "tennis",
    buildingHeaders: [
      { col: 2, wCols: 47, text: "HKDI 9/F ROOFTOP · 九樓天台 (A9F · B940 LC · C936 PID · D938 FID)" },
      { col: 54, wCols: 20, text: "IVE 9/F (LW998 網球場 · BBQ)" },
    ],
    bridgeLabels: [{ col: 51.5, row: 23, text: "9/F LINK BRIDGE\n九樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 28, row: 24 },
    iveSpawn: { col: 67, row: 30 },
    cloudStop: { id: "stop-sanctuary", name: "9/F Bridge Stop 天橋補給站", col: 51, row: 24 },
    gcpLandmarks: [
      { id: "lm-lw998", col: 60, row: 26, svc: "vertexai", label: "LW998 Tennis & BBQ · 天台網球場", note: "IVE LWL 9/F Rooftop Tennis Court, BBQ Area & LW999 Staff Common Room." },
      { id: "lm-9f-depts", col: 36, row: 23, svc: "monitoring", label: "9/F Towers · A9F / B940 / C936 / D938", note: "9/F HKDI 4 Symmetric Rooftop Towers: Tower A Pavilion (A9F), LC (B940), PID (C936), FID (D938)." },
    ],
    npc: {
      name: "SUMMIT SAGE", sprite: "./assets/firered/characters/nurse.png", col: 31, row: 24,
      dialogue: "九樓天台 (9/F Roof) 四座天台大樓對稱排列：A9F、B940 語文中心、C936 產品室內設計系、D938 時裝設計系，過九樓天橋就係李惠利 LW998 網球場同 BBQ 燒烤場！",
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
    downScene: "sanctuary", downLabel: "▼ LIFT A · 9/F 九樓天台", downCol: 9, downRow: 19,
    downGate: { col: 23, row: 11, w: 2, h: 2 },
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
    downScene: "sanctuary", downLabel: "▼ LIFT B · 9/F 九樓天台", downCol: 41, downRow: 18,
    downGate: { col: 50, row: 15, w: 2, h: 2 },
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
    downScene: "sanctuary", downLabel: "▼ LIFT C · 9/F 九樓天台", downCol: 39, downRow: 32,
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
    downScene: "sanctuary", downLabel: "▼ LIFT D · 9/F 九樓天台", downCol: 22, downRow: 34,
    downGate: { col: 50, row: 15, w: 2, h: 2 },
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

// Canonical 3D Vertical Elevator Shaft Coordinates across all 6 full-campus unified floors:
//   Every lift core stays vertically aligned within ±3 tiles of its true concrete shaft tube!
export const CANONICAL_SHAFTS = Object.freeze({
  A:  { col: 12, row: 16, building: "HKDI", label: "Tower A Shaft · A座電梯槽" },
  B:  { col: 39, row: 14, building: "HKDI", label: "Tower B Shaft · B座電梯槽" },
  C:  { col: 39, row: 32, building: "HKDI", label: "Tower C Shaft · C座電梯槽" },
  D:  { col: 21, row: 34, building: "HKDI", label: "Tower D Shaft · D座電梯槽" },
  LW: { col: 67, row: 26, building: "IVE",  label: "IVE (LWL) Shaft · 李惠利電梯槽" },
});

// Single source of truth for all 6 physical cross-building links on the 6 Unified Continuous Floors:
//   G/F Open Courtyard (no bridge) + 1/F, 2/F, 7/F, 8/F, 9/F Link-Bridges
export const CROSS_BUILDING_LINKS = Object.freeze([
  { id: "gf-plaza", type: "courtyard", sceneId: "cloudstarter", floor: "G/F", splitCol: 53, label: "G/F Open Courtyard · 地面廣場 (無天橋)", elevationNote: "Open-air ground plaza between HKDI & IVE (LWL)" },
  { id: "bridge-1f", type: "bridge", sceneId: "route1", floor: "1/F", splitCol: 53, label: "1/F Link-Bridge · 一樓天橋 (往 LW113)", elevationNote: "Connects HKDI 1/F C/D upper podium (beside C110) directly into IVE 1/F LW113" },
  { id: "bridge-2f", type: "bridge", sceneId: "floor_2f", floor: "2/F", splitCol: 47, label: "2/F Link-Bridge · 二樓天橋", elevationNote: "Connects HKDI 2/F North Deck (2A+2B) East of Tower B to IVE 2/F LW2" },
  { id: "bridge-7f", type: "bridge", sceneId: "forest", floor: "7/F", splitCol: 53, label: "7/F Link-Bridge · 七樓天橋", elevationNote: "Connects HKDI 7/F Tabletop East of B712/C715 to IVE 7/F Jewellery Wing" },
  { id: "bridge-8f", type: "bridge", sceneId: "ridge", floor: "8/F", splitCol: 52, label: "8/F Link-Bridge · 八樓天橋", elevationNote: "Connects HKDI 8/F Tabletop to IVE 8/F HKIIT Wing" },
  { id: "bridge-9f", type: "bridge", sceneId: "sanctuary", floor: "9/F", splitCol: 53, label: "9/F Link-Bridge · 九樓天橋", elevationNote: "Connects HKDI 9/F Rooftop Terrace to IVE 9/F LW998 Tennis Court & BBQ" },
]);

export const SCENES = {
  cloudstarter: buildCampusGF(),
  floor_mf_b: buildCampusMFB(),
  floor_mf_cd: buildCampusMFCD(),
  floor_mf_ive: buildCampusMFIve(),
  route1: buildCampus1F(),
  floor_2f: build2ABLW2(), f2_c: build2C(), f2_d: build2D(),
  f3_a: build3A(), f3_b: build3B(), f3_c: build3C(), f3_d: build3D(), harbor: buildLW3(),
  f4_a: build4A(), f4_b: build4B(), f4_c: build4C(), f4_d: build4D(), lw4: buildLW4(),
  f5_a: build5A(), f5_b: build5B(), f5_c: build5C(), f5_d: build5D(), lw5: buildLW5(),
  f6_a: build6A(), f6_b: build6B(), f6_c: build6C(), f6_d: build6D(), lw6: buildLW6(),
  lw6m: buildLW6M(),
  forest: buildCampus7F(),
  ridge: buildCampus8F(),
  sanctuary: buildCampus9F(),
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

// True HKDI & IVE (LWL) Cross-Section Lift Matrix (10/F -> G/F):
//   - 10/F: 4 independent HKDI rooftop pavilions (10A, 10B, 10C, 10D); IVE ends at 9/F
//   - 7/F, 8/F, 9/F: Full connected decks + Link-Bridges to IVE
//   - 6M/F: IVE-only mezzanine
//   - 3/F–6/F: 4 independent HKDI pillars (A/B/C/D) + IVE wing (zero horizontal crossing)
//   - 2/F: Connected 2A+2B North Deck <-> 2/F Link-Bridge <-> IVE LW2; 2C & 2D standalone
//   - 1/F: Full connected elevated bridges + lowered 1/F Link-Bridge to IVE
//   - M/F: 3 unconnected mezzanine zones (Tower A skips M/F!; B = BM06-09, C/D = DM11, LW = LWM08-09)
//   - G/F: Ground Plaza (NO bridge)
export const CAMPUS_LIFT_ROWS = [
  { floor: "10/F", span: "hkdi_towers", cells: { A: "f10_a", B: "f10_b", C: "f10_c", D: "f10_d" }, iveNote: "IVE 止於 9/F" },
  { floor: "9/F", span: "full", sceneId: "sanctuary", label: "9/F Roof · 九樓天台 (LW998 網球場 · 9/F 天橋)", bridge: true, linkId: "bridge-9f", linkType: "bridge" },
  { floor: "8/F", span: "full", sceneId: "ridge", label: "8/F Tabletop · 八樓空中平台 (B817 伺服器房 · LW896 HKIIT · 8/F 天橋)", bridge: true, linkId: "bridge-8f", linkType: "bridge" },
  { floor: "7/F", span: "full", sceneId: "forest", label: "7/F Tabletop · 七樓空中平台 (D724 LRC · 天梯 · 7/F 天橋)", bridge: true, linkId: "bridge-7f", linkType: "bridge" },
  { floor: "6M/F", span: "ive_only", sceneId: "lw6m", label: "6M/F IVE LWL · 鐘錶技術 · EMT" },
  { floor: "6/F", span: "towers", cells: { A: "f6_a", B: "f6_b", C: "f6_c", D: "f6_d", LW: "lw6" } },
  { floor: "5/F", span: "towers", cells: { A: "f5_a", B: "f5_b", C: "f5_c", D: "f5_d", LW: "lw5" } },
  { floor: "4/F", span: "towers", cells: { A: "f4_a", B: "f4_b", C: "f4_c", D: "f4_d", LW: "lw4" } },
  { floor: "3/F", span: "towers", cells: { A: "f3_a", B: "f3_b", C: "f3_c", D: "f3_d", LW: "harbor" } },
  { floor: "2/F", span: "towers", cells: { A: "floor_2f", B: "floor_2f", C: "f2_c", D: "f2_d", LW: "floor_2f" }, linkId: "bridge-2f", linkType: "bridge" },
  { floor: "1/F", span: "full", sceneId: "route1", label: "1/F Podium · 一樓高低台平台 (天梯橋 · 泳池 · 籃球場 · 1/F 天橋)", bridge: true, linkId: "bridge-1f", linkType: "bridge" },
  { floor: "M/F", span: "mf_towers", cells: { A: null, B: "floor_mf_b", C: "floor_mf_cd", D: "floor_mf_cd", LW: "floor_mf_ive" } },
  { floor: "G/F", span: "full", sceneId: "cloudstarter", label: "G/F Plaza · 地下廣場 (綜藝館 · Pacific Coffee · Food+ · 無天橋)", bridge: false, linkId: "gf-plaza", linkType: "courtyard" },
];

// Position-Aware Two-Building Context Detection:
//   - "HKDI" scenes -> HKDI building & tower shafts (A/B/C/D)
//   - "IVE" scenes  -> IVE building & LW shaft
//   - "BOTH" unified continuous scenes (G/F, 1/F, 2/F, 7/F, 8/F, 9/F):
//       playerCol >= sc.iveSplitCol -> IVE side (LW shaft)
//       otherwise                   -> HKDI side (hkdiShafts)
export function getActiveBuildingContext(sceneId, playerCol = null) {
  const sc = SCENES[sceneId];
  if (!sc) return { building: "HKDI", shafts: ["A", "B", "C", "D"] };
  if (sc.building === "HKDI") {
    return { building: "HKDI", shafts: sc.shafts || [] };
  }
  if (sc.building === "IVE") {
    return { building: "IVE", shafts: sc.shafts || ["LW"] };
  }
  const splitCol = typeof sc.iveSplitCol === "number" ? sc.iveSplitCol : 53;
  if (typeof playerCol === "number" && playerCol >= splitCol) {
    return { building: "IVE", shafts: sc.iveShafts || ["LW"] };
  }
  return { building: "HKDI", shafts: sc.hkdiShafts || ["A", "B", "C", "D"] };
}

// Strict Position-Aware Two-Building Vertical Lift Rule:
//   ZERO cross-building lift teleports ever!
//   Standing on the HKDI side of a unified floor unlocks HKDI vertical lifts & locks IVE-only floors;
//   walking across the courtyard/link-bridge to the IVE side (col >= iveSplitCol) flips the lift
//   to IVE mode (unlocking LW G/F-9/F incl. M/F IVE & LW6M, locking HKDI-only towers!).
export function canLiftReachScene(fromSceneId, toSceneId, playerCol = null) {
  if (fromSceneId === toSceneId) return true;
  const from = SCENES[fromSceneId];
  const to = SCENES[toSceneId];
  if (!from || !to) return false;
  const fromCtx = getActiveBuildingContext(fromSceneId, playerCol);
  if (to.building === "BOTH") {
    const targetShafts = fromCtx.building === "IVE"
      ? (to.iveShafts || ["LW"])
      : (to.hkdiShafts || ["A", "B", "C", "D"]);
    return fromCtx.shafts.some((s) => targetShafts.includes(s));
  }
  if (fromCtx.building !== to.building) return false;
  const tShafts = to.shafts || [];
  return fromCtx.shafts.some((s) => tShafts.includes(s));
}

// Check whether a specific vertical lift shaft ("A"|"B"|"C"|"D"|"LW") serves `toSceneId`.
// Used when stepping directly into a single Lift door to open the shaft-focused floor picker!
export function canShaftReachScene(shaft, toSceneId) {
  const to = SCENES[toSceneId];
  if (!to || !shaft) return false;
  if (to.building === "BOTH") {
    const allShafts = [...(to.hkdiShafts || []), ...(to.iveShafts || [])];
    return allShafts.includes(shaft);
  }
  return (to.shafts || []).includes(shaft);
}

const NON_LANDING_TILES = new Set(["#", "=", "T", "W", "f", "s", "N", "P", "G"]);

// Returns a guaranteed walkable non-gate tile 1 tile outside the matching `shaft` lift opening on `sceneId`.
export function getShaftLandingPos(sceneId, shaft) {
  const sc = SCENES[sceneId];
  if (!sc) return { col: 10, row: 10 };
  const lift = (sc.gates || []).find((g) => g.gateType === "lift" && g.shaft === shaft);
  if (lift) {
    const facing = lift.facing || "south";
    const midC = lift.col + Math.floor((lift.w - 1) / 2);
    const midR = lift.row + Math.floor((lift.h - 1) / 2);
    const candidates = [];
    if (facing === "south") {
      candidates.push(
        { col: midC, row: lift.row + lift.h },
        { col: lift.col + lift.w - 1, row: lift.row + lift.h },
        { col: lift.col, row: lift.row + lift.h },
      );
    } else if (facing === "north") {
      candidates.push(
        { col: midC, row: lift.row - 1 },
        { col: lift.col + lift.w - 1, row: lift.row - 1 },
        { col: lift.col, row: lift.row - 1 },
      );
    } else if (facing === "east") {
      candidates.push(
        { col: lift.col + lift.w, row: midR },
        { col: lift.col + lift.w, row: lift.row + lift.h - 1 },
        { col: lift.col + lift.w, row: lift.row },
      );
    } else if (facing === "west") {
      candidates.push(
        { col: lift.col - 1, row: midR },
        { col: lift.col - 1, row: lift.row + lift.h - 1 },
        { col: lift.col - 1, row: lift.row },
      );
    }
    for (const pt of candidates) {
      const ch = sc.grid?.[pt.row]?.[pt.col];
      if (ch && !NON_LANDING_TILES.has(ch)) return pt;
    }
  }
  if (shaft === "LW" && sc.iveSpawn) return { ...sc.iveSpawn };
  return { ...sc.spawn };
}

export function getLiftShaftNotice(sceneId, playerCol = null, activeShaft = null) {
  const sc = SCENES[sceneId];
  if (!sc) return "";
  if (activeShaft && CANONICAL_SHAFTS[activeShaft]) {
    if (activeShaft === "LW") {
      return "🛗 IVE 李惠利升降機（LW 電梯槽）— 請選擇要前往嘅樓層（服務 G/F、M/F、1/F–6/F、6M/F、7/F–9/F；不達 10/F）。";
    }
    if (activeShaft === "A") {
      return "🛗 Tower A Lift · A 座升降機 — 請選擇要前往嘅樓層（服務 G/F、1/F–10A；A 座不設 M/F 閣樓）。";
    }
    if (activeShaft === "B") {
      return "🛗 Tower B Lift · B 座升降機 — 請選擇要前往嘅樓層（服務 G/F、M/F B、1/F、2A·2B、3B–10B）。";
    }
    return `🛗 Tower ${activeShaft} Lift · ${activeShaft} 座升降機 — 請選擇要前往嘅樓層（服務 G/F、M/F C·D、1/F、2${activeShaft}–10${activeShaft}）。`;
  }
  const ctx = getActiveBuildingContext(sceneId, playerCol);
  if (ctx.building === "IVE") {
    if (sc.building === "BOTH") {
      return `🏢 目前位於 IVE 李惠利東翼（${sc.floorCode} · LW 電梯槽）— 可垂直前往 IVE G/F–9/F（含 M/F、6M/F）；向西行過天橋/廣場即可切換至 HKDI 電梯！`;
    }
    return `🔒 目前位於 IVE 李惠利翼（${sc.floorCode}）— 只可搭李惠利升降機垂直上落！要去 HKDI A/B/C/D 座，請先去 G/F、1/F、2/F 或 7/F–9/F 過天橋。`;
  }
  if (sc.building === "BOTH") {
    if (ctx.shafts.join("") === "AB") {
      return "🌉 目前位於 HKDI 2A·2B 北平台（A/B 座電梯槽）— 可搭 A/B 座升降機或樓梯落 1/F；向東行過 2/F 天橋即切換至 IVE 電梯！";
    }
    return `🏢 目前位於 HKDI 西翼（${sc.floorCode} · A/B/C/D 電梯槽）— 可乘 HKDI 各座升降機垂直上落；向東行過廣場/天橋即可切換至 IVE 李惠利電梯！`;
  }
  if (ctx.shafts.join("") === "CD") {
    return "🔒 目前位於 HKDI 南翼閣樓（M/F C/D · DM11）— 只可搭 C 座或 D 座升降機垂直上落（A 座不設閣樓）；往其他座或 IVE 請先去 G/F 或 1/F。";
  }
  return `🔒 目前位於 HKDI ${ctx.shafts.join("/")} 座獨立柱（${sc.floorCode}）— 只可搭該座升降機垂直上落；往其他座或 IVE 請先去 G/F、1/F 或 7/F–9/F。`;
}
