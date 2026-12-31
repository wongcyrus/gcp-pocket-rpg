// ===========================================================================
// Deterministic Indoor Room Furniture Layout & Unified Solid Collision Engine
//   Single source of truth shared by `web-game/app.js` (rendering + movement)
//   and `tests/scenes.test.mjs` (automated reachability & zero-walkthrough tests).
//   Zero DOM dependencies — pure ES module.
// ===========================================================================

const BASE_BLOCKED_TILES = new Set(["#", "=", "T", "W", "f", "s", "N", "P"]);

// Wall-mounted banners/boards & walk-under archways that never block walking
export const NON_SOLID_FURNITURE = Object.freeze(
  new Set([
    "whiteboard",
    "lw332_banner",
    "lw332_cloud_logo",
    "c822_videowall",
    "hkdi_footbridge_arch",
  ])
);

function isBaseWalkable(sc, c, r) {
  const rows = sc.rows || sc.grid.length;
  const cols = sc.cols || sc.grid[0]?.length || 0;
  if (c < 0 || c >= cols || r < 0 || r >= rows) return false;
  return !BASE_BLOCKED_TILES.has(sc.grid[r][c]);
}

function getRoomDoorwayInfo(sc, rm) {
  const doorGaps = [];
  const entryTiles = [];
  const doorClearance = new Set();

  const addClearance = (c, r) => {
    for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      doorClearance.add(`${c + dc},${r + dr}`);
    }
  };

  const c1 = rm.col - 1;
  const c2 = rm.col + rm.wCols;
  const r1 = rm.row - 1;
  const r2 = rm.row + rm.hRows;

  // North & south perimeter wall lines
  for (let c = rm.col; c < rm.col + rm.wCols; c++) {
    if (isBaseWalkable(sc, c, r1)) {
      doorGaps.push([c, r1]);
      addClearance(c, r1);
      if (isBaseWalkable(sc, c, rm.row)) entryTiles.push([c, rm.row]);
    }
    if (isBaseWalkable(sc, c, r2)) {
      doorGaps.push([c, r2]);
      addClearance(c, r2);
      if (isBaseWalkable(sc, c, rm.row + rm.hRows - 1)) entryTiles.push([c, rm.row + rm.hRows - 1]);
    }
  }
  // West & east perimeter wall lines
  for (let r = rm.row; r < rm.row + rm.hRows; r++) {
    if (isBaseWalkable(sc, c1, r)) {
      doorGaps.push([c1, r]);
      addClearance(c1, r);
      if (isBaseWalkable(sc, rm.col, r)) entryTiles.push([rm.col, r]);
    }
    if (isBaseWalkable(sc, c2, r)) {
      doorGaps.push([c2, r]);
      addClearance(c2, r);
      if (isBaseWalkable(sc, rm.col + rm.wCols - 1, r)) entryTiles.push([rm.col + rm.wCols - 1, r]);
    }
  }

  // Deduplicate entryTiles
  const seen = new Set();
  const uniqueEntries = [];
  for (const [c, r] of entryTiles) {
    const k = `${c},${r}`;
    if (!seen.has(k)) {
      seen.add(k);
      uniqueEntries.push([c, r]);
    }
  }
  return { doorGaps, entryTiles: uniqueEntries, doorClearance };
}

function buildSceneReservedSet(sc) {
  const reserved = new Set();
  const mark = (c, r) => reserved.add(`${c},${r}`);
  if (sc.spawn) mark(sc.spawn.col, sc.spawn.row);
  if (sc.iveSpawn) mark(sc.iveSpawn.col, sc.iveSpawn.row);
  if (sc.cloudStop) mark(sc.cloudStop.col, sc.cloudStop.row);
  for (const lm of sc.gcpLandmarks || []) mark(lm.col, lm.row);
  for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) {
    mark(npc.col, npc.row);
  }
  for (const it of sc.itemPickups || []) mark(it.col, it.row);
  for (const gt of sc.gates || []) {
    for (let r = gt.row; r < gt.row + gt.h; r++) {
      for (let c = gt.col; c < gt.col + gt.w; c++) {
        mark(c, r);
      }
    }
  }
  return reserved;
}

function buildRoomImportantTiles(sc, rm) {
  const important = [];
  const inRoom = (c, r) =>
    c >= rm.col && c < rm.col + rm.wCols && r >= rm.row && r < rm.row + rm.hRows;
  for (const lm of sc.gcpLandmarks || []) {
    if (inRoom(lm.col, lm.row)) important.push([lm.col, lm.row]);
  }
  for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) {
    if (inRoom(npc.col, npc.row)) important.push([npc.col, npc.row]);
  }
  for (const it of sc.itemPickups || []) {
    if (inRoom(it.col, it.row)) important.push([it.col, it.row]);
  }
  return important;
}

// Verify that placing `candidateTiles` inside `rm` keeps:
//   - all doorway entry tiles mutually connected inside the room (so multi-door rooms stay pass-through!),
//   - all NPCs / itemPickups / landmarks inside the room reachable from the doorway,
//   - at least 1 studyZone ('t') tile reachable if the room contains any,
//   - and >= 35% of base-walkable interior tiles still walkable.
function roomStaysConnected(sc, rm, entryTiles, importantTiles, roomSolid, candidateTiles, baseWalkableCount, hasStudyZone) {
  if (!entryTiles.length) return true;
  const blocked = new Set(roomSolid);
  for (const [c, r] of candidateTiles) blocked.add(`${c},${r}`);

  const inRoom = (c, r) =>
    c >= rm.col && c < rm.col + rm.wCols && r >= rm.row && r < rm.row + rm.hRows;

  // Start BFS from first doorway entry tile
  const [sc0, sr0] = entryTiles[0];
  if (blocked.has(`${sc0},${sr0}`)) return false;

  const seen = new Set([`${sc0},${sr0}`]);
  const q = [[sc0, sr0]];
  let reachedStudyTile = sc.grid[sr0]?.[sc0] === "t";

  while (q.length > 0) {
    const [c, r] = q.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (!inRoom(nc, nr)) continue;
      const k = `${nc},${nr}`;
      if (seen.has(k) || blocked.has(k) || !isBaseWalkable(sc, nc, nr)) continue;
      seen.add(k);
      if (sc.grid[nr]?.[nc] === "t") reachedStudyTile = true;
      q.push([nc, nr]);
    }
  }

  for (const [ec, er] of entryTiles) {
    if (!seen.has(`${ec},${er}`)) return false;
  }
  for (const [ic, ir] of importantTiles) {
    if (!seen.has(`${ic},${ir}`)) return false;
  }
  if (hasStudyZone && !reachedStudyTile) return false;
  if (seen.size < Math.max(1, Math.ceil(baseWalkableCount * 0.35))) return false;
  return true;
}

/**
 * Deterministically computes every indoor room furniture item and its exact solid tile footprint
 * for `sc`, guaranteeing 1-to-1 visual ↔ hitbox alignment and zero trapped rooms/doorways/NPCs/pickups.
 *
 * @param {object} sc Scene object from `SCENES`
 * @param {number} tileSize Pixel size per tile (default 48)
 * @returns {{ items: Array, solidKeys: Set<string>, byRoom: Map<string, Array> }}
 */
export function computeSceneRoomFurniture(sc, tileSize = 48) {
  if (!sc) return { items: [], solidKeys: new Set(), byRoom: new Map() };
  if (sc._roomFurnitureCache && sc._roomFurnitureCache.tileSize === tileSize) {
    return sc._roomFurnitureCache.result;
  }

  const items = [];
  const solidKeys = new Set();
  const byRoom = new Map();
  const sceneReserved = buildSceneReservedSet(sc);

  for (let rmIdx = 0; rmIdx < (sc.rooms || []).length; rmIdx++) {
    const rm = sc.rooms[rmIdx];
    const roomKey = `${rm.code || "RM"}#${rmIdx}`;
    const roomItems = [];
    byRoom.set(roomKey, roomItems);

    const rx = rm.col * tileSize;
    const ry = rm.row * tileSize;
    const rw = rm.wCols * tileSize;
    const rh = rm.hRows * tileSize;
    const compact = rw < 190 || rh < 120;
    const headerH = compact ? 20 : 26;
    const pillH = compact ? 18 : 22;
    const ix = rx + (compact ? 6 : 10);
    const iy = ry + (compact ? pillH + 4 : headerH + 8);
    const iw = rw - (compact ? 12 : 20);
    const ih = rh - (compact ? pillH + 8 : headerH + 16);

    const isWaterOrCourt = rm.style === "pool_deck" || rm.style === "court";
    const roomCodeUpper = String(rm.code || "").toUpperCase();
    const isLW332 = roomCodeUpper === "LW332";
    const isB004 = roomCodeUpper === "B004";
    const isB002 = roomCodeUpper === "B002";
    const isC822 = roomCodeUpper === "C822";
    const labelBlob = `${rm.code || ""} ${rm.title || ""}`.toLowerCase();

    const { entryTiles, doorClearance } = getRoomDoorwayInfo(sc, rm);
    const importantTiles = buildRoomImportantTiles(sc, rm);
    const roomSolid = new Set();

    let baseWalkableCount = 0;
    let hasStudyZone = false;
    for (let rr = rm.row; rr < rm.row + rm.hRows; rr++) {
      for (let cc = rm.col; cc < rm.col + rm.wCols; cc++) {
        if (isBaseWalkable(sc, cc, rr)) {
          baseWalkableCount++;
          if (sc.grid[rr]?.[cc] === "t") hasStudyZone = true;
        }
      }
    }

    const emitDecor = (name, cx, cy, maxW, maxH, withShadow = false, flipX = false) => {
      const item = {
        roomKey,
        roomCode: rm.code,
        name,
        cx,
        cy,
        maxW,
        maxH,
        withShadow,
        flipX,
        solid: false,
        tiles: [],
      };
      items.push(item);
      roomItems.push(item);
    };

    // Emit a fixed grid-obstacle sprite locked 1-to-1 to pre-blocked tiles (BBQ 'P', Tennis net 'N')
    const emitFixedObstacle = (name, cx, cy, maxW, maxH, tiles, withShadow = true, flipX = false) => {
      for (const [c, r] of tiles) {
        solidKeys.add(`${c},${r}`);
        roomSolid.add(`${c},${r}`);
      }
      const item = {
        roomKey,
        roomCode: rm.code,
        name,
        cx,
        cy,
        maxW,
        maxH,
        withShadow,
        flipX,
        solid: true,
        tiles,
      };
      items.push(item);
      roomItems.push(item);
    };

    // Snap & validate a solid furniture sprite onto exact walkable interior tile(s)
    const placeSolid = (
      name,
      rawCx,
      rawCy,
      maxW,
      maxH,
      { withShadow = true, flipX = false, spotlight = null, spaced = false, noNudge = false } = {}
    ) => {
      if (NON_SOLID_FURNITURE.has(name)) {
        emitDecor(name, rawCx, rawCy, maxW, maxH, withShadow, flipX);
        return true;
      }

      const clampC = (c) => Math.max(rm.col, Math.min(rm.col + rm.wCols - 1, c));
      const clampR = (r) => Math.max(rm.row, Math.min(rm.row + rm.hRows - 1, r));
      const baseC = clampC(Math.floor(rawCx / tileSize));
      const baseR = clampR(Math.floor(rawCy / tileSize));

      const wantSpanC =
        name === "conference_table" && maxW >= 2.6 * tileSize && rm.wCols >= 7
          ? 3
          : maxW >= 1.75 * tileSize && rm.wCols >= 5
            ? 2
            : 1;
      const wantSpanR =
        name === "conference_table" && maxH >= 1.85 * tileSize && rm.hRows >= 6
          ? 2
          : 1;

      const tryFootprint = (spanC, spanR, centerC, centerR) => {
        const startC = Math.max(
          rm.col,
          Math.min(rm.col + rm.wCols - spanC, centerC - Math.floor((spanC - 1) / 2))
        );
        const startR = Math.max(
          rm.row,
          Math.min(rm.row + rm.hRows - spanR, centerR - Math.floor((spanR - 1) / 2))
        );
        const tiles = [];
        for (let dr = 0; dr < spanR; dr++) {
          for (let dc = 0; dc < spanC; dc++) {
            const c = startC + dc;
            const r = startR + dr;
            const k = `${c},${r}`;
            if (!isBaseWalkable(sc, c, r)) return null;
            if (sc.grid[r]?.[c] === "G") return null;
            if (doorClearance.has(k)) return null;
            if (sceneReserved.has(k)) return null;
            if (roomSolid.has(k)) return null;
            if (spaced) {
              for (const [ndc, ndr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                if (roomSolid.has(`${c + ndc},${r + ndr}`)) return null;
              }
            }
            tiles.push([c, r]);
          }
        }
        if (
          !roomStaysConnected(
            sc,
            rm,
            entryTiles,
            importantTiles,
            roomSolid,
            tiles,
            baseWalkableCount,
            hasStudyZone
          )
        ) {
          return null;
        }
        const snappedCx = (startC + spanC / 2) * tileSize;
        const snappedCy = (startR + spanR / 2) * tileSize;
        // Keep rendered visual footprint tightly aligned with its exact solid tile footprint
        const fitW = Math.min(maxW, spanC * tileSize + (spanC === 1 ? 14 : 18));
        const fitH = Math.min(maxH, spanR * tileSize + (spanR === 1 ? 14 : 18));
        return { tiles, cx: snappedCx, cy: snappedCy, maxW: fitW, maxH: fitH };
      };

      // Candidate attempts: preferred span at base tile -> 1x1 at base tile -> gentle 1-tile nudges
      const attempts = [];
      if (wantSpanC > 1 || wantSpanR > 1) {
        attempts.push([wantSpanC, wantSpanR, baseC, baseR]);
        if (wantSpanC > 2) attempts.push([2, wantSpanR, baseC, baseR]);
      }
      attempts.push([1, 1, baseC, baseR]);
      if (!noNudge) {
        for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const nc = clampC(baseC + dc);
          const nr = clampR(baseR + dr);
          if (nc !== baseC || nr !== baseR) attempts.push([1, 1, nc, nr]);
        }
      }

      for (const [spC, spR, cc, rr] of attempts) {
        const fit = tryFootprint(spC, spR, cc, rr);
        if (fit) {
          for (const [tc, tr] of fit.tiles) {
            solidKeys.add(`${tc},${tr}`);
            roomSolid.add(`${tc},${tr}`);
          }
          const item = {
            roomKey,
            roomCode: rm.code,
            name,
            cx: fit.cx,
            cy: fit.cy,
            maxW: fit.maxW,
            maxH: fit.maxH,
            withShadow,
            flipX,
            solid: true,
            tiles: fit.tiles,
          };
          if (spotlight) item.spotlight = spotlight;
          items.push(item);
          roomItems.push(item);
          return true;
        }
      }
      return false;
    };

    const placeAtTile = (name, col, row, maxW, maxH, opts = {}) =>
      placeSolid(name, (col + 0.5) * tileSize, (row + 0.5) * tileSize, maxW, maxH, { noNudge: true, ...opts });

    // Line a solid exterior perimeter wall ('=' directly behind it) with wall-hugging shelves/racks/easels
    const placeWallLine = (propName, side, stepTiles, spriteW, spriteH, { insetStart = 1, insetEnd = 1, spaced = false } = {}) => {
      if (side === "north" || side === "south") {
        const r = side === "north" ? rm.row : rm.row + rm.hRows - 1;
        const wallR = side === "north" ? rm.row - 1 : rm.row + rm.hRows;
        for (let c = rm.col + insetStart; c <= rm.col + rm.wCols - 1 - insetEnd; c += stepTiles) {
          if (sc.grid[wallR]?.[c] !== "=") continue;
          placeAtTile(propName, c, r, spriteW, spriteH, { spaced });
        }
      } else {
        const c = side === "west" ? rm.col : rm.col + rm.wCols - 1;
        const wallC = side === "west" ? rm.col - 1 : rm.col + rm.wCols;
        for (let r = rm.row + insetStart; r <= rm.row + rm.hRows - 1 - insetEnd; r += stepTiles) {
          if (sc.grid[r]?.[wallC] !== "=") continue;
          placeAtTile(propName, c, r, spriteW, spriteH, { spaced });
        }
      }
    };

    // Grid helper scaling smoothly with room area while preserving clean walkable aisles
    const placeGrid = (propName, cellW, cellH, spriteW, spriteH, maxCols = 6, maxRows = 5, topOffset = 0, opts = {}) => {
      const availH = ih - topOffset;
      if (availH < 18) return;
      const cols = Math.max(1, Math.min(maxCols, Math.floor(iw / cellW)));
      const rows = Math.max(1, Math.min(maxRows, Math.floor(availH / cellH)));
      const gapX = iw / cols;
      const gapY = availH / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ix + gapX * (c + 0.5);
          const cy = iy + topOffset + gapY * (r + 0.5);
          const pName = typeof propName === "function" ? propName(c, r, cols, rows) : propName;
          placeSolid(
            pName,
            cx,
            cy,
            Math.min(spriteW, Math.max(24, gapX - 6)),
            Math.min(spriteH, Math.max(22, gapY - 4)),
            opts
          );
        }
      }
    };

    // Area-scaled structured aisle grid inside a sub-box (in tile coords) leaving crisp walkable aisles
    const placeTileAisleGrid = (propName, cMin, rMin, cMax, rMax, stepC, stepR, spriteW, spriteH, opts = {}) => {
      let rowIdx = 0;
      for (let r = rMin; r <= rMax; r += stepR) {
        let colIdx = 0;
        for (let c = cMin; c <= cMax; c += stepC) {
          const pName = typeof propName === "function" ? propName(colIdx, rowIdx) : propName;
          placeAtTile(pName, c, r, spriteW, spriteH, { spaced: true, ...opts });
          colIdx++;
        }
        rowIdx++;
      }
    };

    const area = rm.wCols * rm.hRows;
    const isBBQ = labelBlob.includes("bbq") || labelBlob.includes("燒烤");
    const isLanguageCentre = /language|語文/.test(labelBlob);
    let fallbackThemeProps = ["drafting_table", "study_table", "bookshelf", "plant"];

    if (!isWaterOrCourt && iw >= 36 && ih >= 22) {
      if (rm.style === "server") {
        if (labelBlob.includes("fm200")) {
          fallbackThemeProps = ["fm200", "server_rack", "plant"];
          placeGrid("fm200", 84, 84, 62, 62, 5, 3, 0);
        } else if (/hq|staff|總部|職員/.test(labelBlob)) {
          // HKIIT HQ / Staff rooms (LW896, LW897): server racks along wall + structured IT workstations + lounge!
          fallbackThemeProps = ["pc_desk", "office_desk", "server_rack", "bookshelf", "plant"];
          placeWallLine("server_rack", "north", 2, 58, 64, { insetStart: 1, insetEnd: 1 });
          if (rm.wCols >= 10) {
            placeWallLine("bookshelf", "west", 3, 60, 62, { insetStart: 2, insetEnd: 1 });
          }
          placeTileAisleGrid(
            (c, r) => (r === 0 ? "pc_desk" : c % 2 === 0 ? "office_desk" : "pc_desk"),
            rm.col + 2,
            rm.row + 2,
            rm.col + rm.wCols - 2,
            rm.row + rm.hRows - 3,
            3,
            3,
            62,
            58
          );
          if (area >= 120) {
            placeAtTile("sofa", rm.col + rm.wCols - 2, rm.row + rm.hRows - 2, 62, 58, { spaced: true });
          }
        } else {
          fallbackThemeProps = ["server_rack", "pc_desk", "plant"];
          placeGrid("server_rack", 88, 96, 60, 66, 6, 4, 0);
          if (iw >= 240 && ih >= 160) {
            placeSolid("pc_desk", ix + iw - 44, iy + ih - 36, 62, 56);
          }
        }
      } else if (rm.style === "library" || isLanguageCentre) {
        fallbackThemeProps = isLanguageCentre
          ? ["study_table", "pc_desk", "bookshelf", "study_pod", "sofa", "plant"]
          : ["study_table", "bookshelf", "study_pod", "sofa", "cafe_table", "plant"];

        if (rm.wCols <= 4 && rm.hRows >= 12) {
          // Tall narrow reading gallery arm (e.g. D724w 3x59): line west outer wall cleanly, keeping east 2 cols wide open!
          let idx = 0;
          for (let r = rm.row + 1; r <= rm.row + rm.hRows - 2; r += 4) {
            if (sc.grid[r]?.[rm.col - 1] !== "=") continue;
            const kind = idx % 3 === 1 ? "study_pod" : "bookshelf";
            placeAtTile(kind, rm.col, r, 60, 62);
            idx++;
          }
          placeAtTile("plant", rm.col, rm.row, 44, 52);
          placeAtTile("plant", rm.col + rm.wCols - 1, rm.row + 2, 44, 52);
        } else if (isLanguageCentre && rm.wCols >= 8 && rm.hRows >= 6) {
          // Language Centre (B940, LW334, LW553, LW664): whiteboard + wall bookshelves + reception + study/PC stations + reading lounge!
          emitDecor("whiteboard", ix + iw / 2, iy + 22, Math.min(136, iw * 0.42), 46, false);
          placeWallLine("bookshelf", "north", 3, 60, 62, { insetStart: 1, insetEnd: 1 });
          placeWallLine("bookshelf", "east", 3, 60, 62, { insetStart: 2, insetEnd: 2 });
          placeWallLine("bookshelf", "west", 3, 60, 62, { insetStart: 2, insetEnd: 2 });
          if (area >= 120) {
            placeAtTile("reception_desk", rm.col + 2, rm.row + 1, 98, 58, { spaced: true });
          }
          if (area >= 110) {
            placeAtTile("sofa", rm.col + rm.wCols - 3, rm.row + rm.hRows - 2, 96, 58, { spaced: true });
            placeAtTile("cafe_table", rm.col + rm.wCols - 6, rm.row + rm.hRows - 2, 60, 56, { spaced: true });
          }
          placeTileAisleGrid(
            (c, r) => ((c + r) % 2 === 0 ? "study_table" : "pc_desk"),
            rm.col + 2,
            rm.row + 3,
            rm.col + rm.wCols - 3,
            rm.row + rm.hRows - 3,
            4,
            3,
            96,
            60
          );
        } else if (rm.wCols >= 7 && rm.hRows >= 6) {
          // Full LRC Library & Reading Rooms (D724, D723, D724s, D721, D722):
          // Wall-lined bookshelf banks + reception desk + spacious study_table/study_pod reading grid + cozy sofa lounge!
          placeWallLine("bookshelf", "north", 3, 60, 62, { insetStart: 1, insetEnd: 1 });
          placeWallLine("bookshelf", "west", 3, 60, 62, { insetStart: 1, insetEnd: 1 });
          placeWallLine("bookshelf", "east", 3, 60, 62, { insetStart: 1, insetEnd: 1 });
          if (rm.wCols >= 12 && rm.hRows >= 10) {
            placeSolid("reception_desk", ix + iw - 68, iy + 48, 102, 60);
          }
          if (area >= 140) {
            placeAtTile("sofa", rm.col + rm.wCols - 3, rm.row + rm.hRows - 2, 62, 58, { spaced: true });
            placeAtTile("cafe_table", rm.col + 3, rm.row + rm.hRows - 2, 60, 56, { spaced: true });
          }
          const cStart = rm.col + 2;
          const cEnd = rm.col + rm.wCols - 3;
          const rStart = rm.row + 2;
          const rEnd = rm.row + rm.hRows - 3;
          placeTileAisleGrid(
            (c, r) => (r % 2 === 1 && c % 2 === 1 ? "study_pod" : "study_table"),
            cStart,
            rStart,
            cEnd,
            rEnd,
            4,
            3,
            98,
            62
          );
        } else {
          placeGrid("bookshelf", 82, 86, 60, 62, 3, 4, 0);
        }
      } else if (rm.style === "auditorium" || rm.style === "lecture" || rm.style === "hall") {
        if (labelBlob.includes("conference") || labelBlob.includes("會議")) {
          fallbackThemeProps = ["office_desk", "bookshelf", "sofa", "plant"];
          if (ih >= 140) {
            emitDecor("whiteboard", ix + iw / 2, iy + 26, Math.min(136, iw * 0.5), 50, false);
          }
          placeSolid(
            "conference_table",
            ix + iw / 2,
            iy + ih * 0.54,
            Math.min(176, iw * 0.72),
            Math.min(112, ih * 0.6)
          );
          placeWallLine("bookshelf", "west", 3, 58, 62, { insetStart: 2, insetEnd: 2 });
          placeWallLine("bookshelf", "east", 3, 58, 62, { insetStart: 2, insetEnd: 2 });
          if (area >= 120) {
            placeAtTile("sofa", rm.col + 2, rm.row + rm.hRows - 2, 62, 58, { spaced: true });
            placeAtTile("water_dispenser", rm.col + rm.wCols - 2, rm.row + 1, 52, 62, { spaced: true });
          }
        } else {
          // Lecture Theatres, Auditoriums & Multi-purpose Halls (A004, C004, A001, LW001-003, B218):
          // Front whiteboard + lectern + structured cinema_seats rows split by a clean center aisle!
          fallbackThemeProps = ["cinema_seats", "corridor_bench", "plant"];
          const topOff = ih >= 140 ? 58 : 0;
          if (topOff > 0) {
            emitDecor("whiteboard", ix + iw / 2, iy + 22, Math.min(150, iw * 0.52), 48, false);
            if (rm.wCols >= 10) {
              placeAtTile("reception_desk", rm.col + Math.floor(rm.wCols / 2), rm.row + 1, 96, 56);
            }
          }
          const midC = rm.col + Math.floor(rm.wCols / 2);
          const rStart = rm.row + (rm.hRows >= 8 ? 3 : 1);
          const rEnd = rm.row + rm.hRows - 2;
          const stepR = rm.hRows >= 14 ? 3 : 2;
          const stepC = rm.wCols >= 14 ? 3 : 2;
          for (let r = rStart; r <= rEnd; r += stepR) {
            for (let c = rm.col + 1; c <= rm.col + rm.wCols - 2; c += stepC) {
              // Keep a clean center walkway aisle in wide halls
              if (rm.wCols >= 10 && Math.abs(c - midC) <= 1) continue;
              placeAtTile("cinema_seats", c, r, 62, 54);
            }
          }
        }
      } else if (rm.style === "cafe") {
        if (isBBQ) {
          // BBQ grills locked tile-for-tile onto solid 'P' obstacle tiles
          for (let rr = rm.row; rr < rm.row + rm.hRows; rr++) {
            for (let cc = rm.col; cc < rm.col + rm.wCols; cc++) {
              if (sc.grid[rr]?.[cc] === "P") {
                emitFixedObstacle(
                  "bbq_grill",
                  (cc + 0.5) * tileSize,
                  (rr + 0.5) * tileSize,
                  50,
                  46,
                  [[cc, rr]],
                  true,
                  false
                );
              }
            }
          }
        } else if (isB002 || /pacific coffee|太平洋咖啡/.test(labelBlob)) {
          fallbackThemeProps = ["cafe_table", "sofa", "plant"];
          const topOff = ih >= 150 ? 64 : 0;
          if (topOff > 0) {
            placeSolid("reception_desk", ix + Math.min(92, iw * 0.24), iy + 32, 106, 58);
            if (iw >= 280) {
              placeSolid("sofa", ix + iw - 74, iy + 36, 98, 60);
            }
          }
          placeGrid("cafe_table", 104, 90, 62, 60, 5, 4, topOff);
        } else {
          // Food+ Canteen (LW007) & large cafés: counter + vending + structured dining table grid!
          fallbackThemeProps = ["cafe_table", "sofa", "vending", "recycle_bin", "plant"];
          const topOff = ih >= 165 ? 64 : 0;
          if (topOff > 0) {
            placeSolid("reception_desk", ix + Math.min(84, iw * 0.35), iy + 30, 102, 58);
            if (iw >= 190) {
              placeSolid("vending", ix + iw - 36, iy + 32, 54, 62);
            }
          }
          placeWallLine("recycle_bin", "east", 9, 58, 52, { insetStart: 4, insetEnd: 3 });
          placeGrid("cafe_table", 106, 96, 62, 60, 6, 8, topOff);
        }
      } else if (rm.style === "gym") {
        fallbackThemeProps = ["treadmill", "gym_weights", "corridor_bench", "plant"];
        const topRows = ih >= 160 ? 2 : 1;
        const tCols = Math.max(2, Math.min(7, Math.floor(iw / 100)));
        for (let c = 0; c < tCols; c++) {
          const cx = ix + (iw / tCols) * (c + 0.5);
          placeSolid("treadmill", cx, iy + (topRows === 2 ? ih * 0.28 : ih * 0.5), 62, 60);
        }
        if (topRows === 2) {
          const wCols = Math.max(2, Math.min(6, Math.floor(iw / 118)));
          for (let c = 0; c < wCols; c++) {
            const cx = ix + (iw / wCols) * (c + 0.5);
            placeSolid("gym_weights", cx, iy + ih * 0.74, 96, 60);
          }
        }
        placeAtTile("water_dispenser", rm.col + 1, rm.row + 1, 52, 62, { spaced: true });
      } else if (rm.style === "gallery") {
        fallbackThemeProps = ["pedestal", "corridor_bench", "plant"];
        if (roomCodeUpper === "D001") {
          const cx = ix + iw / 2;
          const cy = iy + ih * 0.52;
          placeSolid(
            "hkdi_sculpture",
            cx,
            cy,
            Math.min(112, iw * 0.36),
            Math.min(110, ih * 0.56),
            { spotlight: { radius: 64, alpha: 0.55 } }
          );
          placeAtTile("reception_desk", rm.col + 2, rm.row + 1, 98, 58, { spaced: true });
          // Rhythmic gallery exhibit pedestals flanking the central sculpture + viewing benches
          for (const ox of [-0.38, -0.18, 0.18, 0.38]) {
            const px = ix + iw * (0.5 + ox);
            for (const oy of [0.24, 0.78]) {
              const py = iy + ih * oy;
              placeSolid("pedestal", px, py, 56, 64, { spotlight: { radius: 30, alpha: 0.4 }, spaced: true });
            }
          }
          placeAtTile("corridor_bench", rm.col + Math.floor(rm.wCols * 0.25), rm.row + Math.floor(rm.hRows * 0.5), 62, 54, { spaced: true });
          placeAtTile("corridor_bench", rm.col + Math.floor(rm.wCols * 0.75), rm.row + Math.floor(rm.hRows * 0.5), 62, 54, { spaced: true });
        } else {
          placeGrid("pedestal", 110, 102, 58, 64, 5, 4, 0, {
            spotlight: { radius: 36, alpha: 0.45 },
          });
          if (area >= 100) {
            placeAtTile("corridor_bench", rm.col + Math.floor(rm.wCols / 2), rm.row + rm.hRows - 2, 62, 54, { spaced: true });
          }
        }
      } else if (rm.style === "workshop") {
        const isCeramic = /^LW216/i.test(roomCodeUpper) || /ceramic|kiln|陶藝|窯/.test(labelBlob);
        const isWatchJewellery =
          /^LW6M6[56]$/i.test(roomCodeUpper) ||
          /^LW77[679]$|^LW78[01]$/i.test(roomCodeUpper) ||
          /watch|jewel|casting|鐘錶|珠寶|鑄造/.test(labelBlob);
        if (isCeramic) {
          fallbackThemeProps = ["ceramic_kiln", "workbench", "bookshelf", "plant"];
          placeGrid("ceramic_kiln", 118, 104, 62, 62, 5, 4, 6);
        } else if (isWatchJewellery) {
          fallbackThemeProps = ["jewellery_bench", "bookshelf", "plant"];
          placeGrid("jewellery_bench", 116, 100, 96, 60, 5, 5, 6);
        } else {
          fallbackThemeProps = ["workbench", "bookshelf", "plant"];
          placeGrid("workbench", 120, 106, 98, 60, 6, 5, 6);
        }
        if (area >= 110) {
          placeWallLine("bookshelf", "north", 4, 60, 62, { insetStart: 1, insetEnd: 1 });
        }
      } else if (rm.style === "office") {
        const isMeeting = /meeting|conference|會議/.test(labelBlob);
        const isCommonOrUnion = /common|union|學生會|休息|lounge/.test(labelBlob);
        const isExec = /principal|head|manager|院長|主任|經理/.test(labelBlob);
        if (isMeeting) {
          fallbackThemeProps = ["office_desk", "bookshelf", "sofa", "plant"];
          if (ih >= 130) {
            emitDecor("whiteboard", ix + iw / 2, iy + 22, Math.min(126, iw * 0.48), 44, false);
          }
          placeSolid(
            "conference_table",
            ix + iw / 2,
            iy + ih * 0.54,
            Math.min(160, iw * 0.74),
            Math.min(98, ih * 0.68)
          );
          placeWallLine("bookshelf", "west", 3, 58, 62, { insetStart: 1, insetEnd: 1 });
          if (area >= 90) {
            placeAtTile("sofa", rm.col + rm.wCols - 2, rm.row + rm.hRows - 2, 62, 58, { spaced: true });
          }
        } else if (isCommonOrUnion && area >= 80) {
          fallbackThemeProps = ["cafe_table", "sofa", "bookshelf", "plant"];
          placeWallLine("bookshelf", "north", 3, 60, 62, { insetStart: 1, insetEnd: 1 });
          placeTileAisleGrid(
            (c, r) => (r === 0 ? "sofa" : "cafe_table"),
            rm.col + 2,
            rm.row + 2,
            rm.col + rm.wCols - 2,
            rm.row + rm.hRows - 2,
            4,
            3,
            92,
            58
          );
          placeAtTile("vending", rm.col + rm.wCols - 1, rm.row + 1, 54, 62, { spaced: true });
        } else if (area >= 70) {
          // Area-scaled Offices, Department HQs & Centres (C936 PID, D938 FID, C819, LW113, DM11, LW333, LW442, B1041, C1038):
          // Reception counter + wall filing bookshelves + structured workstation desk rows + visitor sofa/meeting zone!
          fallbackThemeProps = ["office_desk", "pc_desk", "bookshelf", "sofa", "cafe_table", "plant"];
          placeWallLine("bookshelf", "north", 3, 60, 62, { insetStart: 1, insetEnd: 1 });
          if (rm.wCols >= 12) {
            placeWallLine("bookshelf", "east", 4, 60, 62, { insetStart: 2, insetEnd: 2 });
          }
          if (area >= 120) {
            placeAtTile("reception_desk", rm.col + 2, rm.row + 1, 98, 58, { spaced: true });
          }
          if (area >= 180) {
            placeAtTile("conference_table", rm.col + rm.wCols - 3, rm.row + 3, 108, 64, { spaced: true });
          }
          placeTileAisleGrid(
            (c, r) => ((c + r) % 2 === 0 ? "office_desk" : "pc_desk"),
            rm.col + 2,
            rm.row + (rm.hRows >= 8 ? 3 : 2),
            rm.col + rm.wCols - 3,
            rm.row + rm.hRows - 2,
            4,
            3,
            92,
            58
          );
          placeAtTile("sofa", rm.col + rm.wCols - 2, rm.row + rm.hRows - 2, 92, 58, { spaced: true });
          placeAtTile("cafe_table", rm.col + 2, rm.row + rm.hRows - 2, 60, 56, { spaced: true });
        } else if (isExec && iw >= 140) {
          fallbackThemeProps = ["office_desk", "bookshelf", "sofa", "plant"];
          placeSolid("office_desk", ix + iw * 0.34, iy + ih * 0.54, 62, 58);
          placeSolid("bookshelf", ix + iw * 0.76, iy + ih * 0.52, 58, 62);
        } else {
          fallbackThemeProps = ["office_desk", "bookshelf", "plant"];
          placeGrid("office_desk", 104, 92, 62, 58, 3, 3, 0);
        }
      } else if (rm.style === "lab") {
        const isOptical = roomCodeUpper === "LW214" || /optical|光學/.test(labelBlob);
        const isAudio = /audio|music|sound|dub|vocal|master|錄音|音訊|音樂/.test(labelBlob);
        if (isLW332) {
          fallbackThemeProps = ["lw332_blue_pod", "server_rack", "pc_desk", "plant"];
          const wallBandH = Math.min(78, Math.max(56, ih * 0.35));
          const wallMidY = ry + headerH + 2 + wallBandH / 2;
          emitDecor("lw332_banner", ix + iw * 0.33, wallMidY, Math.min(148, iw * 0.34), Math.min(wallBandH - 4, 82), false);
          emitDecor("lw332_cloud_logo", ix + iw * 0.67, wallMidY, Math.min(136, iw * 0.3), Math.min(wallBandH - 4, 82), false);
          placeGrid("lw332_blue_pod", 130, 84, 106, 62, 5, 3, wallBandH + 6);
        } else if (isC822) {
          fallbackThemeProps = ["pc_desk", "photo_studio", "server_rack", "plant"];
          const wallBandH = Math.min(118, Math.max(82, ih * 0.48));
          emitDecor("c822_videowall", ix + iw / 2, iy + wallBandH * 0.46, Math.min(156, iw * 0.56), Math.min(130, wallBandH), false);
          placeGrid("pc_desk", 104, 86, 62, 58, 4, 2, wallBandH + 4);
        } else if (isOptical) {
          fallbackThemeProps = ["optical_display", "pc_desk", "bookshelf", "plant"];
          placeGrid("optical_display", 122, 102, 98, 62, 5, 4, 0);
        } else if (isAudio) {
          fallbackThemeProps = ["audio_console", "pc_desk", "sofa", "plant"];
          placeGrid("audio_console", 118, 102, 96, 60, 4, 4, 0);
          if (iw >= 240 && ih >= 180) {
            placeSolid("sofa", ix + iw - 58, iy + ih - 44, 62, 58);
          }
        } else {
          // Computer Labs, VFX, BIM, AI, Digital Studios & Classrooms: whiteboard + area-scaled workstation rows + perimeter server rack!
          fallbackThemeProps = ["pc_desk", "study_table", "server_rack", "bookshelf", "plant"];
          const topOff = ih >= 155 ? 50 : 0;
          if (topOff > 0) {
            emitDecor("whiteboard", ix + iw / 2, iy + 22, Math.min(136, iw * 0.55), 44, false);
          }
          if (area >= 120) {
            placeWallLine("server_rack", "east", 4, 58, 62, { insetStart: 2, insetEnd: 2 });
          }
          placeGrid("pc_desk", 100, 88, 62, 58, 7, 5, topOff);
        }
      } else {
        // B004 Black-Box Studio vs Photo/Film vs Fashion vs Architectural Design Studios
        if (isB004) {
          fallbackThemeProps = ["b004_stage_console", "audio_console", "photo_studio", "cinema_seats"];
          placeSolid("b004_stage_console", ix + iw * 0.28, iy + ih * 0.48, 108, 64);
          placeSolid("b004_stage_console", ix + iw * 0.64, iy + ih * 0.48, 108, 64);
          if (iw >= 380) {
            placeSolid("photo_studio", ix + iw * 0.88, iy + ih * 0.5, 62, 62);
          }
          placeWallLine("audio_console", "north", 5, 62, 58, { insetStart: 2, insetEnd: 2 });
          placeTileAisleGrid("cinema_seats", rm.col + 3, rm.row + rm.hRows - 2, rm.col + rm.wCols - 3, rm.row + rm.hRows - 2, 3, 2, 62, 54);
        } else {
          const isPhotoFilm =
            roomCodeUpper === "C005" ||
            roomCodeUpper === "A005" ||
            /film|photo|hdtv|攝影|電視/.test(labelBlob);
          const isFashion = rm.tower === "D" || /fashion|pattern|image|時裝|紙樣/.test(labelBlob);
          const prop = isPhotoFilm ? "photo_studio" : isFashion ? "fashion_table" : "drafting_table";
          fallbackThemeProps = isPhotoFilm
            ? ["photo_studio", "audio_console", "pedestal", "plant"]
            : isFashion
              ? ["fashion_table", "student_easel", "bookshelf", "sofa", "plant"]
              : ["drafting_table", "student_easel", "bookshelf", "sofa", "plant"];
          const topOff = !isPhotoFilm && ih >= 180 && iw >= 200 ? 50 : 0;
          if (topOff > 0) {
            emitDecor("whiteboard", ix + iw / 2, iy + 22, Math.min(136, iw * 0.48), 44, false);
          }
          placeGrid(prop, 114, 102, isPhotoFilm ? 62 : 98, 60, 7, 5, topOff);
          if (area >= 120 && !isPhotoFilm) {
            placeWallLine("student_easel", "west", 4, 56, 62, { insetStart: 2, insetEnd: 2 });
            placeWallLine("bookshelf", "east", 4, 58, 62, { insetStart: 2, insetEnd: 2 });
            placeAtTile("sofa", rm.col + rm.wCols - 2, rm.row + rm.hRows - 2, 62, 58, { spaced: true });
          }
        }
      }

      // Potted monstera plants tucked cleanly in quiet room corners
      if (!isB004 && iw >= 165 && ih >= 130) {
        placeSolid("plant", ix + iw - 24, iy + ih - 28, 44, 52, { noNudge: true });
        if (area >= 150) {
          placeAtTile("plant", rm.col, rm.row, 44, 52);
          placeAtTile("plant", rm.col + rm.wCols - 1, rm.row, 44, 52);
        }
      }

      // Universal area-scaled density guarantee: ensure NO medium/large indoor room (>= 60 tiles) ever feels bare!
      if (!isBBQ && area >= 60) {
        const targetMin = Math.max(4, Math.floor(area / 28));
        const solidCount = () => roomItems.filter((it) => it.solid).length;
        if (solidCount() < targetMin) {
          let pIdx = 0;
          for (let r = rm.row + 1; r <= rm.row + rm.hRows - 2 && solidCount() < targetMin; r += 2) {
            for (let c = rm.col + 1; c <= rm.col + rm.wCols - 2 && solidCount() < targetMin; c += 3) {
              const propName = fallbackThemeProps[pIdx % fallbackThemeProps.length];
              if (placeAtTile(propName, c, r, 62, 58, { spaced: true })) {
                pIdx++;
              }
            }
          }
        }
      }
    } else if (isWaterOrCourt) {
      if (roomCodeUpper === "D114") {
        // Poolside deck equipment snapped to solid walkable deck tiles around the water
        placeSolid("pool_lifeguard_fence", (rm.col + 1.5) * tileSize, (rm.row + 1.5) * tileSize, 62, 62);
        placeSolid("pool_lifeguard_fence", (rm.col + rm.wCols - 1.5) * tileSize, (rm.row + 1.5) * tileSize, 62, 62, { flipX: true });
        placeSolid("pool_props", (rm.col + 0.5) * tileSize, (rm.row + 5.5) * tileSize, 56, 54);
        placeSolid("pool_props", (rm.col + rm.wCols - 0.5) * tileSize, (rm.row + 5.5) * tileSize, 56, 54, { flipX: true });
        placeSolid("pool_props", (rm.col + 4.5) * tileSize, (rm.row + 1.5) * tileSize, 58, 54);
        placeSolid("pool_props", (rm.col + rm.wCols - 4.5) * tileSize, (rm.row + 1.5) * tileSize, 58, 54);
      } else if (roomCodeUpper === "C112") {
        const courtCy = (rm.row + Math.floor(rm.hRows / 2) + 0.5) * tileSize;
        placeSolid("basketball_hoop", (rm.col + 1.5) * tileSize, courtCy, 62, 66, { flipX: true });
        placeSolid("basketball_hoop", (rm.col + rm.wCols - 1.5) * tileSize, courtCy, 62, 66, { flipX: false });
      } else if (roomCodeUpper === "LW998") {
        const netTiles = [];
        let minNC = Infinity;
        let maxNC = -Infinity;
        let netRow = -1;
        for (let rr = rm.row; rr < rm.row + rm.hRows; rr++) {
          for (let cc = rm.col; cc < rm.col + rm.wCols; cc++) {
            if (sc.grid[rr]?.[cc] === "N") {
              netTiles.push([cc, rr]);
              minNC = Math.min(minNC, cc);
              maxNC = Math.max(maxNC, cc);
              netRow = rr;
            }
          }
        }
        if (netRow >= 0 && maxNC >= minNC) {
          const spanPx = (maxNC - minNC + 1) * tileSize;
          const netCx = ((minNC + maxNC + 1) / 2 + 0.12) * tileSize;
          const netCy = (netRow + 0.45) * tileSize;
          emitFixedObstacle(
            "tennis_net",
            netCx,
            netCy,
            Math.min(rw - 24, spanPx + 24),
            Math.min(132, Math.round(spanPx * 0.42)),
            netTiles,
            true,
            false
          );
        }
      }
    }
  }

  const result = { items, solidKeys, byRoom };
  sc._roomFurnitureCache = { tileSize, result };
  return result;
}

/**
 * Unified `O(1)` cached Set<"col,row"> of ALL solid prop + solid indoor furniture tiles on `sc`.
 * Used by `isWalkableInScene(sc, col, row)` so every physical table, desk, bookshelf,
 * server rack, conference table, sofa, kiosk, vending machine, bench & tree blocks walking!
 */
export function getSceneSolidTileKeys(sc, tileSize = 48) {
  if (!sc) return new Set();
  if (sc._unifiedSolidKeysCache && sc._unifiedSolidKeysCache.tileSize === tileSize) {
    return sc._unifiedSolidKeysCache.keys;
  }
  const { solidKeys } = computeSceneRoomFurniture(sc, tileSize);
  const keys = new Set(solidKeys);
  for (const p of sc.props || []) {
    if (p.solid !== false) {
      keys.add(`${p.col},${p.row}`);
    }
  }
  sc._unifiedSolidKeysCache = { tileSize, keys };
  return keys;
}
