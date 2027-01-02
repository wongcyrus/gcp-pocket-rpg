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
export const UNIFIED_COLS = 112;
export const UNIFIED_ROWS = 78;
export const TILE_SIZE = 48;

function createVoidGrid(fill = "#", cols = SCENE_COLS, rows = SCENE_ROWS) {
  return Array.from({ length: rows }, () => Array(cols).fill(fill));
}

function fillRect(g, c1, r1, c2, r2, ch) {
  const rows = g.length;
  const cols = g[0].length;
  for (let r = Math.max(0, r1); r <= Math.min(rows - 1, r2); r++) {
    for (let c = Math.max(0, c1); c <= Math.min(cols - 1, c2); c++) {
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

// Stamps an enclosed architectural structural core (elevator shaft / WC / service core):
// 1-tile solid `=` structural perimeter walls enclosing `#` hollow shaft core (never walkable).
function stampCore(g, c1, r1, c2, r2) {
  fillRect(g, c1, r1, c2, r2, "=");
  if (c2 - c1 >= 2 && r2 - r1 >= 2) {
    fillRect(g, c1 + 1, r1 + 1, c2 - 1, r2 - 1, "#");
  }
}

function sanitizeTour3dUrl(url) {
  return typeof url === "string" && /^https:\/\/[^\s]+$/.test(url.trim()) ? url.trim() : null;
}

// Stamp a real walled room with doorway(s) AND register its architectural room plaque
function addRoom(g, rooms, { c1, r1, c2, r2, tower, code, title = "", style = "studio", gcpIcon = "gcp-cloud", doors = [], studyZone = false, floorOverride = null, openSides = null, tour3dUrl = null, tour3dUrlTc = null, tour3dEmbeddable = false }) {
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
    if (Array.isArray(openSides) && openSides.length > 0) {
      roomObj.openSides = [...openSides];
    }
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
  const rows = g.length;
  const cols = g[0].length;
  for (const gate of gates) {
    for (let r = gate.row; r < gate.row + gate.h; r++) {
      for (let c = gate.col; c < gate.col + gate.w; c++) {
        if (r >= 0 && r < rows && c >= 0 && c < cols) {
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
    badgeName: `${floorLabel} Badge ${floorLabel} 徽章`,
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
  stairsUpCol,
  stairsUpRow,
  stairsDownCol,
  stairsDownRow,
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

  // Compute exact IVE Lift Lobby + Far-East Stairwell right below upper-east room block (r2 < 36)
  const upperEastEnd = Math.max(...eastRooms.filter((r) => r.r2 < 36).map((r) => r.r2));
  const southEastRooms = eastRooms.filter((r) => r.r1 >= 36);
  const southEastStart = southEastRooms.length ? Math.min(...southEastRooms.map((r) => r.r1)) : 49;
  const liftRow = upperEastEnd + 1;
  const liftLobbyEnd = Math.min(liftRow + 5, southEastStart);

  // 1. Stamp enclosed central N-S corridor (cols 37..39 interior, = walls on col 36 & col 40)
  stampRoom(g, 36, minTop, 40, corridorEnd, ":", []);
  // 2. Stamp IVE Lift Lobby + Far-East Stairwell (cols 40..49, rows liftRow..liftLobbyEnd - 1) opening West into corridor
  stampRoom(g, 40, liftRow - 1, 49, liftLobbyEnd, ":", [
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
  // Consistent Far-East IVE Lift Lobby Stairwell (hugging east wall col 49: UP north, DOWN south!)
  if (upScene) {
    const upClean = String(upLabel || upScene).replace(/^▲\s*IVE LIFT\s*·\s*/i, "");
    gates.push({
      col: 47, row: liftRow, w: 2, h: 2,
      gateType: "stairs", lwStair: true,
      targetScene: upScene, targetCol: stairsUpCol ?? 45, targetRow: stairsUpRow ?? (liftRow + 1),
      label: `▲ STAIRS · ${upClean}`,
    });
  }
  if (downScene) {
    const downClean = String(downLabel || downScene).replace(/^▼\s*IVE LIFT\s*·\s*/i, "");
    gates.push({
      col: 47, row: liftRow + 3, w: 2, h: 2,
      gateType: "stairs", lwStair: true,
      targetScene: downScene, targetCol: stairsDownCol ?? 45, targetRow: stairsDownRow ?? (liftRow + 1),
      label: `▼ STAIRS · ${downClean}`,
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
    badgeName: `${floorLabel} Badge ${floorLabel} 徽章`,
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
  const g = createVoidGrid(".", UNIFIED_COLS, UNIFIED_ROWS);
  fillRect(g, 0, 0, UNIFIED_COLS - 1, 0, "#");
  fillRect(g, 0, UNIFIED_ROWS - 1, UNIFIED_COLS - 1, UNIFIED_ROWS - 1, "#");
  fillRect(g, 0, 0, 0, UNIFIED_ROWS - 1, "#");
  fillRect(g, UNIFIED_COLS - 1, 0, UNIFIED_COLS - 1, UNIFIED_ROWS - 1, "#");

  // Stamp ALL corridors & walkways FIRST (before addRoom) so zero room perimeter walls are ever erased!
  fillRect(g, 3, 32, 73, 42, ":");   // Main E-W Design Boulevard concourse
  fillRect(g, 16, 3, 20, 32, ":");   // Tower A straight N-S Entrance A indoor corridor
  fillRect(g, 20, 15, 33, 20, ":");  // Tower A cross-corridor between A005 & A002/A003
  fillRect(g, 50, 13, 64, 32, ":");  // Tower B Entrance B indoor corridor & lobby (between B001 & B002/B003)
  fillRect(g, 27, 43, 31, 75, ":");  // Tower D straight N-S Entrance D indoor corridor
  fillRect(g, 3, 59, 28, 60, ":");   // West E-W hallway between D001 & D005/D004
  fillRect(g, 31, 60, 73, 61, ":");  // East E-W hallway between D002/C001/C003 & C007/C005/C004
  fillRect(g, 48, 42, 63, 60, ":");  // Tower C Entrance C indoor lobby & corridor (between C001 & C002/C003)
  fillRect(g, 74, 1, 79, 76, ".");   // Open-air ground courtyard (NO bridge on G/F!)

  const rooms = [];
  // --- Tower A (NW): A007/A008/A001 west of Entrance A; A005 & A002/A003 east; A004 VTC Auditorium to Boulevard ---
  addRoom(g, rooms, { c1: 3, r1: 3, c2: 15, r2: 10, tower: "A", code: "A007", title: "Digital Interm.", style: "lab", gcpIcon: "gcp-cloud", doors: [{ c1: 15, r1: 6, c2: 15, r2: 7 }] });
  addRoom(g, rooms, { c1: 3, r1: 10, c2: 15, r2: 19, tower: "A", code: "A008", title: "Colour Grading", style: "lab", gcpIcon: "compute", doors: [{ c1: 15, r1: 13, c2: 15, r2: 15 }] });
  addRoom(g, rooms, { c1: 3, r1: 19, c2: 15, r2: 32, tower: "A", code: "A001", title: "Lecture Theatre", style: "auditorium", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 8, r1: 32, c2: 11, r2: 32 }] });
  addRoom(g, rooms, { c1: 21, r1: 3, c2: 33, r2: 15, tower: "A", code: "A005", title: "HDTV Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 25, r1: 15, c2: 28, r2: 15 }] });
  addRoom(g, rooms, { c1: 21, r1: 20, c2: 27, r2: 32, tower: "A", code: "A002", title: "Function", style: "hall", gcpIcon: "iam", doors: [{ c1: 23, r1: 32, c2: 25, r2: 32 }] });
  addRoom(g, rooms, { c1: 27, r1: 20, c2: 33, r2: 32, tower: "A", code: "A003", title: "Function", style: "hall", gcpIcon: "iam", doors: [{ c1: 29, r1: 32, c2: 31, r2: 32 }] });
  addRoom(g, rooms, { c1: 33, r1: 3, c2: 49, r2: 31, tower: "A", code: "A004", title: "VTC Auditorium 綜藝館", style: "auditorium", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 39, r1: 31, c2: 43, r2: 31 }] });

  // --- Tower B (NE): B004 north, B001 Secretariat west of Entrance B, B003 & B002 Pacific Coffee east ---
  addRoom(g, rooms, {
    c1: 50, r1: 3, c2: 73, r2: 13, tower: "B", code: "B004",
    title: "Multimedia Entertainment Studio 多媒體娛樂工作室",
    style: "studio", gcpIcon: "run", studyZone: true,
    doors: [{ c1: 54, r1: 13, c2: 57, r2: 13 }],
    tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_MultimediaEntertainmentStudio/",
    tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_MultimediaEntertainmentStudio/",
    tour3dEmbeddable: true,
  });
  addRoom(g, rooms, { c1: 50, r1: 19, c2: 57, r2: 32, tower: "B", code: "B001", title: "Secretariat 服務處", style: "office", gcpIcon: "iam", doors: [{ c1: 53, r1: 32, c2: 55, r2: 32 }, { c1: 57, r1: 23, c2: 57, r2: 26 }] });
  addRoom(g, rooms, { c1: 64, r1: 13, c2: 73, r2: 24, tower: "B", code: "B003", title: "Digital Output", style: "lab", gcpIcon: "storage", doors: [{ c1: 64, r1: 17, c2: 64, r2: 20 }] });
  addRoom(g, rooms, { c1: 62, r1: 24, c2: 73, r2: 32, tower: "B", code: "B002", title: "Pacific Coffee 太平洋咖啡", style: "cafe", gcpIcon: "iam", studyZone: true, doors: [{ c1: 66, r1: 32, c2: 69, r2: 32 }] });

  // --- Tower D (SW): D001 Gallery west of Entrance D, D002 d-mart east, crisp 2x2 D005/D004/D006/D004a south ---
  addRoom(g, rooms, { c1: 3, r1: 43, c2: 26, r2: 58, tower: "D", code: "D001", title: "HKDI Gallery 知專展館", style: "gallery", gcpIcon: "gemma", studyZone: true, doors: [{ c1: 12, r1: 43, c2: 16, r2: 43 }, { c1: 26, r1: 53, c2: 26, r2: 55 }] });
  addRoom(g, rooms, { c1: 32, r1: 43, c2: 47, r2: 59, tower: "D", code: "D002", title: "d-mart 商店", style: "gallery", gcpIcon: "storage", doors: [{ c1: 38, r1: 43, c2: 41, r2: 43 }, { c1: 32, r1: 50, c2: 32, r2: 53 }] });
  addRoom(g, rooms, { c1: 3, r1: 61, c2: 15, r2: 68, tower: "D", code: "D005", title: "Textile 紡織", style: "workshop", gcpIcon: "gke", doors: [{ c1: 8, r1: 61, c2: 10, r2: 61 }, { c1: 8, r1: 68, c2: 10, r2: 68 }] });
  addRoom(g, rooms, { c1: 15, r1: 61, c2: 26, r2: 68, tower: "D", code: "D004", title: "Colour 色彩", style: "lab", gcpIcon: "monitoring", doors: [{ c1: 19, r1: 61, c2: 22, r2: 61 }] });
  addRoom(g, rooms, { c1: 3, r1: 68, c2: 15, r2: 75, tower: "D", code: "D006", title: "Fabric 布料", style: "workshop", gcpIcon: "gke", doors: [{ c1: 8, r1: 68, c2: 10, r2: 68 }] });
  addRoom(g, rooms, { c1: 15, r1: 68, c2: 26, r2: 75, tower: "D", code: "D004a", title: "Printing 印刷", style: "lab", gcpIcon: "monitoring", doors: [{ c1: 26, r1: 71, c2: 26, r2: 72 }] });

  // --- Tower C (SE): C001 SFX Studio with North-facing Lift C, C002/C003 east, C007/C008/C005/C004 south ---
  addRoom(g, rooms, { c1: 48, r1: 47, c2: 60, r2: 59, tower: "C", code: "C001", title: "SFX Studio 特效", style: "studio", gcpIcon: "workflows", studyZone: true, doors: [{ c1: 50, r1: 47, c2: 53, r2: 47 }, { c1: 60, r1: 52, c2: 60, r2: 55 }] });
  addRoom(g, rooms, { c1: 63, r1: 43, c2: 73, r2: 52, tower: "C", code: "C002", title: "Experience 體驗", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 67, r1: 43, c2: 69, r2: 43 }, { c1: 63, r1: 47, c2: 63, r2: 49 }] });
  addRoom(g, rooms, { c1: 63, r1: 52, c2: 73, r2: 59, tower: "C", code: "C003", title: "Dancing 舞蹈", style: "studio", gcpIcon: "run", doors: [{ c1: 63, r1: 55, c2: 63, r2: 57 }] });
  addRoom(g, rooms, { c1: 32, r1: 62, c2: 44, r2: 68, tower: "C", code: "C007", title: "Dark Rm 黑房", style: "lab", gcpIcon: "secretmanager", doors: [{ c1: 37, r1: 62, c2: 39, r2: 62 }] });
  addRoom(g, rooms, { c1: 32, r1: 68, c2: 44, r2: 75, tower: "C", code: "C008", title: "Packaging 包裝", style: "studio", gcpIcon: "artifactregistry", doors: [{ c1: 32, r1: 71, c2: 32, r2: 72 }] });
  addRoom(g, rooms, { c1: 45, r1: 62, c2: 57, r2: 75, tower: "C", code: "C005", title: "Photo 攝影", style: "studio", gcpIcon: "storage", doors: [{ c1: 50, r1: 62, c2: 52, r2: 62 }] });
  addRoom(g, rooms, { c1: 57, r1: 62, c2: 73, r2: 75, tower: "C", code: "C004", title: "Multi-purpose Hall 禮堂", style: "hall", gcpIcon: "workflows", studyZone: true, doors: [{ c1: 64, r1: 62, c2: 67, r2: 62 }] });

  // --- IVE (Lee Wai Lee) Ground Wing (East, cols 80..109): flush-west LW001–LW003, wide foyer, LW004–005 & LW007 ---
  stampRoom(g, 80, 4, 109, 74, ":", [
    { c1: 80, r1: 9, c2: 80, r2: 12 },
    { c1: 80, r1: 18, c2: 80, r2: 21 },
    { c1: 80, r1: 27, c2: 80, r2: 30 },
    { c1: 80, r1: 36, c2: 80, r2: 40 },
    { c1: 80, r1: 65, c2: 80, r2: 69 },
  ]);
  addRoom(g, rooms, {
    c1: 81, r1: 4, c2: 99, r2: 15, tower: "L", code: "LW001", title: "Lecture Theatre 1", style: "lecture", gcpIcon: "gcp-cloud",
    doors: [{ c1: 81, r1: 9, c2: 81, r2: 12 }, { c1: 99, r1: 9, c2: 99, r2: 12 }],
  });
  addRoom(g, rooms, {
    c1: 81, r1: 15, c2: 99, r2: 24, tower: "L", code: "LW002", title: "Lecture Theatre 2", style: "lecture", gcpIcon: "iam",
    doors: [{ c1: 81, r1: 18, c2: 81, r2: 21 }, { c1: 99, r1: 18, c2: 99, r2: 21 }],
  });
  addRoom(g, rooms, {
    c1: 81, r1: 24, c2: 102, r2: 34, tower: "L", code: "LW003", title: "Lecture Theatre 3", style: "lecture", gcpIcon: "compute",
    doors: [{ c1: 81, r1: 27, c2: 81, r2: 30 }, { c1: 102, r1: 27, c2: 102, r2: 30 }, { c1: 88, r1: 34, c2: 92, r2: 34 }],
  });
  addRoom(g, rooms, { c1: 81, r1: 43, c2: 95, r2: 50, tower: "L", code: "LW004", title: "Campus Secretariat 秘書處", style: "office", gcpIcon: "iam", doors: [{ c1: 87, r1: 43, c2: 90, r2: 43 }] });
  addRoom(g, rooms, { c1: 81, r1: 50, c2: 95, r2: 57, tower: "L", code: "LW004b", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "iam", doors: [{ c1: 95, r1: 53, c2: 95, r2: 54 }] });
  addRoom(g, rooms, { c1: 81, r1: 57, c2: 95, r2: 65, tower: "L", code: "LW004c", title: "Meeting Room 會議室", style: "office", gcpIcon: "scheduler", doors: [{ c1: 95, r1: 60, c2: 95, r2: 62 }] });
  addRoom(g, rooms, { c1: 81, r1: 65, c2: 95, r2: 73, tower: "L", code: "LW005", title: "First Aid 急救室", style: "office", gcpIcon: "monitoring", doors: [{ c1: 95, r1: 68, c2: 95, r2: 70 }] });
  addRoom(g, rooms, { c1: 98, r1: 43, c2: 108, r2: 73, tower: "L", code: "LW007", title: "Food+ 餐廳", style: "cafe", gcpIcon: "gcp-cloud", studyZone: true, doors: [{ c1: 98, r1: 64, c2: 98, r2: 68 }, { c1: 101, r1: 43, c2: 105, r2: 43 }] });

  // Structural enclosed Tower B Lift Core on G/F (Shafts A, C, D & LW back directly onto A001, C001, D001 & LW003!)
  stampCore(g, 57, 16, 62, 18); // Tower B indoor shaft structural core above LIFT B (clean 2-tile passage rows 14..15 to B004)

  const gates = [
    // 5 Single Directional Lifts (2x2 each) — 3D-aligned on 112x78 unified grid:
    { col: 16, row: 21, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "east", targetScene: "route1", targetCol: 18, targetRow: 21, label: SHAFT_LIFT_LABELS.A },
    { col: 58, row: 19, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "floor_mf_b", targetCol: 43, targetRow: 22, label: SHAFT_LIFT_LABELS.B },
    { col: 57, row: 45, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "north", targetScene: "floor_mf_cd", targetCol: 44, targetRow: 19, label: SHAFT_LIFT_LABELS.C },
    { col: 27, row: 49, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "floor_mf_cd", targetCol: 23, targetRow: 28, label: SHAFT_LIFT_LABELS.D },
    // Stage 1 Sky Escalator directly below Tower A (G/F -> 1/F vertical N-S bridge)
    { col: 16, row: 35, w: 3, h: 2, gateType: "escalator", targetScene: "route1", targetCol: 17, targetRow: 36, label: "↗ 天梯(1段) · 1/F 一樓平台" },
    // Shaft LW: inside IVE G/F foyer south of LW003, facing SOUTH (↓) + Far-East LW Stairwell UP to M/F
    { col: 99, row: 35, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "floor_mf_ive", targetCol: 41, targetRow: 26, label: SHAFT_LIFT_LABELS.LW },
    { col: 107, row: 36, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "floor_mf_ive", targetCol: 45, targetRow: 26, label: "▲ STAIRS · M/F 李惠利閣樓" },
  ];

  return {
    id: "cloudstarter", cols: UNIFIED_COLS, rows: UNIFIED_ROWS,
    building: "BOTH", iveSplitCol: 77,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "G/F Plaza · 地下廣場", floorCode: "G/F",
    badgeName: "Campus Badge 校園徽章", accent: "#38bdf8", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 71, text: "HKDI BUILDING · 香港知專設計學院 (G/F — A001–A008 · B001–B004 · C001–C008 · D001–D006)" },
      { col: 80, wCols: 30, text: "IVE (LWL) · G/F (LW001–007)" },
    ],
    bridgeLabels: [
      { col: 76.5, row: 37, text: "OPEN PLAZA\n無天橋 · 地面廣場" },
    ],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 39, row: 37 },
    iveSpawn: { col: 99, row: 38 },
    cloudStop: { id: "stop-cloudstarter", name: "Food+ / Plaza Stop 廣場補給站", col: 76, row: 40 },
    gcpLandmarks: [
      { id: "lm-mtr", col: 6, row: 37, svc: "gcp-cloud", label: "MTR Exit A2 · 調景嶺站", note: "Tiu Keng Leng MTR Exit A2 entrance leading into HKDI & IVE (LWL)." },
      { id: "lm-gallery", col: 29, row: 45, svc: "gemma", label: "D001 HKDI Gallery · 知專展館", note: "HKDI Gallery (D001), Entrance D Lift Lobby & d-mart (D002)." },
      { id: "lm-escalator", col: 13, row: 36, svc: "workflows", label: "Sky Escalator · 60m 天梯 (1段)", note: "HKDI 2-stage 60m Sky Escalator directly below Tower A: Stage 1 climbs from G/F Plaza to the 1/F vertical Escalator Bridge, then Stage 2 continues straight up to 7/F!" },
      { id: "lm-lw007", col: 103, row: 38, svc: "iam", label: "LW007 Food+ & LW004 Secretariat", note: "IVE (Lee Wai Lee) Ground Wing: LW001–LW007." },
      {
        id: "lm-b004", col: 60, row: 9, roomCode: "B004", svc: "run",
        label: "B004 Multimedia Entertainment Studio · 多媒體娛樂工作室",
        note: "HKIIT Multimedia Entertainment Studio (B004 · 多媒體娛樂工作室) — black-box theatre studio with stage lighting boards, digital audio mixing consoles, surround sound & intelligent moving-head stage rigs.",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_MultimediaEntertainmentStudio/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_MultimediaEntertainmentStudio/",
        tour3dEmbeddable: true,
      },
    ],
    npc: {
      name: "PROF. CLOUD", sprite: "./assets/overworld/characters/prof.png", col: 44, row: 37,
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
    { col: 43, row: 20, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "route1", targetCol: 58, targetRow: 20, label: SHAFT_LIFT_LABELS.B },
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
      name: "MEDIA PLANNER", sprite: "./assets/overworld/characters/prof.png", col: 41, row: 23,
      dialogue: "歡迎嚟到 B座閣樓 (M/F Tower B)！呢個區域獨立設有 BM06 多媒體製作室、BM07 策劃、BM08 檔案同 BM09 會議室——留意 A座升降機係唔停 M/F 㗎！",
    },
  };
}

function buildCampusMFCD() {
  const g = createVoidGrid("#");
  const rooms = [];

  // Exact official M/F South C/D block: DM11 centered middle-south, LIFT D west foyer, LIFT C NE
  stampRoom(g, 20, 16, 52, 44, ":", []);

  addRoom(g, rooms, { c1: 26, r1: 24, c2: 48, r2: 44, tower: "D", code: "DM11", title: "Enterprise Centre 企業中心", style: "office", gcpIcon: "compute", studyZone: true, doors: [{ c1: 26, r1: 28, c2: 26, r2: 30 }, { c1: 35, r1: 24, c2: 39, r2: 24 }] });

  const gates = [
    // Tower D single lift door flush on west foyer wall (col 20), facing east toward DM11!
    { col: 21, row: 28, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "route1", targetCol: 32, targetRow: 48, label: SHAFT_LIFT_LABELS.D },
    // Tower C single lift door on north-east wall (row 16), facing south!
    { col: 44, row: 17, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "route1", targetCol: 59, targetRow: 48, label: SHAFT_LIFT_LABELS.C },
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
      name: "ENTERPRISE LEAD", sprite: "./assets/overworld/characters/leader.png", col: 40, row: 20,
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

  // 1. Enclosed central N-S corridor (cols 37..39 interior, rows 6..46) + IVE Lift Lobby & Far-East Stairwell (cols 40..49, rows 24..28)
  stampRoom(g, 36, 6, 40, 46, ":", []);
  stampRoom(g, 40, 23, 49, 29, ":", [{ c1: 40, r1: 24, c2: 40, r2: 28 }]);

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
    // Single IVE Lift door flush directly against LWM08 south wall row 23 + Far-East LW Stairwell (UP 1/F, DOWN G/F)!
    { col: 41, row: 24, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "route1", targetCol: 100, targetRow: 37, label: SHAFT_LIFT_LABELS.LW },
    { col: 47, row: 24, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "route1", targetCol: 105, targetRow: 38, label: "▲ STAIRS · 1/F 李惠利" },
    { col: 47, row: 27, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "cloudstarter", targetCol: 106, targetRow: 37, label: "▼ STAIRS · G/F 李惠利" },
  ];

  return {
    id: "floor_mf_ive", apiScene: "cloudstarter", building: "IVE", shafts: ["LW"], pillarShaft: "LW",
    name: "M/F IVE · 李惠利閣樓", floorCode: "M/F",
    badgeName: "M/F Badge 閣樓徽章", accent: "#0284c7", courtType: null,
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
      name: "FSO OFFICER", sprite: "./assets/overworld/characters/scout.png", col: 38, row: 28,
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
  const g = createVoidGrid("#", UNIFIED_COLS, UNIFIED_ROWS);
  const rooms = [];

  // 1. North Tower Decks (Tower A NW & Tower B NE separated by open atrium void cols 39..46)
  fillRect(g, 4, 4, 26, 31, ":");
  fillRect(g, 21, 16, 38, 31, ":");
  fillRect(g, 46, 4, 73, 32, ":");

  // Narrow horizontal sky-links between Tower A & Tower B (keeping cols 39..45 rows 7..26 as # void!)
  fillRect(g, 27, 4, 45, 6, "K");    // North edge link (A111c <-> Tower B)
  fillRect(g, 39, 27, 45, 30, "K");  // Real PDF horizontal sky-corridor between A112 & B115-116

  // 2. Vertical N-S Escalator Bridge (cols 15..18, rows 30..46) over double-height atrium void (#)
  fillRect(g, 15, 30, 18, 46, "K");
  fillRect(g, 11, 35, 14, 37, "K");  // West landing for Stage 1 Escalator (G/F <-> 1/F)
  fillRect(g, 19, 33, 22, 35, "K");  // East landing for Stage 2 Escalator (1/F <-> 7/F)

  // 3. South Podium Deck (rows 42..73: Tower D, Central Podium Court, Tower C + SW Shopping Mall bridge)
  fillRect(g, 6, 44, 47, 59, ":");
  fillRect(g, 7, 60, 35, 73, ":");
  fillRect(g, 3, 52, 9, 59, "K");    // SW To Shopping Mall / Metro Town footbridge beside D113 & D114
  fillRect(g, 3, 60, 6, 61, "K");
  fillRect(g, 40, 41, 73, 59, ":");
  fillRect(g, 36, 60, 73, 73, ":");

  // --- Tower A (NW): A111c, A111 SAO, Tower A Indoor Lift Lobby (cols 16..26), A112 Apple Shop ---
  addRoom(g, rooms, { c1: 4, r1: 4, c2: 21, r2: 14, tower: "A", code: "A111c", title: "Student Union 學生會", style: "office", gcpIcon: "iam", doors: [{ c1: 21, r1: 8, c2: 21, r2: 11 }] });
  addRoom(g, rooms, { c1: 4, r1: 14, c2: 15, r2: 28, tower: "A", code: "A111", title: "SAO 學生事務處", style: "office", gcpIcon: "compute", studyZone: true, doors: [{ c1: 15, r1: 24, c2: 15, r2: 26 }] });
  addRoom(g, rooms, { c1: 27, r1: 20, c2: 38, r2: 29, tower: "A", code: "A112", title: "Apple Shop 蘋果中心", style: "lab", gcpIcon: "compute", studyZone: true, doors: [{ c1: 31, r1: 29, c2: 34, r2: 29 }, { c1: 27, r1: 23, c2: 27, r2: 26 }] });

  // --- Tower B (NE): B114, B113, Tower B Indoor Lift Lobby (rows 18..21), B115-116 Fitness Centre ---
  addRoom(g, rooms, { c1: 48, r1: 4, c2: 60, r2: 17, tower: "B", code: "B114", title: "Activity Rm 活動室", style: "studio", gcpIcon: "run", doors: [{ c1: 48, r1: 9, c2: 48, r2: 12 }, { c1: 60, r1: 9, c2: 60, r2: 12 }] });
  addRoom(g, rooms, { c1: 60, r1: 4, c2: 73, r2: 17, tower: "B", code: "B113", title: "Multimedia 2", style: "lab", gcpIcon: "vpc", doors: [{ c1: 60, r1: 9, c2: 60, r2: 12 }] });
  addRoom(g, rooms, { c1: 48, r1: 22, c2: 73, r2: 32, tower: "B", code: "B115–116", title: "Fitness Centre 健身室", style: "gym", gcpIcon: "run", studyZone: true, doors: [{ c1: 56, r1: 22, c2: 61, r2: 22 }, { c1: 48, r1: 25, c2: 48, r2: 28 }] });

  // --- Tower D (SW): D113, D112, D114 Swimming Pool + Aligned Shaft D East of D112 ---
  addRoom(g, rooms, { c1: 10, r1: 46, c2: 20, r2: 57, tower: "D", code: "D113", title: "Accessories 飾物", style: "studio", gcpIcon: "storage", doors: [{ c1: 14, r1: 46, c2: 16, r2: 46 }] });
  addRoom(g, rooms, { c1: 20, r1: 46, c2: 29, r2: 57, tower: "D", code: "D112", title: "QA Lab 品檢室", style: "lab", gcpIcon: "pubsub", doors: [{ c1: 23, r1: 46, c2: 26, r2: 46 }] });
  addRoom(g, rooms, { c1: 7, r1: 61, c2: 35, r2: 73, tower: "D", code: "D114", title: "Swimming Pool 游泳池", style: "pool_deck", gcpIcon: "pubsub", doors: [{ c1: 18, r1: 61, c2: 24, r2: 61 }] });
  fillRect(g, 10, 65, 32, 70, "W"); // Real water swimming pool inside D114!

  // --- Tower C (SE): C110, C111, C112 Basketball Court + Aligned Shaft C East of C110 ---
  addRoom(g, rooms, { c1: 45, r1: 44, c2: 57, r2: 51, tower: "C", code: "C110", title: "Locker Rm 儲物室", style: "office", gcpIcon: "storage", doors: [{ c1: 45, r1: 47, c2: 45, r2: 48 }] });
  addRoom(g, rooms, { c1: 45, r1: 51, c2: 57, r2: 58, tower: "C", code: "C111", title: "Metal Workshop 金工", style: "workshop", gcpIcon: "artifactregistry", studyZone: true, doors: [{ c1: 45, r1: 54, c2: 45, r2: 55 }] });
  addRoom(g, rooms, { c1: 36, r1: 61, c2: 73, r2: 73, tower: "C", code: "C112", title: "Basketball Court 籃球場", style: "court", gcpIcon: "run", doors: [{ c1: 42, r1: 61, c2: 48, r2: 61 }] });
  fillRect(g, 39, 65, 70, 70, "Q"); // Real Basketball Court inside C112!

  // --- Lowered 1/F Link-Bridge (rows 44..47, beside C110 below 2/F stairs) -> DIRECTLY into IVE LW113 ---
  stampRoom(g, 80, 4, 109, 73, ":", [{ c1: 80, r1: 44, c2: 80, r2: 47 }]);
  fillRect(g, 74, 44, 80, 47, "K");
  addRoom(g, rooms, { c1: 81, r1: 4, c2: 94, r2: 31, tower: "L", code: "LW110", title: "Foundation 基礎設計", style: "studio", gcpIcon: "scheduler", studyZone: true, doors: [{ c1: 94, r1: 17, c2: 94, r2: 21 }] });
  addRoom(g, rooms, { c1: 97, r1: 4, c2: 108, r2: 16, tower: "L", code: "LW111", title: "Design Studio", style: "studio", gcpIcon: "storage", doors: [{ c1: 97, r1: 8, c2: 97, r2: 10 }] });
  addRoom(g, rooms, { c1: 97, r1: 16, c2: 108, r2: 34, tower: "L", code: "LW112", title: "Design Studio", style: "studio", gcpIcon: "vpc", doors: [{ c1: 97, r1: 23, c2: 97, r2: 26 }] });
  addRoom(g, rooms, {
    c1: 81, r1: 43, c2: 108, r2: 73, tower: "L", code: "LW113", title: "Career Dev 發展中心", style: "office", gcpIcon: "scheduler", studyZone: true,
    doors: [{ c1: 81, r1: 44, c2: 81, r2: 47 }, { c1: 94, r1: 43, c2: 99, r2: 43 }],
  });

  // Structural 3D-aligned lift-core backing wall for Shaft C (Shaft A backs onto A111 east col 15; Shaft B onto B114/113 row 17; Shaft D onto D112 east col 29; Shaft LW onto LW112 row 34!)
  fillRect(g, 59, 45, 60, 45, "="); // Shaft C north backing wall

  const gates = [
    // 5 Single Directional Lifts (2x2 each) — 3D-aligned on 112x78 unified grid:
    { col: 16, row: 21, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "east", targetScene: "floor_2f", targetCol: 13, targetRow: 21, label: SHAFT_LIFT_LABELS.A },
    { col: 58, row: 18, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "floor_2f", targetCol: 62, targetRow: 21, label: SHAFT_LIFT_LABELS.B },
    // Real 1/F <-> 2/F staircase just NE of C110 leading up to 2/F connected north deck
    { col: 67, row: 41, w: 3, h: 2, gateType: "stairs", targetScene: "floor_2f", targetCol: 57, targetRow: 44, label: "▲ STAIRS · 2/F 北平台" },
    { col: 59, row: 46, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "f2_c", targetCol: 39, targetRow: 11, label: SHAFT_LIFT_LABELS.C },
    { col: 30, row: 48, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "f2_d", targetCol: 50, targetRow: 25, label: SHAFT_LIFT_LABELS.D },
    // Vertical N-S Escalator Bridge: Stage 1 (West, G/F <-> 1/F) & Stage 2 (East, 1/F <-> 7/F)
    { col: 11, row: 35, w: 3, h: 2, gateType: "escalator", targetScene: "cloudstarter", targetCol: 17, targetRow: 37, label: "↙ 天梯(1段) · G/F 地下" },
    { col: 19, row: 33, w: 3, h: 2, gateType: "escalator", targetScene: "forest", targetCol: 37, targetRow: 37, label: "↗ 天梯(2段) · 7/F 平台" },
    { col: 100, row: 35, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "floor_2f", targetCol: 99, targetRow: 42, label: SHAFT_LIFT_LABELS.LW },
    // Far-East IVE Lift Lobby Stairwell (UP 2/F, DOWN M/F — flush against East wall col 109!)
    { col: 107, row: 36, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "floor_2f", targetCol: 106, targetRow: 42, label: "▲ STAIRS · 2/F 李惠利" },
    { col: 107, row: 39, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "floor_mf_ive", targetCol: 45, targetRow: 26, label: "▼ STAIRS · M/F 李惠利閣樓" },
  ];

  return {
    id: "route1", cols: UNIFIED_COLS, rows: UNIFIED_ROWS,
    building: "BOTH", iveSplitCol: 77,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "1/F Podium · 一樓平台", floorCode: "1/F",
    badgeName: "Podium Badge 平台徽章", accent: "#22c55e", courtType: "basketball",
    buildingHeaders: [
      { col: 4, wCols: 70, text: "HKDI 1/F SPLIT-LEVEL PODIUM · 一樓高低台平台 (AB北翼較低 · CD南翼較高)" },
      { col: 80, wCols: 30, text: "IVE (LWL) · 1/F (LW110–113)" },
    ],
    bridgeLabels: [
      { col: 16.5, row: 40, text: "1/F ESCALATOR BRIDGE\n高低台天梯橋 (AB較低 ↗ CD較高)" },
      { col: 42, row: 33, text: "AB 北翼平台較低\n(LOWER DECK · 通D114泳池)" },
      { col: 54, row: 42.5, text: "CD 南翼平台較高\n(UPPER DECK · 接DM11/天橋)" },
      { col: 6, row: 55.5, text: "← TO SHOPPING MALL\n往都會駅商場 / 港鐵站" },
      { col: 77, row: 45.5, text: "1/F LINK BRIDGE\n往 LW113" },
    ],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 17, row: 36 },
    iveSpawn: { col: 100, row: 38 },
    cloudStop: { id: "stop-route1", name: "1/F Podium Stop 一樓平台補給站", col: 41, row: 45 },
    gcpLandmarks: [
      { id: "lm-sao", col: 32, row: 30, svc: "compute", label: "A112 Apple Shop · 蘋果中心", note: "A/B North Lower Deck (北翼平台較低): A111 SAO, A111c Student Union & A112 Apple Shop." },
      { id: "lm-pool", col: 21, row: 63, svc: "pubsub", label: "D114 Swimming Pool · 游泳池", note: "D114 Swimming Pool (connected from lower A/B side), D112 QA Lab & D113 Accessories Studio." },
      { id: "lm-bball", col: 45, row: 63, svc: "run", label: "C112 Basketball Court · 籃球場", note: "C/D South Upper Deck (南翼平台較高): C112 Basketball Court, C111 Metal Workshop, DM11 lift & 1/F IVE Bridge." },
      { id: "lm-lw113", col: 90, row: 46, svc: "scheduler", label: "1/F LINK BRIDGE · 往 LW113", note: "1/F Link-Bridge from C/D upper podium enters directly into LW113 Career Development Centre, connecting north to IVE 1/F Lifts & LW110–112." },
    ],
    npc: {
      name: "RANGER MEI", sprite: "./assets/overworld/characters/scout.png", col: 43, row: 45,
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
    downScene: "route1", downLabel: "▼ LIFT C · 1/F 一樓", downCol: 59, downRow: 48,
    upGate: { col: 28, row: 9, w: 3, h: 2 },
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-c213", col: 37, row: 13, svc: "artifactregistry", label: "2C Wood Workshop · C213", note: "Standalone 2/F Tower C pillar: C213 Wood Workshop (separate from the 2A·2B↔LW2 north deck)." },
    npc: { name: "WOODMASTER", sprite: "./assets/overworld/characters/rival.png", col: 40, row: 11, dialogue: "跟足 2/F 平面圖：C座二樓 (2C) 係獨立四方柱 C213 木工工場！北面嘅 2A 同 2B 先係連住二樓天橋去李惠利 LW2！" },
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
    downScene: "route1", downLabel: "▼ LIFT D · 1/F 一樓", downCol: 32, downRow: 48,
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-2d-1", col: 48, row: 24, svc: "secretmanager", label: "2D Knitwear · D215", note: "2/F Tower D consists of one large Knitwear Workshop (D215)." },
    npc: { name: "KNIT TUTOR", sprite: "./assets/overworld/characters/leader.png", col: 49, row: 30, dialogue: "D座二樓 (2D) 全層係一間大型針織工場 D215！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 45, r2: 37, tower: "D", code: "D215", title: "Knitwear Workshop 針織工場", style: "workshop", gcpIcon: "secretmanager", studyZone: true, doors: [{ c1: 33, r1: 18, c2: 37, r2: 18 }, { c1: 45, r1: 25, c2: 45, r2: 28 }] });
    },
  });
}

function build2ABLW2() {
  const g = createVoidGrid("#", UNIFIED_COLS, UNIFIED_ROWS);
  const rooms = [];

  // Connected HKDI 2/F North Podium Deck with open North Rooftop Promenade (rows 4..6 wrapping above A216..B217!)
  stampRoom(g, 4, 3, 65, 39, ":", [
    { c1: 65, r1: 28, c2: 65, r2: 32 },
    { c1: 54, r1: 39, c2: 60, r2: 39 },
  ]);
  // SE Staircase Spur Corridor down to 1/F C110 (aligned east of C213)
  stampRoom(g, 53, 39, 61, 52, ":", [{ c1: 54, r1: 39, c2: 60, r2: 39 }]);

  // --- Block A Twin Tower Core (NW, cols 14..35, rows 11..29 — 21x18 exact match to Block B!) ---
  // West WC + Lift A core strip (cols 14..16) + compact 2x2 room cluster (A216/A217 top, A220/A219 bottom)
  stampCore(g, 14, 11, 16, 19);
  stampCore(g, 14, 22, 16, 29);
  addRoom(g, rooms, { c1: 16, r1: 11, c2: 24, r2: 21, tower: "A", code: "A216", title: "Surround Sound 環迴立體聲", style: "lab", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 19, r1: 11, c2: 21, r2: 11 }] });
  addRoom(g, rooms, { c1: 24, r1: 11, c2: 35, r2: 21, tower: "A", code: "A217", title: "Multi-track 錄音", style: "lab", gcpIcon: "compute", studyZone: true, doors: [{ c1: 28, r1: 11, c2: 31, r2: 11 }] });
  addRoom(g, rooms, { c1: 16, r1: 21, c2: 27, r2: 29, tower: "A", code: "A220", title: "Music Practice 1 音樂練習室", style: "studio", gcpIcon: "run", studyZone: true, doors: [{ c1: 20, r1: 29, c2: 23, r2: 29 }] });
  addRoom(g, rooms, { c1: 27, r1: 21, c2: 35, r2: 29, tower: "A", code: "A219", title: "Audio Equip", style: "studio", gcpIcon: "storage", doors: [{ c1: 30, r1: 29, c2: 32, r2: 29 }] });

  // --- Block B Twin Tower Core (NE, cols 40..61, rows 11..29 — 21x18 exact match to Block A!) ---
  // Side-by-side B218 + B217 studios + East WC + Lift B core strip (cols 59..61)
  addRoom(g, rooms, { c1: 40, r1: 11, c2: 49, r2: 29, tower: "B", code: "B218", title: "Multimedia Screening 放映室", style: "auditorium", gcpIcon: "run", studyZone: true, doors: [{ c1: 43, r1: 11, c2: 46, r2: 11 }, { c1: 43, r1: 29, c2: 46, r2: 29 }] });
  addRoom(g, rooms, { c1: 49, r1: 11, c2: 59, r2: 29, tower: "B", code: "B217", title: "Digital VFX 數碼特效", style: "lab", gcpIcon: "vpc", studyZone: true, doors: [{ c1: 53, r1: 11, c2: 56, r2: 11 }, { c1: 53, r1: 29, c2: 56, r2: 29 }] });
  stampCore(g, 59, 11, 61, 19);
  stampCore(g, 59, 22, 61, 29);

  // --- 2/F Link-Bridge (cols 65..74, rows 28..32) + IVE (LWL) 2/F (LW214–LW221, cols 74..109) ---
  fillRect(g, 65, 28, 74, 32, "K");
  stampRoom(g, 74, 5, 109, 72, ":", [{ c1: 74, r1: 28, c2: 74, r2: 32 }]);

  addRoom(g, rooms, { c1: 75, r1: 5, c2: 90, r2: 15, tower: "L", code: "LW216", title: "Ceramic 陶藝", style: "workshop", gcpIcon: "scheduler", doors: [{ c1: 90, r1: 10, c2: 90, r2: 12 }] });
  addRoom(g, rooms, { c1: 75, r1: 15, c2: 90, r2: 22, tower: "L", code: "LW215", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 90, r1: 18, c2: 90, r2: 19 }] });
  addRoom(g, rooms, { c1: 75, r1: 22, c2: 90, r2: 29, tower: "L", code: "LW214", title: "Optical Shop 光學", style: "lab", gcpIcon: "storage", studyZone: true, doors: [{ c1: 90, r1: 25, c2: 90, r2: 26 }] });
  addRoom(g, rooms, { c1: 75, r1: 49, c2: 90, r2: 72, tower: "L", code: "LW221", title: "Activity Rm 活動室", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 90, r1: 57, c2: 90, r2: 61 }] });

  addRoom(g, rooms, { c1: 95, r1: 5, c2: 108, r2: 13, tower: "L", code: "LW216a", title: "Kiln Rm 窯房", style: "workshop", gcpIcon: "scheduler", doors: [{ c1: 95, r1: 9, c2: 95, r2: 11 }] });
  addRoom(g, rooms, { c1: 95, r1: 13, c2: 108, r2: 19, tower: "L", code: "LW217", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 95, r1: 15, c2: 95, r2: 17 }] });
  addRoom(g, rooms, { c1: 95, r1: 19, c2: 108, r2: 25, tower: "L", code: "LW218", title: "Classroom", style: "studio", gcpIcon: "vpc", doors: [{ c1: 95, r1: 21, c2: 95, r2: 23 }] });
  addRoom(g, rooms, { c1: 95, r1: 25, c2: 108, r2: 32, tower: "L", code: "LW219", title: "Classroom", style: "studio", gcpIcon: "iam", doors: [{ c1: 95, r1: 28, c2: 95, r2: 30 }] });
  addRoom(g, rooms, { c1: 95, r1: 32, c2: 108, r2: 39, tower: "L", code: "LW220", title: "Classroom", style: "studio", gcpIcon: "iam", doors: [{ c1: 95, r1: 35, c2: 95, r2: 37 }] });

  const gates = [
    // 3 Single Directional Lifts (2x2 each) — 3D-aligned on 112x78 unified grid (2C & 2D are standalone):
    { col: 14, row: 20, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "west", targetScene: "f3_a", targetCol: 25, targetRow: 24, label: SHAFT_LIFT_LABELS.A },
    { col: 60, row: 20, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "east", targetScene: "f3_b", targetCol: 50, targetRow: 28, label: SHAFT_LIFT_LABELS.B },
    // Real SE staircase down to 1/F C110 (aligned with source ↓ 1/F stairs east of C213)
    { col: 56, row: 46, w: 3, h: 2, gateType: "stairs", indoorStair: true, targetScene: "route1", targetCol: 65, targetRow: 42, label: "▼ STAIRS · 1/F C110" },
    { col: 99, row: 40, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "harbor", targetCol: 41, targetRow: 31, label: SHAFT_LIFT_LABELS.LW },
    // Far-East IVE Lift Lobby Stairwell (UP LW3, DOWN 1/F)
    { col: 107, row: 41, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "harbor", targetCol: 45, targetRow: 31, label: "▲ STAIRS · LW3 三樓" },
    { col: 107, row: 44, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "route1", targetCol: 105, targetRow: 38, label: "▼ STAIRS · 1/F 李惠利" },
  ];

  return {
    id: "floor_2f", cols: UNIFIED_COLS, rows: UNIFIED_ROWS,
    apiScene: "route1", building: "BOTH", iveSplitCol: 71,
    hkdiShafts: ["A", "B"], iveShafts: ["LW"], pillarShaft: "AB+LW",
    name: "2/F 2A·2B ↔ LW2 · 二樓北平台及李惠利", floorCode: "2A↔2B↔LW2",
    badgeName: "Studio Badge 設計徽章", accent: "#10b981", courtType: null,
    buildingHeaders: [
      { col: 4, wCols: 62, text: "HKDI 2/F NORTH DECK · 2A (A216–220) + 2B (B217–218) + ↓1/F 樓梯" },
      { col: 74, wCols: 36, text: "IVE (LWL) · LW2 (LW214–LW221)" },
    ],
    bridgeLabels: [{ col: 69.5, row: 30, text: "2/F LINK BRIDGE\n2A·2B ↔ 李惠利天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 50, row: 32 },
    iveSpawn: { col: 99, row: 43 },
    cloudStop: { id: "stop-2f", name: "2/F Bridge Stop 二樓天橋補給站", col: 69, row: 30 },
    gcpLandmarks: [
      { id: "lm-2a-1", col: 25, row: 33, svc: "pubsub", label: "2A Audio · A216–A220", note: "2/F Tower A connected deck: A216 Surround Sound, A217 Recording, A219 Audio Equip, A220 Music Practice." },
      { id: "lm-2b-1", col: 50, row: 33, svc: "vpc", label: "2B VFX · B217 & B218", note: "2/F Tower B connected deck: B218 Multimedia Screening & B217 Digital VFX + SE Stairs down to 1/F C110." },
      { id: "lm-lw216", col: 92, row: 31, svc: "scheduler", label: "LW214–221 · 光學 / 陶藝 / 教室", note: "IVE LWL 2/F across the 2/F Link-Bridge: LW214 Optical Shop, LW216 Ceramic, LW216a Kiln, LW215–221." },
    ],
    npc: {
      name: "CERAMIC TUTOR", sprite: "./assets/overworld/characters/rival.png", col: 92, row: 36,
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
    downScene: "floor_2f", downLabel: "▼ LIFT A · 2A↔2B↔LW2", downCol: 13, downRow: 21,
    upGate: { col: 23, row: 9, w: 3, h: 2 },
    downGate: { col: 23, row: 41, w: 3, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-3a-1", col: 26, row: 23, svc: "compute", label: "3A Audio & Media · A321–329", note: "All 8 real 3/F Tower A studios: A321, A323, A324, A325, A326, A327, A328, A329." },
    npc: { name: "AUDIO MENTOR", sprite: "./assets/overworld/characters/scout.png", col: 25, row: 30, dialogue: "A座三樓 (3A) 完整劃出全部 8 間音訊及互動媒體房：A321、A323、A324、A325、A326、A327、A328、A329！" },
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
    downScene: "floor_2f", downLabel: "▼ LIFT B · 2B↔2A↔LW2", downCol: 62, downRow: 21,
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-3b-1", col: 48, row: 24, svc: "vpc", label: "3B Labs · B319 & B320", note: "3/F Tower B: Multimedia Web Lab (B320) & Digital Entertainment Studio (B319)." },
    npc: { name: "WEB ARCHITECT", sprite: "./assets/overworld/characters/hiker.png", col: 49, row: 30, dialogue: "B座三樓 (3B) 跟足平面圖得兩間室：B320 多媒體網頁室同 B319 數碼娛樂室！" },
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
    npc: { name: "MAKER CHEN", sprite: "./assets/overworld/characters/rival.png", col: 40, row: 11, dialogue: "C座三樓 (3C) 上下兩間房：上面 C316 快速原型工場、下面 C317 塑膠工場！" },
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
    npc: { name: "STYLIST LIN", sprite: "./assets/overworld/characters/leader.png", col: 49, row: 30, dialogue: "D座三樓 (3D) 左右兩間房：左邊 D318 時裝科技 1、右邊 D317 紙樣工場！" },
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
    upScene: "lw4", upLabel: "▲ IVE LIFT · LW4 四樓", stairsUpCol: 45, stairsUpRow: 34,
    downScene: "floor_2f", downLabel: "▼ IVE LIFT · LW2 二樓", downCol: 99, downRow: 42, stairsDownCol: 106, stairsDownRow: 42,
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
    npc: { name: "ENGINEER KAI", sprite: "./assets/overworld/characters/hiker.png", dialogue: "李惠利三樓 (LW3) 齊晒全部 11 間房！右邊 LW332 係 HKIIT 雲端創新應用中心（Cloud Innovation Centre，世界技能大賽香港代表選拔賽雲端運算訓練場地），行入去就可以開啟 360° 實景參觀！" },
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
    npc: { name: "LAB TUTOR A", sprite: "./assets/overworld/characters/scout.png", col: 25, row: 30, dialogue: "A座四樓 (4A) 中間係 A430 數碼音訊，右邊由上到下係 A431、A432 定格動畫、A433 電腦室！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 38, 11, 40, 40, ":");
      fillRect(g, 28, 37, 40, 40, ":");
      addRoom(g, rooms, { c1: 28, r1: 11, c2: 38, r2: 36, tower: "A", code: "A430", title: "Digital Audio 數碼音訊", style: "lab", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 38, r1: 22, c2: 38, r2: 25 }] });
      addRoom(g, rooms, { c1: 41, r1: 11, c2: 52, r2: 21, tower: "A", code: "A431", title: "Digital Music 數碼音樂", style: "lab", gcpIcon: "run", studyZone: true, doors: [{ c1: 41, r1: 14, c2: 41, r2: 16 }] });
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
    npc: { name: "AD DIRECTOR", sprite: "./assets/overworld/characters/hiker.png", col: 49, row: 30, dialogue: "B座四樓 (4B) 全層係 B421 多媒體廣告室！" },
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
    npc: { name: "WORKSHOP TECH", sprite: "./assets/overworld/characters/rival.png", col: 40, row: 11, dialogue: "C座四樓 (4C) 全層係 C418 噴漆工場！" },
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
    npc: { name: "DESIGN MENTOR", sprite: "./assets/overworld/characters/leader.png", col: 49, row: 30, dialogue: "D座四樓 (4D) 左邊 D420 時裝科技 2、右邊 D419 時裝專題室！" },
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
    upScene: "lw5", upLabel: "▲ IVE LIFT · LW5 五樓", stairsUpCol: 45, stairsUpRow: 33,
    downScene: "harbor", downLabel: "▼ IVE LIFT · LW3 三樓", stairsDownCol: 45, stairsDownRow: 31,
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
    npc: { name: "BA LECTURER", sprite: "./assets/overworld/characters/prof.png", dialogue: "李惠利四樓 (LW4) 全部 8 間房：LW435–437 模擬辦公及應用力學、LW438–440 市場創意、LW441–442 工商管理系！" },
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
    npc: { name: "STUDIO TUTOR A", sprite: "./assets/overworld/characters/scout.png", col: 25, row: 30, dialogue: "跟足你張 5/F 放大圖：A座五樓 (5A) 就係中間 A535 同右邊大間 A536 兩間房！" },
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
    npc: { name: "MEDIA TUTOR B", sprite: "./assets/overworld/characters/hiker.png", col: 49, row: 30, dialogue: "跟足 5/F 平面圖：B座五樓 (5B) 係 B523, 525 一間大工作室加右邊升降機大堂！" },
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
    npc: { name: "PRODUCT TUTOR", sprite: "./assets/overworld/characters/rival.png", col: 40, row: 11, dialogue: "跟足 5/F 平面圖：C座五樓 (5C) 上面 C520、下面 C522 兩間房！" },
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
    npc: { name: "FASHION TUTOR", sprite: "./assets/overworld/characters/leader.png", col: 49, row: 30, dialogue: "跟足 5/F 平面圖：D座五樓 (5D) 左邊 D523、右邊 D521 兩間相連大房！" },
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
    upScene: "lw6", upLabel: "▲ IVE LIFT · LW6 六樓", stairsUpCol: 45, stairsUpRow: 35,
    downScene: "lw4", downLabel: "▼ IVE LIFT · LW4 四樓", stairsDownCol: 45, stairsDownRow: 34,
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
    npc: { name: "CAE ENGINEER", sprite: "./assets/overworld/characters/hiker.png", dialogue: "跟足 5/F 平面圖：左邊 LW545/544/543 機械工場同 LW553 語文中心，右邊 LW547–551 五間課室同 LW552 印刷室！" },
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
    upScene: "forest", upLabel: "▲ LIFT A · 7/F 七樓平台", upCol: 20, upRow: 21,
    downScene: "f5_a", downLabel: "▼ LIFT A · 5A (五樓)",
    upGate: { col: 23, row: 11, w: 3, h: 2 },
    downGate: { col: 23, row: 39, w: 3, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-6a-1", col: 26, row: 23, svc: "pubsub", label: "6A Studios · A638–A641", note: "6/F Tower A: A638 (center) + A639, A640, A641 stacked on the right." },
    npc: { name: "TUTOR A6", sprite: "./assets/overworld/characters/scout.png", col: 25, row: 30, dialogue: "A座六樓 (6A) 中間 A638，右邊由上到下 A639、A640、A641！再上一層就係 7/F 空中平台！" },
    buildRooms: (g, rooms) => {
      fillRect(g, 38, 11, 40, 40, ":");
      fillRect(g, 28, 37, 40, 40, ":");
      addRoom(g, rooms, { c1: 28, r1: 11, c2: 38, r2: 36, tower: "A", code: "A638", title: "Studio A638 設計室", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 38, r1: 22, c2: 38, r2: 25 }] });
      addRoom(g, rooms, { c1: 41, r1: 11, c2: 52, r2: 21, tower: "A", code: "A639", title: "Studio A639", style: "studio", gcpIcon: "compute", studyZone: true, doors: [{ c1: 41, r1: 14, c2: 41, r2: 16 }] });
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
    upScene: "forest", upLabel: "▲ LIFT B · 7/F 七樓平台", upCol: 60, upRow: 22,
    downScene: "f5_b", downLabel: "▼ LIFT B · 5B (五樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-6b-1", col: 48, row: 24, svc: "vpc", label: "6B Studios · B627 & B626", note: "6/F Tower B: B627 (left) & B626 (top-right)." },
    npc: { name: "TUTOR B6", sprite: "./assets/overworld/characters/hiker.png", col: 49, row: 30, dialogue: "B座六樓 (6B) 兩間房 B627 同 B626！上一層就係 7/F 空中平台。" },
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
    upScene: "forest", upLabel: "▲ LIFT C · 7/F 七樓平台", upCol: 57, upRow: 48,
    downScene: "f5_c", downLabel: "▼ LIFT C · 5C (五樓)",
    upGate: { col: 28, row: 9, w: 3, h: 2 },
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-6c-1", col: 37, row: 13, svc: "bigquery", label: "6C Studio · C623", note: "6/F Tower C consists of one full Design Studio (C623)." },
    npc: { name: "TUTOR C6", sprite: "./assets/overworld/characters/rival.png", col: 40, row: 11, dialogue: "C座六樓 (6C) 全層係 C623 設計室！上一層就係 7/F 空中平台。" },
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
    upScene: "forest", upLabel: "▲ LIFT D · 7/F 七樓平台", upCol: 33, upRow: 51,
    downScene: "f5_d", downLabel: "▼ LIFT D · 5D (五樓)",
    upGate: { col: 50, row: 15, w: 3, h: 2 },
    downGate: { col: 50, row: 36, w: 3, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-6d-1", col: 48, row: 24, svc: "gke", label: "6D Studio · D624–625", note: "6/F Tower D: D624–625 wide Fashion Studio." },
    npc: { name: "TUTOR D6", sprite: "./assets/overworld/characters/leader.png", col: 49, row: 30, dialogue: "D座六樓 (6D) 全層係 D624–625 大型工作室！上一層就係 7/F D724 圖書館。" },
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
    upScene: "lw6m", upLabel: "▲ IVE LIFT · LW6M 六樓閣樓", stairsUpCol: 45, stairsUpRow: 36,
    downScene: "lw5", downLabel: "▼ IVE LIFT · LW5 五樓", stairsDownCol: 45, stairsDownRow: 33,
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
    npc: { name: "OPTICS EXPERT", sprite: "./assets/overworld/characters/hiker.png", dialogue: "李惠利六樓 (LW6) 齊晒全部 11 間光學實驗室同教室（LW654–664）！上一層係 LW6M 鐘錶閣樓。" },
  });
}

function buildLW6M() {
  return buildIveWingScene({
    id: "lw6m", apiScene: "forest", floorLabel: "LW6M",
    name: "6M/F IVE LWL · 李惠利六樓閣樓", accent: "#14b8a6",
    headerText: "IVE (LWL) · 6M/F (LW6M65–66 鐘錶 · LW6M67–73 教室 · LW6M74–75 EMT)",
    upScene: "forest", upLabel: "▲ IVE LIFT · 7/F 七樓平台", upCol: 99, upRow: 37, stairsUpCol: 105, stairsUpRow: 38,
    downScene: "lw6", downLabel: "▼ IVE LIFT · LW6 六樓", stairsDownCol: 45, stairsDownRow: 35,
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
    npc: { name: "WATCHMASTER", sprite: "./assets/overworld/characters/rival.png", dialogue: "李惠利 6M/F 齊晒全部 10 間鐘錶工場同 EMT 課室（LW6M65–75）！上一層就係 7/F 珠寶翼！" },
  });
}

// ===========================================================================
// 7/F Floating Tabletop · 七樓空中平台
// EXACT Match to Zoomed Floorplan media_1798612617859_5a8f8bad.jpg (Top)!
// All 27 individual real rooms: A701–A707, B708–B712, C714–C719, D721–D724, LW776–LW782!
// ===========================================================================
function buildCampus7F() {
  const g = createVoidGrid("#", UNIFIED_COLS, UNIFIED_ROWS);
  const rooms = [];

  // HKDI 7/F Floating Tabletop Slab (cols 3..74, rows 3..74)
  stampRoom(g, 3, 3, 74, 74, ":", [{ c1: 74, r1: 31, c2: 74, r2: 35 }]);

  // --- Continuous L-Shaped LRC Library West Reading Gallery Arm (D724w, far-west perimeter cols 3..7, rows 4..64) ---
  // Merged seamlessly into D723/D724s/D724 as ONE single open wood-floor L-shaped library (zero interior partition walls, ONLY ONE exterior entrance at D724 north!)
  addRoom(g, rooms, {
    c1: 3, r1: 4, c2: 7, r2: 64, tower: "D", code: "D724w", title: "LRC West Gallery 西翼閱讀廊",
    style: "library", gcpIcon: "bigquery", openSides: ["south"],
    doors: [{ c1: 4, r1: 64, c2: 6, r2: 64 }],
  });

  // --- Top Perimeter Row: A702, A701, B708 (clean north walkway rows 11..12) ---
  addRoom(g, rooms, { c1: 7, r1: 4, c2: 17, r2: 10, tower: "A", code: "A702", title: "Studio", style: "studio", gcpIcon: "firestore", doors: [{ c1: 10, r1: 10, c2: 12, r2: 10 }] });
  addRoom(g, rooms, { c1: 17, r1: 4, c2: 38, r2: 10, tower: "A", code: "A701", title: "Design Studio 設計室", style: "studio", gcpIcon: "firestore", doors: [{ c1: 25, r1: 10, c2: 29, r2: 10 }] });
  addRoom(g, rooms, { c1: 38, r1: 4, c2: 73, r2: 10, tower: "B", code: "B708", title: "Design Studio 北翼設計室", style: "studio", gcpIcon: "iam", doors: [{ c1: 52, r1: 10, c2: 57, r2: 10 }] });

  // --- West Studio Column East of LRC West Gallery: A703, A704, A705, A706 (west walkway cols 13..14) ---
  addRoom(g, rooms, { c1: 7, r1: 13, c2: 12, r2: 20, tower: "A", code: "A703", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 12, r1: 16, c2: 12, r2: 17 }] });
  addRoom(g, rooms, { c1: 7, r1: 20, c2: 12, r2: 27, tower: "A", code: "A704", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 12, r1: 23, c2: 12, r2: 24 }] });
  addRoom(g, rooms, { c1: 7, r1: 27, c2: 12, r2: 34, tower: "A", code: "A705", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 12, r1: 30, c2: 12, r2: 31 }] });
  addRoom(g, rooms, { c1: 7, r1: 34, c2: 12, r2: 41, tower: "A", code: "A706", title: "", style: "studio", gcpIcon: "firestore", doors: [{ c1: 12, r1: 37, c2: 12, r2: 38 }] });

  // --- Tower A Core (NW): North/South lightwells + enclosed West WC/Lift Core + A707 ---
  fillRect(g, 15, 13, 35, 14, "#");   // North Tower A lightwell void
  stampCore(g, 15, 15, 17, 29);       // Enclosed Tower A WC + Lift structural core (backs LIFT A east!)
  addRoom(g, rooms, { c1: 22, r1: 15, c2: 35, r2: 28, tower: "A", code: "A707", title: "Central Studio", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 22, r1: 21, c2: 22, r2: 23 }, { c1: 27, r1: 28, c2: 30, r2: 28 }] });

  // --- Tower B Core (NE): B709–B711 + enclosed Tower B WC/Lift Core + flanking lightwells + B712 ---
  addRoom(g, rooms, { c1: 38, r1: 13, c2: 47, r2: 19, tower: "B", code: "B709", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 38, r1: 15, c2: 38, r2: 17 }] });
  addRoom(g, rooms, { c1: 38, r1: 19, c2: 47, r2: 25, tower: "B", code: "B710", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 38, r1: 21, c2: 38, r2: 23 }] });
  addRoom(g, rooms, { c1: 38, r1: 25, c2: 47, r2: 31, tower: "B", code: "B711", title: "", style: "studio", gcpIcon: "iam", doors: [{ c1: 38, r1: 27, c2: 38, r2: 29 }] });
  fillRect(g, 48, 13, 50, 21, "#");   // West Tower B lightwell void
  stampCore(g, 51, 13, 59, 21);       // Enclosed Tower B WC core block
  stampCore(g, 59, 13, 68, 19);       // Enclosed Tower B Lift shaft core (backs LIFT B south!)
  fillRect(g, 69, 13, 71, 21, "#");   // East Tower B lightwell void (east walkway cols 72..73)
  addRoom(g, rooms, { c1: 51, r1: 25, c2: 67, r2: 31, tower: "B", code: "B712", title: "Studio B712", style: "studio", gcpIcon: "vpc", doors: [{ c1: 58, r1: 31, c2: 61, r2: 31 }] });

  // --- Central Atrium & Sky Escalator Lightwell Voids (#) ---
  fillRect(g, 15, 32, 27, 40, "#");   // West central atrium void below Tower A
  fillRect(g, 30, 32, 34, 38, "#");   // Center-north lightwell flanking Sky Escalator
  fillRect(g, 15, 44, 34, 47, "#");   // Horizontal lightwell directly above Tower D (D721/Lift Core)

  // --- Tower D Core (SW): D721, D722 + enclosed East WC/Lift Core + ONE Seamless Open L-Shaped LRC Library (D724w + D723 + D724s + D724)! ---
  addRoom(g, rooms, { c1: 12, r1: 48, c2: 24, r2: 56, tower: "D", code: "D721", title: "Study Rm", style: "library", gcpIcon: "bigquery", doors: [{ c1: 12, r1: 52, c2: 12, r2: 53 }] });
  addRoom(g, rooms, { c1: 12, r1: 56, c2: 24, r2: 64, tower: "D", code: "D722", title: "Study Rm", style: "library", gcpIcon: "bigquery", doors: [{ c1: 12, r1: 58, c2: 12, r2: 60 }] });
  stampCore(g, 24, 48, 30, 58);       // Enclosed Tower D WC + Lift structural core (backs LIFT D east!)
  addRoom(g, rooms, {
    c1: 3, r1: 64, c2: 26, r2: 74, tower: "D", code: "D723", title: "LRC Reading",
    style: "library", gcpIcon: "bigquery", openSides: ["east"],
    doors: [{ c1: 4, r1: 64, c2: 6, r2: 64 }, { c1: 26, r1: 65, c2: 26, r2: 73 }],
  });
  addRoom(g, rooms, {
    c1: 26, r1: 64, c2: 36, r2: 74, tower: "D", code: "D724s", title: "LRC South Wing 南翼閱讀區",
    style: "library", gcpIcon: "bigquery", openSides: ["west", "east"],
    doors: [{ c1: 26, r1: 65, c2: 26, r2: 73 }, { c1: 36, r1: 65, c2: 36, r2: 73 }],
  });
  addRoom(g, rooms, {
    c1: 36, r1: 50, c2: 50, r2: 74, tower: "D", code: "D724", title: "LRC 學習資源中心 (Library)",
    style: "library", gcpIcon: "bigquery", studyZone: true, openSides: ["west"],
    doors: [{ c1: 41, r1: 50, c2: 45, r2: 50 }, { c1: 36, r1: 65, c2: 36, r2: 73 }],
  });
  // Ensure 100% seamless open wood floor across all 3 internal LRC joins (ZERO interior partition walls!)
  fillRect(g, 4, 64, 6, 64, "D");
  fillRect(g, 26, 65, 26, 73, "D");
  fillRect(g, 36, 65, 36, 73, "D");

  // --- Tower C Core (SE): Vertical lightwell + enclosed North WC/Lift Core + middle-east C715/C717/C719 + East Wing C714a/C714 ---
  fillRect(g, 51, 46, 52, 62, "#");   // Vertical lightwell separating D724 & Tower C
  stampCore(g, 54, 41, 63, 45);       // Enclosed Tower C WC + Lift structural core (backs LIFT C south!)
  addRoom(g, rooms, { c1: 54, r1: 49, c2: 63, r2: 54, tower: "C", code: "C715", title: "Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 54, r1: 51, c2: 54, r2: 52 }] });
  addRoom(g, rooms, { c1: 54, r1: 54, c2: 63, r2: 59, tower: "C", code: "C717", title: "Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 54, r1: 56, c2: 54, r2: 57 }] });
  addRoom(g, rooms, { c1: 54, r1: 59, c2: 63, r2: 64, tower: "C", code: "C719", title: "Studio", style: "studio", gcpIcon: "firestore", studyZone: true, doors: [{ c1: 54, r1: 61, c2: 54, r2: 62 }] });
  addRoom(g, rooms, { c1: 66, r1: 38, c2: 73, r2: 65, tower: "C", code: "C714a", title: "East Wing Studio 東翼設計室", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 66, r1: 49, c2: 66, r2: 53 }] });
  addRoom(g, rooms, { c1: 55, r1: 65, c2: 73, r2: 73, tower: "C", code: "C714", title: "Corner Studio", style: "studio", gcpIcon: "pubsub", doors: [{ c1: 55, r1: 68, c2: 55, r2: 70 }, { c1: 64, r1: 65, c2: 65, r2: 65 }] });

  // --- 7/F Link-Bridge + IVE (LWL) 7/F Jewellery Wing: LW776–LW782a ---
  stampRoom(g, 79, 5, 108, 68, ":", [{ c1: 79, r1: 31, c2: 79, r2: 35 }]);
  fillRect(g, 74, 31, 79, 35, "K");
  addRoom(g, rooms, { c1: 80, r1: 6, c2: 93, r2: 23, tower: "L", code: "LW777", title: "Jewellery 珠寶", style: "workshop", gcpIcon: "firestore", studyZone: true, doors: [{ c1: 93, r1: 13, c2: 93, r2: 16 }] });
  addRoom(g, rooms, { c1: 80, r1: 23, c2: 93, r2: 30, tower: "L", code: "LW776", title: "Jewellery RP", style: "workshop", gcpIcon: "firestore", doors: [{ c1: 93, r1: 26, c2: 93, r2: 27 }] });
  addRoom(g, rooms, { c1: 80, r1: 45, c2: 93, r2: 55, tower: "L", code: "LW782", title: "Pro-Act 珠寶中心", style: "office", gcpIcon: "iam", doors: [{ c1: 93, r1: 49, c2: 93, r2: 51 }] });
  addRoom(g, rooms, { c1: 80, r1: 55, c2: 93, r2: 68, tower: "L", code: "LW782a", title: "Centre Manager 珠寶中心經理", style: "office", gcpIcon: "iam", doors: [{ c1: 93, r1: 59, c2: 93, r2: 61 }] });
  addRoom(g, rooms, { c1: 97, r1: 6, c2: 107, r2: 14, tower: "L", code: "LW778", title: "Apparatus", style: "lab", gcpIcon: "storage", doors: [{ c1: 97, r1: 9, c2: 97, r2: 11 }] });
  addRoom(g, rooms, { c1: 97, r1: 14, c2: 107, r2: 23, tower: "L", code: "LW779", title: "Casting 鑄造", style: "workshop", gcpIcon: "firestore", doors: [{ c1: 97, r1: 17, c2: 97, r2: 20 }] });
  addRoom(g, rooms, { c1: 97, r1: 23, c2: 107, r2: 34, tower: "L", code: "LW780", title: "Jewellery", style: "workshop", gcpIcon: "iam", doors: [{ c1: 97, r1: 27, c2: 97, r2: 30 }] });
  addRoom(g, rooms, { c1: 97, r1: 45, c2: 107, r2: 68, tower: "L", code: "LW781", title: "Jewellery", style: "workshop", gcpIcon: "iam", studyZone: true, doors: [{ c1: 97, r1: 53, c2: 97, r2: 57 }] });

  const gates = [
    { col: 36, row: 35, w: 3, h: 2, gateType: "escalator", targetScene: "route1", targetCol: 17, targetRow: 36, label: "↙ 天梯(2段) · 1/F 天橋" },
    // Real HKDI Tower C internal open staircase (7/F <-> 8/F right beside green 'C' core!)
    { col: 52, row: 42, w: 2, h: 2, gateType: "stairs", indoorStair: true, targetScene: "ridge", targetCol: 49, targetRow: 42, label: "▲ STAIRS · 8/F C座平台" },
    // Consistent Far-East IVE Lift Lobby Stairwell (UP LW 8/F, DOWN LW6M)
    { col: 106, row: 36, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "ridge", targetCol: 105, targetRow: 43, label: "▲ STAIRS · LW 8/F 黃牆露台" },
    { col: 106, row: 40, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "lw6m", targetCol: 45, targetRow: 36, label: "▼ STAIRS · LW6M 六樓閣樓" },
    // 5 Single Directional Lifts (2x2 each) — ALL embedded inside enclosed Tower A/B/C/D/LW cores!
    { col: 18, row: 21, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "east", targetScene: "ridge", targetCol: 20, targetRow: 21, label: SHAFT_LIFT_LABELS.A },
    { col: 60, row: 20, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "ridge", targetCol: 60, targetRow: 23, label: SHAFT_LIFT_LABELS.B },
    { col: 57, row: 46, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "ridge", targetCol: 57, targetRow: 48, label: SHAFT_LIFT_LABELS.C },
    { col: 31, row: 51, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "ridge", targetCol: 33, targetRow: 51, label: SHAFT_LIFT_LABELS.D },
    { col: 99, row: 35, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "ridge", targetCol: 100, targetRow: 42, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "forest", cols: UNIFIED_COLS, rows: UNIFIED_ROWS,
    building: "BOTH", iveSplitCol: 77,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "7/F Tabletop · 七樓空中平台", floorCode: "7/F",
    badgeName: "LRC Badge 資源徽章", accent: "#14b8a6", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 72, text: "HKDI 7/F FLOATING TABLETOP · 七樓空中平台 (A701–707 · B708–712 · C714–719 · D721–724 LRC)" },
      { col: 79, wCols: 30, text: "IVE 7/F (LW776–782)" },
    ],
    bridgeLabels: [{ col: 76.5, row: 33, text: "7/F LINK BRIDGE\n七樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 44, row: 36 },
    iveSpawn: { col: 99, row: 38 },
    cloudStop: { id: "stop-forest", name: "D724 LRC Stop 學習資源補給站", col: 46, row: 41 },
    gcpLandmarks: [
      { id: "lm-lrc", col: 43, row: 54, svc: "bigquery", label: "D724 LRC · 學習資源中心", note: "Exact 7/F Tabletop floorplan: A701–707, B708–712, C714–719, D721–724 LRC." },
      { id: "lm-lw779", col: 94, row: 33, svc: "firestore", label: "LW776–782 · 珠寶工場", note: "IVE LWL 7/F Jewellery Wing across the 7/F Link-Bridge." },
    ],
    npc: {
      name: "MINER LEO", sprite: "./assets/overworld/characters/rival.png", col: 49, row: 36,
      dialogue: "七樓空中平台 (7/F Tabletop) 跟足官方平面圖設有 A/B/C/D 四座獨立電梯及洗手間核心筒、中庭採光天井、D724 LRC 圖書館、東翼 C714a 及李惠利珠寶翼（LW776–782a）！",
    },
  };
}

// ===========================================================================
// 8/F Floating Tabletop · 八樓空中平台 (112×78 Unified Campus Scale)
// EXACT Match to Official 8/F PDF (media_1798621593938_c8df5898.png)!
//   - All 4 HKDI Towers (A, B, C, D) feature enclosed structural WC + Lift Cores wrapped by real # lightwells (ZERO floating lifts!)
//   - Middle-east Tower C core (C820, C822) + far-east C819e L-wing into C819 Principal/Staff Office
//   - Faithful LW 8 wing (cols 79..109, rows 4..63 — trimmed level with D833/C822, pure # void below!):
//     LW889 Drawing + roomy 2×3 Tutorial Grid (LW887/885/883 + 2-col hallway + LW888/886/884)
//     + 3-col corridor + LW891–LW895 + LW897 + LW896 HQ + side-by-side LW896a & LW896b!
// ===========================================================================
function buildCampus8F() {
  const g = createVoidGrid("#", UNIFIED_COLS, UNIFIED_ROWS);
  const rooms = [];

  // HKDI 8/F Floating Tabletop Slab (cols 3..74, rows 3..74)
  stampRoom(g, 3, 3, 74, 74, ":", [{ c1: 74, r1: 36, c2: 74, r2: 40 }]);

  // --- Top Perimeter Row: A804, A803, A802, A801, B814, B813, B812 (north walkway rows 11..12) ---
  addRoom(g, rooms, { c1: 4, r1: 4, c2: 13, r2: 10, tower: "A", code: "A804", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 7, r1: 10, c2: 8, r2: 10 }] });
  addRoom(g, rooms, { c1: 13, r1: 4, c2: 22, r2: 10, tower: "A", code: "A803", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 17, r1: 10, c2: 18, r2: 10 }] });
  addRoom(g, rooms, { c1: 22, r1: 4, c2: 31, r2: 10, tower: "A", code: "A802", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 26, r1: 10, c2: 27, r2: 10 }] });
  addRoom(g, rooms, { c1: 31, r1: 4, c2: 40, r2: 10, tower: "A", code: "A801", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 35, r1: 10, c2: 36, r2: 10 }] });
  addRoom(g, rooms, { c1: 40, r1: 4, c2: 51, r2: 10, tower: "B", code: "B814", title: "", style: "studio", gcpIcon: "run", doors: [{ c1: 45, r1: 10, c2: 46, r2: 10 }] });
  addRoom(g, rooms, { c1: 51, r1: 4, c2: 62, r2: 10, tower: "B", code: "B813", title: "", style: "studio", gcpIcon: "run", doors: [{ c1: 56, r1: 10, c2: 57, r2: 10 }] });
  addRoom(g, rooms, { c1: 62, r1: 4, c2: 73, r2: 10, tower: "B", code: "B812", title: "", style: "studio", gcpIcon: "run", doors: [{ c1: 67, r1: 10, c2: 68, r2: 10 }] });

  // --- West Perimeter Column: A805–A808 + D823–D826 (west walkway cols 12..13) ---
  addRoom(g, rooms, { c1: 4, r1: 13, c2: 11, r2: 20, tower: "A", code: "A805", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 11, r1: 16, c2: 11, r2: 17 }] });
  addRoom(g, rooms, { c1: 4, r1: 20, c2: 11, r2: 27, tower: "A", code: "A806", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 11, r1: 23, c2: 11, r2: 24 }] });
  addRoom(g, rooms, { c1: 4, r1: 27, c2: 11, r2: 34, tower: "A", code: "A807", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 11, r1: 30, c2: 11, r2: 31 }] });
  addRoom(g, rooms, { c1: 4, r1: 34, c2: 11, r2: 41, tower: "A", code: "A808", title: "", style: "studio", gcpIcon: "gke", doors: [{ c1: 11, r1: 37, c2: 11, r2: 38 }] });
  addRoom(g, rooms, { c1: 4, r1: 42, c2: 11, r2: 50, tower: "D", code: "D823", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 11, r1: 45, c2: 11, r2: 47 }] });
  addRoom(g, rooms, { c1: 4, r1: 50, c2: 11, r2: 58, tower: "D", code: "D824", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 11, r1: 53, c2: 11, r2: 55 }] });
  addRoom(g, rooms, { c1: 4, r1: 58, c2: 11, r2: 66, tower: "D", code: "D825", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 11, r1: 61, c2: 11, r2: 63 }] });
  addRoom(g, rooms, { c1: 4, r1: 66, c2: 13, r2: 73, tower: "D", code: "D826", title: "", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 13, r1: 69, c2: 13, r2: 70 }] });

  // --- Tower A Core (NW): C-shaped # lightwells + enclosed West WC/Lift Core + A809/A810 ---
  fillRect(g, 14, 13, 35, 14, "#");   // North Tower A lightwell void
  stampCore(g, 15, 15, 17, 29);       // Enclosed Tower A WC + Lift structural core (backs LIFT A east!)
  addRoom(g, rooms, { c1: 21, r1: 15, c2: 28, r2: 27, tower: "A", code: "A809", title: "Drawing", style: "studio", gcpIcon: "gke", doors: [{ c1: 21, r1: 21, c2: 21, r2: 23 }] });
  addRoom(g, rooms, { c1: 28, r1: 15, c2: 35, r2: 29, tower: "A", code: "A810", title: "Studio", style: "studio", gcpIcon: "gke", studyZone: true, doors: [{ c1: 30, r1: 29, c2: 33, r2: 29 }] });

  // --- Central-West Atrium & Horizontal Tower D Lightwell Voids (#) ---
  fillRect(g, 15, 32, 34, 40, "#");   // Central atrium void below A809/A810
  fillRect(g, 15, 44, 34, 47, "#");   // Horizontal lightwell directly above Tower D (D827/Lift Core)

  // --- Tower B Core (NE): B815–B818 + enclosed Tower B WC/Lift Core wrapped by # lightwells ---
  addRoom(g, rooms, { c1: 38, r1: 13, c2: 47, r2: 19, tower: "B", code: "B815", title: "Design", style: "studio", gcpIcon: "run", doors: [{ c1: 38, r1: 15, c2: 38, r2: 17 }] });
  addRoom(g, rooms, { c1: 38, r1: 19, c2: 47, r2: 25, tower: "B", code: "B816", title: "Animation", style: "lab", gcpIcon: "run", doors: [{ c1: 38, r1: 21, c2: 38, r2: 23 }] });
  addRoom(g, rooms, { c1: 38, r1: 25, c2: 47, r2: 32, tower: "B", code: "B817", title: "Server 伺服器", style: "server", gcpIcon: "run", studyZone: true, doors: [{ c1: 38, r1: 28, c2: 38, r2: 29 }] });
  addRoom(g, rooms, { c1: 44, r1: 33, c2: 52, r2: 39, tower: "B", code: "B818", title: "FM200", style: "server", gcpIcon: "secretmanager", doors: [{ c1: 52, r1: 35, c2: 52, r2: 37 }] });
  fillRect(g, 48, 13, 50, 24, "#");   // West Tower B lightwell void
  stampCore(g, 51, 14, 59, 22);       // Enclosed Tower B WC core block
  stampCore(g, 59, 14, 68, 20);       // Enclosed Tower B Lift shaft core (backs LIFT B south!)
  fillRect(g, 69, 14, 71, 26, "#");   // East Tower B lightwell void (east walkway cols 72..73)
  fillRect(g, 55, 28, 67, 33, "#");   // South Tower B lightwell void above main E-W corridor

  // --- Tower D Core (SW): D827 + enclosed WC/Lift Core + D829 Archive + D830/D832/D833 ---
  addRoom(g, rooms, { c1: 15, r1: 48, c2: 24, r2: 63, tower: "D", code: "D827", title: "Design", style: "studio", gcpIcon: "secretmanager", doors: [{ c1: 15, r1: 55, c2: 15, r2: 57 }] });
  stampCore(g, 24, 48, 30, 55);       // Enclosed Tower D WC + Lift structural core (backs LIFT D east!)
  addRoom(g, rooms, { c1: 24, r1: 55, c2: 33, r2: 63, tower: "D", code: "D829", title: "Archive 檔案", style: "gallery", gcpIcon: "secretmanager", doors: [{ c1: 27, r1: 63, c2: 30, r2: 63 }] });
  addRoom(g, rooms, { c1: 37, r1: 44, c2: 46, r2: 50, tower: "D", code: "D830", title: "Gallery", style: "gallery", gcpIcon: "storage", doors: [{ c1: 37, r1: 46, c2: 37, r2: 48 }] });
  addRoom(g, rooms, { c1: 37, r1: 50, c2: 46, r2: 56, tower: "D", code: "D832", title: "Image 2", style: "studio", gcpIcon: "storage", doors: [{ c1: 37, r1: 52, c2: 37, r2: 54 }] });
  addRoom(g, rooms, { c1: 37, r1: 56, c2: 46, r2: 63, tower: "D", code: "D833", title: "Image 3", style: "studio", gcpIcon: "gke", studyZone: true, doors: [{ c1: 37, r1: 59, c2: 37, r2: 60 }] });

  // --- Tower C Core (SE): Vertical lightwell + enclosed North WC/Lift Core + middle-east C820/C822 + East C819e L-wing + Bottom C819 ---
  fillRect(g, 47, 46, 49, 62, "#");   // Vertical lightwell separating D830–833 & Tower C
  stampCore(g, 52, 41, 62, 45);       // Enclosed Tower C WC + Lift structural core (backs LIFT C south!)
  addRoom(g, rooms, { c1: 52, r1: 49, c2: 62, r2: 56, tower: "C", code: "C820", title: "Total Model", style: "studio", gcpIcon: "run", doors: [{ c1: 52, r1: 51, c2: 52, r2: 53 }, { c1: 56, r1: 49, c2: 58, r2: 49 }] });
  addRoom(g, rooms, {
    c1: 52, r1: 56, c2: 62, r2: 63, tower: "C", code: "C822",
    title: "Interactive Media Studio 互動媒體工作室",
    style: "lab", gcpIcon: "pubsub", studyZone: true,
    doors: [{ c1: 52, r1: 59, c2: 52, r2: 61 }],
    tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_InteractiveMediaStudio/",
    tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_InteractiveMediaStudio/",
    tour3dEmbeddable: true,
  });
  addRoom(g, rooms, { c1: 66, r1: 42, c2: 73, r2: 67, tower: "C", code: "C819e", title: "HKDI Staff East Wing 職員東翼", style: "office", gcpIcon: "run", doors: [{ c1: 66, r1: 52, c2: 66, r2: 56 }] });
  addRoom(g, rooms, { c1: 17, r1: 67, c2: 73, r2: 73, tower: "C", code: "C819", title: "HKDI Principal & Staff Office 院長及教職員", style: "office", gcpIcon: "run", doors: [{ c1: 38, r1: 67, c2: 45, r2: 67 }] });

  // --- 8/F Link-Bridge + IVE (LWL) 8/F HKIIT Wing (cols 79..109, trimmed at row 63 level with D833/C822 — pure # void below!) ---
  stampRoom(g, 79, 4, 109, 63, ":", [{ c1: 79, r1: 36, c2: 79, r2: 40 }]);
  fillRect(g, 74, 36, 79, 40, "K");
  // Real LW 8/F Double-Height Open-Air Terrace Void (#) overlooking LW 7/F student terrace below!
  // (8/F Skybridge hugs the NORTH rim rows 36..40; Balcony lounge sits EAST cols 92..97; bright yellow '8' wall sits SOUTH row 47!)
  fillRect(g, 79, 41, 91, 46, "#");
  // Top-West Drawing Studio: LW889 (15x6 interior)
  addRoom(g, rooms, { c1: 80, r1: 5, c2: 96, r2: 12, tower: "L", code: "LW889", title: "Drawing", style: "studio", gcpIcon: "bigquery", doors: [{ c1: 96, r1: 8, c2: 96, r2: 9 }] });
  // Roomy 2-Column x 3-Row Tutorial Room Grid (2-col inner hallway cols 88..89 opening south into 8/F Bridge/Lobby!)
  addRoom(g, rooms, { c1: 80, r1: 12, c2: 87, r2: 20, tower: "L", code: "LW887", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 87, r1: 15, c2: 87, r2: 17 }] });
  addRoom(g, rooms, { c1: 80, r1: 20, c2: 87, r2: 28, tower: "L", code: "LW885", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 87, r1: 23, c2: 87, r2: 25 }] });
  addRoom(g, rooms, { c1: 80, r1: 28, c2: 87, r2: 35, tower: "L", code: "LW883", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 87, r1: 31, c2: 87, r2: 32 }] });
  addRoom(g, rooms, { c1: 90, r1: 12, c2: 96, r2: 20, tower: "L", code: "LW888", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 96, r1: 15, c2: 96, r2: 17 }] });
  addRoom(g, rooms, { c1: 90, r1: 20, c2: 96, r2: 28, tower: "L", code: "LW886", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 96, r1: 23, c2: 96, r2: 25 }] });
  addRoom(g, rooms, { c1: 90, r1: 28, c2: 96, r2: 35, tower: "L", code: "LW884", title: "Tutorial", style: "lab", gcpIcon: "bigquery", doors: [{ c1: 96, r1: 31, c2: 96, r2: 32 }] });
  // South-West HKIIT Staff Office flush against IVE South wall row 63 (zero dead-end wall gap!)
  addRoom(g, rooms, { c1: 80, r1: 47, c2: 95, r2: 63, tower: "L", code: "LW897", title: "HKIIT Staff", style: "server", gcpIcon: "gke", doors: [{ c1: 95, r1: 53, c2: 95, r2: 55 }] });

  // East Classroom Column (wide 3-col corridor cols 97..99)
  addRoom(g, rooms, { c1: 100, r1: 5, c2: 108, r2: 12, tower: "L", code: "LW891", title: "Drawing", style: "studio", gcpIcon: "bigquery", doors: [{ c1: 100, r1: 8, c2: 100, r2: 9 }] });
  addRoom(g, rooms, { c1: 100, r1: 12, c2: 108, r2: 19, tower: "L", code: "LW892", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 100, r1: 15, c2: 100, r2: 16 }] });
  addRoom(g, rooms, { c1: 100, r1: 19, c2: 108, r2: 26, tower: "L", code: "LW893", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 100, r1: 22, c2: 100, r2: 23 }] });
  addRoom(g, rooms, { c1: 100, r1: 26, c2: 108, r2: 33, tower: "L", code: "LW894", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 100, r1: 29, c2: 100, r2: 30 }] });
  addRoom(g, rooms, { c1: 100, r1: 33, c2: 108, r2: 39, tower: "L", code: "LW895", title: "Class", style: "lab", gcpIcon: "gke", doors: [{ c1: 100, r1: 35, c2: 100, r2: 37 }] });
  // South-East HKIIT HQ + Side-by-Side LW896a (Head) & LW896b (Principal Lecturer) flush against IVE South wall row 63!
  addRoom(g, rooms, { c1: 98, r1: 47, c2: 108, r2: 56, tower: "L", code: "LW896", title: "HKIIT HQ 資訊科技學院", style: "server", gcpIcon: "gke", studyZone: true, doors: [{ c1: 98, r1: 50, c2: 98, r2: 52 }] });
  addRoom(g, rooms, { c1: 98, r1: 56, c2: 103, r2: 63, tower: "L", code: "LW896a", title: "Head HKIIT 系主任", style: "office", gcpIcon: "gke", doors: [{ c1: 98, r1: 58, c2: 98, r2: 60 }] });
  addRoom(g, rooms, { c1: 103, r1: 56, c2: 108, r2: 63, tower: "L", code: "LW896b", title: "Principal Lecturer 首席講師", style: "office", gcpIcon: "iam", doors: [{ c1: 105, r1: 56, c2: 106, r2: 56 }] });

  const gates = [
    // Consistent Far-East IVE Lift Lobby Stairwell (UP LW 9/F, DOWN LW 7/F — hugging East wall!)
    { col: 107, row: 41, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "sanctuary", targetCol: 106, targetRow: 44, label: "▲ STAIRS · LW 9/F 天台球場" },
    { col: 107, row: 44, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "forest", targetCol: 105, targetRow: 38, label: "▼ STAIRS · LW 7/F 露天平台" },
    // Real HKDI Tower C internal open staircase down to 7/F (directly beside green 'C' wall & twin vending bank!)
    { col: 50, row: 42, w: 2, h: 2, gateType: "stairs", indoorStair: true, targetScene: "forest", targetCol: 50, targetRow: 42, label: "▼ STAIRS · 7/F C座平台" },
    // 5 Single Directional Lifts (2x2 each) — ALL embedded inside enclosed Tower A/B/C/D/LW cores!
    { col: 18, row: 21, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "east", targetScene: "sanctuary", targetCol: 14, targetRow: 26, label: SHAFT_LIFT_LABELS.A },
    { col: 60, row: 21, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "sanctuary", targetCol: 61, targetRow: 25, label: SHAFT_LIFT_LABELS.B },
    { col: 57, row: 46, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "south", targetScene: "sanctuary", targetCol: 57, targetRow: 48, label: SHAFT_LIFT_LABELS.C },
    { col: 31, row: 51, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "sanctuary", targetCol: 32, targetRow: 50, label: SHAFT_LIFT_LABELS.D },
    { col: 100, row: 40, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "sanctuary", targetCol: 100, targetRow: 43, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "ridge", cols: UNIFIED_COLS, rows: UNIFIED_ROWS,
    building: "BOTH", iveSplitCol: 77,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "8/F Tabletop · 八樓空中平台", floorCode: "8/F",
    badgeName: "HKIIT Badge 科技徽章", accent: "#6366f1", courtType: null,
    buildingHeaders: [
      { col: 3, wCols: 72, text: "HKDI 8/F TABLETOP · 八樓 (A801–810 · B812–818 SERVER · C819–822 · D823–833)" },
      { col: 79, wCols: 31, text: "IVE 8/F HKIIT (LW883–897)" },
    ],
    bridgeLabels: [{ col: 76.5, row: 38, text: "8/F LINK BRIDGE\n八樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 58, row: 37 },
    iveSpawn: { col: 100, row: 43 },
    cloudStop: { id: "stop-ridge", name: "B817 Server Stop 伺服器補給站", col: 63, row: 37 },
    gcpLandmarks: [
      { id: "lm-b817", col: 36, row: 29, svc: "run", label: "B817 Server & B818 FM200", note: "HKDI Tower B Central Server Room (B817) & FM 200 Room (B818)." },
      { id: "lm-8f-atrium", col: 36, row: 36, svc: "monitoring", label: "8/F Central Atrium Overlook · 中庭觀景廊", note: "Iconic HKDI 8/F open-air atrium balcony looking straight down onto the 7/F LRC storefront, 60m Sky Escalator, and 1/F terracotta deck + basketball court." },
      { id: "lm-mit-hq", col: 97, row: 46, svc: "gke", label: "LW896–897 HKIIT HQ · 香港資訊科技學院", note: "IVE LWL 8/F HKIIT Staff HQ across the 8/F Link-Bridge." },
      { id: "lm-d829", col: 28, row: 65, svc: "secretmanager", label: "D829 Fashion Archive · 檔案庫", note: "D829 Fashion Archive & C819 HKDI Principal." },
      {
        id: "lm-c822", col: 57, row: 59, roomCode: "C822", svc: "pubsub",
        label: "C822 Interactive Media Studio · 互動媒體工作室",
        note: "HKIIT Interactive Media Studio (C822 · 互動媒體工作室) — featuring an interactive 3×3 video wall system, live broadcasting production setup, cinematic VR camera & 3D/Unity workstations.",
        tour3dUrl: "https://hkiit.edu.hk/themes/hkiit/360/360tour_en/LWL_InteractiveMediaStudio/",
        tour3dUrlTc: "https://hkiit.edu.hk/themes/hkiit/360/360tour/LWL_InteractiveMediaStudio/",
        tour3dEmbeddable: true,
      },
    ],
    npc: {
      name: "LEADER SORA", sprite: "./assets/overworld/characters/leader.png", col: 55, row: 37,
      dialogue: "八樓空中平台 (8/F Tabletop) 跟足官方 8/F 平面圖設有 A/B/C/D 四座獨立電梯及洗手間核心筒、採光天井、B817 伺服器房、C822 互動媒體工作室及東翼 C819e，過八樓天橋係寬敞 2×3 導修格及 HKIIT 總部（LW883–897）！",
    },
  };
}

// ===========================================================================
// 9/F Roof · 九樓天台球場 (112×78 Unified Campus Scale — Exact PDF d176f75b.jpg Top-Right)
// ===========================================================================
function buildCampus9F() {
  const g = createVoidGrid("#", UNIFIED_COLS, UNIFIED_ROWS);
  const rooms = [];

  // HKDI 9/F Rooftop Terrace (cols 3..74, rows 3..74)
  stampRoom(g, 3, 3, 74, 74, ".", [{ c1: 74, r1: 32, c2: 74, r2: 36 }]);
  fillRect(g, 36, 4, 45, 73, ":");
  fillRect(g, 4, 32, 73, 38, ":");
  // Real roof skylight/lightwell voids (#) shown as white rectangles on 9/F PDF
  fillRect(g, 37, 16, 44, 25, "#");
  fillRect(g, 16, 39, 32, 45, "#");
  fillRect(g, 37, 39, 44, 46, "#");

  addRoom(g, rooms, { c1: 10, r1: 9, c2: 33, r2: 23, tower: "A", code: "A9F", title: "Tower A Roof Pavilion A座天台大樓", style: "studio", gcpIcon: "pubsub", studyZone: true, doors: [{ c1: 26, r1: 23, c2: 30, r2: 23 }] });
  addRoom(g, rooms, { c1: 48, r1: 9, c2: 70, r2: 22, tower: "B", code: "B940", title: "Language Centre 語文中心", style: "office", gcpIcon: "monitoring", studyZone: true, doors: [{ c1: 50, r1: 22, c2: 54, r2: 22 }] });
  addRoom(g, rooms, { c1: 10, r1: 48, c2: 29, r2: 67, tower: "D", code: "D938", title: "FID 時裝及形象設計系", style: "office", gcpIcon: "vertexai", studyZone: true, doors: [{ c1: 18, r1: 48, c2: 22, r2: 48 }] });
  addRoom(g, rooms, { c1: 48, r1: 51, c2: 70, r2: 70, tower: "C", code: "C936", title: "PID 產品及室內設計系", style: "office", gcpIcon: "logging", studyZone: true, doors: [{ c1: 48, r1: 58, c2: 48, r2: 62 }] });

  // 9/F Link-Bridge + IVE 9/F Rooftop: LW998 Tennis Court, BBQ Area, LW999 Common Rm
  stampRoom(g, 80, 6, 109, 69, ":", [{ c1: 80, r1: 32, c2: 80, r2: 36 }]);
  fillRect(g, 74, 32, 80, 36, "K");
  addRoom(g, rooms, { c1: 81, r1: 7, c2: 99, r2: 33, tower: "L", code: "LW998", title: "Tennis Court 網球場", style: "court", gcpIcon: "vertexai", doors: [{ c1: 88, r1: 33, c2: 93, r2: 33 }] });
  fillRect(g, 84, 10, 96, 30, "Q");
  fillRect(g, 85, 20, 95, 20, "N"); // Solid tennis net across center line (walk around via col 84 / col 96 sidelines)
  addRoom(g, rooms, { c1: 99, r1: 14, c2: 108, r2: 33, tower: "L", code: "BBQ", title: "BBQ 燒烤場", style: "cafe", gcpIcon: "gemma", doors: [{ c1: 102, r1: 33, c2: 105, r2: 33 }] });
  // 2 compact solid BBQ grill obstacles on East side (leaving cols 100..104 + surrounding tiles wide open)
  g[20][105] = "P";
  g[27][105] = "P";
  addRoom(g, rooms, { c1: 92, r1: 48, c2: 108, r2: 69, tower: "L", code: "LW999", title: "Staff Common Rm", style: "office", gcpIcon: "gemma", studyZone: true, doors: [{ c1: 92, r1: 55, c2: 92, r2: 59 }] });

  // Structural enclosed IVE 9/F Lift + WC Core flush on East wall (Shafts A/B/C/D back directly onto A9F/B940/C936/D938!)
  stampCore(g, 99, 36, 108, 40); // Enclosed IVE 9/F WC + Lift structural core above LIFT LW

  const gates = [
    // Consistent Far-East IVE Lift Lobby Stairwell (DOWN LW 8/F — IVE ends at 9/F!)
    { col: 107, row: 44, w: 2, h: 2, gateType: "stairs", lwStair: true, targetScene: "ridge", targetCol: 105, targetRow: 43, label: "▼ STAIRS · LW 8/F 黃牆露台" },
    // 5 Single Directional Lifts (2x2 each) — 3D-aligned on 112x78 unified grid:
    { col: 14, row: 24, w: 2, h: 2, gateType: "lift", shaft: "A", facing: "south", targetScene: "f10_a", targetCol: 25, targetRow: 24, label: SHAFT_LIFT_LABELS.A },
    { col: 61, row: 23, w: 2, h: 2, gateType: "lift", shaft: "B", facing: "south", targetScene: "f10_b", targetCol: 50, targetRow: 28, label: SHAFT_LIFT_LABELS.B },
    { col: 30, row: 50, w: 2, h: 2, gateType: "lift", shaft: "D", facing: "east", targetScene: "f10_d", targetCol: 50, targetRow: 25, label: SHAFT_LIFT_LABELS.D },
    { col: 57, row: 49, w: 2, h: 2, gateType: "lift", shaft: "C", facing: "north", targetScene: "f10_c", targetCol: 39, targetRow: 11, label: SHAFT_LIFT_LABELS.C },
    { col: 100, row: 41, w: 2, h: 2, gateType: "lift", shaft: "LW", facing: "south", targetScene: "ridge", targetCol: 100, targetRow: 42, label: SHAFT_LIFT_LABELS.LW },
  ];

  return {
    id: "sanctuary", cols: UNIFIED_COLS, rows: UNIFIED_ROWS,
    building: "BOTH", iveSplitCol: 77,
    hkdiShafts: ["A", "B", "C", "D"], iveShafts: ["LW"], pillarShaft: "ALL",
    name: "9/F Roof · 九樓天台球場", floorCode: "9/F",
    badgeName: "Summit Badge 巔峰徽章", accent: "#f43f5e", courtType: "tennis",
    buildingHeaders: [
      { col: 3, wCols: 72, text: "HKDI 9/F ROOFTOP · 九樓天台 (A9F · B940 LC · C936 PID · D938 FID)" },
      { col: 80, wCols: 30, text: "IVE 9/F (LW998 網球場 · BBQ)" },
    ],
    bridgeLabels: [{ col: 77, row: 34, text: "9/F LINK BRIDGE\n九樓連接天橋" }],
    grid: finalizeGrid(g, gates), buildings: [], rooms, gates,
    spawn: { col: 41, row: 35 },
    iveSpawn: { col: 100, row: 44 },
    cloudStop: { id: "stop-sanctuary", name: "9/F Bridge Stop 天橋補給站", col: 76, row: 35 },
    gcpLandmarks: [
      { id: "lm-lw998", col: 90, row: 37, svc: "vertexai", label: "LW998 Tennis & BBQ · 天台網球場", note: "IVE LWL 9/F Rooftop Tennis Court, BBQ Area & LW999 Staff Common Room." },
      { id: "lm-9f-depts", col: 53, row: 34, svc: "monitoring", label: "9/F Towers · A9F / B940 / C936 / D938", note: "9/F HKDI 4 Symmetric Rooftop Towers: Tower A Pavilion (A9F), LC (B940), PID (C936), FID (D938)." },
    ],
    npc: {
      name: "SUMMIT SAGE", sprite: "./assets/overworld/characters/nurse.png", col: 46, row: 35,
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
    downScene: "sanctuary", downLabel: "▼ LIFT A · 9/F 九樓天台", downCol: 14, downRow: 26,
    downGate: { col: 23, row: 11, w: 2, h: 2 },
    spawn: { col: 25, row: 25 }, stop: { col: 24, row: 21 },
    lobbyLabelPos: { col: 25, row: 16 },
    landmark: { id: "lm-10a-1", col: 26, row: 23, svc: "compute", label: "10A Top Pavilion · A10F", note: "10/F Tower A standalone top pavilion (no horizontal crossing to 10B/10C/10D; descend to 9/F)." },
    npc: { name: "TOWER A CURATOR", sprite: "./assets/overworld/characters/scout.png", col: 25, row: 30, dialogue: "A座十樓 (10A) 係獨立頂層大樓 A10F！十樓四座大樓各自獨立唔相通，要搭升降機落返 9/F 天台先可以行去其他座。" },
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
    downScene: "sanctuary", downLabel: "▼ LIFT B · 9/F 九樓天台", downCol: 61, downRow: 25,
    downGate: { col: 50, row: 15, w: 2, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-b1041", col: 48, row: 24, svc: "monitoring", label: "10B DFS · B1041 / B1041b / B1041c", note: "10/F Tower B standalone pavilion: B1041 Dept of Foundation Studies (DFS), B1041b Head DFS, B1041c Principal Lecturer." },
    npc: { name: "DFS HEAD", sprite: "./assets/overworld/characters/prof.png", col: 49, row: 30, dialogue: "B座十樓 (10B) 係獨立頂層大樓：B1041 設計基礎學系 (DFS)、B1041b 系主任室同 B1041c 首席講師室！" },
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
    downScene: "sanctuary", downLabel: "▼ LIFT C · 9/F 九樓天台", downCol: 57, downRow: 48,
    downGate: { col: 44, row: 9, w: 3, h: 2 },
    spawn: { col: 37, row: 11 }, stop: { col: 34, row: 11 },
    lobbyLabelPos: { col: 37.5, row: 9.5 },
    landmark: { id: "lm-c1038", col: 37, row: 13, svc: "logging", label: "10C CDM · C1038 / a / b / c", note: "10/F Tower C standalone pavilion: C1038 CDM Office, C1038a Head CDM, C1038b Meeting Room, C1038c Principal Lecturer." },
    npc: { name: "CDM DIRECTOR", sprite: "./assets/overworld/characters/rival.png", col: 40, row: 11, dialogue: "C座十樓 (10C) 係獨立頂層大樓：C1038 傳意設計及數碼媒體系 (CDM)、C1038a 系主任、C1038b 會議室同 C1038c 首席講師室！" },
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
    downScene: "sanctuary", downLabel: "▼ LIFT D · 9/F 九樓天台", downCol: 32, downRow: 50,
    downGate: { col: 50, row: 15, w: 2, h: 2 },
    spawn: { col: 49, row: 26 }, stop: { col: 49, row: 22 },
    lobbyLabelPos: { col: 49, row: 20 },
    landmark: { id: "lm-d1039", col: 48, row: 24, svc: "vertexai", label: "10D Conference · D1039 & D1039e–f", note: "10/F Tower D standalone pavilion: D1039 HKDI Conference Room & D1039e–f Meeting Room." },
    npc: { name: "HKDI DEAN", sprite: "./assets/overworld/characters/prof.png", col: 49, row: 30, dialogue: "D座十樓 (10D) 係獨立頂層大樓：D1039 HKDI 會議室同 D1039e–f 會議室！搭升降機落返 9/F 天台。" },
    buildRooms: (g, rooms) => {
      fillRect(g, 23, 15, 45, 17, ":");
      addRoom(g, rooms, { c1: 23, r1: 18, c2: 36, r2: 37, tower: "D", code: "D1039", title: "HKDI Conference Room 會議室", style: "auditorium", gcpIcon: "vertexai", studyZone: true, doors: [{ c1: 28, r1: 18, c2: 31, r2: 18 }] });
      addRoom(g, rooms, { c1: 36, r1: 18, c2: 45, r2: 37, tower: "D", code: "D1039e–f", title: "Meeting Room 會議室", style: "office", gcpIcon: "scheduler", studyZone: true, doors: [{ c1: 39, r1: 18, c2: 42, r2: 18 }, { c1: 45, r1: 26, c2: 45, r2: 28 }] });
    },
  });
}

// Canonical 3D Vertical Elevator Shaft Coordinates across all 6 full-campus unified 112x78 floors:
//   Every lift core stays vertically aligned within ±3 tiles of its true concrete shaft tube!
export const CANONICAL_SHAFTS = Object.freeze({
  A:  { col: 16, row: 22, building: "HKDI", label: "Tower A Shaft · A座電梯槽" },
  B:  { col: 59, row: 20, building: "HKDI", label: "Tower B Shaft · B座電梯槽" },
  C:  { col: 58, row: 47, building: "HKDI", label: "Tower C Shaft · C座電梯槽" },
  D:  { col: 30, row: 50, building: "HKDI", label: "Tower D Shaft · D座電梯槽" },
  LW: { col: 100, row: 38, building: "IVE", label: "IVE (LWL) Shaft · 李惠利電梯槽" },
});

// Single source of truth for all 6 physical cross-building links on the 6 Unified Continuous 112x78 Floors:
//   G/F Open Courtyard (no bridge) + 1/F, 2/F, 7/F, 8/F, 9/F Link-Bridges
export const CROSS_BUILDING_LINKS = Object.freeze([
  { id: "gf-plaza", type: "courtyard", sceneId: "cloudstarter", floor: "G/F", splitCol: 77, label: "G/F Open Courtyard · 地面廣場 (無天橋)", elevationNote: "Open-air ground plaza between HKDI & IVE (LWL)" },
  { id: "bridge-1f", type: "bridge", sceneId: "route1", floor: "1/F", splitCol: 77, label: "1/F Link-Bridge · 一樓天橋 (往 LW113)", elevationNote: "Connects HKDI 1/F C/D upper podium (beside C110) directly into IVE 1/F LW113" },
  { id: "bridge-2f", type: "bridge", sceneId: "floor_2f", floor: "2/F", splitCol: 71, label: "2/F Link-Bridge · 二樓天橋", elevationNote: "Connects HKDI 2/F North Deck (2A+2B) East of Tower B to IVE 2/F LW2" },
  { id: "bridge-7f", type: "bridge", sceneId: "forest", floor: "7/F", splitCol: 77, label: "7/F Link-Bridge · 七樓天橋", elevationNote: "Connects HKDI 7/F Tabletop East of B712/C715 to IVE 7/F Jewellery Wing" },
  { id: "bridge-8f", type: "bridge", sceneId: "ridge", floor: "8/F", splitCol: 77, label: "8/F Link-Bridge · 八樓天橋", elevationNote: "Connects HKDI 8/F Tabletop to IVE 8/F HKIIT Wing" },
  { id: "bridge-9f", type: "bridge", sceneId: "sanctuary", floor: "9/F", splitCol: 77, label: "9/F Link-Bridge · 九樓天橋", elevationNote: "Connects HKDI 9/F Rooftop Terrace to IVE 9/F LW998 Tennis Court & BBQ" },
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

// ===========================================================================
// Rich Campus Life Population: Multi-NPCs (`sc.npcs[]`) + Collectible Pickups (`sc.itemPickups[]`)
//   - All 6 unified 112x78 floors: 6–8 extra NPCs + 11–13 collectible Cloud Supply Capsules each
//   - All 8 IVE / M/F wings (harbor, lw4–lw6m, floor_mf_b/cd/ive): 2–3 extra NPCs + 3–4 pickups each
//   - Keeps each scene's primary `sc.npc` intact for full backwards compatibility
// ===========================================================================
const SPRITE = Object.freeze({
  prof: "./assets/overworld/characters/prof.png",
  leader: "./assets/overworld/characters/leader.png",
  rival: "./assets/overworld/characters/rival.png",
  scout: "./assets/overworld/characters/scout.png",
  nurse: "./assets/overworld/characters/nurse.png",
  hiker: "./assets/overworld/characters/hiker.png",
  studentCyan: "./assets/overworld/characters/student_cyan.png",
  studentAmber: "./assets/overworld/characters/student_amber.png",
  studentRose: "./assets/overworld/characters/student_rose.png",
  studentEmerald: "./assets/overworld/characters/student_emerald.png",
  studentIndigo: "./assets/overworld/characters/student_indigo.png",
  studentCoral: "./assets/overworld/characters/student_coral.png",
});

const CAMPUS_LIFE_DATA = {
  cloudstarter: {
    npcs: [
      { name: "COFFEE BARISTA", sprite: SPRITE.nurse, col: 68, row: 28, dialogue: "歡迎光臨 B002 Pacific Coffee！飲杯醒神濃縮咖啡，再行出設計大道探索 HKDI 同 IVE 李惠利校園啦！" },
      { name: "GALLERY DOCENT", sprite: SPRITE.leader, col: 15, row: 50, dialogue: "呢度係 D001 HKDI Gallery 知專展館！今期展覽將數碼藝術同雲端互動裝置結合，記得行入去慢慢欣賞！" },
      { name: "STAGE TECH", sprite: SPRITE.hiker, col: 41, row: 20, dialogue: "A004 VTC 綜藝館 (Auditorium) 經常舉辦國際設計論壇同畢業時裝騷，燈光音響系統係全校最頂級！" },
      { name: "FOOD+ CHEF", sprite: SPRITE.hiker, col: 103, row: 56, dialogue: "行到肚餓就嚟 LW007 Food+ 餐廳！熱辣辣意粉、港式茶餐同手搖飲品幫你即時回氣！" },
      { name: "MTR GUIDE", sprite: SPRITE.scout, col: 10, row: 39, dialogue: "調景嶺港鐵站 A2 出口一出就係 HKDI 設計大道！按 Shift 或者 R 可以開啟跑步鞋高速穿梭校園！" },
      { name: "INFO STAFF", sprite: SPRITE.nurse, col: 54, row: 25, dialogue: "B001 服務處 (Secretariat) 幫到各位同學！搭升降機記住行入 A/B/C/D 座室內電梯大堂，或者過東面廣場去 IVE！" },
      { name: "DESIGN STUDENT", sprite: SPRITE.rival, col: 39, row: 51, dialogue: "D002 d-mart 有好多學生設計精品同限定文具！行完可以去南面 D005 紡織同 C005 攝影室睇吓。" },
      { name: "IVE FRESHMAN", sprite: SPRITE.scout, col: 90, row: 37, dialogue: "前面就係 LW001–LW003 三間大演講廳！搭李惠利升降機直上 3/F LW332 雲端創新應用中心好方便㗎！" },
    ],
    itemPickups: [
      { id: "cloudstarter-item-1", col: 9, row: 25, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Found near A001 Lecture Theatre seats!" },
      { id: "cloudstarter-item-2", col: 27, row: 9, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "HDTV Studio (A005) broadcast tuning bonus!" },
      { id: "cloudstarter-item-3", col: 66, row: 8, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Stage rigging stash inside B004 Multimedia Studio!" },
      { id: "cloudstarter-item-4", col: 65, row: 28, kind: "coffee", amount: 30, label: "Pacific Coffee Espresso (+30 XP)", note: "Freshly brewed at B002 Pacific Coffee!" },
      { id: "cloudstarter-item-5", col: 28, row: 37, kind: "bonus_xp", amount: 20, label: "+20 Bonus XP", note: "Design Boulevard orientation checkpoint!" },
      { id: "cloudstarter-item-6", col: 62, row: 37, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "East Design Boulevard Cloud Supply Capsule!" },
      { id: "cloudstarter-item-7", col: 10, row: 53, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Exhibition catalogue inside D001 HKDI Gallery!" },
      { id: "cloudstarter-item-8", col: 54, row: 53, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Motion-capture marker pack in C001 SFX Studio!" },
      { id: "cloudstarter-item-9", col: 65, row: 69, kind: "bonus_xp", amount: 30, label: "+30 Bonus XP", note: "C004 Multi-purpose Hall showcase reward!" },
      { id: "cloudstarter-item-10", col: 90, row: 11, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Left on the front desk of LW001 Lecture Theatre 1!" },
      { id: "cloudstarter-item-11", col: 88, row: 47, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Campus Secretariat (LW004) welcome kit!" },
      { id: "cloudstarter-item-12", col: 103, row: 66, kind: "coffee", amount: 30, label: "Food+ Iced Milk Tea (+30 XP)", note: "HK-style milk tea boost inside LW007 Food+!" },
    ],
  },

  route1: {
    npcs: [
      { name: "APPLE SPECIALIST", sprite: SPRITE.leader, col: 33, row: 25, dialogue: "歡迎嚟到 A112 蘋果體驗中心 (Apple Shop)！無論係剪片、3D 建模定寫 Cloud App，呢度都有最齊 Mac 示範機。" },
      { name: "FITNESS COACH", sprite: SPRITE.hiker, col: 61, row: 26, dialogue: "B115–116 健身及多用途室每日都有學生操練！寫 code 寫到攰記住拉下筋先繼續挑戰徽章！" },
      { name: "POOL LIFEGUARD", sprite: SPRITE.nurse, col: 14, row: 63, dialogue: "D114 室內泳池水質清澈見底！留意泳池位於較低嘅北翼平台層，切勿跳落水池範圍呀！" },
      { name: "HOOPS CAPTAIN", sprite: SPRITE.rival, col: 54, row: 67, dialogue: "C112 室內籃球場氣氛一流！打完波行出去東邊經過 C110 就可以直接行 1/F 連接天橋入 IVE LW113！" },
      { name: "CAREER ADVISOR", sprite: SPRITE.prof, col: 95, row: 56, dialogue: "呢度係 LW113 職業發展中心！過咗 1/F 連接天橋就直入到我哋度，實習配對、雲端證書資訊全部齊晒！" },
      { name: "MALL COMMUTER", sprite: SPRITE.scout, col: 6, row: 55, dialogue: "呢條西南行人天橋直通都會駅商場同調景嶺港鐵站，落堂食飯搭車都超方便！" },
      { name: "SAO MENTOR", sprite: SPRITE.nurse, col: 10, row: 21, dialogue: "A111 學生發展處 (SAO) 支援學會活動同比賽資助！記得亦可以上中間 60 米天梯直飛 7/F 空中平台！" },
    ],
    itemPickups: [
      { id: "route1-item-1", col: 12, row: 9, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Student Union (A111c) event flyer bonus!" },
      { id: "route1-item-2", col: 31, row: 23, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Developer toolkit inside A112 Apple Shop!" },
      { id: "route1-item-3", col: 54, row: 11, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Found inside B114 Studio!" },
      { id: "route1-item-4", col: 66, row: 11, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Hidden corner capsule in B113!" },
      { id: "route1-item-5", col: 54, row: 27, kind: "coffee", amount: 30, label: "Electrolyte Boost (+30 XP)", note: "Refreshment inside B115–116 Fitness Zone!" },
      { id: "route1-item-6", col: 15, row: 51, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Craft supply box inside D113 Accessories Studio!" },
      { id: "route1-item-7", col: 25, row: 51, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Quality testing log inside D112 QA Lab!" },
      { id: "route1-item-8", col: 29, row: 71, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Poolside south deck beside D114 Swimming Pool!" },
      { id: "route1-item-9", col: 64, row: 67, kind: "bonus_xp", amount: 30, label: "+30 Bonus XP", note: "Three-point corner stash in C112 Basketball Court!" },
      { id: "route1-item-10", col: 77, row: 45, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Mid-span capsule on the 1/F Link-Bridge to LW113!" },
      { id: "route1-item-11", col: 88, row: 18, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Found in IVE 1/F LW110!" },
      { id: "route1-item-12", col: 102, row: 25, kind: "coffee", amount: 30, label: "Campus Cold Brew (+30 XP)", note: "Picked up inside IVE LW112!" },
    ],
  },

  floor_2f: {
    npcs: [
      { name: "AUDIO ENGINEER", sprite: SPRITE.hiker, col: 20, row: 17, dialogue: "A216 同 A217 係專業錄音及混音室，隔音牆設計好講究，行過北面天台長廊風景一樣咁靚！" },
      { name: "PRODUCT DESIGNER", sprite: SPRITE.leader, col: 54, row: 18, dialogue: "B217 同 B218 連接住 2/F 天橋！留意二樓只有 A/B 北翼同李惠利相通，2C 同 2D 係獨立柱嚟㗎。" },
      { name: "BRIDGE STUDENT", sprite: SPRITE.scout, col: 71, row: 30, dialogue: "企喺 2/F 連接天橋中間望落去就係地下廣場！向東一步就切換到 IVE 李惠利升降機區啦！" },
      { name: "ROOFTOP SKETCHER", sprite: SPRITE.rival, col: 36, row: 5, dialogue: "我最鍾意喺二樓北面露天長廊寫生！由 A216 一直行到 B217 吹住海風好寫意。" },
      { name: "IVE LAB TECH", sprite: SPRITE.prof, col: 101, row: 22, dialogue: "李惠利二樓 (LW2) 有 LW214–LW220 多間工程及資訊科技實驗室，南面仲有 LW221 大型工場！" },
      { name: "CERAMIC APPRENTICE", sprite: SPRITE.nurse, col: 22, row: 25, dialogue: "A220 係二樓最大嘅設計工作坊！做完模型可以沿樓梯落 1/F 或者搭 A 座升降機上 3A。" },
      { name: "WORKSHOP MENTOR", sprite: SPRITE.hiker, col: 83, row: 59, dialogue: "LW221 係李惠利二樓南翼大工場，機器設備齊全，好多跨學科作品都係喺呢度誕生！" },
    ],
    itemPickups: [
      { id: "floor_2f-item-1", col: 15, row: 5, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Breezy sketchbook find on 2/F North Promenade!" },
      { id: "floor_2f-item-2", col: 55, row: 5, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "East end of 2/F North Rooftop Promenade!" },
      { id: "floor_2f-item-3", col: 30, row: 16, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Acoustic patch kit inside A217!" },
      { id: "floor_2f-item-4", col: 31, row: 25, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Compact stash inside A219!" },
      { id: "floor_2f-item-5", col: 19, row: 25, kind: "coffee", amount: 30, label: "Studio Pour-Over (+30 XP)", note: "Design sprint coffee inside A220!" },
      { id: "floor_2f-item-6", col: 45, row: 18, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Prototype drawer inside B218!" },
      { id: "floor_2f-item-7", col: 82, row: 11, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Found in IVE LW216!" },
      { id: "floor_2f-item-8", col: 101, row: 10, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Top-east corner inside LW216a!" },
      { id: "floor_2f-item-9", col: 83, row: 25, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Lab note inside LW214!" },
      { id: "floor_2f-item-10", col: 102, row: 35, kind: "coffee", amount: 30, label: "Matcha Latte (+30 XP)", note: "Study break pick-me-up in LW220!" },
      { id: "floor_2f-item-11", col: 82, row: 64, kind: "cloud_balls", amount: 3, label: "+3 Deploy Tokens", note: "Hidden deep in south LW221 Workshop!" },
    ],
  },

  forest: {
    npcs: [
      { name: "LRC LIBRARIAN", sprite: SPRITE.nurse, col: 43, row: 62, dialogue: "歡迎嚟到 D724 LRC 學習資源中心！呢度藏有過萬本設計、建築同雲端技術專書，仲有安靜自修區！" },
      { name: "JEWELLERY ARTISAN", sprite: SPRITE.leader, col: 87, row: 15, dialogue: "過咗 7/F 天橋就係李惠利珠寶設計翼！LW777 同 LW779 鑄造工場專精貴金屬工藝同 3D 珠寶打印。" },
      { name: "STUDIO LEAD", sprite: SPRITE.prof, col: 28, row: 22, dialogue: "A707 中央設計室三面環繞住採光天井，自然光灑落嚟最啱做模型同建築透視圖！" },
      { name: "TABLETOP RUNNER", sprite: SPRITE.rival, col: 55, row: 11, dialogue: "七樓係 HKDI 著名嘅『空中懸浮平台 (Floating Tabletop)』起點！四座電梯核心筒支撐住成個大型平台。" },
      { name: "ESCALATOR GUIDE", sprite: SPRITE.scout, col: 37, row: 39, dialogue: "前面就係 60 米長天梯第二段出口！搭呢條天梯可以由 1/F 高低台一口氣直上 7/F，慳返唔少時間！" },
      { name: "C714 DESIGNER", sprite: SPRITE.hiker, col: 69, row: 52, dialogue: "東翼 C714a 連住南面轉角 C714 工作室，望出去就係將軍澳海景同 7/F 連接天橋！" },
      { name: "IVE 7F STUDENT", sprite: SPRITE.scout, col: 95, row: 52, dialogue: "LW782 Pro-Act 珠寶中心同 LW781 工場成日都有作品展，行完記得搭 IVE 電梯上 8/F HKIIT 總部！" },
    ],
    itemPickups: [
      { id: "forest-item-1", col: 10, row: 7, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "NW corner studio A702 cache!" },
      { id: "forest-item-2", col: 27, row: 7, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Found on a drafting table in A701!" },
      { id: "forest-item-3", col: 58, row: 7, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "North Wing B708 design supply!" },
      { id: "forest-item-4", col: 9, row: 30, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "West gallery A705 studio find!" },
      { id: "forest-item-5", col: 59, row: 28, kind: "coffee", amount: 30, label: "Tabletop Espresso (+30 XP)", note: "Studio B712 caffeine boost!" },
      { id: "forest-item-6", col: 18, row: 53, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Quiet study desk in D721!" },
      { id: "forest-item-7", col: 18, row: 69, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Reading alcove in D723 LRC!" },
      { id: "forest-item-8", col: 44, row: 69, kind: "bonus_xp", amount: 35, label: "+35 Bonus XP", note: "Rare cloud architecture handbook in D724 LRC!" },
      { id: "forest-item-9", col: 58, row: 57, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Tower C core studio C717 pickup!" },
      { id: "forest-item-10", col: 64, row: 69, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Corner studio C714 bonus!" },
      { id: "forest-item-11", col: 102, row: 18, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Polished gem capsule in LW779 Casting Lab!" },
      { id: "forest-item-12", col: 102, row: 56, kind: "coffee", amount: 30, label: "Artisan Tea (+30 XP)", note: "Break time refresh in LW781!" },
    ],
  },

  ridge: {
    npcs: [
      { name: "HKIIT LEAD", sprite: SPRITE.prof, col: 103, row: 51, dialogue: "歡迎嚟到 LW896 香港資訊科技學院 (HKIIT) 總部！雲端運算、AI、網絡安全同互動媒體精英都雲集於此！" },
      { name: "ANIMATION MENTOR", sprite: SPRITE.rival, col: 42, row: 22, dialogue: "B816 動畫室旁邊就係 B817 中央伺服器房同 B818 FM200 機房，全校渲染農場同網絡骨幹靠晒佢哋！" },
      { name: "MEDIA PRODUCER", sprite: SPRITE.leader, col: 59, row: 60, dialogue: "呢度係 C822 互動媒體工作室！3×3 互動屏幕牆、VR 攝影機同實時轉播台一應俱全，仲可以開 360° 實景睇！" },
      { name: "DRAWING TUTOR", sprite: SPRITE.nurse, col: 31, row: 22, dialogue: "A809 同 A810 係八樓繪圖及設計室，隔離就係 A 座電梯核心筒同大片中庭採光天井。" },
      { name: "TUTORIAL STUDENT", sprite: SPRITE.scout, col: 88, row: 22, dialogue: "李惠利八樓呢邊 LW883–LW888 係六間 2×3 整齊排列嘅導修室，每日好多小組喺呢度做雲端專案簡報！" },
      { name: "ARCHIVE CURATOR", sprite: SPRITE.prof, col: 20, row: 56, dialogue: "D827 設計室同 D829 時裝檔案庫珍藏咗歷屆師生嘅珍貴設計圖稿同布料標本！" },
      { name: "HKDI STAFF", sprite: SPRITE.nurse, col: 45, row: 70, dialogue: "南面長廊呢整排係 C819 HKDI 院長及教職員辦公室，連住東翼 C819e，管理成間學院嘅設計課程！" },
      { name: "EAST WING STUDENT", sprite: SPRITE.hiker, col: 98, row: 19, dialogue: "LW891–LW895 呢條三格闊走廊好寬敞，行完課室記住去 LW897 搵老師傾下畢業專題！" },
    ],
    itemPickups: [
      { id: "ridge-item-1", col: 8, row: 7, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Found in A804 North Studio!" },
      { id: "ridge-item-2", col: 35, row: 7, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Sketch folder in A801!" },
      { id: "ridge-item-3", col: 67, row: 7, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "NE corner studio B812 supply!" },
      { id: "ridge-item-4", col: 7, row: 46, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "West wing D823 studio find!" },
      { id: "ridge-item-5", col: 42, row: 29, kind: "cloud_balls", amount: 3, label: "+3 Deploy Tokens", note: "High-security cache in B817 Server Room!" },
      { id: "ridge-item-6", col: 48, row: 36, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Cooling sensor check in B818 FM200!" },
      { id: "ridge-item-7", col: 28, row: 59, kind: "bonus_xp", amount: 30, label: "+30 Bonus XP", note: "Archival design blueprint inside D829!" },
      { id: "ridge-item-8", col: 41, row: 59, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Studio lighting kit in D833!" },
      { id: "ridge-item-9", col: 69, row: 55, kind: "coffee", amount: 30, label: "Staff Room Espresso (+30 XP)", note: "Fresh roast in C819e East Wing!" },
      { id: "ridge-item-10", col: 88, row: 8, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Drawing board find in LW889!" },
      { id: "ridge-item-11", col: 83, row: 24, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Tutorial room LW885 study pack!" },
      { id: "ridge-item-12", col: 104, row: 22, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Classroom LW893 whiteboard bonus!" },
      { id: "ridge-item-13", col: 87, row: 54, kind: "coffee", amount: 35, label: "HKIIT Tech Roast (+35 XP)", note: "Developer fuel inside LW897 HKIIT Staff!" },
    ],
  },

  sanctuary: {
    npcs: [
      { name: "TENNIS COACH", sprite: SPRITE.hiker, col: 90, row: 29, dialogue: "LW998 天台網球場開揚又涼爽！中間塊網係實體阻擋㗎，記住行兩邊邊線繞去北半場！" },
      { name: "BBQ PITMASTER", sprite: SPRITE.rival, col: 102, row: 23, dialogue: "李惠利九樓天台 BBQ 燒烤場最啱同學聯誼！炭爐已經燒紅晒，行過嚟聞下香味先啦！" },
      { name: "SKYLINE PHOTOGRAPHER", sprite: SPRITE.scout, col: 21, row: 16, dialogue: "由 A9F 天台大樓望出去成個調景嶺同維港東景一覽無遺！上一層 10A 仲有獨立頂層大樓！" },
      { name: "ROOFTOP GARDENER", sprite: SPRITE.nurse, col: 24, row: 35, dialogue: "九樓空中花園嘅綠化草坪幫大樓降溫節能，四周有四座對稱天台大樓同三個採光天井。" },
      { name: "BRIDGE WATCHER", sprite: SPRITE.leader, col: 78, row: 34, dialogue: "呢條係全校最高嘅 9/F 連接天橋！留意李惠利止於九樓，要去 10A–10D 就要返西面搭 HKDI 升降機！" },
      { name: "LOUNGE HOST", sprite: SPRITE.prof, col: 100, row: 57, dialogue: "LW999 教職員休息室氣氛寧靜舒適，辛苦晒各位收集徽章嘅同學，飲杯茶再衝最後十樓啦！" },
    ],
    itemPickups: [
      { id: "sanctuary-item-1", col: 15, row: 14, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Roof Pavilion A9F lookout cache!" },
      { id: "sanctuary-item-2", col: 60, row: 15, kind: "bonus_xp", amount: 30, label: "+30 Bonus XP", note: "Language Centre B940 study reward!" },
      { id: "sanctuary-item-3", col: 20, row: 57, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Fashion & Image Design (D938 FID) atelier box!" },
      { id: "sanctuary-item-4", col: 59, row: 60, kind: "bonus_xp", amount: 30, label: "+30 Bonus XP", note: "Product & Interior Design (C936 PID) model prize!" },
      { id: "sanctuary-item-5", col: 7, row: 35, kind: "coffee", amount: 30, label: "Sky Terrace Cold Brew (+30 XP)", note: "Breezy west terrace refreshment!" },
      { id: "sanctuary-item-6", col: 41, row: 9, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "North rooftop promenade capsule!" },
      { id: "sanctuary-item-7", col: 41, row: 66, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "South rooftop walkway find!" },
      { id: "sanctuary-item-8", col: 90, row: 14, kind: "cloud_balls", amount: 3, label: "+3 Deploy Tokens", note: "North baseline ace inside LW998 Tennis Court!" },
      { id: "sanctuary-item-9", col: 103, row: 17, kind: "coffee", amount: 35, label: "BBQ Honey Wings (+35 XP)", note: "Fresh off the grill in 9/F BBQ Area!" },
      { id: "sanctuary-item-10", col: 85, row: 56, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Quiet IVE 9/F south terrace corner!" },
      { id: "sanctuary-item-11", col: 103, row: 61, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Staff Common Room (LW999) gift!" },
    ],
  },

  harbor: {
    npcs: [
      { name: "CLOUD LAB MENTOR", sprite: SPRITE.prof, col: 48, row: 25, dialogue: "歡迎嚟到 LW332 雲端創新應用中心！呢度係世界技能大賽雲端運算香港代表訓練基地，行埋隔離標記就可以開 360° 實景！" },
      { name: "HKIIT DEV LEAD", sprite: SPRITE.leader, col: 45, row: 44, dialogue: "LW333 係 HKIIT 資訊科技學院辦公室！想了解 GCP、Kubernetes 同 AI 課程，隨時過嚟搵我哋傾！" },
      { name: "LANG TUTOR", sprite: SPRITE.nurse, col: 31, row: 41, dialogue: "LW334 語文中心幫同學提升技術演講同英文溝通技巧，上國際雲端比賽一樣無難度！" },
    ],
    itemPickups: [
      { id: "harbor-item-1", col: 31, row: 7, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Computer Lab LW326 workstation stash!" },
      { id: "harbor-item-2", col: 45, row: 13, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Lab notes inside LW330!" },
      { id: "harbor-item-3", col: 43, row: 25, kind: "cloud_balls", amount: 3, label: "+3 Deploy Tokens", note: "WorldSkills Cloud Innovation Lab (LW332) bonus!" },
      { id: "harbor-item-4", col: 31, row: 31, kind: "coffee", amount: 30, label: "Dev Espresso (+30 XP)", note: "Late-night coding fuel in LW322!" },
    ],
  },

  lw4: {
    npcs: [
      { name: "MECHANICS TUTOR", sprite: SPRITE.hiker, col: 31, row: 19, dialogue: "LW436 應用力學同 LW437 精密儀器工場設備專業，工程系同學成日喺度做實測！" },
      { name: "MARKETING LEAD", sprite: SPRITE.leader, col: 45, row: 8, dialogue: "LW438 市場實習室同 LW439 銷售中心模擬真實零售環境，將商業數據分析學以致用！" },
    ],
    itemPickups: [
      { id: "lw4-item-1", col: 31, row: 9, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Calibration kit in LW437!" },
      { id: "lw4-item-2", col: 45, row: 26, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Creative brief in LW440!" },
      { id: "lw4-item-3", col: 31, row: 42, kind: "coffee", amount: 30, label: "BA Office Coffee (+30 XP)", note: "Found in LW442 BA Dept!" },
      { id: "lw4-item-4", col: 45, row: 41, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "LW441 Dept Office resource pack!" },
    ],
  },

  lw5: {
    npcs: [
      { name: "CNC SPECIALIST", sprite: SPRITE.hiker, col: 31, row: 9, dialogue: "LW545 CAE 電腦輔助工程工場結合 CAD 設計同數控加工，精準度講究毫米之間！" },
      { name: "PRINT ARTIST", sprite: SPRITE.rival, col: 45, row: 44, dialogue: "LW552 印刷工作室可以印製海報、絲印同包裝樣板，設計系同工程系同學都好鍾意用！" },
    ],
    itemPickups: [
      { id: "lw5-item-1", col: 31, row: 20, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Machined token in LW544!" },
      { id: "lw5-item-2", col: 45, row: 7, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Found in LW547 Classroom!" },
      { id: "lw5-item-3", col: 45, row: 27, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Study pack in LW551!" },
      { id: "lw5-item-4", col: 31, row: 42, kind: "coffee", amount: 30, label: "Language Lounge Tea (+30 XP)", note: "Warm tea in LW553!" },
    ],
  },

  lw6: {
    npcs: [
      { name: "OPTICS RESEARCHER", sprite: SPRITE.prof, col: 31, row: 7, dialogue: "六樓係應用光學專層！LW657 光學製造同 LW655 電光實驗室培養咗好多專業視光工程師。" },
      { name: "LENS CRAFTER", sprite: SPRITE.nurse, col: 45, row: 44, dialogue: "LW663 應用光學工場齊備精密驗光儀器，再上一層就係獨特嘅 LW6M 鐘錶閣樓！" },
    ],
    itemPickups: [
      { id: "lw6-item-1", col: 31, row: 14, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Optical prism found in LW656!" },
      { id: "lw6-item-2", col: 31, row: 29, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "CAD/CAM supply in LW654!" },
      { id: "lw6-item-3", col: 45, row: 18, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Classroom LW660 bonus!" },
      { id: "lw6-item-4", col: 46, row: 42, kind: "coffee", amount: 30, label: "Optics Lab Coffee (+30 XP)", note: "Refill inside LW663!" },
    ],
  },

  lw6m: {
    npcs: [
      { name: "HOROLOGIST", sprite: SPRITE.prof, col: 31, row: 19, dialogue: "LW6M66 鐘錶技術工場同 LW6M65 鐘錶中心係全港罕見嘅瑞士級精密製錶訓練空間！" },
      { name: "EMT LECTURER", sprite: SPRITE.leader, col: 45, row: 41, dialogue: "LW6M74 工程管理系 (EMT) 辦公室同課室就喺呢層閣樓，再搭電梯上一層就到 7/F 天橋啦！" },
    ],
    itemPickups: [
      { id: "lw6m-item-1", col: 31, row: 9, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Found in LW6M67!" },
      { id: "lw6m-item-2", col: 31, row: 29, kind: "cloud_balls", amount: 3, label: "+3 Deploy Tokens", note: "Precision gear case in LW6M65 Watch PDC!" },
      { id: "lw6m-item-3", col: 45, row: 13, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Classroom LW6M70 study bonus!" },
      { id: "lw6m-item-4", col: 31, row: 42, kind: "coffee", amount: 30, label: "Watchmaker Espresso (+30 XP)", note: "Steady hands fuel in LW6M75!" },
    ],
  },

  floor_mf_b: {
    npcs: [
      { name: "PROD TECH", sprite: SPRITE.hiker, col: 50, row: 21, dialogue: "BM06 多媒體製作室 1 專做後期剪接同影像合成！記住只有 B 座升降機到達呢度。" },
      { name: "RECORDS OFFICER", sprite: SPRITE.nurse, col: 38, row: 17, dialogue: "BM08 學生檔案室同 BM07 策劃辦公室都設喺 B 座閣樓，旁邊望過去係綜藝館挑空上層。" },
    ],
    itemPickups: [
      { id: "floor_mf_b-item-1", col: 50, row: 14, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Editing bay stash in BM06!" },
      { id: "floor_mf_b-item-2", col: 37, row: 29, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Meeting notes in BM09!" },
      { id: "floor_mf_b-item-3", col: 44, row: 29, kind: "coffee", amount: 30, label: "Mezzanine Roast (+30 XP)", note: "Coffee mug in BM07 Planning Office!" },
    ],
  },

  floor_mf_cd: {
    npcs: [
      { name: "ENTERPRISE MENTOR", sprite: SPRITE.prof, col: 37, row: 33, dialogue: "DM11 企業中心匯聚咗設計創業團隊同業界夥伴，好多初創原型都係喺呢度對接雲端服務！" },
      { name: "STARTUP FOUNDER", sprite: SPRITE.rival, col: 30, row: 35, dialogue: "由 C 座或者 D 座電梯都可以直接落到嚟南翼閣樓！記得攞埋 DM11 入面嘅創業補給膠囊！" },
    ],
    itemPickups: [
      { id: "floor_mf_cd-item-1", col: 31, row: 28, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Startup pitch deck bonus in DM11!" },
      { id: "floor_mf_cd-item-2", col: 44, row: 36, kind: "bonus_xp", amount: 30, label: "+30 Bonus XP", note: "Enterprise innovation prize in DM11!" },
      { id: "floor_mf_cd-item-3", col: 25, row: 20, kind: "coffee", amount: 30, label: "Founder Flat White (+30 XP)", note: "Lobby espresso bar in M/F C/D!" },
    ],
  },

  floor_mf_ive: {
    npcs: [
      { name: "FSO STAFF", sprite: SPRITE.nurse, col: 44, row: 35, dialogue: "LWM09g 財務及物資供應處 (FSO) 處理全校設備採購同預算，北面 LWM08 仲有大型會議室！" },
      { name: "CONFERENCE HOST", sprite: SPRITE.leader, col: 44, row: 14, dialogue: "LWM08 會議室經常舉辦跨院系研討會！留意西面係 LW001–003 演講廳挑空空間。" },
    ],
    itemPickups: [
      { id: "floor_mf_ive-item-1", col: 45, row: 10, kind: "bonus_xp", amount: 25, label: "+25 Bonus XP", note: "Conference folder in LWM08!" },
      { id: "floor_mf_ive-item-2", col: 31, row: 32, kind: "cloud_balls", amount: 2, label: "+2 Deploy Tokens", note: "Foundation Design kit in LWM09k!" },
      { id: "floor_mf_ive-item-3", col: 31, row: 41, kind: "coffee", amount: 30, label: "Secretariat Tea (+30 XP)", note: "Hospitality boost in LWM09!" },
      { id: "floor_mf_ive-item-4", col: 43, row: 44, kind: "bonus_xp", amount: 30, label: "+30 Bonus XP", note: "Principal's commendation in LWM09b!" },
    ],
  },
};

// ===========================================================================
// Audited Campus Exterior & Corridor Props (`sc.props[]`)
//   - Exact integer tile coordinates `(col, row)` rendered at `(col + 0.5) * TILE_SIZE`
//   - `solid: true` blocks movement/BFS/roaming; `solid: false` ONLY for walk-under archways
//   - STRICT REALISM RULES:
//       * Every indoor (`!outdoor`) prop sits flush against a solid `=` wall (ZERO mid-corridor vending machines!)
//       * Zero solid props overlap or sit adjacent to doorways, gates, lift landings, spawns, NPCs, or itemPickups
//       * All 256 rooms, gates, landmarks, 96 NPCs & 101 itemPickups remain 100% BFS-reachable WITH solid props blocking!
// ===========================================================================
const CAMPUS_PROPS_DATA = {
  cloudstarter: [
    // Outdoor Design Boulevard & MTR Exit A2 (rows 34..35 north edge & row 41 south edge; rows 36..40 wide open!)
    { name: "mtr_exit_a2", col: 6, row: 34, maxW: 138, maxH: 124, solid: true, outdoor: true },
    { name: "hkdi_black_monolith", col: 4, row: 41, maxW: 74, maxH: 104, solid: true, outdoor: true },
    { name: "tower_letter_a", col: 13, row: 34, maxW: 62, maxH: 86, solid: true, outdoor: true },
    { name: "tower_letter_b", col: 56, row: 34, maxW: 60, maxH: 84, solid: true, outdoor: true },
    { name: "tower_letter_c", col: 57, row: 41, maxW: 60, maxH: 84, solid: true, outdoor: true },
    { name: "tower_letter_d", col: 26, row: 41, maxW: 60, maxH: 84, solid: true, outdoor: true },
    { name: "hkdi_green_umbrella", col: 26, row: 35, maxW: 98, maxH: 96, solid: true, outdoor: true },
    { name: "hkdi_campus_board", col: 31, row: 35, maxW: 56, maxH: 98, solid: true, outdoor: true },
    { name: "hkdi_digital_wall", col: 49, row: 41, maxW: 68, maxH: 94, solid: true, outdoor: true },
    { name: "corridor_bench", col: 64, row: 41, maxW: 72, maxH: 56, solid: true, outdoor: true },
    { name: "hkdi_hedge_tree", col: 69, row: 41, maxW: 68, maxH: 88, solid: true, outdoor: true },
    // Open-air Ground Courtyard trees & benches (col 76 center strip; cols 74..75 & 78..79 wide open!)
    { name: "plaza_tree", col: 76, row: 8, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "hkdi_hedge_tree", col: 76, row: 13, maxW: 68, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 76, row: 17, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "corridor_bench", col: 76, row: 23, maxW: 72, maxH: 56, solid: true, outdoor: true },
    { name: "plaza_tree", col: 76, row: 29, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 76, row: 48, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "corridor_bench", col: 76, row: 53, maxW: 72, maxH: 56, solid: true, outdoor: true },
    { name: "plaza_tree", col: 76, row: 58, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "hkdi_hedge_tree", col: 76, row: 63, maxW: 68, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 76, row: 68, maxW: 76, maxH: 88, solid: true, outdoor: true },
    // Indoor wall-hugging foyer & lobby amenities (every one flush against `=`, incl. Wave-5 GCP installations!)
    { name: "gcp_console_kiosk", col: 35, row: 32, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_console_kiosk", col: 85, row: 35, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_arch_board", col: 7, row: 42, maxW: 66, maxH: 82, solid: true },
    { name: "gcp_rollup_banner", col: 15, row: 33, maxW: 54, maxH: 86, solid: true },
    { name: "gcp_tpu_rack", col: 56, row: 16, maxW: 58, maxH: 82, solid: true },
    { name: "gcp_sre_monitor", col: 79, row: 15, maxW: 60, maxH: 76, solid: true },
    { name: "recycle_bin", col: 72, row: 42, maxW: 68, maxH: 56, solid: true },
    { name: "recycle_bin", col: 98, row: 42, maxW: 68, maxH: 56, solid: true },
    { name: "water_dispenser", col: 16, row: 11, maxW: 54, maxH: 74, solid: true },
    { name: "water_dispenser", col: 103, row: 31, maxW: 54, maxH: 74, solid: true },
    { name: "vending", col: 62, row: 19, maxW: 58, maxH: 78, solid: true },
    { name: "student_easel", col: 31, row: 45, maxW: 60, maxH: 80, solid: true },
    { name: "student_easel", col: 62, row: 54, maxW: 60, maxH: 80, solid: true },
    { name: "study_pod", col: 53, row: 14, maxW: 72, maxH: 68, solid: true },
    { name: "study_pod", col: 42, row: 42, maxW: 72, maxH: 68, solid: true },
    { name: "plant", col: 16, row: 30, maxW: 48, maxH: 62, solid: true },
    { name: "plant", col: 61, row: 47, maxW: 48, maxH: 62, solid: true },
  ],

  route1: [
    // Walk-under SW Shopping Mall footbridge archway
    { name: "hkdi_footbridge_arch", col: 5, row: 53, maxW: 120, maxH: 120, solid: false, outdoor: true },
    // Indoor wall-hugging podium & foyer amenities + Wave-5 GCP installations (ZERO decorative stairs, ZERO mid-corridor props!)
    { name: "gcp_arch_board", col: 45, row: 43, maxW: 66, maxH: 86, solid: true },
    { name: "gcp_console_kiosk", col: 50, row: 43, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_console_kiosk", col: 89, row: 32, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 81, row: 42, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_sre_monitor", col: 53, row: 18, maxW: 60, maxH: 76, solid: true },
    { name: "gcp_rollup_banner", col: 36, row: 19, maxW: 54, maxH: 86, solid: true },
    { name: "corridor_bench", col: 48, row: 59, maxW: 72, maxH: 56, solid: true },
    { name: "corridor_bench", col: 83, row: 32, maxW: 72, maxH: 56, solid: true },
    { name: "corridor_bench", col: 63, row: 60, maxW: 72, maxH: 56, solid: true },
    { name: "water_dispenser", col: 49, row: 18, maxW: 54, maxH: 74, solid: true },
    { name: "water_dispenser", col: 17, row: 45, maxW: 54, maxH: 74, solid: true },
    { name: "vending", col: 55, row: 43, maxW: 58, maxH: 78, solid: true },
    { name: "recycle_bin", col: 22, row: 12, maxW: 68, maxH: 56, solid: true },
    { name: "recycle_bin", col: 85, row: 42, maxW: 68, maxH: 56, solid: true },
    { name: "study_pod", col: 65, row: 18, maxW: 72, maxH: 68, solid: true },
    { name: "study_pod", col: 91, row: 42, maxW: 72, maxH: 68, solid: true },
    { name: "student_easel", col: 13, row: 29, maxW: 60, maxH: 80, solid: true },
    { name: "student_easel", col: 23, row: 58, maxW: 60, maxH: 80, solid: true },
    { name: "plant", col: 47, row: 4, maxW: 48, maxH: 62, solid: true },
    { name: "plant", col: 30, row: 54, maxW: 48, maxH: 62, solid: true },
  ],

  floor_2f: [
    // Outdoor 2/F North Rooftop Promenade (rows 4..6)
    { name: "plaza_tree", col: 20, row: 4, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 46, row: 4, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "student_easel", col: 30, row: 6, maxW: 60, maxH: 80, solid: true, outdoor: true },
    { name: "corridor_bench", col: 54, row: 4, maxW: 72, maxH: 56, solid: true, outdoor: true },
    // Indoor wall-hugging 2A/2B & IVE LW2 foyer amenities + Wave-5 GCP installations
    { name: "hkdi_sculpture", col: 46, row: 38, maxW: 76, maxH: 88, solid: true },
    { name: "gcp_console_kiosk", col: 38, row: 38, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 65, row: 28, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 75, row: 30, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_arch_board", col: 83, row: 30, maxW: 66, maxH: 82, solid: true },
    { name: "gcp_rollup_banner", col: 36, row: 16, maxW: 54, maxH: 86, solid: true },
    { name: "study_pod", col: 17, row: 30, maxW: 72, maxH: 68, solid: true },
    { name: "study_pod", col: 41, row: 30, maxW: 72, maxH: 68, solid: true },
    { name: "water_dispenser", col: 5, row: 24, maxW: 54, maxH: 74, solid: true },
    { name: "recycle_bin", col: 54, row: 42, maxW: 68, maxH: 56, solid: true },
    { name: "student_easel", col: 5, row: 34, maxW: 60, maxH: 80, solid: true },
    { name: "hkdi_digital_wall", col: 64, row: 27, maxW: 64, maxH: 88, solid: true },
    { name: "corridor_bench", col: 78, row: 30, maxW: 72, maxH: 56, solid: true },
    { name: "water_dispenser", col: 94, row: 13, maxW: 54, maxH: 74, solid: true },
    { name: "recycle_bin", col: 88, row: 48, maxW: 68, maxH: 56, solid: true },
    { name: "plant", col: 91, row: 69, maxW: 48, maxH: 62, solid: true },
  ],

  forest: [
    // 7/F Tabletop — 100% indoor wall-hugging against blank room & Tower Core walls + Wave-5 GCP installations
    { name: "corridor_bench", col: 72, row: 11, maxW: 72, maxH: 56, solid: true },
    { name: "corridor_bench", col: 56, row: 32, maxW: 72, maxH: 56, solid: true },
    { name: "corridor_bench", col: 40, row: 49, maxW: 72, maxH: 56, solid: true },
    { name: "gcp_console_kiosk", col: 52, row: 22, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_console_kiosk", col: 89, row: 31, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 73, row: 28, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 92, row: 31, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_arch_board", col: 56, row: 24, maxW: 66, maxH: 82, solid: true },
    { name: "gcp_sre_monitor", col: 61, row: 48, maxW: 60, maxH: 76, solid: true },
    { name: "gcp_rollup_banner", col: 96, row: 46, maxW: 54, maxH: 86, solid: true },
    // LW 7/F Open-Air Student Terrace round white café tables (clusters overlooking HKDI diagrid canyon beside yellow locker wall!)
    { name: "cafe_table", col: 82, row: 39, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "cafe_table", col: 86, row: 39, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "cafe_table", col: 90, row: 39, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "cafe_table", col: 84, row: 42, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "cafe_table", col: 88, row: 42, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "study_pod", col: 64, row: 24, maxW: 72, maxH: 68, solid: true },
    { name: "study_pod", col: 35, row: 55, maxW: 72, maxH: 68, solid: true },
    { name: "student_easel", col: 13, row: 19, maxW: 60, maxH: 80, solid: true },
    { name: "student_easel", col: 36, row: 22, maxW: 60, maxH: 80, solid: true },
    { name: "water_dispenser", col: 25, row: 29, maxW: 54, maxH: 74, solid: true },
    { name: "water_dispenser", col: 94, row: 22, maxW: 54, maxH: 74, solid: true },
    { name: "recycle_bin", col: 10, row: 42, maxW: 68, maxH: 56, solid: true },
    { name: "recycle_bin", col: 80, row: 44, maxW: 68, maxH: 56, solid: true },
    { name: "vending", col: 63, row: 40, maxW: 58, maxH: 78, solid: true },
    { name: "sofa", col: 50, row: 49, maxW: 72, maxH: 56, solid: true },
    { name: "plant", col: 65, row: 39, maxW: 48, maxH: 62, solid: true },
    { name: "plant", col: 105, row: 44, maxW: 48, maxH: 62, solid: true },
  ],

  ridge: [
    // 8/F Tabletop (SRE & HKIIT Cloud Core) — 100% indoor wall-hugging + Wave-5 GCP installations
    { name: "corridor_bench", col: 69, row: 11, maxW: 72, maxH: 56, solid: true },
    { name: "corridor_bench", col: 18, row: 64, maxW: 72, maxH: 56, solid: true },
    { name: "corridor_bench", col: 54, row: 64, maxW: 72, maxH: 56, solid: true },
    { name: "corridor_bench", col: 87, row: 36, maxW: 72, maxH: 56, solid: true },
    { name: "gcp_console_kiosk", col: 53, row: 23, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_console_kiosk", col: 103, row: 46, maxW: 56, maxH: 86, solid: true },
    // LW 8/F Open-Air Balcony round white café tables tucked along the east railing overlooking the 7/F terrace void!
    { name: "cafe_table", col: 92, row: 42, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "cafe_table", col: 92, row: 45, maxW: 64, maxH: 56, solid: true, outdoor: true },
    // Real-photo HKDI 8/F East Student Lounge (directly west of 8/F skybridge doors): 3 glass-wall vending machines + round white café tables + recycling bin!
    { name: "vending", col: 73, row: 28, maxW: 58, maxH: 78, solid: true },
    { name: "vending", col: 73, row: 30, maxW: 58, maxH: 78, solid: true },
    { name: "vending", col: 73, row: 32, maxW: 58, maxH: 78, solid: true },
    { name: "cafe_table", col: 67, row: 41, maxW: 64, maxH: 56, solid: true },
    { name: "cafe_table", col: 70, row: 41, maxW: 64, maxH: 56, solid: true },
    { name: "cafe_table", col: 69, row: 36, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "cafe_table", col: 69, row: 39, maxW: 64, maxH: 56, solid: true, outdoor: true },
    { name: "recycle_bin", col: 73, row: 41, maxW: 64, maxH: 52, solid: true },
    // Real-photo HKDI 8/F East Perimeter Study Gallery: white student locker banks + rows of long study tables along east facade!
    { name: "bookshelf", col: 73, row: 14, maxW: 58, maxH: 64, solid: true },
    { name: "bookshelf", col: 73, row: 16, maxW: 58, maxH: 64, solid: true },
    { name: "study_table", col: 73, row: 19, maxW: 62, maxH: 56, solid: true },
    { name: "study_table", col: 73, row: 22, maxW: 62, maxH: 56, solid: true },
    { name: "study_table", col: 73, row: 25, maxW: 62, maxH: 56, solid: true },
    // Real-photo Tower B illuminated glass art vitrine displays overlooking the central atrium!
    { name: "pedestal", col: 48, row: 32, maxW: 56, maxH: 64, solid: true },
    { name: "pedestal", col: 51, row: 32, maxW: 56, maxH: 64, solid: true },
    { name: "pedestal", col: 55, row: 23, maxW: 56, maxH: 64, solid: true },
    { name: "pedestal", col: 65, row: 21, maxW: 56, maxH: 64, solid: true },
    // Real-photo Tower C twin blue/white vending bank beside green 'C' core & internal 7/F staircase!
    { name: "vending", col: 65, row: 49, maxW: 58, maxH: 78, solid: true },
    { name: "gcp_bridge_pylon", col: 73, row: 35, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 80, row: 36, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_sre_monitor", col: 43, row: 36, maxW: 60, maxH: 76, solid: true },
    { name: "gcp_tpu_rack", col: 63, row: 41, maxW: 58, maxH: 82, solid: true },
    { name: "gcp_arch_board", col: 65, row: 13, maxW: 66, maxH: 82, solid: true },
    { name: "gcp_rollup_banner", col: 19, row: 66, maxW: 54, maxH: 86, solid: true },
    { name: "study_pod", col: 60, row: 11, maxW: 72, maxH: 68, solid: true },
    { name: "study_pod", col: 36, row: 21, maxW: 72, maxH: 68, solid: true },
    { name: "study_pod", col: 99, row: 11, maxW: 72, maxH: 68, solid: true },
    { name: "student_easel", col: 12, row: 18, maxW: 60, maxH: 80, solid: true },
    { name: "student_easel", col: 12, row: 49, maxW: 60, maxH: 80, solid: true },
    { name: "water_dispenser", col: 21, row: 28, maxW: 54, maxH: 74, solid: true },
    { name: "water_dispenser", col: 99, row: 28, maxW: 54, maxH: 74, solid: true },
    { name: "recycle_bin", col: 12, row: 39, maxW: 68, maxH: 56, solid: true },
    { name: "recycle_bin", col: 93, row: 46, maxW: 68, maxH: 56, solid: true },
    { name: "vending", col: 65, row: 51, maxW: 58, maxH: 78, solid: true },
    { name: "sofa", col: 54, row: 40, maxW: 72, maxH: 56, solid: true },
    { name: "hkdi_digital_wall", col: 46, row: 66, maxW: 64, maxH: 88, solid: true },
    { name: "plant", col: 65, row: 59, maxW: 48, maxH: 62, solid: true },
    { name: "plant", col: 105, row: 46, maxW: 48, maxH: 62, solid: true },
  ],

  sanctuary: [
    // Outdoor 9/F Roof Garden trees, benches, sculpture & cafe tables
    { name: "plaza_tree", col: 6, row: 12, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 6, row: 22, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 6, row: 52, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 6, row: 63, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 40, row: 8, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 40, row: 54, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 40, row: 65, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 85, row: 52, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "plaza_tree", col: 85, row: 62, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "corridor_bench", col: 40, row: 29, maxW: 72, maxH: 56, solid: true, outdoor: true },
    { name: "corridor_bench", col: 40, row: 59, maxW: 72, maxH: 56, solid: true, outdoor: true },
    { name: "corridor_bench", col: 85, row: 44, maxW: 72, maxH: 56, solid: true, outdoor: true },
    { name: "hkdi_sculpture", col: 37, row: 5, maxW: 76, maxH: 88, solid: true, outdoor: true },
    { name: "student_easel", col: 29, row: 5, maxW: 60, maxH: 80, solid: true, outdoor: true },
    { name: "cafe_table", col: 53, row: 25, maxW: 68, maxH: 60, solid: true, outdoor: true },
    { name: "cafe_table", col: 20, row: 28, maxW: 68, maxH: 60, solid: true, outdoor: true },
    // Wall-hugging pavilion & IVE terrace amenities + Wave-5 GCP Summit installations
    { name: "gcp_console_kiosk", col: 32, row: 24, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_console_kiosk", col: 93, row: 47, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 73, row: 31, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_bridge_pylon", col: 81, row: 34, maxW: 56, maxH: 86, solid: true },
    { name: "gcp_tpu_rack", col: 72, row: 4, maxW: 58, maxH: 82, solid: true },
    { name: "gcp_arch_board", col: 34, row: 17, maxW: 66, maxH: 82, solid: true },
    { name: "gcp_rollup_banner", col: 81, row: 43, maxW: 54, maxH: 86, solid: true },
    { name: "water_dispenser", col: 100, row: 9, maxW: 54, maxH: 74, solid: true },
    { name: "recycle_bin", col: 73, row: 25, maxW: 68, maxH: 56, solid: true },
    { name: "recycle_bin", col: 84, row: 34, maxW: 68, maxH: 56, solid: true },
    { name: "vending", col: 65, row: 50, maxW: 58, maxH: 78, solid: true },
  ],

  // Independent IVE Wings & M/F Zones: ZERO mid-corridor `col 38` line — strictly wall-hugging! (East lift lobby wall kept 100% clear for LW Stairwell!)
  harbor: [
    { name: "gcp_console_kiosk", col: 38, row: 5, maxW: 54, maxH: 82, solid: true },
    { name: "gcp_tpu_rack", col: 37, row: 22, maxW: 54, maxH: 78, solid: true },
    { name: "gcp_rollup_banner", col: 37, row: 35, maxW: 50, maxH: 80, solid: true },
    { name: "water_dispenser", col: 37, row: 10, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 39, row: 16, maxW: 64, maxH: 52, solid: true },
    { name: "plant", col: 37, row: 29, maxW: 46, maxH: 58, solid: true },
  ],
  lw4: [
    { name: "info_kiosk", col: 38, row: 5, maxW: 54, maxH: 82, solid: true },
    { name: "water_dispenser", col: 37, row: 12, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 39, row: 21, maxW: 64, maxH: 52, solid: true },
    { name: "vending", col: 37, row: 26, maxW: 54, maxH: 74, solid: true },
  ],
  lw5: [
    { name: "info_kiosk", col: 38, row: 5, maxW: 54, maxH: 82, solid: true },
    { name: "water_dispenser", col: 37, row: 12, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 39, row: 25, maxW: 64, maxH: 52, solid: true },
    { name: "plant", col: 37, row: 27, maxW: 46, maxH: 58, solid: true },
  ],
  lw6: [
    { name: "info_kiosk", col: 38, row: 5, maxW: 54, maxH: 82, solid: true },
    { name: "water_dispenser", col: 37, row: 11, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 39, row: 16, maxW: 64, maxH: 52, solid: true },
    { name: "plant", col: 37, row: 27, maxW: 46, maxH: 58, solid: true },
  ],
  lw6m: [
    { name: "info_kiosk", col: 38, row: 5, maxW: 54, maxH: 82, solid: true },
    { name: "water_dispenser", col: 37, row: 13, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 39, row: 21, maxW: 64, maxH: 52, solid: true },
    { name: "vending", col: 37, row: 26, maxW: 54, maxH: 74, solid: true },
  ],
  floor_mf_b: [
    { name: "info_kiosk", col: 40, row: 10, maxW: 54, maxH: 82, solid: true },
    { name: "water_dispenser", col: 35, row: 10, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 46, row: 11, maxW: 64, maxH: 52, solid: true },
    { name: "plant", col: 35, row: 12, maxW: 46, maxH: 58, solid: true },
  ],
  floor_mf_cd: [
    { name: "gcp_console_kiosk", col: 27, row: 17, maxW: 54, maxH: 82, solid: true },
    { name: "gcp_arch_board", col: 35, row: 17, maxW: 62, maxH: 78, solid: true },
    { name: "study_pod", col: 48, row: 17, maxW: 70, maxH: 66, solid: true },
    { name: "water_dispenser", col: 21, row: 22, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 51, row: 27, maxW: 64, maxH: 52, solid: true },
    { name: "corridor_bench", col: 21, row: 35, maxW: 72, maxH: 56, solid: true },
    { name: "student_easel", col: 51, row: 37, maxW: 58, maxH: 76, solid: true },
  ],
  floor_mf_ive: [
    { name: "info_kiosk", col: 38, row: 7, maxW: 54, maxH: 82, solid: true },
    { name: "water_dispenser", col: 37, row: 11, maxW: 50, maxH: 70, solid: true },
    { name: "recycle_bin", col: 39, row: 20, maxW: 64, maxH: 52, solid: true },
    { name: "vending", col: 37, row: 22, maxW: 54, maxH: 74, solid: true },
  ],
};

// ===========================================================================
// Lively Hong Kong College Student NPC Population (`STUDENT_NPCS_DATA`, +107 students!)
//   - Unified 112x78 floors: +10–12 students each across plazas, bridges & major rooms
//   - IVE LW3 (harbor): +5 students (incl. WorldSkills Cloud trainees in LW332!)
//   - IVE 4/F–6M/F & M/F wings: +2 students each (+14)
//   - All 22 standalone HKDI tower pillars (2C/2D, 3A–6D, 10A–10D): +1 studio student each (+22)
//   - Strictly lighthearted Hong Kong campus life, design & GCP study chat (ZERO politics!)
// ===========================================================================
const STUDENT_NPCS_DATA = {
  cloudstarter: [
    { name: "STUDENT CHLOE (IT114115)", sprite: SPRITE.studentCyan, col: 66, row: 29, dialogue: "我係 IT114115 同學！落堂梗係嚟 B002 Pacific Coffee 飲杯凍美式，順便溫習 Cloud Run 同 Load Balancing！" },
    { name: "STUDENT JAYDEN (HKDI)", sprite: SPRITE.studentAmber, col: 70, row: 29, dialogue: "喺 Pacific Coffee 傾完設計概念，陣間行去 D001 Gallery 睇畢業展模型！" },
    { name: "STUDENT WING (HKIIT)", sprite: SPRITE.studentIndigo, col: 102, row: 48, dialogue: "Food+ 個招牌焗豬扒飯真係唔錯！食飽我就搭 IVE 電梯上 3/F LW332 練 Kubernetes lab！" },
    { name: "STUDENT YAN (Fashion)", sprite: SPRITE.studentRose, col: 19, row: 48, dialogue: "D001 HKDI Gallery 嘅建築模型好震撼，特別係『飄浮白紙』嘅空中懸浮設計！" },
    { name: "STUDENT MARCUS (HKDI)", sprite: SPRITE.studentAmber, col: 11, row: 35, dialogue: "朝早由調景嶺站 A2 出口行過嚟只係兩分鐘，設計大道吹住海風好精神！" },
    { name: "STUDENT SUKI (Media)", sprite: SPRITE.studentCoral, col: 33, row: 38, dialogue: "喺設計大道畫速寫最正，四座玻璃塔樓 A/B/C/D 就像四個獨立嘅 GCP Availability Zones！" },
    { name: "STUDENT BEN (IT114115)", sprite: SPRITE.studentCyan, col: 52, row: 36, dialogue: "同學你好！我啱啱喺設計大道個 GCP Console Kiosk 挑戰完 Cloud Armor 題目，攞咗 Bonus XP！" },
    { name: "STUDENT IVY (Music)", sprite: SPRITE.studentRose, col: 38, row: 14, dialogue: "A004 VTC 綜藝館今日有音樂會綵排，音響環迴立體聲超正！" },
    { name: "STUDENT RYAN (Media)", sprite: SPRITE.studentCoral, col: 56, row: 8, dialogue: "B004 多媒體娛樂工作室嘅舞台燈控台超專業，入面仲可以開 360° 實景參觀！" },
    { name: "STUDENT KEVIN (HKIIT)", sprite: SPRITE.studentEmerald, col: 88, row: 28, dialogue: "我係 Year 1 新生，頭先喺 LW003 上完 Cloud Architecture 導論，準備搭天梯上去 7/F LRC！" },
    { name: "STUDENT TINA (HKDI)", sprite: SPRITE.studentAmber, col: 21, row: 36, dialogue: "準備搭 60 米空中天梯由 G/F 上 1/F 再直飛 7/F！聽師兄講一氣呵成唔低頭就會零當機 deploy！" },
    { name: "STUDENT LEO (IVE)", sprite: SPRITE.studentIndigo, col: 78, row: 35, dialogue: "地面廣場無天橋但係超級開揚，行兩步就由 HKDI 過咗去 IVE 李惠利東翼！" },
  ],

  route1: [
    { name: "STUDENT MIKI (Digital)", sprite: SPRITE.studentCoral, col: 35, row: 24, dialogue: "喺 A112 Apple Shop 試用最新 Mac Studio 剪 4K 片，順便測試 Cloud Run API！" },
    { name: "STUDENT ALEX (Sports)", sprite: SPRITE.studentEmerald, col: 66, row: 26, dialogue: "做完 B115–116 健身熱身就去打籃球！運動同寫 code 一樣要保持好節奏。" },
    { name: "STUDENT HANNAH (Swim)", sprite: SPRITE.studentCyan, col: 26, row: 63, dialogue: "D114 室內泳池係我哋游泳隊訓練場地！記得泳池喺北翼較低平台層連接過嚟。" },
    { name: "STUDENT DEREK (Hoops)", sprite: SPRITE.studentAmber, col: 42, row: 68, dialogue: "C112 室內籃球場三對三開波啦！一陣打完去 1/F 連接天橋過 LW113 搵實習資料。" },
    { name: "STUDENT KEN (Hoops)", sprite: SPRITE.studentCoral, col: 58, row: 65, dialogue: "呢邊個籃球架同木地板好似 NBA 訓練館咁，投中三分球特別有成功感！" },
    { name: "STUDENT FIONA (IT114115)", sprite: SPRITE.studentIndigo, col: 76, row: 46, dialogue: "行過 1/F 連接天橋直入 LW113 職業發展中心！條橋嘅數據光點好似 Pub/Sub 同 Eventarc 串流咁！" },
    { name: "STUDENT SAM (Career)", sprite: SPRITE.studentCyan, col: 88, row: 56, dialogue: "喺 LW113 改完履歷表，打算今個暑假申請 Google Cloud 實習生！" },
    { name: "STUDENT GRACE (HKDI)", sprite: SPRITE.studentRose, col: 4, row: 58, dialogue: "經西南天橋去都會駅食完午飯返嚟，準備搭天梯第二段直上七樓圖書館！" },
    { name: "STUDENT OWEN (Design)", sprite: SPRITE.studentAmber, col: 56, row: 9, dialogue: "B114 工作室光線好充足，我哋小組正喺度畫緊 Serverless 架構流程圖。" },
    { name: "STUDENT ZOE (IVE)", sprite: SPRITE.studentEmerald, col: 88, row: 12, dialogue: "LW110 上堂嗰陣老師教咗 Cloud Storage Lifecycle Rules，幫我哋慳返一大筆雲端開支！" },
  ],

  floor_2f: [
    { name: "STUDENT NOAH (Audio)", sprite: SPRITE.studentCoral, col: 20, row: 14, dialogue: "喺 A216 錄完播客配音，隔離 A217 仲可以做混音後期！" },
    { name: "STUDENT CLARA (Ceramic)", sprite: SPRITE.studentRose, col: 24, row: 25, dialogue: "A220 設計工作坊空間超大，做完模型仲可以擺出走廊展示。" },
    { name: "STUDENT ETHAN (Product)", sprite: SPRITE.studentAmber, col: 54, row: 15, dialogue: "B217 同 B218 嘅產品設計課超好玩，啱啱過完 2/F 天橋同 IVE 工程同學跨科合作！" },
    { name: "STUDENT MAY (Sketch)", sprite: SPRITE.studentRose, col: 26, row: 5, dialogue: "二樓北面露天長廊風景好開揚，拎住速寫簿畫建築線條最寫意！" },
    { name: "STUDENT TIM (Photo)", sprite: SPRITE.studentAmber, col: 43, row: 5, dialogue: "呢度係全校最受歡迎嘅打卡長廊之一，陽光打落玻璃幕牆超靚！" },
    { name: "STUDENT ANSON (IT114115)", sprite: SPRITE.studentCyan, col: 70, row: 31, dialogue: "2/F 連接天橋就好似 VPC Network Peering，將 hkdi-vpc 同 ive-lwl-vpc 私密打通！" },
    { name: "STUDENT CINDY (IVE)", sprite: SPRITE.studentIndigo, col: 82, row: 18, dialogue: "LW215 實驗室啱啱做完 Cloud NAT 私有子網出口實驗，零公網 IP 一樣安全更新！" },
    { name: "STUDENT VICTOR (Eng)", sprite: SPRITE.studentEmerald, col: 101, row: 16, dialogue: "喺 LW217 同 LW218 做完電路模擬，陣間落 G/F Food+ 飲杯凍檸茶。" },
    { name: "STUDENT BELLA (Optics)", sprite: SPRITE.studentCyan, col: 101, row: 28, dialogue: "LW219 呢邊好靜好啱溫書，留意二樓 2C 同 2D 係獨立柱要返 1/F 先轉到座！" },
    { name: "STUDENT MAX (Workshop)", sprite: SPRITE.studentEmerald, col: 80, row: 55, dialogue: "LW221 南翼工場機床齊全，我哋整緊機械臂原型同 IoT 數據感測器！" },
  ],

  forest: [
    { name: "STUDENT SOPHIE (LRC)", sprite: SPRITE.studentRose, col: 41, row: 60, dialogue: "D724 LRC 學習資源中心係全校最舒服嘅溫書聖地！我正喺度啃緊 BigQuery Partitioning 筆記。" },
    { name: "STUDENT DANIEL (IT114115)", sprite: SPRITE.studentCyan, col: 46, row: 60, dialogue: "同組員喺 D724 LRC 準備 GCP Associate Cloud Engineer 模擬試，一齊加油！" },
    { name: "STUDENT RACHEL (Design)", sprite: SPRITE.studentAmber, col: 41, row: 65, dialogue: "LRC 藏書勁多設計年鑑同建築畫冊，趕畢業作品必嚟搵靈感！" },
    { name: "STUDENT AARON (Arch)", sprite: SPRITE.studentAmber, col: 22, row: 7, dialogue: "A701 北翼設計室好寬敞，窗外仲望到整個將軍澳海灣！" },
    { name: "STUDENT VIVIAN (Arch)", sprite: SPRITE.studentRose, col: 32, row: 22, dialogue: "A707 中央工作室俾採光天井包圍住，自然光線令色準睇得好清楚。" },
    { name: "STUDENT LUCAS (Graphic)", sprite: SPRITE.studentCoral, col: 48, row: 7, dialogue: "B708 北翼大房做海報排版一流，行出去仲有 B 座獨立電梯核心筒！" },
    { name: "STUDENT MANDY (Design)", sprite: SPRITE.studentAmber, col: 55, row: 28, dialogue: "B712 設計室出面直通 7/F 天橋，行兩步就可以過去睇珠寶系同學做鑄造！" },
    { name: "STUDENT TONY (Media)", sprite: SPRITE.studentCoral, col: 58, row: 52, dialogue: "C715–C719 位於 C 座中東核心，旁邊仲有東翼 C714a 工作室！" },
    { name: "STUDENT ELSA (Jewellery)", sprite: SPRITE.studentRose, col: 85, row: 26, dialogue: "LW776 同 LW777 珠寶工場做緊 3D 打印戒指模，精細到連微米都睇到！" },
    { name: "STUDENT GARY (Jewellery)", sprite: SPRITE.studentEmerald, col: 102, row: 50, dialogue: "LW781 工場嘅手工鑲嵌技術要練好耐，不過成品閃閃發光超有滿足感！" },
    { name: "STUDENT HELEN (IT114115)", sprite: SPRITE.studentIndigo, col: 37, row: 33, dialogue: "啱啱搭完 60 米天梯第二段上到 7/F！一路睇住中庭天井升上嚟好似坐太空電梯！" },
    { name: "STUDENT RAY (Security)", sprite: SPRITE.studentCyan, col: 22, row: 69, dialogue: "喺 D723 LRC 閱讀區溫習 Secret Manager 同 Cloud KMS，數據安全係七樓重點主題！" },
  ],

  ridge: [
    { name: "STUDENT ALVIN (IT114115)", sprite: SPRITE.studentCyan, col: 83, row: 16, dialogue: "LW887 導修室啱啱開完 Cloud Monitoring 同 SLO Burn Rate 小組匯報！" },
    { name: "STUDENT CHERRY (IT114115)", sprite: SPRITE.studentIndigo, col: 93, row: 24, dialogue: "LW886 呢排 2×3 導修格設計好整齊，我哋班同學成日約喺度做 Terraform 同 GKE Lab！" },
    { name: "STUDENT FELIX (HKIIT)", sprite: SPRITE.studentCyan, col: 104, row: 15, dialogue: "LW892 課室啲電腦連住雲端實驗環境，部署微服務加 Cloud Trace 幾分鐘就搞掂！" },
    { name: "STUDENT NICOLE (HKIIT)", sprite: SPRITE.studentIndigo, col: 104, row: 29, dialogue: "LW894 啱啱上完 SRE 故障演練堂，出面走廊仲有 SRE Monitor Kiosk 可以做測驗！" },
    { name: "STUDENT KELVIN (FYP)", sprite: SPRITE.studentEmerald, col: 91, row: 54, dialogue: "嚟 LW897 搵導師傾畢業專題 (FYP) — 我做緊基於 Gemma 4 同 Vertex AI 嘅校園助手！" },
    { name: "STUDENT CARMEN (VR)", sprite: SPRITE.studentCoral, col: 55, row: 59, dialogue: "C822 互動媒體工作室嘅 3×3 大電視牆同 360° VR 相機超型，記住試下 3D 實景參觀！" },
    { name: "STUDENT ERIC (Anim)", sprite: SPRITE.studentCoral, col: 42, row: 16, dialogue: "B815 同 B816 動畫室日日都有同學渲染 3D 角色，全靠隔離 B817 伺服器房撐住！" },
    { name: "STUDENT OSCAR (SRE)", sprite: SPRITE.studentCyan, col: 36, row: 26, dialogue: "企喺 B817 中央伺服器房出面聽到冷氣聲就好安心，記得仲有 B818 FM200 氣體滅火系統！" },
    { name: "STUDENT WENDY (Draw)", sprite: SPRITE.studentAmber, col: 26, row: 7, dialogue: "A802 同 A809 繪圖室光線充足，八樓成層嘅中庭天井設計令空氣好流通！" },
    { name: "STUDENT JOEY (Draw)", sprite: SPRITE.studentRose, col: 24, row: 22, dialogue: "喺 A809 畫緊建築透視圖，出面就係 A 座電梯核心筒，去邊層都咁方便！" },
    { name: "STUDENT KATE (Fashion)", sprite: SPRITE.studentRose, col: 20, row: 52, dialogue: "D827 設計室連住 D829 時裝檔案庫，好多高年級師姐都會嚟參考歷史布料！" },
    { name: "STUDENT BRIAN (Image)", sprite: SPRITE.studentAmber, col: 41, row: 47, dialogue: "D830–D833 造型及形象設計室成日有作品拍攝，創意火花滿滿！" },
  ],

  sanctuary: [
    { name: "STUDENT DENNIS (Tennis)", sprite: SPRITE.studentEmerald, col: 88, row: 14, dialogue: "LW998 天台網球場北半場發球！行邊線繞過中間球網就可以過嚟切磋一局！" },
    { name: "STUDENT AMY (Tennis)", sprite: SPRITE.studentRose, col: 93, row: 26, dialogue: "九樓天台打網球吹住微風好爽呀，打完波直接去隔離 BBQ 場開餐！" },
    { name: "STUDENT JASON (BBQ)", sprite: SPRITE.studentCoral, col: 102, row: 27, dialogue: "我哋學會今晚喺 9/F BBQ 場搞迎新燒烤！蜜糖雞翼同燒棉花糖係必食項目！" },
    { name: "STUDENT VIVIAN (BBQ)", sprite: SPRITE.studentAmber, col: 102, row: 17, dialogue: "喺九樓天台一邊燒烤一邊睇日落，真係 IVE 李惠利最正嘅隱藏福利！" },
    { name: "STUDENT SAMMY (Lawn)", sprite: SPRITE.studentCyan, col: 34, row: 35, dialogue: "九樓空中草坪最啱攞部手提電腦坐低 chill 住溫習 Vertex AI 同 Cloud Spanner！" },
    { name: "STUDENT KAREN (Lawn)", sprite: SPRITE.studentRose, col: 50, row: 35, dialogue: "由九樓望落三個大天窗可以望到下面嘅 8/F 同 7/F 空中平台，建築感滿分！" },
    { name: "STUDENT HUGO (Sunset)", sprite: SPRITE.studentIndigo, col: 76, row: 33, dialogue: "企喺全校最高嘅 9/F 連接天橋睇夕陽超治癒！留意李惠利止於九樓，10/F 只有 HKDI 四座頂層！" },
    { name: "STUDENT LILY (A9F)", sprite: SPRITE.studentAmber, col: 25, row: 16, dialogue: "A9F 天台大樓空間好寬闊，搭 A 座升降機再上一層仲可以探訪獨立頂層 10A！" },
    { name: "STUDENT PETER (LC)", sprite: SPRITE.studentCyan, col: 55, row: 15, dialogue: "B940 語文中心設喺九樓天台，上完英文演講課出嚟行下花園特別醒神！" },
    { name: "STUDENT FIONA (PID)", sprite: SPRITE.studentCoral, col: 55, row: 60, dialogue: "C936 產品及室內設計系同對面 D938 時裝系對稱排喺天台兩側，超有秩序感！" },
  ],

  harbor: [
    { name: "STUDENT KEVIN (LW332)", sprite: SPRITE.studentCyan, col: 44, row: 24, dialogue: "我係世界技能大賽雲端運算培訓同學！喺 LW332 寶藍色工作站日日練 GKE、VPC 同自動化部署！" },
    { name: "STUDENT STEPHANIE (LW332)", sprite: SPRITE.studentIndigo, col: 49, row: 24, dialogue: "LW332 雲端創新應用中心啲伺服器機櫃同網絡設備齊晒，仲可以開 360° 實景帶朋友參觀！" },
    { name: "STUDENT MARTIN (HKIIT)", sprite: SPRITE.studentCyan, col: 46, row: 41, dialogue: "嚟 LW333 HKIIT 辦公室交完專題報告，準備上去 8/F HKIIT 總部繼續寫程式！" },
    { name: "STUDENT PAUL (IT114115)", sprite: SPRITE.studentEmerald, col: 31, row: 19, dialogue: "LW324 電腦室啱啱做完 Cloud Build CI/CD pipeline 實驗，一 push 就自動測試部署！" },
    { name: "STUDENT JOYCE (IT114115)", sprite: SPRITE.studentRose, col: 45, row: 7, dialogue: "LW329 電腦室全排雙螢幕，一邊睇 GCP Console 一邊打 gcloud 指令超順手！" },
  ],

  lw4: [
    { name: "STUDENT CALVIN (Eng)", sprite: SPRITE.studentEmerald, col: 31, row: 28, dialogue: "LW435 模擬辦公室同 LW436 力學實驗室我都上過堂，實戰經驗十足！" },
    { name: "STUDENT DORIS (BA)", sprite: SPRITE.studentRose, col: 45, row: 17, dialogue: "喺 LW439 銷售實習室做完商業簡報，我哋仲用 BigQuery 分析模擬銷售數據！" },
  ],

  lw5: [
    { name: "STUDENT HENRY (CAE)", sprite: SPRITE.studentEmerald, col: 31, row: 29, dialogue: "喺 LW543 同 LW544 機械工場做完 CNC 加工，精密度高到可以砌航拍機零件！" },
    { name: "STUDENT GLORIA (Print)", sprite: SPRITE.studentCoral, col: 45, row: 17, dialogue: "上完 LW549 課室再落去 LW552 印刷室拎自己設計嘅絲印帆布袋！" },
  ],

  lw6: [
    { name: "STUDENT TERRY (Optics)", sprite: SPRITE.studentCyan, col: 31, row: 21, dialogue: "LW655 電光實驗室用激光做光學干涉實驗超有趣，好似科幻電影咁！" },
    { name: "STUDENT CRYSTAL (Optics)", sprite: SPRITE.studentRose, col: 45, row: 13, dialogue: "LW659 課室啱啱學完鏡片折射設計，陣間去 LW663 應用光學室實習驗配！" },
  ],

  lw6m: [
    { name: "STUDENT SIMON (Watch)", sprite: SPRITE.studentAmber, col: 31, row: 27, dialogue: "喺 LW6M65 鐘錶中心砌機械錶機芯好考定力，就好似 Cloud Spanner TrueTime 咁講究精準計時！" },
    { name: "STUDENT NATALIE (EMT)", sprite: SPRITE.studentIndigo, col: 45, row: 24, dialogue: "6M/F 係李惠利獨有嘅閣樓層，搭電梯上一層就到 7/F 天橋連返去 HKDI 啦！" },
  ],

  floor_mf_b: [
    { name: "STUDENT RICKY (Media)", sprite: SPRITE.studentCoral, col: 50, row: 27, dialogue: "BM06 多媒體製作室 1 做緊短片調色，B 座閣樓環境好靜好專心！" },
    { name: "STUDENT ANNA (HKDI)", sprite: SPRITE.studentRose, col: 37, row: 19, dialogue: "嚟 BM08 辦完學生文件，留意 A 座電梯係唔停 M/F 㗎！" },
  ],

  floor_mf_cd: [
    { name: "STUDENT GORDON (Startup)", sprite: SPRITE.studentCyan, col: 41, row: 31, dialogue: "我哋學生初創團隊進駐咗 DM11 企業中心，正喺度用 Cloud Run 同 Firestore 砌 MVP！" },
    { name: "STUDENT EVELYN (Design)", sprite: SPRITE.studentAmber, col: 33, row: 38, dialogue: "DM11 企業中心經常邀請業界導師嚟指導創業計劃書，收穫超豐富！" },
  ],

  floor_mf_ive: [
    { name: "STUDENT KENNETH (IVE)", sprite: SPRITE.studentIndigo, col: 31, row: 34, dialogue: "喺 LWM09k 基礎設計室交完功課，落樓就係 LW001–LW003 演講廳！" },
    { name: "STUDENT QUEENA (IVE)", sprite: SPRITE.studentRose, col: 44, row: 19, dialogue: "頭先喺 LWM08 會議室參加完跨系交流會，識到好多 HKDI 同 HKIIT 新朋友！" },
  ],

  // All 22 Standalone HKDI Tower Pillars (2C/2D, 3A–6D, 10A–10D) — 1 studio student each!
  f2_c: [{ name: "STUDENT JACKY (Wood)", sprite: SPRITE.studentAmber, col: 36, row: 29, dialogue: "歡迎嚟到 C213 木工工場！打磨緊實木傢俬模型，陣間搭 C 座電梯上 3C 繼續整原型。" }],
  f2_d: [{ name: "STUDENT PHOEBE (Knit)", sprite: SPRITE.studentRose, col: 34, row: 28, dialogue: "D215 針織工場有好多部電腦橫織機，自己寫針織花紋程式織冷衫超好玩！" }],
  f3_a: [{ name: "STUDENT DYLAN (Audio)", sprite: SPRITE.studentCoral, col: 34, row: 35, dialogue: "A329 母帶室隔音好到連針跌落地都聽到，我哋正喺度做電影配樂混音！" }],
  f3_b: [{ name: "STUDENT JESSICA (Web)", sprite: SPRITE.studentCyan, col: 30, row: 25, dialogue: "B320 多媒體網頁室上完前端同 Cloud Run 部署堂，B 座獨立柱好似專屬實驗室！" }],
  f3_c: [{ name: "STUDENT MATTHEW (Proto)", sprite: SPRITE.studentEmerald, col: 36, row: 22, dialogue: "C316 快速原型工場部 3D 打印機印緊我哋組嘅智慧校園模型！" }],
  f3_d: [{ name: "STUDENT CANDY (Fashion)", sprite: SPRITE.studentRose, col: 29, row: 28, dialogue: "D318 時裝科技室結合數碼印花同立體剪裁，出面仲有 D317 紙樣工場。" }],
  f4_a: [{ name: "STUDENT CHRIS (Audio)", sprite: SPRITE.studentCoral, col: 33, row: 24, dialogue: "A430 數碼音訊室成排專業調音台，隔離 A432 仲可以拍定格動畫！" }],
  f4_b: [{ name: "STUDENT HEIDI (Ad)", sprite: SPRITE.studentAmber, col: 34, row: 25, dialogue: "B421 多媒體廣告室成層都係我哋嘅創意基地，正喺度腦震盪宣傳片劇本！" }],
  f4_c: [{ name: "STUDENT LARRY (Spray)", sprite: SPRITE.studentEmerald, col: 36, row: 29, dialogue: "C418 噴漆工場抽風系統好勁，幫工業設計模型噴完金屬漆效果超像真！" }],
  f4_d: [{ name: "STUDENT TIFFANY (Fashion)", sprite: SPRITE.studentRose, col: 29, row: 28, dialogue: "D420 時裝科技 2 整緊畢業騷晚裝，記得四樓四座柱各自獨立要搭電梯上落！" }],
  f5_a: [{ name: "STUDENT RAYMOND (Studio)", sprite: SPRITE.studentAmber, col: 45, row: 24, dialogue: "A536 大設計室空間好闊落，成班同學攤晒大畫紙一齊做評圖 (Crit)！" }],
  f5_b: [{ name: "STUDENT SHARON (Digital)", sprite: SPRITE.studentCyan, col: 34, row: 25, dialogue: "B523 數碼室做緊互動裝置同 Apigee API 串接，將設計同雲端融合埋一齊！" }],
  f5_c: [{ name: "STUDENT IVAN (Product)", sprite: SPRITE.studentEmerald, col: 36, row: 22, dialogue: "C520 產品設計室同下面 C522 室內設計室都擺滿咗歷屆師兄姐嘅精選模型！" }],
  f5_d: [{ name: "STUDENT MEGAN (Fashion)", sprite: SPRITE.studentRose, col: 29, row: 28, dialogue: "D523 時裝室對面就係 D521 形象室，化完妝試完衫就可以直接影造型照！" }],
  f6_a: [{ name: "STUDENT KENJI (Studio)", sprite: SPRITE.studentAmber, col: 33, row: 24, dialogue: "A638 設計室再搭電梯上一層就係 7/F 空中懸浮平台同 LRC 圖書館！" }],
  f6_b: [{ name: "STUDENT TRACY (Studio)", sprite: SPRITE.studentIndigo, col: 30, row: 25, dialogue: "B627 工作室好安靜，啱啱溫完 Cloud NAT 同 VPC 防火牆規則！" }],
  f6_c: [{ name: "STUDENT VINCENT (Studio)", sprite: SPRITE.studentEmerald, col: 36, row: 29, dialogue: "C623 設計室景觀好開揚，準備拎住模型上去七樓空中平台集合！" }],
  f6_d: [{ name: "STUDENT SANDY (Fashion)", sprite: SPRITE.studentRose, col: 34, row: 28, dialogue: "D624–625 係 D 座六樓全層大型工作室，上一層直接出到 7/F D724 圖書館！" }],
  f10_a: [{ name: "STUDENT ARTHUR (10A)", sprite: SPRITE.studentAmber, col: 40, row: 24, dialogue: "你竟然搭到上 A10F 頂層大樓！十樓四座大樓各自獨立，景觀係全校最開揚！" }],
  f10_b: [{ name: "STUDENT BERNICE (DFS)", sprite: SPRITE.studentCyan, col: 30, row: 25, dialogue: "B1041 係設計基礎學系 (DFS) 頂層！好多 HKDI 學生第一年都係喺呢度起步。" }],
  f10_c: [{ name: "STUDENT CONNIE (CDM)", sprite: SPRITE.studentCoral, col: 36, row: 21, dialogue: "C1038 傳意設計及數碼媒體系 (CDM) 頂層辦公室，我哋啱啱交完互動媒體專題！" }],
  f10_d: [{ name: "STUDENT GABRIEL (10D)", sprite: SPRITE.studentIndigo, col: 30, row: 28, dialogue: "D1039 會議室係 HKDI 十樓最高峰之一，記得落返 9/F 天台先可以行過隔離座或者 IVE！" }],
};

// ===========================================================================
// Real-Photo Architectural Skybridge, Canyon & Sky Escalator Metadata
//   Audited directly against on-site HKDI <-> IVE (Lee Wai Lee) photos:
//     - Photo 1: ALL 5 stacked gunmetal-grey anodized aluminum skybridges (1/F south,
//       2/F middle, 7/F+8/F+9/F stacked at Tabletop canyon) with vertical silver steel
//       railings (||||||), warm recessed LED downlights, HKDI white diagrid lattice (XXXX)
//       + C002 Experience Centre rainbow glass (west), and IVE silver horizontal louvers
//       + bold yellow accent pillar (east).
//     - Photo 2: Overhanging white Tabletop soffit, white steel diagrid lattice Tower,
//       and diagonal gunmetal-grey aluminum Sky Escalator tube (天梯: G/F -> 1/F -> 7/F).
// ===========================================================================
const CAMPUS_SKYBRIDGE_META = Object.freeze({
  cloudstarter: {
    skybridges: [],
    canyonLandmarks: {
      canyonBounds: { x0: 74, x1: 79, y0: 3, y1: 74 },
      overheadBridges: [
        { floorCode: "1/F", x0: 74, x1: 79, y0: 44, y1: 47, elevation: 1, shadowAlpha: 0.28 },
        { floorCode: "2/F", x0: 74, x1: 79, y0: 28, y1: 32, elevation: 2, shadowAlpha: 0.20 },
        { floorCode: "7/F–9/F", x0: 74, x1: 79, y0: 31, y1: 40, elevation: 7, shadowAlpha: 0.14 },
      ],
      hkdiDiagridFacade: [
        { x: 73, y0: 13, y1: 32, side: "east", label: "Tower B Diagrid Lattice" },
        { x: 73, y0: 52, y1: 74, side: "east", label: "Tower C Diagrid Lattice" },
        { x: 15, y0: 19, y1: 32, side: "east", label: "Tower A Escalator Diagrid" },
      ],
      experienceCentreGlass: { x: 73, y0: 43, y1: 52, side: "east", label: "C002 Experience Centre Rainbow Glass" },
      iveYellowPillar: [
        { x: 80, y0: 43, y1: 53, side: "west", label: "IVE LWL G/F Yellow Accent Pillar" },
        { x: 80, y0: 22, y1: 32, side: "west", label: "IVE LWL Upper Yellow Accent Strip" },
      ],
      iveSilverLouvers: { x: 80, y0: 6, y1: 72, side: "west" },
      tabletopSoffit: { x0: 68, x1: 74, y0: 3, y1: 74 },
      skyEscalator: {
        stage: 1,
        gateBounds: { x0: 16, x1: 18, y0: 35, y1: 36 },
        tubeSpan: { x0: 15, y0: 36, x1: 21, y1: 32 },
        trussStyle: "gunmetal_aluminum",
        diagridSupport: { x0: 15, x1: 19, y0: 28, y1: 33 },
      },
    },
  },

  route1: {
    skybridges: [
      {
        id: "bridge-1f",
        floorCode: "1/F",
        floorLabel: "1/F LINK BRIDGE · 一樓連接天橋 (往 LW113)",
        x0: 74, x1: 80, y0: 44, y1: 47,
        canyonX0: 75, canyonX1: 79,
        style: "gunmetal_aluminum",
        panelCount: 6,
        railings: "vertical_silver",
        ledLights: true,
        gcpProtocol: "Pub/Sub & Eventarc Stream",
        stackedBelow: [],
      },
    ],
    canyonLandmarks: {
      canyonBounds: { x0: 74, x1: 79, y0: 4, y1: 73 },
      hkdiDiagridFacade: [
        { x: 73, y0: 4, y1: 32, side: "east", label: "Tower B Diagrid Lattice" },
        { x: 73, y0: 41, y1: 73, side: "east", label: "Tower C Diagrid Lattice" },
        { x: 14, y0: 26, y1: 45, side: "west", label: "Escalator Bridge Diagrid" },
      ],
      iveYellowPillar: [
        { x: 80, y0: 24, y1: 34, side: "west", label: "IVE LWL Yellow Accent Pillar" },
      ],
      iveSilverLouvers: { x: 80, y0: 6, y1: 70, side: "west" },
      tabletopSoffit: { x0: 70, x1: 74, y0: 4, y1: 73 },
      skyEscalator: {
        stage: 2,
        bridgeDeck: { x0: 15, x1: 18, y0: 30, y1: 46 },
        stage1Gate: { x0: 11, x1: 13, y0: 35, y1: 36 },
        stage2Gate: { x0: 19, x1: 21, y0: 33, y1: 34 },
        tubeSpan: { x0: 11, y0: 35, x1: 22, y1: 33 },
        trussStyle: "gunmetal_aluminum",
        diagridSupport: { x0: 14, x1: 19, y0: 26, y1: 31 },
      },
    },
  },

  floor_2f: {
    skybridges: [
      {
        id: "bridge-2f",
        floorCode: "2/F",
        floorLabel: "2/F LINK BRIDGE · 二樓連接天橋",
        x0: 65, x1: 73, y0: 28, y1: 32,
        canyonX0: 66, canyonX1: 72,
        style: "gunmetal_aluminum",
        panelCount: 8,
        railings: "vertical_silver",
        ledLights: true,
        gcpProtocol: "VPC Network Peering (hkdi-vpc ↔ ive-lwl-vpc)",
        stackedBelow: [
          { floorCode: "1/F", x0: 66, x1: 72, y0: 44, y1: 47, depth: 1 },
        ],
      },
    ],
    canyonLandmarks: {
      canyonBounds: { x0: 66, x1: 73, y0: 4, y1: 70 },
      hkdiDiagridFacade: [
        { x: 64, y0: 7, y1: 38, side: "east", label: "Tower B Diagrid Lattice" },
      ],
      iveYellowPillar: [
        { x: 74, y0: 20, y1: 29, side: "west", label: "IVE LWL Yellow Accent Pillar" },
      ],
      iveSilverLouvers: { x: 74, y0: 7, y1: 68, side: "west" },
      tabletopSoffit: { x0: 62, x1: 65, y0: 4, y1: 40 },
    },
  },

  forest: {
    skybridges: [
      {
        id: "bridge-7f",
        floorCode: "7/F",
        floorLabel: "7/F LINK BRIDGE · 七樓連接天橋",
        x0: 74, x1: 79, y0: 31, y1: 35,
        canyonX0: 75, canyonX1: 78,
        style: "gunmetal_aluminum",
        panelCount: 6,
        railings: "vertical_silver",
        ledLights: true,
        gcpProtocol: "Private Service Connect & IAM Trust",
        stackedBelow: [
          { floorCode: "2/F", x0: 75, x1: 78, y0: 25, y1: 28, depth: 2 },
          { floorCode: "1/F", x0: 75, x1: 78, y0: 44, y1: 47, depth: 3 },
        ],
      },
    ],
    canyonLandmarks: {
      canyonBounds: { x0: 75, x1: 78, y0: 4, y1: 73 },
      hkdiDiagridFacade: [
        { x: 74, y0: 4, y1: 30, side: "east", label: "7/F Tabletop Glass & Diagrid Edge" },
        { x: 74, y0: 36, y1: 73, side: "east", label: "7/F Tabletop Glass & Diagrid Edge" },
      ],
      iveYellowPillar: [
        { x: 79, y0: 22, y1: 30, side: "west", label: "IVE LWL Yellow Accent Strip" },
      ],
      iveSilverLouvers: { x: 79, y0: 6, y1: 67, side: "west" },
      tabletopSoffit: { x0: 72, x1: 74, y0: 4, y1: 73 },
      skyEscalator: {
        stage: 2,
        gateBounds: { x0: 36, x1: 38, y0: 35, y1: 36 },
        tubeSpan: { x0: 30, y0: 39, x1: 38, y1: 35 },
        trussStyle: "gunmetal_aluminum",
        diagridSupport: { x0: 28, x1: 34, y0: 32, y1: 38 },
      },
    },
    doubleHeightVoids: [],
    terraceMeta: {
      id: "lw7-open-terrace",
      x0: 80, x1: 93, y0: 36, y1: 44,
      westRailing: { col: 79, y0: 36, y1: 44 },
      yellowSouthWall: { x0: 80, x1: 93, row: 45, floorNumber: "7" },
      whiteLockers: { x0: 81, x1: 92, row: 44.35, count: 12 },
      stairsGate: { x0: 106, x1: 107, y0: 36, y1: 37, label: "7/F ↔ 8/F" },
      northBridgeEdge: { x0: 80, x1: 93, row: 35 },
    },
  },

  ridge: {
    skybridges: [
      {
        id: "bridge-8f",
        floorCode: "8/F",
        floorLabel: "8/F LINK BRIDGE · 八樓連接天橋",
        x0: 74, x1: 79, y0: 36, y1: 40,
        canyonX0: 75, canyonX1: 78,
        style: "gunmetal_aluminum",
        panelCount: 6,
        railings: "vertical_silver",
        ledLights: true,
        gcpProtocol: "Cloud Telemetry & SRE Pipeline",
        stackedBelow: [
          { floorCode: "7/F", x0: 75, x1: 78, y0: 31, y1: 35, depth: 1 },
          { floorCode: "2/F", x0: 75, x1: 78, y0: 25, y1: 28, depth: 2 },
          { floorCode: "1/F", x0: 75, x1: 78, y0: 44, y1: 47, depth: 3 },
        ],
      },
    ],
    canyonLandmarks: {
      canyonBounds: { x0: 75, x1: 78, y0: 4, y1: 73 },
      hkdiDiagridFacade: [
        { x: 74, y0: 4, y1: 35, side: "east", label: "8/F Tabletop Glass Edge" },
        { x: 74, y0: 41, y1: 73, side: "east", label: "8/F Tabletop Glass Edge" },
      ],
      iveYellowPillar: [
        { x: 79, y0: 24, y1: 34, side: "west", label: "IVE LWL Yellow Accent Strip" },
      ],
      iveSilverLouvers: { x: 79, y0: 5, y1: 62, side: "west" },
      tabletopSoffit: { x0: 72, x1: 74, y0: 4, y1: 73 },
    },
    doubleHeightVoids: [
      {
        id: "lw8-terrace-void",
        x0: 79, x1: 91, y0: 41, y1: 46,
        targetLowerScene: "forest",
        railingSides: ["north", "east"],
        yellowSouthWall: { x0: 79, x1: 95, row: 47, floorNumber: "8", numberCol: 93.5 },
        stairsDownGate: { x0: 107, x1: 108, y0: 44, y1: 45, label: "▼ 7/F" },
        stairsUpGate: { x0: 107, x1: 108, y0: 41, y1: 42, label: "▲ 9/F" },
        northBridgeRim: { x0: 79, x1: 91, row: 40 },
        lowerPreview: {
          yellowWallRow: 45.7,
          lockerCount: 10,
          tables: [
            { col: 81.8, row: 42.3 }, { col: 85.2, row: 42.1 }, { col: 88.6, row: 42.4 },
            { col: 83.4, row: 44.2 }, { col: 86.9, row: 44.1 }, { col: 89.5, row: 44.3 },
          ],
        },
      },
    ],
    terraceMeta: {
      id: "lw8-balcony-lounge",
      x0: 92, x1: 96, y0: 41, y1: 46,
      yellowSouthWall: { x0: 92, x1: 95, row: 47, floorNumber: "8", numberCol: 93.5 },
      corridorSignStyle: "lw8_dark_slate",
      projectingSigns: ["LW883", "LW884", "LW885", "LW886", "LW887", "LW888", "LW891", "LW892", "LW893", "LW894", "LW895"],
    },
  },

  sanctuary: {
    skybridges: [
      {
        id: "bridge-9f",
        floorCode: "9/F",
        floorLabel: "9/F LINK BRIDGE · 九樓連接天橋",
        x0: 74, x1: 80, y0: 32, y1: 36,
        canyonX0: 75, canyonX1: 79,
        style: "gunmetal_aluminum",
        panelCount: 7,
        railings: "vertical_silver",
        ledLights: true,
        gcpProtocol: "Global Multi-Region Sync",
        stackedBelow: [
          { floorCode: "8/F", x0: 75, x1: 79, y0: 37, y1: 40, depth: 1 },
          { floorCode: "7/F", x0: 75, x1: 79, y0: 27, y1: 30, depth: 2 },
          { floorCode: "1/F", x0: 75, x1: 79, y0: 44, y1: 47, depth: 3 },
        ],
      },
    ],
    canyonLandmarks: {
      canyonBounds: { x0: 75, x1: 79, y0: 4, y1: 73 },
      hkdiDiagridFacade: [
        { x: 74, y0: 4, y1: 31, side: "east", label: "9/F Tabletop Glass Parapet" },
        { x: 74, y0: 37, y1: 73, side: "east", label: "9/F Tabletop Glass Parapet" },
      ],
      iveYellowPillar: [
        { x: 80, y0: 22, y1: 31, side: "west", label: "IVE LWL Top Yellow Accent" },
      ],
      iveSilverLouvers: { x: 80, y0: 6, y1: 68, side: "west" },
      tabletopSoffit: { x0: 72, x1: 74, y0: 4, y1: 73 },
    },
  },
});

// ===========================================================================
// Playable Campus Mini-Game Walk-Up Arcade Stations (`sc.minigameStations[]`)
//   19 playable GCP & campus mini-games across 7 iconic floors (38 stations total):
//     - vpc_firewall           : G/F B001 Cloud Arcade Hub & LW3 (harbor) LW332 Cloud Innovation Centre
//     - gke_stacker            : 1/F Serverless Podium & 8/F LW896 HKIIT HQ
//     - iam_inspector          : 7/F D724 LRC Library Main Hall & 9/F B940 Language Centre
//     - bq_optimizer           : 7/F D723 LRC Reading Wing & 8/F LW895 HKIIT Data Lab
//     - rooftop_hoops          : 1/F B115-116 Fitness Gym & 9/F LW998 Rooftop Court
//     - lb_router              : G/F A004 Auditorium & LW3 (harbor) LW332 Cloud Innovation Centre
//     - kms_vault              : 7/F D724w LRC West Reading Gallery & 8/F LW895 HKIIT Security Lab
//     - pubsub_wiring          : 1/F East Podium & 2/F Twin Core Central Deck
//     - tf_plan_audit          : LW3 (harbor) LW332 Cloud Innovation Centre & 8/F LW897 HKIIT HQ
//     - swim_sprint            : 1/F D114 Swimming Pool & 9/F LW998 Rooftop Sports Deck
//     - canteen_rush           : G/F LW007 Food+ Canteen & 8/F HKDI East Student Lounge
//     - cloudrun_scaler        : LW3 (harbor) LW332 Cloud Innovation Centre & 7/F D723 LRC Reading Wing
//     - gcs_lifecycle          : 2/F Twin Core Central Deck & 8/F LW895 HKIIT Data Lab
//     - cloudsql_ha            : 7/F D724 LRC Library Main Hall & 8/F LW896 HKIIT HQ
//     - workflows_orchestrator : LW3 (harbor) LW332 Cloud Innovation Centre & 9/F B940 Language Centre
//     - vertex_rag_tuner       : LW3 (harbor) LW332 Cloud Innovation Centre & 8/F LW897 HKIIT HQ
//     - observability_sre      : G/F B001 Cloud Arcade Hub & 7/F D724w LRC West Reading Gallery
//     - cloud_pairs            : G/F B001 Cloud Arcade Hub & 9/F B940 Language Centre
//     - cdn_cache              : 2/F Twin Core Central Deck & 8/F LW897 HKIIT HQ
// ===========================================================================
const CAMPUS_MINIGAME_STATIONS = Object.freeze({
  cloudstarter: [
    { id: "mg_gf_vpc", minigameId: "vpc_firewall", col: 53, row: 20, label: "⚡ VPC Firewall Rush", roomCode: "B001", sprite: "arcade_cabinet" },
    { id: "mg_gf_lb", minigameId: "lb_router", col: 36, row: 4, label: "🌐 Cloud Load Balancer Router", roomCode: "A004", sprite: "arcade_cabinet" },
    { id: "mg_gf_canteen", minigameId: "canteen_rush", col: 99, row: 47, label: "🍜 LW007 Food+ Canteen Rush", roomCode: "LW007", sprite: "arcade_cabinet" },
    { id: "mg_gf_sre", minigameId: "observability_sre", col: 52, row: 21, label: "📈 Cloud Trace & SLO Commander", roomCode: "B001", sprite: "arcade_cabinet" },
    { id: "mg_gf_pairs", minigameId: "cloud_pairs", col: 55, row: 22, label: "🧩 Cloud Pairs", roomCode: "B001", sprite: "arcade_cabinet" },
  ],
  harbor: [
    { id: "mg_lw3_vpc", minigameId: "vpc_firewall", col: 44, row: 23, label: "⚡ LW332 VPC Firewall Rush", roomCode: "LW332", sprite: "arcade_cabinet" },
    { id: "mg_lw3_lb", minigameId: "lb_router", col: 47, row: 23, label: "🌐 Cloud Load Balancer Router", roomCode: "LW332", sprite: "arcade_cabinet" },
    { id: "mg_lw3_tf", minigameId: "tf_plan_audit", col: 50, row: 23, label: "🏗️ Terraform Plan Spot-the-Bug", roomCode: "LW332", sprite: "arcade_cabinet" },
    { id: "mg_lw3_run", minigameId: "cloudrun_scaler", col: 44, row: 25, label: "🚀 Cloud Run Autoscaler Tuner", roomCode: "LW332", sprite: "arcade_cabinet" },
    { id: "mg_lw3_wf", minigameId: "workflows_orchestrator", col: 47, row: 25, label: "🔄 Cloud Workflows Orchestrator", roomCode: "LW332", sprite: "arcade_cabinet" },
    { id: "mg_lw3_rag", minigameId: "vertex_rag_tuner", col: 50, row: 25, label: "🧠 Vertex AI & Gemini RAG Tuner", roomCode: "LW332", sprite: "arcade_cabinet" },
  ],
  route1: [
    { id: "mg_1f_gke", minigameId: "gke_stacker", col: 46, row: 43, label: "🐳 GKE Pod Stacker", roomCode: "1/F Podium", sprite: "arcade_cabinet" },
    { id: "mg_1f_hoops", minigameId: "rooftop_hoops", col: 52, row: 23, label: "🏀 Gym Free-Throw Shootout", roomCode: "B115–116", sprite: "arcade_cabinet" },
    { id: "mg_1f_pubsub", minigameId: "pubsub_wiring", col: 60, row: 44, label: "📨 Pub/Sub DLQ Pipeline", roomCode: "1/F East", sprite: "arcade_cabinet" },
    { id: "mg_1f_swim", minigameId: "swim_sprint", col: 11, row: 62, label: "🏊 D114 Pool Lap Sprint", roomCode: "D114", sprite: "arcade_cabinet" },
  ],
  floor_2f: [
    { id: "mg_2f_pubsub", minigameId: "pubsub_wiring", col: 49, row: 30, label: "📨 Pub/Sub DLQ Pipeline", roomCode: "2/F Deck", sprite: "arcade_cabinet" },
    { id: "mg_2f_gcs", minigameId: "gcs_lifecycle", col: 51, row: 30, label: "🗄️ Cloud Storage Tier & FinOps Sorter", roomCode: "2/F Deck", sprite: "arcade_cabinet" },
    { id: "mg_2f_cdn", minigameId: "cdn_cache", col: 57, row: 30, label: "⚡ Cloud CDN Cache Dash", roomCode: "2/F Deck", sprite: "arcade_cabinet" },
  ],
  forest: [
    { id: "mg_7f_iam", minigameId: "iam_inspector", col: 39, row: 51, label: "🔒 IAM Least-Privilege Inspector", roomCode: "D724", sprite: "arcade_cabinet" },
    { id: "mg_7f_bq", minigameId: "bq_optimizer", col: 15, row: 65, label: "📊 BigQuery SQL Optimizer", roomCode: "D723", sprite: "arcade_cabinet" },
    { id: "mg_7f_kms", minigameId: "kms_vault", col: 6, row: 8, label: "🔑 Secret & KMS Vault Guardian", roomCode: "D724w", sprite: "arcade_cabinet" },
    { id: "mg_7f_run", minigameId: "cloudrun_scaler", col: 18, row: 65, label: "🚀 Cloud Run Autoscaler Tuner", roomCode: "D723", sprite: "arcade_cabinet" },
    { id: "mg_7f_sql", minigameId: "cloudsql_ha", col: 41, row: 52, label: "🛡️ Cloud SQL HA & Replica Commander", roomCode: "D724", sprite: "arcade_cabinet" },
    { id: "mg_7f_sre", minigameId: "observability_sre", col: 6, row: 10, label: "📈 Cloud Trace & SLO Commander", roomCode: "D724w", sprite: "arcade_cabinet" },
  ],
  ridge: [
    { id: "mg_8f_gke", minigameId: "gke_stacker", col: 107, row: 50, label: "🐳 HKIIT GKE Pod Stacker", roomCode: "LW896", sprite: "arcade_cabinet" },
    { id: "mg_8f_bq", minigameId: "bq_optimizer", col: 104, row: 34, label: "📊 BigQuery SQL Optimizer", roomCode: "LW895", sprite: "arcade_cabinet" },
    { id: "mg_8f_kms", minigameId: "kms_vault", col: 107, row: 35, label: "🔑 Secret & KMS Vault Guardian", roomCode: "LW895", sprite: "arcade_cabinet" },
    { id: "mg_8f_tf", minigameId: "tf_plan_audit", col: 94, row: 49, label: "🏗️ Terraform Plan Spot-the-Bug", roomCode: "LW897", sprite: "arcade_cabinet" },
    { id: "mg_8f_canteen", minigameId: "canteen_rush", col: 62, row: 40, label: "🍜 LW007 Food+ Canteen Rush", roomCode: "8/F Lounge", sprite: "arcade_cabinet" },
    { id: "mg_8f_gcs", minigameId: "gcs_lifecycle", col: 102, row: 34, label: "🗄️ Cloud Storage Tier & FinOps Sorter", roomCode: "LW895", sprite: "arcade_cabinet" },
    { id: "mg_8f_sql", minigameId: "cloudsql_ha", col: 105, row: 50, label: "🛡️ Cloud SQL HA & Replica Commander", roomCode: "LW896", sprite: "arcade_cabinet" },
    { id: "mg_8f_rag", minigameId: "vertex_rag_tuner", col: 92, row: 49, label: "🧠 Vertex AI & Gemini RAG Tuner", roomCode: "LW897", sprite: "arcade_cabinet" },
    { id: "mg_8f_cdn", minigameId: "cdn_cache", col: 87, row: 49, label: "⚡ Cloud CDN Cache Dash", roomCode: "LW897", sprite: "arcade_cabinet" },
  ],
  sanctuary: [
    { id: "mg_9f_hoops", minigameId: "rooftop_hoops", col: 86, row: 34, label: "🏀 9/F Rooftop Hoops", roomCode: "LW998", sprite: "arcade_cabinet" },
    { id: "mg_9f_iam", minigameId: "iam_inspector", col: 58, row: 10, label: "🔒 IAM Policy Challenge", roomCode: "B940", sprite: "arcade_cabinet" },
    { id: "mg_9f_swim", minigameId: "swim_sprint", col: 96, row: 34, label: "🏊 D114 Pool Lap Sprint", roomCode: "LW998", sprite: "arcade_cabinet" },
    { id: "mg_9f_wf", minigameId: "workflows_orchestrator", col: 60, row: 10, label: "🔄 Cloud Workflows Orchestrator", roomCode: "B940", sprite: "arcade_cabinet" },
    { id: "mg_9f_pairs", minigameId: "cloud_pairs", col: 54, row: 10, label: "🧩 Cloud Pairs", roomCode: "B940", sprite: "arcade_cabinet" },
  ],
});

// Attach explicit dynamic grid dimensions (`cols`, `rows`) + multi-NPCs (`npcs`) + `itemPickups` + `props` + skybridge/canyon metadata + `minigameStations` onto all 36 scenes
// (112x78 for the 6 unified full-campus floors; 76x54 for the 30 independent single-tower/wing floors).
for (const [sid, sc] of Object.entries(SCENES)) {
  sc.rows = sc.grid.length;
  sc.cols = sc.grid[0]?.length || SCENE_COLS;
  const life = CAMPUS_LIFE_DATA[sid];
  const baseNpcs = life ? life.npcs : [];
  const students = STUDENT_NPCS_DATA[sid] || [];
  sc.npcs = [...baseNpcs, ...students];
  sc.itemPickups = life ? life.itemPickups : [];
  sc.props = CAMPUS_PROPS_DATA[sid] || [];
  const skyMeta = CAMPUS_SKYBRIDGE_META[sid];
  sc.skybridges = skyMeta ? skyMeta.skybridges : [];
  sc.canyonLandmarks = skyMeta ? skyMeta.canyonLandmarks : null;
  sc.doubleHeightVoids = skyMeta?.doubleHeightVoids || [];
  sc.terraceMeta = skyMeta?.terraceMeta || null;
  sc.minigameStations = (CAMPUS_MINIGAME_STATIONS[sid] || []).map((st) => ({ ...st }));
}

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
