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
      { withShadow = true, flipX = false, spotlight = null } = {}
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
      for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nc = clampC(baseC + dc);
        const nr = clampR(baseR + dr);
        if (nc !== baseC || nr !== baseR) attempts.push([1, 1, nc, nr]);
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

    // Grid helper mirroring app.js room density while snapping cleanly to tile centers
    const placeGrid = (propName, cellW, cellH, spriteW, spriteH, maxCols = 4, maxRows = 3, topOffset = 0, opts = {}) => {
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
          placeSolid(
            propName,
            cx,
            cy,
            Math.min(spriteW, Math.max(24, gapX - 6)),
            Math.min(spriteH, Math.max(22, gapY - 4)),
            opts
          );
        }
      }
    };

    if (!isWaterOrCourt && iw >= 36 && ih >= 22) {
      if (rm.style === "server") {
        if (labelBlob.includes("fm200")) {
          placeGrid("fm200", 86, 86, 62, 62, 3, 2, 0);
        } else {
          placeGrid("server_rack", 92, 108, 60, 66, 4, 2, 0);
          if (iw >= 260 && ih >= 180) {
            placeSolid("pc_desk", ix + iw - 44, iy + ih - 36, 62, 56);
          }
        }
      } else if (rm.style === "library") {
        if (iw >= 240) {
          const shelfRows = Math.max(1, Math.min(3, Math.floor(ih / 96)));
          for (let r = 0; r < shelfRows; r++) {
            placeSolid("bookshelf", ix + 46, iy + (ih / shelfRows) * (r + 0.5), 62, 64);
          }
          const tAreaX = ix + 96;
          const tAreaW = iw - 102;
          const tCols = Math.max(1, Math.min(3, Math.floor(tAreaW / 128)));
          const tRows = Math.max(1, Math.min(2, Math.floor(ih / 110)));
          for (let r = 0; r < tRows; r++) {
            for (let c = 0; c < tCols; c++) {
              const cx = tAreaX + (tAreaW / tCols) * (c + 0.5);
              const cy = iy + (ih / tRows) * (r + 0.5);
              placeSolid("study_table", cx, cy, 102, 64);
            }
          }
          if (iw >= 420 && ih >= 220) {
            placeSolid("reception_desk", ix + iw - 64, iy + 46, 104, 62);
          }
        } else {
          placeGrid("bookshelf", 86, 92, 60, 62, 2, 2, 0);
        }
      } else if (rm.style === "auditorium" || rm.style === "lecture" || rm.style === "hall") {
        if (labelBlob.includes("conference") || labelBlob.includes("會議")) {
          if (ih >= 140) {
            emitDecor("whiteboard", ix + iw / 2, iy + 28, Math.min(130, iw * 0.5), 52, false);
          }
          placeSolid(
            "conference_table",
            ix + iw / 2,
            iy + ih * 0.58,
            Math.min(176, iw * 0.72),
            Math.min(112, ih * 0.6)
          );
        } else {
          const topOff = ih >= 140 ? 52 : 0;
          if (topOff > 0) {
            emitDecor("whiteboard", ix + iw / 2, iy + 24, Math.min(136, iw * 0.52), 48, false);
          }
          placeGrid("cinema_seats", 96, 72, 62, 54, 4, 3, topOff);
        }
      } else if (rm.style === "cafe") {
        if (labelBlob.includes("bbq") || labelBlob.includes("燒烤")) {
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
          const topOff = ih >= 150 ? 64 : 0;
          if (topOff > 0) {
            placeSolid("reception_desk", ix + Math.min(92, iw * 0.22), iy + 32, 106, 58);
            if (iw >= 320) {
              placeSolid("sofa", ix + iw - 74, iy + 36, 98, 60);
            }
          }
          placeGrid("cafe_table", 116, 98, 62, 60, 4, 2, topOff);
        } else {
          const topOff = ih >= 165 ? 64 : 0;
          if (topOff > 0) {
            placeSolid("reception_desk", ix + Math.min(72, iw * 0.35), iy + 30, 102, 58);
            if (iw >= 190) {
              placeSolid("vending", ix + iw - 36, iy + 32, 54, 62);
            }
          }
          placeGrid("cafe_table", 118, 104, 62, 60, 3, 3, topOff);
        }
      } else if (rm.style === "gym") {
        const topRows = ih >= 160 ? 2 : 1;
        const tCols = Math.max(2, Math.min(4, Math.floor(iw / 108)));
        for (let c = 0; c < tCols; c++) {
          const cx = ix + (iw / tCols) * (c + 0.5);
          placeSolid("treadmill", cx, iy + (topRows === 2 ? ih * 0.3 : ih * 0.5), 62, 60);
        }
        if (topRows === 2) {
          const wCols = Math.max(1, Math.min(3, Math.floor(iw / 130)));
          for (let c = 0; c < wCols; c++) {
            const cx = ix + (iw / wCols) * (c + 0.5);
            placeSolid("gym_weights", cx, iy + ih * 0.74, 96, 60);
          }
        }
      } else if (rm.style === "gallery") {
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
          const sideOffsets = [-0.34, 0.34];
          for (const ox of sideOffsets) {
            const px = ix + iw * (0.5 + ox);
            for (const oy of ih >= 220 ? [0.28, 0.74] : [0.52]) {
              const py = iy + ih * oy;
              placeSolid("pedestal", px, py, 56, 64, { spotlight: { radius: 30, alpha: 0.4 } });
            }
          }
        } else {
          placeGrid("pedestal", 120, 110, 58, 64, 3, 2, 0, {
            spotlight: { radius: 36, alpha: 0.45 },
          });
        }
      } else if (rm.style === "workshop") {
        const isCeramic = /^LW216/i.test(roomCodeUpper) || /ceramic|kiln|陶藝|窯/.test(labelBlob);
        const isWatchJewellery =
          /^LW6M6[56]$/i.test(roomCodeUpper) ||
          /^LW77[679]$|^LW78[01]$/i.test(roomCodeUpper) ||
          /watch|jewel|casting|鐘錶|珠寶|鑄造/.test(labelBlob);
        if (isCeramic) {
          placeGrid("ceramic_kiln", 132, 114, 62, 62, 3, 2, 6);
        } else if (isWatchJewellery) {
          placeGrid("jewellery_bench", 126, 110, 96, 60, 3, 3, 6);
        } else {
          placeGrid("workbench", 136, 118, 98, 60, 3, 3, 6);
        }
      } else if (rm.style === "office") {
        const isMeeting = /meeting|conference|會議/.test(labelBlob);
        const isExec = /principal|head|manager|院長|主任|經理/.test(labelBlob);
        if (isMeeting) {
          placeSolid(
            "conference_table",
            ix + iw / 2,
            iy + ih * 0.54,
            Math.min(160, iw * 0.74),
            Math.min(98, ih * 0.68)
          );
        } else if (iw >= 220 && ih >= 140) {
          placeSolid("office_desk", ix + iw * 0.3, iy + ih * 0.48, 96, 60);
          placeSolid("sofa", ix + iw * 0.72, iy + ih * 0.62, 96, 60);
          if (iw >= 300) {
            placeSolid("bookshelf", ix + iw * 0.72, iy + 36, 62, 62);
          }
        } else if (isExec && iw >= 140) {
          placeSolid("office_desk", ix + iw * 0.34, iy + ih * 0.54, 62, 58);
          placeSolid("bookshelf", ix + iw * 0.76, iy + ih * 0.52, 58, 62);
        } else {
          placeGrid("office_desk", 112, 96, 62, 58, 2, 2, 0);
        }
      } else if (rm.style === "lab") {
        const isOptical = roomCodeUpper === "LW214" || /optical|光學/.test(labelBlob);
        const isAudio = /audio|music|sound|dub|vocal|master|錄音|音訊|音樂/.test(labelBlob);
        if (isLW332) {
          const wallBandH = Math.min(78, Math.max(56, ih * 0.35));
          const wallMidY = ry + headerH + 2 + wallBandH / 2;
          emitDecor("lw332_banner", ix + iw * 0.33, wallMidY, Math.min(148, iw * 0.34), Math.min(wallBandH - 4, 82), false);
          emitDecor("lw332_cloud_logo", ix + iw * 0.67, wallMidY, Math.min(136, iw * 0.3), Math.min(wallBandH - 4, 82), false);
          placeGrid("lw332_blue_pod", 142, 86, 106, 62, 4, 2, wallBandH + 6);
        } else if (isC822) {
          const wallBandH = Math.min(118, Math.max(82, ih * 0.48));
          emitDecor("c822_videowall", ix + iw / 2, iy + wallBandH * 0.46, Math.min(156, iw * 0.56), Math.min(130, wallBandH), false);
          placeGrid("pc_desk", 112, 88, 62, 58, 3, 1, wallBandH + 4);
        } else if (isOptical) {
          placeGrid("optical_display", 136, 110, 98, 62, 3, 2, 0);
        } else if (isAudio) {
          placeGrid("audio_console", 132, 112, 96, 60, 2, 2, 0);
          if (iw >= 260 && ih >= 220) {
            placeSolid("sofa", ix + iw - 58, iy + ih - 44, 62, 58);
          }
        } else {
          const topOff = ih >= 155 ? 50 : 0;
          if (topOff > 0) {
            emitDecor("whiteboard", ix + iw / 2, iy + 22, Math.min(126, iw * 0.55), 44, false);
          }
          placeGrid("pc_desk", 112, 96, 62, 58, 3, 3, topOff);
        }
      } else {
        // B004 Black-Box Studio vs Photo/Film vs Fashion vs Architectural Drafting
        if (isB004) {
          placeSolid("b004_stage_console", ix + iw * 0.3, iy + ih * 0.52, 108, 64);
          placeSolid("b004_stage_console", ix + iw * 0.68, iy + ih * 0.52, 108, 64);
          if (iw >= 420) {
            placeSolid("photo_studio", ix + iw * 0.89, iy + ih * 0.56, 62, 62);
          }
        } else {
          const isPhotoFilm =
            roomCodeUpper === "C005" ||
            roomCodeUpper === "A005" ||
            /film|photo|hdtv|攝影|電視/.test(labelBlob);
          const isFashion = rm.tower === "D" || /fashion|pattern|image|時裝|紙樣/.test(labelBlob);
          const prop = isPhotoFilm ? "photo_studio" : isFashion ? "fashion_table" : "drafting_table";
          const topOff = !isPhotoFilm && ih >= 180 && iw >= 200 ? 50 : 0;
          if (topOff > 0) {
            emitDecor("whiteboard", ix + iw / 2, iy + 22, Math.min(126, iw * 0.48), 44, false);
          }
          placeGrid(prop, 134, 118, isPhotoFilm ? 62 : 98, 60, 3, 3, topOff);
        }
      }

      // Potted monstera plant tucked in a quiet corner of spacious rooms
      if (!isB004 && iw >= 165 && ih >= 130) {
        placeSolid("plant", ix + iw - 24, iy + ih - 28, 44, 52);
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
