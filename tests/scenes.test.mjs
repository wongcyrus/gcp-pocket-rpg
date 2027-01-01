import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SCENES, SCENE_ORDER, SCENE_COLS, SCENE_ROWS, UNIFIED_COLS, UNIFIED_ROWS, TILE_SIZE, CROSS_BUILDING_LINKS, CANONICAL_SHAFTS, getActiveBuildingContext, canLiftReachScene, canShaftReachScene, getShaftLandingPos } from "../web-game/scenes.js";
import { computeSceneRoomFurniture, getSceneSolidTileKeys, NON_SOLID_FURNITURE } from "../web-game/room-furniture.js";
import { FLOOR_GCP_DOMAINS, ALL_GCP_CONCEPT_CATALOG, GCP_KIOSK_QUIZZES, CAMPUS_LORE_EGGS, ARCADE_STATIONS, getArcadeStationsForScene, getAllArcadeStations, getPickupGcpConcept, getQuizForProp, getLandmarkGcpCard, getNpcGcpMeta, getLoreEggsForScene, getFloorLoreHint } from "../web-game/gcp-world-data.js";
import { MINIGAMES_CATALOG } from "../web-game/minigames.js";
import { findCampusPath, findCardTrail, findHuntRoute } from "../web-game/campus-path.js";
import { getScoutProgress } from "../web-game/buddy-catalog.js";

const BLOCKED = new Set(["#", "=", "T", "W", "f", "s", "N", "P"]);

function isWalkable(sc, c, r) {
  const cols = sc.cols || sc.grid[0].length;
  const rows = sc.rows || sc.grid.length;
  if (c < 0 || c >= cols || r < 0 || r >= rows) return false;
  return !BLOCKED.has(sc.grid[r][c]);
}

test("Buddy Trails prefer safe walking distance and leave ordinary click-to-walk destinations accessible", () => {
  const scene = {
    cols: 6, rows: 4,
    gates: [{ col: 1, row: 0, w: 1, h: 2 }],
    minigameStations: [{ col: 2, row: 1 }],
    props: [{ col: 4, row: 2, name: "info_kiosk" }],
  };
  const start = { col: 0, row: 0 };
  const acrossGate = { col: 2, row: 0 };
  const downHall = { col: 0, row: 3 };
  const canWalk = (c, r) => !(c === 1 && r === 3);
  const cards = [acrossGate, downHall];
  const walk = findCampusPath(scene, start, [acrossGate], canWalk);
  assert.deepEqual(walk.map((step) => step.dir), ["right", "right"]);
  const trail = findCardTrail(scene, start, cards, [], canWalk);
  assert.deepEqual(trail.map((step) => step.dir), ["down", "down", "down"]);
  const detour = findCardTrail(scene, start, [acrossGate], [], canWalk);
  assert.deepEqual(detour.map((step) => step.dir), ["down", "down", "right", "right", "right", "up", "up", "left"]);
  const npc = { col: 1, row: 2, moving: true, targetCol: 0, targetRow: 2 };
  assert.equal(findCardTrail(scene, start, cards, [npc], canWalk), null);
  assert.equal(findCardTrail(scene, start, [], [], canWalk), null);
});

test("Auto Hunt approaches a reachable monster, ignoring actors only when requested and never crossing a gate", () => {
  const scene = { cols: 7, rows: 1, gates: [{ col: 2, row: 0, w: 1, h: 1 }], minigameStations: [], props: [] };
  const at = (col) => ({ col, row: 0 });
  const start = at(3), acrossGate = at(1), target = at(6);
  const walker = { ...at(5), moving: true, targetCol: 4, targetRow: 0 };
  const plan = (actors, canEnter = () => true) => findHuntRoute(scene, start, [acrossGate, target], actors, canEnter);
  assert.equal(plan([walker]), null);
  assert.deepEqual(plan([]), { target, steps: [{ ...at(4), dir: "right" }, { ...at(5), dir: "right" }] });
  assert.equal(plan([], (col) => col !== 4), null);
  assert.deepEqual(findHuntRoute(scene, at(5), [target], [], () => true), { target, steps: [] });
});

test("the first G/F trail upgrades scouting, and every floor's cards can be hunted without transfers", () => {
  for (const scene of Object.values(SCENES)) {
    const remaining = [...scene.itemPickups];
    const solids = getSceneSolidTileKeys(scene, TILE_SIZE);
    const actors = [scene.npc, ...scene.npcs].filter(Boolean);
    const canWalk = (c, r) => isWalkable(scene, c, r) && !solids.has(`${c},${r}`);
    let player = scene.spawn;
    while (remaining.length) {
      const trail = findCardTrail(scene, player, remaining, actors, canWalk);
      assert.ok(trail?.length, `No route to ${remaining.map((item) => item.id)}`);
      const end = trail.at(-1);
      const index = remaining.findIndex((card) => card.col === end.col && card.row === end.row);
      assert.notEqual(index, -1);
      const [card] = remaining.splice(index, 1);
      if (scene.id === "cloudstarter" && player === scene.spawn) {
        assert.equal(card.kind, "bonus_xp");
        assert.ok(getScoutProgress(card.amount).range > getScoutProgress(0).range);
      }
      player = end;
    }
  }
});

test("scout progress carries excess Bonus XP into the next rank and caps the preview", () => {
  const before = getScoutProgress(19);
  const after = getScoutProgress(25);
  assert.equal(after.level, before.level + 1);
  assert.equal(after.fraction, 5 / (after.next - before.next));
  const max = getScoutProgress(500);
  assert.equal(max.next, null);
  assert.equal(max.fraction, 1);
  assert.equal(getScoutProgress(99999).range, max.range);
});

function reachableFrom(sc, startCol, startRow) {
  const seen = new Set();
  const key = (c, r) => `${c},${r}`;
  if (!isWalkable(sc, startCol, startRow)) return seen;
  const q = [[startCol, startRow]];
  seen.add(key(startCol, startRow));
  while (q.length > 0) {
    const [c, r] = q.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      const k = key(nc, nr);
      if (!seen.has(k) && isWalkable(sc, nc, nr)) {
        seen.add(k);
        q.push([nc, nr]);
      }
    }
  }
  return seen;
}

test("all 36 unified HKDI & IVE (LWL) scenes (6 BOTH + 24 HKDI + 6 IVE) have valid grids, continuous cross-building BFS, and ZERO air gates", () => {
  assert.equal(SCENE_ORDER.length, 36);
  const bothIds = SCENE_ORDER.filter((id) => SCENES[id].building === "BOTH");
  const hkdiIds = SCENE_ORDER.filter((id) => SCENES[id].building === "HKDI");
  const iveIds = SCENE_ORDER.filter((id) => SCENES[id].building === "IVE");
  assert.equal(bothIds.length, 6, `expected 6 unified BOTH scenes, got ${bothIds.length}`);
  assert.equal(hkdiIds.length, 24, `expected 24 HKDI independent scenes, got ${hkdiIds.length}`);
  assert.equal(iveIds.length, 6, `expected 6 IVE independent scenes, got ${iveIds.length}`);
  assert.equal(CROSS_BUILDING_LINKS.length, 6, "expected 6 cross-building links (G/F, 1/F, 2/F, 7/F, 8/F, 9/F)");
  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    assert.ok(sc, `Missing scene ${sid}`);
    const expectedCols = sc.building === "BOTH" ? UNIFIED_COLS : SCENE_COLS;
    const expectedRows = sc.building === "BOTH" ? UNIFIED_ROWS : SCENE_ROWS;
    assert.equal(sc.cols, expectedCols, `${sid}: sc.cols mismatch`);
    assert.equal(sc.rows, expectedRows, `${sid}: sc.rows mismatch`);
    assert.equal(sc.grid.length, expectedRows, `${sid}: row count`);
    for (let r = 0; r < expectedRows; r++) {
      assert.equal(sc.grid[r].length, expectedCols, `${sid}: col count at row ${r}`);
    }
    assert.ok(isWalkable(sc, sc.spawn.col, sc.spawn.row), `${sid}: spawn must be walkable`);
    const seen = reachableFrom(sc, sc.spawn.col, sc.spawn.row);
    assert.ok(seen.size >= 250, `${sid}: expected >=250 walkable tiles reachable, got ${seen.size}`);

    // Unified BOTH scenes must have continuous walkable bridge/courtyard to iveSpawn on east side (>= iveSplitCol)
    if (sc.building === "BOTH") {
      assert.equal(typeof sc.iveSplitCol, "number", `${sid}: missing numeric iveSplitCol`);
      assert.ok(sc.spawn.col < sc.iveSplitCol, `${sid}: HKDI spawn col ${sc.spawn.col} must be < iveSplitCol ${sc.iveSplitCol}`);
      assert.ok(sc.iveSpawn, `${sid}: missing iveSpawn`);
      assert.ok(sc.iveSpawn.col >= sc.iveSplitCol, `${sid}: iveSpawn col ${sc.iveSpawn.col} must be >= iveSplitCol ${sc.iveSplitCol}`);
      assert.ok(isWalkable(sc, sc.iveSpawn.col, sc.iveSpawn.row), `${sid}: iveSpawn must be walkable`);
      assert.ok(
        seen.has(`${sc.iveSpawn.col},${sc.iveSpawn.row}`),
        `${sid}: iveSpawn (${sc.iveSpawn.col},${sc.iveSpawn.row}) must be continuously reachable from HKDI spawn across bridge/plaza!`
      );
    }

    // Strictly verify NO Lift/Escalator gate tile sits adjacent to outer empty # air on upper floors
    for (const gate of sc.gates || []) {
      let anyReachable = false;
      for (let r = gate.row; r < gate.row + gate.h; r++) {
        for (let c = gate.col; c < gate.col + gate.w; c++) {
          if (seen.has(`${c},${r}`)) anyReachable = true;
          assert.ok(
            r >= 2 && r <= expectedRows - 3 && c >= 2 && c <= expectedCols - 3,
            `${sid}: gate '${gate.label}' tile (${c},${r}) sits on outer perimeter in air!`
          );
        }
      }
      assert.ok(anyReachable, `${sid}: gate '${gate.label}' is unreachable from spawn`);
      const targetSc = SCENES[gate.targetScene];
      assert.ok(targetSc, `${sid}: unknown targetScene ${gate.targetScene}`);
      assert.ok(
        isWalkable(targetSc, gate.targetCol, gate.targetRow),
        `${sid} -> ${gate.targetScene}: target (${gate.targetCol},${gate.targetRow}) is blocked!`
      );
    }

    // Verify CloudStop, NPC, and all landmarks are reachable
    assert.ok(
      seen.has(`${sc.cloudStop.col},${sc.cloudStop.row}`),
      `${sid}: cloudStop (${sc.cloudStop.col},${sc.cloudStop.row}) unreachable`
    );
    assert.ok(
      seen.has(`${sc.npc.col},${sc.npc.row}`),
      `${sid}: npc (${sc.npc.col},${sc.npc.row}) unreachable`
    );
    for (const lm of sc.gcpLandmarks || []) {
      assert.ok(
        seen.has(`${lm.col},${lm.row}`),
        `${sid}: landmark ${lm.id} (${lm.col},${lm.row}) unreachable`
      );
    }

    // Verify EVERY individual walled room on the floorplan is reachable from spawn via BFS!
    for (const rm of sc.rooms || []) {
      let roomReachable = false;
      for (let r = rm.row; r < rm.row + rm.hRows && !roomReachable; r++) {
        for (let c = rm.col; c < rm.col + rm.wCols; c++) {
          if (seen.has(`${c},${r}`)) {
            roomReachable = true;
            break;
          }
        }
      }
      assert.ok(
        roomReachable,
        `${sid}: room '${rm.code} (${rm.title})' at (${rm.col},${rm.row} ${rm.wCols}x${rm.hRows}) is sealed/unreachable!`
      );
    }
  }
});

test("all scene NPC sprites and GCP icons reference existing files on disk (zero 404s)", () => {
  const webRoot = path.resolve(process.cwd(), "web-game");
  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    if (sc.npc && sc.npc.sprite) {
      const spritePath = path.join(webRoot, sc.npc.sprite.replace(/^\.\//, ""));
      assert.ok(fs.existsSync(spritePath), `${sid}: missing NPC sprite ${sc.npc.sprite}`);
    }
    for (const extraNpc of sc.npcs || []) {
      assert.ok(extraNpc.sprite, `${sid}: extra NPC ${extraNpc.name} missing sprite`);
      const spritePath = path.join(webRoot, extraNpc.sprite.replace(/^\.\//, ""));
      assert.ok(fs.existsSync(spritePath), `${sid}: missing extra NPC sprite ${extraNpc.sprite}`);
    }
    for (const rm of sc.rooms || []) {
      if (rm.gcpIcon) {
        const iconPath = path.join(webRoot, "assets", "gcp-icons", `${rm.gcpIcon}.svg`);
        assert.ok(fs.existsSync(iconPath), `${sid}: missing room gcpIcon ${rm.gcpIcon}.svg`);
      }
    }
    for (const lm of sc.gcpLandmarks || []) {
      if (lm.svc) {
        const iconPath = path.join(webRoot, "assets", "gcp-icons", `${lm.svc}.svg`);
        assert.ok(fs.existsSync(iconPath), `${sid}: missing landmark icon ${lm.svc}.svg`);
      }
    }
  }
  // Verify EVERY sprite in assets/campus-sprites/ and EVERY tile in assets/campus-tiles/ referenced by app.js exists on disk (zero 404s)
  const appSrc = fs.readFileSync(path.join(webRoot, "app.js"), "utf8");
  const extractQuotedList = (constName) => {
    const m = appSrc.match(new RegExp(`const\\s+${constName}\\s*=\\s*\\[([\\s\\S]*?)\\];`));
    assert.ok(m, `app.js must define ${constName}`);
    return [...m[1].matchAll(/"([a-z0-9_-]+)"/gi)].map((x) => x[1]);
  };
  const spriteRefs = new Set(extractQuotedList("CAMPUS_PROP_NAMES"));
  for (const re of [
    /drawCampusProp\(\s*"([a-z0-9_-]+)"/gi,
    /placeProp\(\s*"([a-z0-9_-]+)"/gi,
    /placeGrid\(\s*"([a-z0-9_-]+)"/gi,
    /assets\/campus-sprites\/([a-z0-9_-]+)\.png/gi,
  ]) {
    for (const m of appSrc.matchAll(re)) spriteRefs.add(m[1]);
  }
  assert.ok(spriteRefs.size >= 52, `expected >=52 campus sprite references in app.js, got ${spriteRefs.size}`);
  for (const name of spriteRefs) {
    const spritePath = path.join(webRoot, "assets", "campus-sprites", `${name}.png`);
    assert.ok(fs.existsSync(spritePath), `missing campus prop sprite ${name}.png referenced by app.js`);
  }

  const tileRefs = new Set(extractQuotedList("CAMPUS_TILE_NAMES"));
  for (const re of [
    /drawCampusTileImg\(\s*"([a-z0-9_-]+)"/gi,
    /assets\/campus-tiles\/([a-z0-9_-]+)\.png/gi,
  ]) {
    for (const m of appSrc.matchAll(re)) tileRefs.add(m[1]);
  }
  assert.ok(tileRefs.size >= 8, `expected >=8 campus tile references in app.js, got ${tileRefs.size}`);
  for (const name of tileRefs) {
    const tilePath = path.join(webRoot, "assets", "campus-tiles", `${name}.png`);
    assert.ok(fs.existsSync(tilePath), `missing campus tile texture ${name}.png referenced by app.js`);
  }

  // Verify any tour3dUrl on rooms or landmarks uses safe https:// URLs
  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    for (const rm of sc.rooms || []) {
      if (rm.tour3dUrl) {
        assert.match(rm.tour3dUrl, /^https:\/\//, `${sid}: room ${rm.code} tour3dUrl must use https://`);
      }
    }
    for (const lm of sc.gcpLandmarks || []) {
      if (lm.tour3dUrl) {
        assert.match(lm.tour3dUrl, /^https:\/\//, `${sid}: landmark ${lm.id} tour3dUrl must use https://`);
      }
    }
  }
});

test("position-aware two-building lift isolation (ZERO HKDI<->IVE lift teleports) & vertical shaft rules across all 36 scenes", () => {
  const bothIds = SCENE_ORDER.filter((id) => SCENES[id].building === "BOTH");
  const hkdiIds = SCENE_ORDER.filter((id) => SCENES[id].building === "HKDI");
  const iveIds = SCENE_ORDER.filter((id) => SCENES[id].building === "IVE");

  // 1. ZERO cross-building lift teleports between independent HKDI (24) & IVE (6) scenes!
  for (const h of hkdiIds) {
    for (const i of iveIds) {
      assert.equal(canLiftReachScene(h, i), false, `lift MUST NOT jump HKDI(${h}) -> IVE(${i})`);
      assert.equal(canLiftReachScene(i, h), false, `lift MUST NOT jump IVE(${i}) -> HKDI(${h})`);
    }
  }

  // 2. Inside IVE: all 6 IVE-only scenes + all 6 unified scenes (IVE side) share the LW shaft!
  for (const a of iveIds) {
    for (const b of [...iveIds, ...bothIds]) {
      assert.equal(canLiftReachScene(a, b), true, `IVE lift should connect ${a} -> ${b}`);
    }
  }

  // 3. Position-Aware Building Switching on ALL 6 Unified ("BOTH") Floors:
  for (const uid of bothIds) {
    const sc = SCENES[uid];
    const hkdiCtx = getActiveBuildingContext(uid, sc.spawn.col);
    const iveCtx = getActiveBuildingContext(uid, sc.iveSpawn.col);
    assert.equal(hkdiCtx.building, "HKDI", `${uid} at HKDI spawn col ${sc.spawn.col} must be HKDI`);
    assert.equal(iveCtx.building, "IVE", `${uid} at IVE spawn col ${sc.iveSpawn.col} must be IVE`);

    // Standing on HKDI side (< iveSplitCol) MUST lock ALL 6 IVE-only scenes!
    for (const i of iveIds) {
      assert.equal(
        canLiftReachScene(uid, i, sc.spawn.col),
        false,
        `standing on HKDI side of ${uid} (col=${sc.spawn.col}) MUST lock IVE scene ${i}`
      );
    }
    // Standing on IVE side (>= iveSplitCol) MUST unlock ALL 6 IVE-only + 6 unified scenes & lock ALL 24 HKDI-only scenes!
    for (const i of [...iveIds, ...bothIds]) {
      assert.equal(
        canLiftReachScene(uid, i, sc.iveSpawn.col),
        true,
        `standing on IVE side of ${uid} (col=${sc.iveSpawn.col}) MUST unlock IVE/unified scene ${i}`
      );
    }
    for (const h of hkdiIds) {
      assert.equal(
        canLiftReachScene(uid, h, sc.iveSpawn.col),
        false,
        `standing on IVE side of ${uid} (col=${sc.iveSpawn.col}) MUST lock HKDI-only scene ${h}`
      );
    }
  }

  // 4. Inside HKDI: Tower A skips M/F; 2A+2B connected while 2C/2D standalone; 10A–10D standalone!
  assert.equal(canLiftReachScene("f3_a", "f4_a"), true);
  assert.equal(canLiftReachScene("f3_a", "floor_2f"), true);
  assert.equal(canLiftReachScene("f3_a", "f10_a"), true);
  assert.equal(canLiftReachScene("f3_a", "route1"), true);
  assert.equal(canLiftReachScene("f3_a", "cloudstarter"), true);
  assert.equal(canLiftReachScene("f3_a", "forest"), true);
  assert.equal(canLiftReachScene("f3_a", "ridge"), true);
  assert.equal(canLiftReachScene("f3_a", "f3_b"), false);
  assert.equal(canLiftReachScene("f3_a", "f4_c"), false);
  assert.equal(canLiftReachScene("f3_a", "f2_c"), false);
  assert.equal(canLiftReachScene("f3_a", "f2_d"), false);
  assert.equal(canLiftReachScene("f3_a", "f10_b"), false);
  assert.equal(canLiftReachScene("f3_a", "floor_mf_b"), false);
  assert.equal(canLiftReachScene("f3_a", "floor_mf_cd"), false);

  // Unified 2/F (floor_2f): HKDI side (col < 71) allows A & B vertical lifts only; locks C, D & IVE-only!
  assert.equal(canLiftReachScene("floor_2f", "f3_a", 50), true);
  assert.equal(canLiftReachScene("floor_2f", "f3_b", 50), true);
  assert.equal(canLiftReachScene("floor_2f", "floor_mf_b", 50), true);
  assert.equal(canLiftReachScene("floor_2f", "f2_c", 50), false);
  assert.equal(canLiftReachScene("floor_2f", "f3_c", 50), false);
  assert.equal(canLiftReachScene("floor_2f", "f3_d", 50), false);
  assert.equal(canLiftReachScene("floor_2f", "floor_mf_cd", 50), false);
  assert.equal(canLiftReachScene("floor_2f", "harbor", 50), false);
  // Crossing 2/F Link-Bridge onto IVE side (col >= 71) unlocks LW3 (harbor) & locks 3A/3B!
  assert.equal(canLiftReachScene("floor_2f", "harbor", 99), true);
  assert.equal(canLiftReachScene("floor_2f", "f3_a", 99), false);
  assert.equal(canLiftReachScene("floor_2f", "f3_b", 99), false);

  // Standalone 2C & 2D
  assert.equal(canLiftReachScene("f2_c", "f3_c"), true);
  assert.equal(canLiftReachScene("f2_c", "floor_mf_cd"), true);
  assert.equal(canLiftReachScene("f2_c", "floor_2f"), false);
  assert.equal(canLiftReachScene("f2_c", "f2_d"), false);
  assert.equal(canLiftReachScene("f2_d", "floor_mf_cd"), true);
  assert.equal(canLiftReachScene("f2_d", "floor_2f"), false);

  // 10/F: 4 completely standalone rooftop pavilions
  assert.equal(canLiftReachScene("f10_a", "f10_b"), false);
  assert.equal(canLiftReachScene("f10_b", "f10_c"), false);
  assert.equal(canLiftReachScene("f10_c", "f10_d"), false);
  assert.equal(canLiftReachScene("f10_d", "f10_a"), false);
  assert.equal(canLiftReachScene("f10_b", "f3_b"), true);
  assert.equal(canLiftReachScene("f10_c", "f3_c"), true);
  assert.equal(canLiftReachScene("f10_d", "f3_d"), true);

  // M/F B vs M/F C/D cannot jump horizontally
  assert.equal(canLiftReachScene("floor_mf_b", "floor_mf_cd"), false);
  assert.equal(canLiftReachScene("floor_mf_cd", "floor_mf_b"), false);

  // Unified 4-shaft HKDI hubs (G/F, 1/F, 7/F, 8/F, 9/F) on HKDI side can reach ALL 24 HKDI-only scenes!
  for (const hub of ["cloudstarter", "route1", "forest", "ridge", "sanctuary"]) {
    const sc = SCENES[hub];
    for (const h of hkdiIds) {
      assert.equal(canLiftReachScene(hub, h, sc.spawn.col), true, `HKDI hub ${hub} should reach HKDI ${h}`);
    }
  }
});

test("global portal & lift-shaft graph is strongly connected across all 36/36 scenes (every scene reachable from & back to cloudstarter)", () => {
  const fwd = new Map(SCENE_ORDER.map((id) => [id, new Set()]));
  const rev = new Map(SCENE_ORDER.map((id) => [id, new Set()]));
  for (const sid of SCENE_ORDER) {
    for (const gt of SCENES[sid].gates || []) {
      // Direct physical transitions (escalators / stairs / default gate targets)
      fwd.get(sid).add(gt.targetScene);
      rev.get(gt.targetScene).add(sid);
      // Real Lift Floor Picker edges: stepping into a shaft lift reaches every scene served by that shaft!
      if (gt.gateType === "lift" && gt.shaft) {
        for (const dst of SCENE_ORDER) {
          if (dst !== sid && canShaftReachScene(gt.shaft, dst)) {
            fwd.get(sid).add(dst);
            rev.get(dst).add(sid);
          }
        }
      }
    }
  }
  const bfs = (adj, start) => {
    const seen = new Set([start]);
    const q = [start];
    while (q.length) {
      const cur = q.shift();
      for (const nxt of adj.get(cur) || []) {
        if (!seen.has(nxt)) {
          seen.add(nxt);
          q.push(nxt);
        }
      }
    }
    return seen;
  };
  const canReach = bfs(fwd, "cloudstarter");
  const canReturn = bfs(rev, "cloudstarter");
  const missingFwd = SCENE_ORDER.filter((id) => !canReach.has(id));
  const missingRev = SCENE_ORDER.filter((id) => !canReturn.has(id));
  assert.deepEqual(missingFwd, [], `unreachable scenes from cloudstarter: ${missingFwd.join(", ")}`);
  assert.deepEqual(missingRev, [], `scenes unable to return to cloudstarter: ${missingRev.join(", ")}`);

  // Verify every CROSS_BUILDING_LINKS entry points to a valid unified BOTH scene with matching splitCol
  for (const link of CROSS_BUILDING_LINKS) {
    const sc = SCENES[link.sceneId];
    assert.ok(sc && sc.building === "BOTH", `link ${link.id} must point to a unified BOTH scene`);
    assert.equal(sc.iveSplitCol, link.splitCol, `link ${link.id} splitCol mismatch`);
  }
});

test("all 258 rooms across 36 scenes have intact 4-sided walls, zero overlaps, enclosed lift cores (zero floating lifts), and solid 9/F tennis net & BBQ", () => {
  const isWall = (ch) => ch === "=" || ch === "#";
  let totalRooms = 0;

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    const g = sc.grid;
    const rooms = sc.rooms || [];
    totalRooms += rooms.length;

    // 1. Zero overlapping room interiors
    for (let i = 0; i < rooms.length; i++) {
      const a = rooms[i];
      for (let j = i + 1; j < rooms.length; j++) {
        const b = rooms[j];
        const ox = Math.min(a.col + a.wCols, b.col + b.wCols) - Math.max(a.col, b.col);
        const oy = Math.min(a.row + a.hRows, b.row + b.hRows) - Math.max(a.row, b.row);
        assert.ok(
          !(ox > 0 && oy > 0),
          `${sid}: room '${a.code}' overlaps interior of room '${b.code}'`
        );
      }
    }

    // 2. Every room has realistic minimum walkable interior (>=3x3) & intact perimeter walls (>=60% solid, zero erased sides)
    for (const rm of rooms) {
      assert.ok(
        rm.wCols >= 3 && rm.hRows >= 3,
        `${sid}: room '${rm.code}' interior ${rm.wCols}x${rm.hRows} is too small (must be >= 3x3)`
      );
      const c1 = rm.col - 1;
      const c2 = rm.col + rm.wCols;
      const r1 = rm.row - 1;
      const r2 = rm.row + rm.hRows;
      const openSides = new Set(rm.openSides || []);
      let perimWalls = 0;
      let perimTotal = 2 * (c2 - c1 + 1 + (r2 - r1 + 1)) - 4;
      for (let c = c1; c <= c2; c++) {
        if (isWall(g[r1]?.[c])) perimWalls++;
        if (isWall(g[r2]?.[c])) perimWalls++;
      }
      for (let r = r1 + 1; r < r2; r++) {
        if (isWall(g[r]?.[c1])) perimWalls++;
        if (isWall(g[r]?.[c2])) perimWalls++;
      }
      let nInner = 0, sInner = 0, wInner = 0, eInner = 0;
      for (let c = c1 + 1; c < c2; c++) {
        if (isWall(g[r1]?.[c])) nInner++;
        if (isWall(g[r2]?.[c])) sInner++;
      }
      for (let r = r1 + 1; r < r2; r++) {
        if (isWall(g[r]?.[c1])) wInner++;
        if (isWall(g[r]?.[c2])) eInner++;
      }
      if (openSides.has("north")) perimTotal -= (c2 - c1 - 1);
      if (openSides.has("south")) perimTotal -= (c2 - c1 - 1);
      if (openSides.has("west")) perimTotal -= (r2 - r1 - 1);
      if (openSides.has("east")) perimTotal -= (r2 - r1 - 1);
      const ratio = perimWalls / Math.max(1, perimTotal);
      assert.ok(
        ratio >= 0.6,
        `${sid}: room '${rm.code}' perimeter wall ratio ${(ratio * 100).toFixed(1)}% < 60%`
      );
      if (rm.wCols >= 3) {
        if (!openSides.has("north")) assert.ok(nInner > 0, `${sid}: room '${rm.code}' north wall is completely erased!`);
        if (!openSides.has("south")) assert.ok(sInner > 0, `${sid}: room '${rm.code}' south wall is completely erased!`);
      }
      if (rm.hRows >= 3) {
        if (!openSides.has("west")) assert.ok(wInner > 0, `${sid}: room '${rm.code}' west wall is completely erased!`);
        if (!openSides.has("east")) assert.ok(eInner > 0, `${sid}: room '${rm.code}' east wall is completely erased!`);
      }
    }

    // 3. Every Lift gate (excluding Sky Escalators, Stairs, Bridges & Courtyards) has explicit `facing`
    //    and sits flush against solid backing wall tiles (= or #) on the OPPOSITE side of `gate.facing`:
    //      south -> north wall (row - 1), north -> south wall (row + h), east -> west wall (col - 1), west -> east wall (col + w)
    for (const gate of sc.gates || []) {
      const gt = gate.gateType || "";
      if (gt === "escalator" || gt === "stairs" || gt === "bridge" || gt === "courtyard") continue;
      if (/ESCALATOR|天梯|STAIRS|樓梯|天橋|BRIDGE|廣場|COURTYARD/i.test(gate.label || "")) continue;
      const facing = gate.facing || "south";
      assert.ok(
        ["north", "south", "east", "west"].includes(gate.facing),
        `${sid}: lift gate '${gate.label}' at (${gate.col},${gate.row}) must declare explicit facing (north/south/east/west)`
      );
      if (facing === "south") {
        for (let c = gate.col; c < gate.col + gate.w; c++) {
          assert.ok(isWall(g[gate.row - 1]?.[c]), `${sid}: south-facing lift '${gate.label}' at (${gate.col},${gate.row}) missing north wall at (${c},${gate.row - 1})`);
        }
      } else if (facing === "north") {
        for (let c = gate.col; c < gate.col + gate.w; c++) {
          assert.ok(isWall(g[gate.row + gate.h]?.[c]), `${sid}: north-facing lift '${gate.label}' at (${gate.col},${gate.row}) missing south wall at (${c},${gate.row + gate.h})`);
        }
      } else if (facing === "east") {
        for (let r = gate.row; r < gate.row + gate.h; r++) {
          assert.ok(isWall(g[r]?.[gate.col - 1]), `${sid}: east-facing lift '${gate.label}' at (${gate.col},${gate.row}) missing west wall at (${gate.col - 1},${r})`);
        }
      } else if (facing === "west") {
        for (let r = gate.row; r < gate.row + gate.h; r++) {
          assert.ok(isWall(g[r]?.[gate.col + gate.w]), `${sid}: west-facing lift '${gate.label}' at (${gate.col},${gate.row}) missing east wall at (${gate.col + gate.w},${r})`);
        }
      }

      // 3b. ZERO FLOATING LIFTS invariant: every lift door must be backed by a real multi-tile structural wall/core
      //     (>= 5 solid '=' wall tiles in its immediate 6x6 surrounding core [col-2..col+w+1]x[row-2..row+h+1], NOT a 2-tile nub!).
      //     On 7/F (forest) & 8/F (ridge) HKDI Floating Tabletops, all 4 Tower A/B/C/D lifts must sit embedded in
      //     full multi-tile enclosed Tower structural cores (>= 6 '=' tiles AND >= 12 total '='/'#' core tiles).
      let coreEqWalls = 0;
      let coreAllWalls = 0;
      for (let r = gate.row - 2; r <= gate.row + gate.h + 1; r++) {
        for (let c = gate.col - 2; c <= gate.col + gate.w + 1; c++) {
          const ch = g[r]?.[c];
          if (ch === "=") coreEqWalls++;
          if (isWall(ch)) coreAllWalls++;
        }
      }
      assert.ok(
        coreEqWalls >= 5,
        `${sid}: floating lift '${gate.label}' at (${gate.col},${gate.row}) only has ${coreEqWalls} '=' wall tiles in surrounding core (must be >= 5!)`
      );
      if ((sid === "forest" || sid === "ridge") && gate.shaft !== "LW") {
        assert.ok(
          coreEqWalls >= 6 && coreAllWalls >= 12,
          `${sid}: Tabletop HKDI lift '${gate.label}' at (${gate.col},${gate.row}) must be embedded inside an enclosed Tower core (>= 6 '=' & >= 12 '='/'#', got eq=${coreEqWalls}, wall=${coreAllWalls})!`
        );
      }
    }
  }

  assert.ok(totalRooms >= 256 && totalRooms === 258, `expected 258 rooms (>= 256) across 36 scenes, got ${totalRooms}`);

  // 4. Verify all official PDF rooms across the 36 unified & independent scenes
  for (const code of ["BM06", "BM07", "BM08", "BM09"]) {
    assert.ok(SCENES.floor_mf_b.rooms.some((r) => r.code === code), `M/F B must include ${code}`);
  }
  assert.ok(SCENES.floor_mf_cd.rooms.some((r) => r.code === "DM11"), "M/F C/D must include DM11");
  for (const code of ["LWM08", "LWM09", "LWM09b", "LWM09g", "LWM09k"]) {
    assert.ok(SCENES.floor_mf_ive.rooms.some((r) => r.code === code), `IVE M/F must include ${code}`);
  }
  for (const code of ["LW001", "LW002", "LW003", "LW004", "LW004b", "LW004c", "LW005", "LW007"]) {
    assert.ok(SCENES.cloudstarter.rooms.some((r) => r.code === code), `G/F must include ${code}`);
  }
  assert.ok(SCENES.lw4.rooms.some((r) => r.code === "LW441a"), "4/F must include LW441a");
  assert.ok(SCENES.lw6m.rooms.some((r) => r.code === "LW6M74a"), "6M/F must include LW6M74a");
  assert.ok(SCENES.forest.rooms.some((r) => r.code === "LW782a"), "7/F must include LW782a");
  assert.ok(SCENES.forest.rooms.some((r) => r.code === "C714a"), "7/F must include East Wing C714a");
  // Continuous L-shaped 7/F LRC Library (D724w far-west gallery <-> D723 <-> D724s south wing <-> D724 main hall, ZERO exterior corridor gap!)
  for (const code of ["D724w", "D723", "D724s", "D724"]) {
    assert.ok(SCENES.forest.rooms.some((r) => r.code === code && r.style === "library"), `7/F L-shaped LRC must include library room ${code}`);
  }
  const f7Grid = SCENES.forest.grid;
  for (let c = 4; c <= 6; c++) {
    assert.equal(f7Grid[64][c], "D", `7/F LRC D724w<->D723 join (${c},64) must be 100% open wood floor 'D' (zero partition wall!)`);
  }
  for (let r = 65; r <= 73; r++) {
    assert.equal(f7Grid[r][26], "D", `7/F LRC D723<->D724s join (26,${r}) must be 100% open wood floor 'D' (zero partition wall!)`);
    assert.equal(f7Grid[r][36], "D", `7/F LRC D724s<->D724 join (36,${r}) must be 100% open wood floor 'D' (zero partition wall!)`);
  }
  // Strictly ONE exterior entrance into the entire L-shaped LRC Library (D724 north wall row 50 cols 41..45) — all other exterior walls sealed!
  for (let r = 5; r <= 63; r++) {
    assert.equal(f7Grid[r][7], "=", `7/F LRC West Gallery east exterior wall (7,${r}) must be sealed '='`);
  }
  for (let c = 7; c <= 35; c++) {
    assert.equal(f7Grid[64][c], "=", `7/F LRC South Wing north exterior wall (${c},64) must be sealed '='`);
  }
  for (let r = 51; r <= 73; r++) {
    assert.equal(f7Grid[r][50], "=", `7/F LRC D724 east exterior wall (50,${r}) must be sealed '='`);
  }
  for (let c = 41; c <= 45; c++) {
    assert.equal(f7Grid[50][c], "D", `7/F LRC D724 single main north entrance (${c},50) must be open`);
  }
  for (const code of ["LW883", "LW884", "LW885", "LW886", "LW887", "LW888", "LW896a", "LW896b", "C819e"]) {
    assert.ok(SCENES.ridge.rooms.some((r) => r.code === code), `8/F must include individual ${code}`);
  }
  assert.ok(SCENES.sanctuary.rooms.some((r) => r.code === "A9F" && r.tower === "A"), "9/F must include Tower A (A9F)");
  assert.ok(SCENES.f10_a.rooms.some((r) => r.code === "A10F"), "10A must include A10F");
  for (const code of ["B1041", "B1041b", "B1041c"]) {
    assert.ok(SCENES.f10_b.rooms.some((r) => r.code === code), `10B must include ${code}`);
  }
  for (const code of ["C1038", "C1038a", "C1038b", "C1038c"]) {
    assert.ok(SCENES.f10_c.rooms.some((r) => r.code === code), `10C must include ${code}`);
  }
  for (const code of ["D1039", "D1039e–f"]) {
    assert.ok(SCENES.f10_d.rooms.some((r) => r.code === code), `10D must include ${code}`);
  }

  // 5. Unified 9/F (112x78) LW998 Tennis Court has solid net 'N' on row 20 cols 85..95, and both halves stay reachable via sidelines
  const sc9 = SCENES.sanctuary;
  for (let c = 85; c <= 95; c++) {
    assert.equal(sc9.grid[20][c], "N", `9/F LW998 tennis net missing solid 'N' at (${c},20)`);
    assert.equal(isWalkable(sc9, c, 20), false, `9/F LW998 tennis net at (${c},20) must block walking`);
  }
  const seen9 = reachableFrom(sc9, sc9.spawn.col, sc9.spawn.row);
  assert.ok(seen9.has("90,15"), "9/F LW998 north court half must be reachable around the net");
  assert.ok(seen9.has("90,25"), "9/F LW998 south court half must be reachable");

  // 6. Unified 9/F (112x78) BBQ area has 2 solid 'P' BBQ grill obstacles at (105,20) & (105,27) with wide walkway around them
  for (const [c, r] of [[105, 20], [105, 27]]) {
    assert.equal(sc9.grid[r][c], "P", `9/F BBQ missing solid 'P' grill at (${c},${r})`);
    assert.equal(isWalkable(sc9, c, r), false, `9/F BBQ grill at (${c},${r}) must block walking`);
  }
  for (const [c, r] of [[102, 20], [102, 27], [105, 23], [106, 23]]) {
    assert.ok(seen9.has(`${c},${r}`), `9/F BBQ walkway (${c},${r}) must be reachable around grills`);
  }

  // 6b. Unified 8/F (112x78) scale & proportion assertions:
  //     - LW 8 avg interior room area >= 35 cells/room, trimmed cleanly above row 64 (pure '#' void below!)
  //     - HKDI 8/F avg interior room area >= 38 cells/room
  const sc8 = SCENES.ridge;
  const lw8Rooms = sc8.rooms.filter((r) => r.tower === "L");
  const hkdi8Rooms = sc8.rooms.filter((r) => r.tower !== "L");
  const lw8Avg = lw8Rooms.reduce((sum, r) => sum + r.wCols * r.hRows, 0) / lw8Rooms.length;
  const hkdi8Avg = hkdi8Rooms.reduce((sum, r) => sum + r.wCols * r.hRows, 0) / hkdi8Rooms.length;
  assert.ok(lw8Avg >= 35, `8/F LW 8 avg room interior area ${lw8Avg.toFixed(1)} must be >= 35 cells/room`);
  assert.ok(hkdi8Avg >= 38, `8/F HKDI avg room interior area ${hkdi8Avg.toFixed(1)} must be >= 38 cells/room`);
  for (const r of lw8Rooms) {
    assert.ok(
      r.row + r.hRows <= 63,
      `8/F LW room ${r.code} extends to row ${r.row + r.hRows} (> 63); LW 8 must end level with D833/C822`
    );
  }
  for (let r = 64; r < sc8.rows; r++) {
    for (let c = 79; c < sc8.cols; c++) {
      assert.equal(sc8.grid[r][c], "#", `8/F south of LW 8 at (${c},${r}) must be pure '#' void`);
    }
  }

  // 6c. Unified 2/F (floor_2f) Twin Tower Core symmetry: Block A (A216/217/219/220) and Block B (B218/217)
  //     must share the same vertical span & similar footprint width (matching official 2/F floorplan)
  const sc2 = SCENES.floor_2f;
  const blkA = sc2.rooms.filter((r) => r.tower === "A");
  const blkB = sc2.rooms.filter((r) => r.tower === "B");
  const spanOf = (list) => ({
    c1: Math.min(...list.map((r) => r.col - 1)),
    c2: Math.max(...list.map((r) => r.col + r.wCols)),
    r1: Math.min(...list.map((r) => r.row - 1)),
    r2: Math.max(...list.map((r) => r.row + r.hRows)),
  });
  const sA = spanOf(blkA);
  const sB = spanOf(blkB);
  assert.equal(sA.r1, sB.r1, `2/F Block A r1=${sA.r1} must align with Block B r1=${sB.r1}`);
  assert.equal(sA.r2, sB.r2, `2/F Block A r2=${sA.r2} must align with Block B r2=${sB.r2}`);
  assert.ok(
    Math.abs((sA.c2 - sA.c1) - (sB.c2 - sB.c1)) <= 2,
    `2/F Block A width (${sA.c2 - sA.c1}) and Block B width (${sB.c2 - sB.c1}) must be similar (<= 2 tiles diff)`
  );

  // 7. All 6 IVE independent wing floors have ZERO stray unwalled 'L' tiles outside rooms
  //    and LW3 (harbor) matches the slender PDF silhouette (cols 26..50, Lift flush under LW332, SE LW333 stepped lower than SW LW334)
  for (const iveId of ["floor_mf_ive", "harbor", "lw4", "lw5", "lw6", "lw6m"]) {
    const sc = SCENES[iveId];
    for (let r = 0; r < sc.rows; r++) {
      for (let c = 0; c < sc.cols; c++) {
        if (sc.grid[r][c] === "L") {
          const insideRoom = (sc.rooms || []).some(
            (rm) => c >= rm.col - 1 && c <= rm.col + rm.wCols && r >= rm.row - 1 && r <= rm.row + rm.hRows
          );
          assert.ok(insideRoom, `${iveId}: stray unwalled 'L' tile outside any room at (${c},${r})`);
        }
      }
    }
  }
  const lw3 = SCENES.harbor;
  const lw3Lift = lw3.gates.find((g) => g.gateType === "lift");
  const lw332 = lw3.rooms.find((r) => r.code === "LW332");
  const lw333 = lw3.rooms.find((r) => r.code === "LW333");
  const lw334 = lw3.rooms.find((r) => r.code === "LW334");
  assert.equal(lw3Lift.col, 41, "LW3 IVE lift must sit flush beside corridor at col 41");
  assert.equal(lw3Lift.row, lw332.row + lw332.hRows + 1, "LW3 IVE lift must sit directly flush against LW332 south wall");
  assert.ok(lw333.row > lw334.row, "LW3 SE office (LW333) must step lower than SW office (LW334)");
});

test("3D vertical elevator shaft alignment (±4 tiles across all 6 unified floors) & G/F indoor tower lobbies (ZERO street lifts)", () => {
  const unifiedIds = ["cloudstarter", "route1", "floor_2f", "forest", "ridge", "sanctuary"];
  const MAX_DRIFT = 4;

  for (const sid of unifiedIds) {
    const sc = SCENES[sid];
    const expectedShafts = [...(sc.hkdiShafts || []), ...(sc.iveShafts || [])];
    const seenShafts = new Set();

    for (const gate of sc.gates || []) {
      const gt = gate.gateType || "";
      if (gt === "escalator" || gt === "stairs" || gt === "bridge" || gt === "courtyard") continue;
      assert.ok(
        gate.shaft && CANONICAL_SHAFTS[gate.shaft],
        `${sid}: lift gate '${gate.label}' at (${gate.col},${gate.row}) missing valid shaft tag`
      );
      seenShafts.add(gate.shaft);
      const canon = CANONICAL_SHAFTS[gate.shaft];
      const dc = Math.abs(gate.col - canon.col);
      const dr = Math.abs(gate.row - canon.row);
      assert.ok(
        dc <= MAX_DRIFT && dr <= MAX_DRIFT,
        `${sid}: Shaft ${gate.shaft} lift '${gate.label}' at (${gate.col},${gate.row}) drifts (${dc},${dr}) > ±${MAX_DRIFT} from canonical 3D (${canon.col},${canon.row})!`
      );
    }

    for (const sh of expectedShafts) {
      assert.ok(seenShafts.has(sh), `${sid}: missing expected vertical lift Shaft ${sh}`);
    }
  }

  // Enforce EXACTLY 1 single lift gate per active shaft on EVERY ONE of the 36 scenes,
  // plus guaranteed walkable non-gate `getShaftLandingPos(sceneId, shaft)` reachable from spawn!
  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    const seen = reachableFrom(sc, sc.spawn.col, sc.spawn.row);
    const lifts = (sc.gates || []).filter((g) => g.gateType === "lift");
    const shaftCounts = new Map();
    for (const lift of lifts) {
      assert.ok(lift.shaft && CANONICAL_SHAFTS[lift.shaft], `${sid}: lift '${lift.label}' missing valid shaft`);
      shaftCounts.set(lift.shaft, (shaftCounts.get(lift.shaft) || 0) + 1);
      assert.equal(
        shaftCounts.get(lift.shaft),
        1,
        `${sid}: Shaft ${lift.shaft} MUST have at most 1 single lift door (no paired up/down duplicates!)`
      );
      const land = getShaftLandingPos(sid, lift.shaft);
      assert.ok(isWalkable(sc, land.col, land.row), `${sid}: getShaftLandingPos(${lift.shaft})=(${land.col},${land.row}) must be walkable`);
      assert.notEqual(sc.grid[land.row][land.col], "G", `${sid}: getShaftLandingPos(${lift.shaft})=(${land.col},${land.row}) must NOT sit on a gate tile 'G'`);
      assert.ok(seen.has(`${land.col},${land.row}`), `${sid}: getShaftLandingPos(${lift.shaft})=(${land.col},${land.row}) must be BFS-reachable from spawn`);
    }
    const expectedShafts = sc.building === "BOTH"
      ? [...(sc.hkdiShafts || []), ...(sc.iveShafts || [])]
      : (sc.shafts || []);
    for (const sh of expectedShafts) {
      assert.equal(shaftCounts.get(sh), 1, `${sid}: expected exactly 1 lift door for active shaft ${sh}`);
      assert.equal(canShaftReachScene(sh, sid), true, `canShaftReachScene(${sh}, ${sid}) must be true`);
    }
  }

  // Verify shaft-level isolation rules in `canShaftReachScene`
  assert.equal(canShaftReachScene("A", "floor_mf_b"), false, "Shaft A skips M/F B");
  assert.equal(canShaftReachScene("A", "floor_mf_cd"), false, "Shaft A skips M/F C/D");
  assert.equal(canShaftReachScene("A", "harbor"), false, "Shaft A cannot reach IVE LW3");
  assert.equal(canShaftReachScene("LW", "f10_a"), false, "IVE Shaft LW ends at 9/F");
  assert.equal(canShaftReachScene("LW", "f3_a"), false, "IVE Shaft LW cannot reach HKDI 3A");
  assert.equal(canShaftReachScene("LW", "lw6m"), true, "IVE Shaft LW serves 6M/F");
  assert.equal(canShaftReachScene("C", "floor_2f"), false, "Shaft C skips 2A+2B north deck");
  assert.equal(canShaftReachScene("C", "f2_c"), true, "Shaft C serves standalone 2C");

  // On G/F (cloudstarter, 112x78): EXACTLY 5 single directional lifts (1 per shaft: A east, B south, C north, D east, LW south)
  // and ZERO HKDI lifts on outdoor boulevard (rows 33..42)!
  const gf = SCENES.cloudstarter;
  const gfLifts = (gf.gates || []).filter((g) => g.gateType === "lift");
  assert.equal(gfLifts.length, 5, `G/F must have exactly 5 single directional lifts (1 per shaft), got ${gfLifts.length}`);
  const expectedGfFacing = { A: "east", B: "south", C: "north", D: "east", LW: "south" };
  for (const gate of gfLifts) {
    assert.equal(gate.facing, expectedGfFacing[gate.shaft], `G/F Shaft ${gate.shaft} must face ${expectedGfFacing[gate.shaft]}`);
    if (gate.shaft === "LW") {
      assert.ok(gate.col >= 80, `G/F IVE lift '${gate.label}' at col ${gate.col} must be inside IVE building (col >= 80)`);
    } else {
      assert.ok(
        gate.row <= 31 || gate.row >= 43,
        `G/F HKDI Shaft ${gate.shaft} lift '${gate.label}' at (${gate.col},${gate.row}) MUST be inside indoor tower lobby, NOT on outdoor boulevard (rows 33..42)!`
      );
    }
  }
});

test("campus life population: all multi-NPCs (sc.npc + sc.npcs[]) and itemPickups[] are walkable, BFS-reachable, non-overlapping, unique, and never block 1-tile doorways", () => {
  const unifiedIds = ["cloudstarter", "route1", "floor_2f", "forest", "ridge", "sanctuary"];
  const iveAndMfIds = ["harbor", "lw4", "lw5", "lw6", "lw6m", "floor_mf_b", "floor_mf_cd", "floor_mf_ive"];
  const pillarIds = SCENE_ORDER.filter((id) => /^f(2|3|4|5|6|10)_/.test(id));
  const forbiddenDialoguePattern = /小台灣|小台湾|國民黨|国民党|KMT|2019|反修例|抗爭|抗争|示威|protest|riot|CCTV|墜樓|坠楼|tragedy|政治|politic|社會事件|社会事件|陳彥霖|陈彦霖/i;
  const validKinds = new Set(["cloud_balls", "bonus_xp", "coffee"]);
  const globalItemIds = new Set();
  let totalExtraNpcs = 0;
  let totalStudentNpcs = 0;
  let totalPickups = 0;

  const isDoorwayOrBottleneck = (sc, c, r) => {
    // 1. Pinched horizontally or vertically by blocked tiles (1-tile choke point / doorway)
    const blockedL = !isWalkable(sc, c - 1, r);
    const blockedR = !isWalkable(sc, c + 1, r);
    const blockedU = !isWalkable(sc, c, r - 1);
    const blockedD = !isWalkable(sc, c, r + 1);
    if ((blockedL && blockedR) || (blockedU && blockedD)) return true;
    // 2. Sits directly on any room's perimeter doorway line
    for (const rm of sc.rooms || []) {
      const c1 = rm.col - 1;
      const c2 = rm.col + rm.wCols;
      const r1 = rm.row - 1;
      const r2 = rm.row + rm.hRows;
      const onVertWall = (c === c1 || c === c2) && r >= rm.row && r < rm.row + rm.hRows;
      const onHorizWall = (r === r1 || r === r2) && c >= rm.col && c < rm.col + rm.wCols;
      if (onVertWall || onHorizWall) return true;
    }
    return false;
  };

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    assert.ok(Array.isArray(sc.npcs), `${sid}: sc.npcs must be an array`);
    assert.ok(Array.isArray(sc.itemPickups), `${sid}: sc.itemPickups must be an array`);

    if (unifiedIds.includes(sid)) {
      assert.ok(sc.npcs.length >= 16 && sc.npcs.length <= 24, `${sid}: expected 16–24 extra NPCs (staff + students), got ${sc.npcs.length}`);
      assert.ok(sc.itemPickups.length >= 10 && sc.itemPickups.length <= 14, `${sid}: expected 10–14 itemPickups, got ${sc.itemPickups.length}`);
    }
    if (iveAndMfIds.includes(sid)) {
      const minIveNpcs = sid === "harbor" ? 8 : 4;
      assert.ok(sc.npcs.length >= minIveNpcs && sc.npcs.length <= 10, `${sid}: expected ${minIveNpcs}–10 extra NPCs, got ${sc.npcs.length}`);
      assert.ok(sc.itemPickups.length >= 3 && sc.itemPickups.length <= 4, `${sid}: expected 3–4 itemPickups, got ${sc.itemPickups.length}`);
    }
    if (pillarIds.includes(sid)) {
      assert.ok(sc.npcs.length >= 1, `${sid}: expected >= 1 student NPC in HKDI pillar tower, got ${sc.npcs.length}`);
    }

    const seen = reachableFrom(sc, sc.spawn.col, sc.spawn.row);
    const reserved = new Set();
    reserved.add(`${sc.spawn.col},${sc.spawn.row}`);
    if (sc.iveSpawn) reserved.add(`${sc.iveSpawn.col},${sc.iveSpawn.row}`);
    if (sc.cloudStop) reserved.add(`${sc.cloudStop.col},${sc.cloudStop.row}`);
    for (const lm of sc.gcpLandmarks || []) {
      reserved.add(`${lm.col},${lm.row}`);
    }
    for (const gt of sc.gates || []) {
      for (let r = gt.row; r < gt.row + gt.h; r++) {
        for (let c = gt.col; c < gt.col + gt.w; c++) {
          reserved.add(`${c},${r}`);
        }
      }
    }

    const occupied = new Set();
    const allNpcs = [...(sc.npc ? [sc.npc] : []), ...sc.npcs];
    totalExtraNpcs += sc.npcs.length;

    for (const npc of allNpcs) {
      const k = `${npc.col},${npc.row}`;
      const ch = sc.grid[npc.row]?.[npc.col];
      assert.ok(isWalkable(sc, npc.col, npc.row) && ch !== "G", `${sid}: NPC '${npc.name}' at (${npc.col},${npc.row}) tile='${ch}' must be walkable non-gate`);
      assert.ok(seen.has(k), `${sid}: NPC '${npc.name}' at (${npc.col},${npc.row}) must be BFS-reachable from spawn`);
      assert.ok(!reserved.has(k), `${sid}: NPC '${npc.name}' at (${npc.col},${npc.row}) overlaps spawn/iveSpawn/cloudStop/landmark/gate`);
      assert.ok(!occupied.has(k), `${sid}: NPC '${npc.name}' at (${npc.col},${npc.row}) overlaps another NPC`);
      assert.equal(isDoorwayOrBottleneck(sc, npc.col, npc.row), false, `${sid}: NPC '${npc.name}' at (${npc.col},${npc.row}) sits in a 1-tile bottleneck or room doorway!`);
      assert.equal(forbiddenDialoguePattern.test(`${npc.name} ${npc.dialogue || ""}`), false, `${sid}: NPC '${npc.name}' contains forbidden political/social-incident term!`);
      if (/^STUDENT /i.test(npc.name || "")) totalStudentNpcs++;
      occupied.add(k);
    }

    for (const item of sc.itemPickups) {
      assert.ok(item.id && typeof item.id === "string", `${sid}: itemPickup missing string id`);
      assert.ok(!globalItemIds.has(item.id), `${sid}: duplicate global itemPickup id '${item.id}'`);
      globalItemIds.add(item.id);
      assert.ok(validKinds.has(item.kind), `${sid}: itemPickup '${item.id}' invalid kind '${item.kind}'`);
      assert.ok(typeof item.amount === "number" && item.amount > 0, `${sid}: itemPickup '${item.id}' amount must be > 0`);
      assert.ok(item.label && item.note, `${sid}: itemPickup '${item.id}' missing label or note`);

      const k = `${item.col},${item.row}`;
      const ch = sc.grid[item.row]?.[item.col];
      assert.ok(isWalkable(sc, item.col, item.row) && ch !== "G", `${sid}: itemPickup '${item.id}' at (${item.col},${item.row}) tile='${ch}' must be walkable non-gate`);
      assert.ok(seen.has(k), `${sid}: itemPickup '${item.id}' at (${item.col},${item.row}) must be BFS-reachable from spawn`);
      assert.ok(!reserved.has(k), `${sid}: itemPickup '${item.id}' at (${item.col},${item.row}) overlaps spawn/iveSpawn/cloudStop/landmark/gate`);
      assert.ok(!occupied.has(k), `${sid}: itemPickup '${item.id}' at (${item.col},${item.row}) overlaps an NPC or another pickup`);
      assert.equal(isDoorwayOrBottleneck(sc, item.col, item.row), false, `${sid}: itemPickup '${item.id}' at (${item.col},${item.row}) sits in a 1-tile bottleneck or room doorway!`);
      occupied.add(k);
      totalPickups++;
    }
  }

  assert.ok(totalExtraNpcs >= 150, `expected >= 150 extra campus NPCs (staff + students), got ${totalExtraNpcs}`);
  assert.ok(totalStudentNpcs >= 95, `expected >= 95 student NPCs across 36 scenes, got ${totalStudentNpcs}`);
  assert.ok(totalPickups >= 90, `expected >= 90 collectible campus itemPickups, got ${totalPickups}`);
});

test("wall-hugging & non-blocking solid props (sc.props[]) across all 36 scenes: zero mid-corridor vending machines, zero doorway blocks, and 100% BFS reachability WITH solid props blocking", () => {
  const webRoot = path.resolve(process.cwd(), "web-game");
  let totalProps = 0;

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    const g = sc.grid;
    assert.ok(Array.isArray(sc.props), `${sid}: sc.props must be an array`);
    totalProps += sc.props.length;

    // Build exact room interior set + doorway/gate/lift-landing no-adjacent set
    const roomInteriors = new Set();
    const doorwayAndGateAdjacent = new Set();
    const markNoAdj = (c, r) => {
      for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        doorwayAndGateAdjacent.add(`${c + dc},${r + dr}`);
      }
    };
    for (const rm of sc.rooms || []) {
      for (let r = rm.row; r < rm.row + rm.hRows; r++) {
        for (let c = rm.col; c < rm.col + rm.wCols; c++) {
          roomInteriors.add(`${c},${r}`);
        }
      }
      const c1 = rm.col - 1, c2 = rm.col + rm.wCols, r1 = rm.row - 1, r2 = rm.row + rm.hRows;
      for (let c = rm.col; c < rm.col + rm.wCols; c++) {
        if (isWalkable(sc, c, r1)) markNoAdj(c, r1);
        if (isWalkable(sc, c, r2)) markNoAdj(c, r2);
      }
      for (let r = rm.row; r < rm.row + rm.hRows; r++) {
        if (isWalkable(sc, c1, r)) markNoAdj(c1, r);
        if (isWalkable(sc, c2, r)) markNoAdj(c2, r);
      }
    }
    for (const gt of sc.gates || []) {
      for (let r = gt.row; r < gt.row + gt.h; r++) {
        for (let c = gt.col; c < gt.col + gt.w; c++) {
          markNoAdj(c, r);
        }
      }
      if (gt.gateType === "lift" && gt.shaft) {
        const lp = getShaftLandingPos(sid, gt.shaft);
        markNoAdj(lp.col, lp.row);
      }
    }

    // Build exact reserved tiles (spawn, iveSpawn, cloudStop, landmarks, all NPCs, all itemPickups)
    const reserved = new Set([`${sc.spawn.col},${sc.spawn.row}`]);
    if (sc.iveSpawn) reserved.add(`${sc.iveSpawn.col},${sc.iveSpawn.row}`);
    if (sc.cloudStop) reserved.add(`${sc.cloudStop.col},${sc.cloudStop.row}`);
    for (const lm of sc.gcpLandmarks || []) reserved.add(`${lm.col},${lm.row}`);
    for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) reserved.add(`${npc.col},${npc.row}`);
    for (const it of sc.itemPickups || []) reserved.add(`${it.col},${it.row}`);

    const propCoords = new Set();
    const solidProps = new Set();

    for (const p of sc.props) {
      assert.ok(Number.isInteger(p.col) && Number.isInteger(p.row), `${sid}: prop '${p.name}' must use integer (col,row), got (${p.col},${p.row})`);
      assert.equal(typeof p.solid, "boolean", `${sid}: prop '${p.name}' at (${p.col},${p.row}) must declare boolean solid`);
      assert.ok(p.maxW > 0 && p.maxH > 0, `${sid}: prop '${p.name}' missing positive maxW/maxH`);
      assert.notEqual(p.name, "hkdi_podium_stairs", `${sid}: decorative hkdi_podium_stairs prop is forbidden`);

      const spritePath = path.join(webRoot, "assets", "campus-sprites", `${p.name}.png`);
      assert.ok(fs.existsSync(spritePath), `${sid}: missing prop sprite ${p.name}.png on disk`);

      const k = `${p.col},${p.row}`;
      const ch = g[p.row]?.[p.col];
      assert.ok(isWalkable(sc, p.col, p.row) && ch !== "G", `${sid}: prop '${p.name}' at (${p.col},${p.row}) tile='${ch}' must sit on walkable non-gate tile`);
      assert.ok(!roomInteriors.has(k), `${sid}: exterior/corridor prop '${p.name}' at (${p.col},${p.row}) must NOT sit inside a room interior`);
      assert.ok(!reserved.has(k), `${sid}: prop '${p.name}' at (${p.col},${p.row}) overlaps spawn/iveSpawn/cloudStop/landmark/NPC/pickup`);
      assert.ok(!propCoords.has(k), `${sid}: duplicate prop overlap at (${p.col},${p.row})`);
      propCoords.add(k);

      if (p.solid) {
        assert.ok(
          !doorwayAndGateAdjacent.has(k),
          `${sid}: solid prop '${p.name}' at (${p.col},${p.row}) sits on or adjacent to a room doorway, gate, or lift landing!`
        );
        solidProps.add(k);
      }

      // Mandatory indoor wall-hugging check: every indoor (!outdoor) prop MUST touch at least one orthogonal '=' wall!
      if (!p.outdoor) {
        const touchesWall =
          g[p.row - 1]?.[p.col] === "=" ||
          g[p.row + 1]?.[p.col] === "=" ||
          g[p.row]?.[p.col - 1] === "=" ||
          g[p.row]?.[p.col + 1] === "=";
        assert.ok(
          touchesWall,
          `${sid}: indoor prop '${p.name}' at (${p.col},${p.row}) floats mid-corridor (must be orthogonally adjacent to a '=' wall)!`
        );
      }
    }

    // Full BFS reachability WITH all solid props treated as impassable!
    const canStep = (c, r) => isWalkable(sc, c, r) && !solidProps.has(`${c},${r}`);
    const seen = new Set();
    const q = [[sc.spawn.col, sc.spawn.row]];
    seen.add(`${sc.spawn.col},${sc.spawn.row}`);
    while (q.length > 0) {
      const [c, r] = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, nk = `${nc},${nr}`;
        if (!seen.has(nk) && canStep(nc, nr)) {
          seen.add(nk);
          q.push([nc, nr]);
        }
      }
    }

    if (sc.iveSpawn) {
      assert.ok(seen.has(`${sc.iveSpawn.col},${sc.iveSpawn.row}`), `${sid}: solid props blocked path to iveSpawn!`);
    }
    if (sc.cloudStop) {
      assert.ok(seen.has(`${sc.cloudStop.col},${sc.cloudStop.row}`), `${sid}: solid props blocked path to cloudStop!`);
    }
    for (const lm of sc.gcpLandmarks || []) {
      assert.ok(seen.has(`${lm.col},${lm.row}`), `${sid}: solid props blocked path to landmark ${lm.id}!`);
    }
    for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) {
      assert.ok(seen.has(`${npc.col},${npc.row}`), `${sid}: solid props blocked path to NPC '${npc.name}'!`);
    }
    for (const it of sc.itemPickups || []) {
      assert.ok(seen.has(`${it.col},${it.row}`), `${sid}: solid props blocked path to itemPickup '${it.id}'!`);
    }
    for (const gt of sc.gates || []) {
      let anyReachable = false;
      for (let r = gt.row; r < gt.row + gt.h; r++) {
        for (let c = gt.col; c < gt.col + gt.w; c++) {
          if (seen.has(`${c},${r}`)) anyReachable = true;
        }
      }
      assert.ok(anyReachable, `${sid}: solid props blocked path to gate '${gt.label}'!`);
    }
    for (const rm of sc.rooms || []) {
      let anyReachable = false;
      for (let r = rm.row; r < rm.row + rm.hRows && !anyReachable; r++) {
        for (let c = rm.col; c < rm.col + rm.wCols; c++) {
          if (seen.has(`${c},${r}`)) { anyReachable = true; break; }
        }
      }
      assert.ok(anyReachable, `${sid}: solid props blocked path into room '${rm.code}'!`);
    }
  }

  assert.ok(totalProps >= 150, `expected >= 150 audited campus props across scenes, got ${totalProps}`);
});

test("solid indoor room furniture (room-furniture.js): 100% physical tables/desks/shelves block walking, zero doorway/NPC/pickup overlaps, and 100% full-campus BFS reachability WITH all props + indoor furniture blocking", () => {
  const webRoot = path.resolve(process.cwd(), "web-game");
  let totalFurnitureItems = 0;
  let totalSolidFurnitureItems = 0;
  let totalSolidFurnitureTiles = 0;

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    const { items, solidKeys } = computeSceneRoomFurniture(sc, 48);
    const unifiedSolid = getSceneSolidTileKeys(sc, 48);
    totalFurnitureItems += items.length;

    // Build doorway clearance set for all rooms on this scene
    const doorwayClearance = new Set();
    const markClear = (c, r) => {
      for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        doorwayClearance.add(`${c + dc},${r + dr}`);
      }
    };
    for (const rm of sc.rooms || []) {
      const c1 = rm.col - 1, c2 = rm.col + rm.wCols, r1 = rm.row - 1, r2 = rm.row + rm.hRows;
      for (let c = rm.col; c < rm.col + rm.wCols; c++) {
        if (isWalkable(sc, c, r1)) markClear(c, r1);
        if (isWalkable(sc, c, r2)) markClear(c, r2);
      }
      for (let r = rm.row; r < rm.row + rm.hRows; r++) {
        if (isWalkable(sc, c1, r)) markClear(c1, r);
        if (isWalkable(sc, c2, r)) markClear(c2, r);
      }
    }

    const reserved = new Set([`${sc.spawn.col},${sc.spawn.row}`]);
    if (sc.iveSpawn) reserved.add(`${sc.iveSpawn.col},${sc.iveSpawn.row}`);
    if (sc.cloudStop) reserved.add(`${sc.cloudStop.col},${sc.cloudStop.row}`);
    for (const lm of sc.gcpLandmarks || []) reserved.add(`${lm.col},${lm.row}`);
    for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) reserved.add(`${npc.col},${npc.row}`);
    for (const it of sc.itemPickups || []) reserved.add(`${it.col},${it.row}`);
    for (const gt of sc.gates || []) {
      for (let r = gt.row; r < gt.row + gt.h; r++) {
        for (let c = gt.col; c < gt.col + gt.w; c++) reserved.add(`${c},${r}`);
      }
    }

    for (const item of items) {
      const spritePath = path.join(webRoot, "assets", "campus-sprites", `${item.name}.png`);
      assert.ok(fs.existsSync(spritePath), `${sid}: missing room furniture sprite ${item.name}.png`);

      if (NON_SOLID_FURNITURE.has(item.name)) {
        assert.equal(item.solid, false, `${sid}: wall-mounted '${item.name}' should have solid: false`);
      } else {
        assert.equal(item.solid, true, `${sid}: physical furniture '${item.name}' in ${item.roomCode} MUST have solid: true (no walk-through tables!)`);
        assert.ok(item.tiles.length >= 1, `${sid}: solid furniture '${item.name}' in ${item.roomCode} must claim >= 1 solid tile`);
        totalSolidFurnitureItems++;
        totalSolidFurnitureTiles += item.tiles.length;

        const isFixedGridTile = item.name === "bbq_grill" || item.name === "tennis_net";
        for (const [c, r] of item.tiles) {
          const k = `${c},${r}`;
          assert.ok(solidKeys.has(k), `${sid}: solid furniture '${item.name}' tile (${k}) missing from solidKeys`);
          assert.ok(unifiedSolid.has(k), `${sid}: solid furniture '${item.name}' tile (${k}) missing from getSceneSolidTileKeys`);
          assert.ok(!reserved.has(k), `${sid}: solid furniture '${item.name}' in ${item.roomCode} overlaps reserved tile (${k})`);
          if (!isFixedGridTile) {
            assert.ok(!doorwayClearance.has(k), `${sid}: solid furniture '${item.name}' in ${item.roomCode} overlaps doorway clearance at (${k})`);
          }
        }
      }
    }

    // Verify all sc.props solid tiles are also present in unifiedSolid
    for (const p of sc.props || []) {
      if (p.solid !== false) {
        assert.ok(unifiedSolid.has(`${p.col},${p.row}`), `${sid}: solid prop '${p.name}' (${p.col},${p.row}) missing from getSceneSolidTileKeys`);
      }
    }

    // FULL-CAMPUS BFS REACHABILITY WITH ALL SOLID PROPS + ALL SOLID INDOOR ROOM FURNITURE BLOCKING!
    const canStep = (c, r) => isWalkable(sc, c, r) && !unifiedSolid.has(`${c},${r}`);
    assert.ok(canStep(sc.spawn.col, sc.spawn.row), `${sid}: spawn (${sc.spawn.col},${sc.spawn.row}) blocked by solid furniture/prop!`);
    const seen = new Set([`${sc.spawn.col},${sc.spawn.row}`]);
    const q = [[sc.spawn.col, sc.spawn.row]];
    while (q.length > 0) {
      const [c, r] = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, nk = `${nc},${nr}`;
        if (!seen.has(nk) && canStep(nc, nr)) {
          seen.add(nk);
          q.push([nc, nr]);
        }
      }
    }

    if (sc.iveSpawn) {
      assert.ok(seen.has(`${sc.iveSpawn.col},${sc.iveSpawn.row}`), `${sid}: solid furniture/props blocked path to iveSpawn!`);
    }
    if (sc.cloudStop) {
      assert.ok(seen.has(`${sc.cloudStop.col},${sc.cloudStop.row}`), `${sid}: solid furniture/props blocked path to cloudStop!`);
    }
    for (const lm of sc.gcpLandmarks || []) {
      assert.ok(seen.has(`${lm.col},${lm.row}`), `${sid}: solid furniture/props blocked path to landmark ${lm.id}!`);
    }
    for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) {
      assert.ok(seen.has(`${npc.col},${npc.row}`), `${sid}: solid furniture/props blocked path to NPC '${npc.name}'!`);
    }
    for (const it of sc.itemPickups || []) {
      assert.ok(seen.has(`${it.col},${it.row}`), `${sid}: solid furniture/props blocked path to itemPickup '${it.id}'!`);
    }
    for (const gt of sc.gates || []) {
      let anyReachable = false;
      for (let r = gt.row; r < gt.row + gt.h; r++) {
        for (let c = gt.col; c < gt.col + gt.w; c++) {
          if (seen.has(`${c},${r}`)) anyReachable = true;
        }
      }
      assert.ok(anyReachable, `${sid}: solid furniture/props blocked path to gate '${gt.label}'!`);
    }
    for (const rm of sc.rooms || []) {
      let anyReachable = false;
      for (let r = rm.row; r < rm.row + rm.hRows && !anyReachable; r++) {
        for (let c = rm.col; c < rm.col + rm.wCols; c++) {
          if (seen.has(`${c},${r}`)) { anyReachable = true; break; }
        }
      }
      assert.ok(anyReachable, `${sid}: solid furniture/props blocked all walkable interior tiles of room '${rm.code}'!`);
    }
  }

  assert.ok(totalFurnitureItems >= 400, `expected >= 400 indoor room furniture items across 256 rooms, got ${totalFurnitureItems}`);
  assert.ok(totalSolidFurnitureItems >= 350, `expected >= 350 solid blocking indoor furniture items, got ${totalSolidFurnitureItems}`);
  assert.ok(totalSolidFurnitureTiles >= 450, `expected >= 450 solid indoor furniture tiles, got ${totalSolidFurnitureTiles}`);
});

test("Living GCP Architecture data (gcp-world-data.js): all 36 floor domains, 101 unique GCP concept flashcards, 24 micro-quizzes, landmarks & NPC metadata use valid SVG icons", () => {
  const webRoot = path.resolve(process.cwd(), "web-game");
  const assertSvg = (svc, ctx) => {
    assert.ok(svc && typeof svc === "string", `${ctx}: missing svc icon`);
    const p = path.join(webRoot, "assets", "gcp-icons", `${svc}.svg`);
    assert.ok(fs.existsSync(p), `${ctx}: missing GCP SVG icon ${svc}.svg on disk`);
  };

  // 1. Every one of the 36 scenes has a valid FLOOR_GCP_DOMAINS entry
  for (const sid of SCENE_ORDER) {
    const dom = FLOOR_GCP_DOMAINS[sid];
    assert.ok(dom, `FLOOR_GCP_DOMAINS missing scene '${sid}'`);
    assert.ok(dom.domain && dom.subtitle && dom.zoneTag, `${sid}: incomplete domain metadata`);
    assertSvg(dom.primarySvc, `FLOOR_GCP_DOMAINS[${sid}].primarySvc`);
    assert.ok(Array.isArray(dom.services) && dom.services.length >= 3, `${sid}: domain services must list >= 3 services`);
    for (const s of dom.services) assertSvg(s, `FLOOR_GCP_DOMAINS[${sid}].services`);
  }

  // 2. All 101 itemPickups resolve to unique, exam-grade GCP Architecture Concept Flashcards
  assert.equal(ALL_GCP_CONCEPT_CATALOG.length, 101, `expected 101 concepts in ALL_GCP_CONCEPT_CATALOG, got ${ALL_GCP_CONCEPT_CATALOG.length}`);
  const seenTitles = new Set();
  let pickupCount = 0;
  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    for (const it of sc.itemPickups || []) {
      const c = getPickupGcpConcept(it, sid);
      assert.ok(c && c.conceptTitle && c.concept && c.domain, `${sid}/${it.id}: incomplete GCP concept`);
      assertSvg(c.svc, `pickup ${it.id}`);
      assert.ok(!seenTitles.has(c.conceptTitle), `duplicate GCP conceptTitle '${c.conceptTitle}' on ${it.id}`);
      seenTitles.add(c.conceptTitle);
      pickupCount++;
    }
  }
  assert.equal(pickupCount, 101, `expected 101 total itemPickups, got ${pickupCount}`);

  // 3. All 24 GCP_KIOSK_QUIZZES have valid schema, 4 options, valid correctIdx, explanation, and SVG icon
  assert.equal(GCP_KIOSK_QUIZZES.length, 24, `expected 24 GCP_KIOSK_QUIZZES, got ${GCP_KIOSK_QUIZZES.length}`);
  const seenQuizIds = new Set();
  for (const q of GCP_KIOSK_QUIZZES) {
    assert.ok(q.id && !seenQuizIds.has(q.id), `duplicate/missing quiz id '${q.id}'`);
    seenQuizIds.add(q.id);
    assert.ok(SCENES[q.sceneId], `quiz '${q.id}' references unknown sceneId '${q.sceneId}'`);
    assertSvg(q.svc, `quiz ${q.id}`);
    assert.ok(q.title && q.question && q.explanation, `quiz '${q.id}' missing title/question/explanation`);
    assert.ok(Array.isArray(q.options) && q.options.length === 4, `quiz '${q.id}' must have exactly 4 options`);
    for (const opt of q.options) assert.ok(typeof opt === "string" && opt.length > 0, `quiz '${q.id}' empty option`);
    assert.ok(Number.isInteger(q.correctIdx) && q.correctIdx >= 0 && q.correctIdx <= 3, `quiz '${q.id}' invalid correctIdx`);
    assert.ok(q.xpReward > 0 && q.ballReward > 0, `quiz '${q.id}' must grant positive XP & CloudBall rewards`);
  }

  // 4. Every interactive kiosk/monitor/arch-board prop resolves a valid quiz via getQuizForProp
  const quizPropNames = new Set(["gcp_console_kiosk", "info_kiosk", "gcp_sre_monitor", "gcp_arch_board"]);
  let quizPropCount = 0;
  for (const sid of SCENE_ORDER) {
    for (const p of SCENES[sid].props || []) {
      if (quizPropNames.has(p.name)) {
        const q = getQuizForProp(sid, p.col, p.row);
        assert.ok(q && seenQuizIds.has(q.id), `${sid}: getQuizForProp(${p.col},${p.row}) returned invalid quiz`);
        quizPropCount++;
      }
    }
  }
  assert.ok(quizPropCount >= 20, `expected >= 20 interactive quiz kiosks/monitors/boards across campus, got ${quizPropCount}`);

  // 5. Every gcpLandmark and every NPC across all 36 scenes resolves valid GCP cards & 3 quickPrompts
  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    for (const lm of sc.gcpLandmarks || []) {
      const card = getLandmarkGcpCard(lm, sid);
      assertSvg(card.svc, `landmark ${lm.id}`);
      assert.ok(card.serviceName && card.summary && card.campusAnalogy && card.labTip, `landmark ${lm.id}: incomplete card`);
    }
    for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) {
      const meta = getNpcGcpMeta(npc, sid);
      assertSvg(meta.svc, `NPC ${npc.name} in ${sid}`);
      assert.ok(Array.isArray(meta.quickPrompts) && meta.quickPrompts.length === 3, `NPC ${npc.name}: expected 3 quickPrompts`);
    }
  }

  // 6. All 8 Hidden Campus Lore Easter Eggs (CAMPUS_LORE_EGGS) + getFloorLoreHint:
  //    Valid walkable, non-solid, non-overlapping, BFS-reachable WITH all solid props + furniture blocking,
  //    AND strictly lighthearted/apolitical (ZERO political or social-incident terms!).
  assert.equal(CAMPUS_LORE_EGGS.length, 8, `expected 8 CAMPUS_LORE_EGGS, got ${CAMPUS_LORE_EGGS.length}`);
  const forbiddenLorePattern = /小台灣|小台湾|國民黨|国民党|KMT|2019|反修例|抗爭|抗争|示威|protest|riot|CCTV|墜樓|坠楼|tragedy|政治|politic|社會事件|社会事件|陳彥霖|陈彦霖/i;
  const seenEggIds = new Set();

  for (const egg of CAMPUS_LORE_EGGS) {
    assert.ok(egg.id && !seenEggIds.has(egg.id), `duplicate/missing lore egg id '${egg.id}'`);
    seenEggIds.add(egg.id);
    const sc = SCENES[egg.sceneId];
    assert.ok(sc, `lore egg '${egg.id}' references unknown sceneId '${egg.sceneId}'`);
    assert.ok(egg.icon && egg.title && egg.titleZh && egg.summary && egg.gcpTieIn, `lore egg '${egg.id}' missing required fields`);
    assert.ok(egg.xpReward > 0, `lore egg '${egg.id}' must grant positive xpReward`);

    const textBlob = `${egg.title} ${egg.titleZh} ${egg.summary} ${egg.gcpTieIn}`;
    assert.equal(forbiddenLorePattern.test(textBlob), false, `lore egg '${egg.id}' contains forbidden political/social-incident term!`);

    assert.ok(Number.isInteger(egg.col) && Number.isInteger(egg.row), `lore egg '${egg.id}' must use integer (col,row)`);
    const ch = sc.grid[egg.row]?.[egg.col];
    assert.ok(isWalkable(sc, egg.col, egg.row) && ch !== "G", `lore egg '${egg.id}' at (${egg.col},${egg.row}) tile='${ch}' must be walkable non-gate`);

    const unifiedSolid = getSceneSolidTileKeys(sc, 48);
    const k = `${egg.col},${egg.row}`;
    assert.ok(!unifiedSolid.has(k), `lore egg '${egg.id}' at (${k}) overlaps solid prop or room furniture!`);

    const reserved = new Set([`${sc.spawn.col},${sc.spawn.row}`]);
    if (sc.iveSpawn) reserved.add(`${sc.iveSpawn.col},${sc.iveSpawn.row}`);
    if (sc.cloudStop) reserved.add(`${sc.cloudStop.col},${sc.cloudStop.row}`);
    for (const lm of sc.gcpLandmarks || []) reserved.add(`${lm.col},${lm.row}`);
    for (const npc of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) reserved.add(`${npc.col},${npc.row}`);
    for (const it of sc.itemPickups || []) reserved.add(`${it.col},${it.row}`);
    for (const gt of sc.gates || []) {
      for (let r = gt.row; r < gt.row + gt.h; r++) {
        for (let c = gt.col; c < gt.col + gt.w; c++) reserved.add(`${c},${r}`);
      }
    }
    assert.ok(!reserved.has(k), `lore egg '${egg.id}' at (${k}) overlaps spawn/iveSpawn/cloudStop/landmark/gate/NPC/pickup!`);

    // BFS reachability WITH all solid props + solid indoor furniture blocking
    const canStep = (c, r) => isWalkable(sc, c, r) && !unifiedSolid.has(`${c},${r}`);
    const seen = new Set([`${sc.spawn.col},${sc.spawn.row}`]);
    const q = [[sc.spawn.col, sc.spawn.row]];
    while (q.length > 0) {
      const [c, r] = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, nk = `${nc},${nr}`;
        if (!seen.has(nk) && canStep(nc, nr)) {
          seen.add(nk);
          q.push([nc, nr]);
        }
      }
    }
    assert.ok(seen.has(k), `lore egg '${egg.id}' at (${k}) is unreachable from spawn with solid props/furniture blocking!`);
    assert.ok(getLoreEggsForScene(egg.sceneId).some((e) => e.id === egg.id), `getLoreEggsForScene('${egg.sceneId}') missing '${egg.id}'`);
  }

  // Verify getFloorLoreHint for all 36 scenes is non-empty and strictly apolitical
  for (const sid of SCENE_ORDER) {
    const hint = getFloorLoreHint(sid);
    assert.ok(typeof hint === "string" && hint.length >= 20, `getFloorLoreHint('${sid}') returned empty/short string`);
    assert.equal(forbiddenLorePattern.test(hint), false, `getFloorLoreHint('${sid}') contains forbidden political/social-incident term!`);
  }
});

test("real-photo HKDI <-> IVE skybridge & canyon metadata (sc.skybridges[], sc.canyonLandmarks) aligns exactly with 'K' bridge tiles across all 6 unified floors", () => {
  const bridgeFloors = ["route1", "floor_2f", "forest", "ridge", "sanctuary"];

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    assert.ok(Array.isArray(sc.skybridges), `${sid}: sc.skybridges must be an array`);
  }

  // G/F cloudstarter: ZERO physical skybridge on G/F + rich canyon landmarks & overhead shadows
  const gf = SCENES.cloudstarter;
  assert.equal(gf.skybridges.length, 0, "G/F cloudstarter must have 0 physical skybridges");
  assert.ok(gf.canyonLandmarks, "G/F cloudstarter missing canyonLandmarks");
  assert.ok(Array.isArray(gf.canyonLandmarks.overheadBridges) && gf.canyonLandmarks.overheadBridges.length >= 3, "G/F must expose >= 3 overhead bridge shadows");
  assert.ok(gf.canyonLandmarks.experienceCentreGlass, "G/F must expose C002 Experience Centre rainbow glass");
  assert.ok(gf.canyonLandmarks.iveYellowPillar?.length >= 1, "G/F must expose IVE yellow accent pillar");
  assert.ok(gf.canyonLandmarks.hkdiDiagridFacade?.length >= 1, "G/F must expose HKDI white diagrid lattice");
  assert.ok(gf.canyonLandmarks.skyEscalator?.trussStyle === "gunmetal_aluminum", "G/F must expose Sky Escalator metadata");

  // All 5 skybridge floors (1/F, 2/F, 7/F, 8/F, 9/F)
  for (const sid of bridgeFloors) {
    const sc = SCENES[sid];
    assert.equal(sc.skybridges.length, 1, `${sid}: expected exactly 1 primary HKDI <-> IVE skybridge descriptor`);
    const br = sc.skybridges[0];
    assert.equal(br.style, "gunmetal_aluminum", `${sid}: skybridge must use gunmetal_aluminum real-photo style`);
    assert.equal(br.railings, "vertical_silver", `${sid}: skybridge must use vertical_silver railings`);
    assert.equal(br.ledLights, true, `${sid}: skybridge must enable warm LED downlights`);
    assert.ok(br.x0 <= sc.iveSplitCol && br.x1 >= sc.iveSplitCol, `${sid}: skybridge x=${br.x0}..${br.x1} must span iveSplitCol=${sc.iveSplitCol}`);
    assert.ok(br.canyonX0 >= br.x0 && br.canyonX1 <= br.x1 && br.canyonX1 > br.canyonX0, `${sid}: invalid canyonX0..canyonX1`);

    // Every tile inside (x0..x1, y0..y1) must be walkable and the canyon span must be 'K' bridge tiles!
    let kCount = 0;
    for (let r = br.y0; r <= br.y1; r++) {
      for (let c = br.x0; c <= br.x1; c++) {
        assert.ok(isWalkable(sc, c, r), `${sid}: skybridge tile (${c},${r}) must be walkable`);
        if (sc.grid[r][c] === "K") kCount++;
      }
      for (let c = br.canyonX0; c <= br.canyonX1; c++) {
        assert.equal(sc.grid[r][c], "K", `${sid}: skybridge canyon span (${c},${r}) must be 'K' bridge tile`);
      }
    }
    assert.ok(kCount >= 20, `${sid}: expected >= 20 'K' tiles in skybridge, got ${kCount}`);

    // Verify stackedBelow lower skybridges stay within scene bounds
    assert.ok(Array.isArray(br.stackedBelow), `${sid}: stackedBelow must be an array`);
    if (sid !== "route1") {
      assert.ok(br.stackedBelow.length >= 1, `${sid}: upper skybridge must declare stackedBelow lower bridge silhouettes`);
    }
    for (const sub of br.stackedBelow) {
      assert.ok(sub.x0 >= 0 && sub.x1 < sc.cols && sub.y0 >= 0 && sub.y1 < sc.rows, `${sid}: stackedBelow '${sub.floorCode}' out of bounds`);
      assert.ok(sub.depth >= 1, `${sid}: stackedBelow '${sub.floorCode}' must have positive depth`);
    }

    assert.ok(sc.canyonLandmarks?.hkdiDiagridFacade?.length >= 1, `${sid}: missing hkdiDiagridFacade`);
    assert.ok(sc.canyonLandmarks?.iveSilverLouvers, `${sid}: missing iveSilverLouvers`);
  }

  // Real-photo LW 8/F Double-Height Terrace Void & LW 7/F Open-Air Student Terrace + 7/F <-> 8/F <-> 9/F outdoor staircase
  const sc8 = SCENES.ridge;
  assert.equal(sc8.doubleHeightVoids.length, 1, "8/F ridge must declare the LW 8/F double-height open-air terrace void");
  const v8 = sc8.doubleHeightVoids[0];
  assert.equal(v8.id, "lw8-terrace-void");
  for (let r = v8.y0; r <= v8.y1; r++) {
    for (let c = v8.x0; c <= v8.x1; c++) {
      assert.equal(sc8.grid[r][c], "#", `8/F LW double-height void (${c},${r}) must be pure '#' void`);
    }
  }
  assert.ok(sc8.terraceMeta?.corridorSignStyle === "lw8_dark_slate", "8/F ridge must declare lw8_dark_slate corridor signs");
  assert.ok(sc8.gates.some((g) => g.gateType === "stairs" && g.targetScene === "forest"), "8/F ridge must have LW outdoor stairs down to 7/F");
  assert.ok(sc8.gates.some((g) => g.gateType === "stairs" && g.targetScene === "sanctuary"), "8/F ridge must have LW outdoor stairs up to 9/F");

  const sc7 = SCENES.forest;
  assert.ok(sc7.terraceMeta && sc7.terraceMeta.id === "lw7-open-terrace", "7/F forest must declare LW 7/F Open-Air Student Terrace metadata");
  assert.ok(sc7.gates.some((g) => g.gateType === "stairs" && g.targetScene === "ridge"), "7/F forest must have LW outdoor stairs up to 8/F");
  const lw7Tables = sc7.props.filter((p) => p.name === "cafe_table" && p.col >= 80 && p.col <= 93 && p.row >= 36 && p.row <= 44);
  assert.ok(lw7Tables.length >= 4, `7/F LW open-air terrace must include >= 4 round white cafe_tables, got ${lw7Tables.length}`);
  assert.ok(SCENES.sanctuary.gates.some((g) => g.gateType === "stairs" && g.targetScene === "ridge"), "9/F sanctuary must have LW outdoor stairs down to 8/F");

  // Consistent Far-East IVE Lift Lobby Stairwell regression check across ALL 12 LW floors (G/F <-> M/F <-> 1/F <-> 2/F <-> LW3..LW6M <-> 7/F <-> 8/F <-> 9/F)
  const lwStack = [
    "cloudstarter", "floor_mf_ive", "route1", "floor_2f",
    "harbor", "lw4", "lw5", "lw6", "lw6m",
    "forest", "ridge", "sanctuary",
  ];
  for (let i = 0; i < lwStack.length; i++) {
    const sid = lwStack[i];
    const sc = SCENES[sid];
    const lwLift = sc.gates.find((g) => g.gateType === "lift" && g.shaft === "LW");
    assert.ok(lwLift, `${sid}: missing LW lift`);
    const lwStairs = sc.gates.filter((g) => g.gateType === "stairs" && g.lwStair);
    const expectedCount = (i > 0 ? 1 : 0) + (i < lwStack.length - 1 ? 1 : 0);
    assert.equal(lwStairs.length, expectedCount, `${sid}: expected ${expectedCount} far-east LW stair gate(s), got ${lwStairs.length}`);

    for (const st of lwStairs) {
      assert.ok(
        st.col >= lwLift.col + lwLift.w + 3,
        `${sid}: LW stair '${st.label}' at col ${st.col} must sit on the FAR-EAST wall east of IVE Lift (col ${lwLift.col})`
      );
      // Must hug the east outer wall of the IVE Lift Lobby (solid '=' directly east of st.col + st.w!)
      for (let r = st.row; r < st.row + st.h; r++) {
        assert.equal(
          sc.grid[r]?.[st.col + st.w],
          "=",
          `${sid}: LW stair '${st.label}' at (${st.col},${st.row}) must hug the east wall '=' at (${st.col + st.w},${r})`
        );
      }
      // Zero prop / vending machine overlap or adjacency with the far-east stairwell
      for (const p of sc.props || []) {
        const overlapsOrAdj =
          p.col >= st.col - 1 && p.col <= st.col + st.w && p.row >= st.row - 1 && p.row <= st.row + st.h;
        assert.equal(
          overlapsOrAdj,
          false,
          `${sid}: prop '${p.name}' at (${p.col},${p.row}) collides/adjoins far-east LW stair '${st.label}'!`
        );
      }
    }

    if (i < lwStack.length - 1) {
      const upTarget = lwStack[i + 1];
      const upGate = lwStairs.find((g) => g.targetScene === upTarget);
      assert.ok(upGate, `${sid}: missing far-east LW stair UP to ${upTarget}`);
      assert.ok(isWalkable(SCENES[upTarget], upGate.targetCol, upGate.targetRow), `${sid} -> ${upTarget}: UP stair landing blocked`);
    }
    if (i > 0) {
      const downTarget = lwStack[i - 1];
      const downGate = lwStairs.find((g) => g.targetScene === downTarget);
      assert.ok(downGate, `${sid}: missing far-east LW stair DOWN to ${downTarget}`);
      assert.ok(isWalkable(SCENES[downTarget], downGate.targetCol, downGate.targetRow), `${sid} -> ${downTarget}: DOWN stair landing blocked`);
      if (i < lwStack.length - 1) {
        const upGate = lwStairs.find((g) => g.targetScene === lwStack[i + 1]);
        assert.ok(upGate.row < downGate.row, `${sid}: LW UP stair (row ${upGate.row}) must sit north/above DOWN stair (row ${downGate.row})`);
      }
    }
  }
});

test("zero fake dead-end wall-gap tunnels & zero indoor 1-tile slivers across all 36 scenes", () => {
  const SOLID = new Set(["=", "#", "W", "T", "P", "N"]);
  const isWall = (ch) => !ch || SOLID.has(ch);
  const violations = [];

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    const g = sc.grid;
    const rows = sc.rows;
    const cols = sc.cols;

    const insideRoom = new Set();
    const featureTiles = new Set();
    for (const rm of sc.rooms || []) {
      for (let r = rm.row; r < rm.row + rm.hRows; r++) {
        for (let c = rm.col; c < rm.col + rm.wCols; c++) insideRoom.add(`${c},${r}`);
      }
      const c1 = rm.col - 1, c2 = rm.col + rm.wCols;
      const r1 = rm.row - 1, r2 = rm.row + rm.hRows;
      for (let c = rm.col; c < rm.col + rm.wCols; c++) {
        if (!isWall(g[r1]?.[c])) { featureTiles.add(`${c},${r1}`); featureTiles.add(`${c},${r1 - 1}`); }
        if (!isWall(g[r2]?.[c])) { featureTiles.add(`${c},${r2}`); featureTiles.add(`${c},${r2 + 1}`); }
      }
      for (let r = rm.row; r < rm.row + rm.hRows; r++) {
        if (!isWall(g[r]?.[c1])) { featureTiles.add(`${c1},${r}`); featureTiles.add(`${c1 - 1},${r}`); }
        if (!isWall(g[r]?.[c2])) { featureTiles.add(`${c2},${r}`); featureTiles.add(`${c2 + 1},${r}`); }
      }
    }
    for (const gt of sc.gates || []) {
      for (let r = gt.row - 1; r <= gt.row + gt.h; r++) {
        for (let c = gt.col - 1; c <= gt.col + gt.w; c++) featureTiles.add(`${c},${r}`);
      }
    }
    for (const lm of sc.gcpLandmarks || []) featureTiles.add(`${lm.col},${lm.row}`);
    if (sc.cloudStop) featureTiles.add(`${sc.cloudStop.col},${sc.cloudStop.row}`);
    for (const p of sc.props || []) featureTiles.add(`${p.col},${p.row}`);
    for (const it of sc.itemPickups || []) featureTiles.add(`${it.col},${it.row}`);

    const isCorr = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && !isWall(g[r][c]) && !insideRoom.has(`${c},${r}`);

    // 1. Zero non-functional 1-tile or 2-tile wide dead-end wall-gap tunnels (>= 4 tiles deep, walled on both sides & closed at one end)
    for (const h of [1, 2]) {
      for (let r = 1; r <= rows - 1 - h; r++) {
        let c = 1;
        while (c < cols - 1) {
          const ok = (col) => {
            if (!isWall(g[r - 1][col]) || !isWall(g[r + h][col])) return false;
            for (let dr = 0; dr < h; dr++) if (!isCorr(col, r + dr)) return false;
            return true;
          };
          if (!ok(c)) { c++; continue; }
          let cEnd = c;
          while (cEnd + 1 < cols - 1 && ok(cEnd + 1)) cEnd++;
          if (cEnd - c + 1 >= 4) {
            let leftClosed = true, rightClosed = true;
            for (let dr = 0; dr < h; dr++) {
              if (!isWall(g[r + dr][c - 1])) leftClosed = false;
              if (!isWall(g[r + dr][cEnd + 1])) rightClosed = false;
            }
            let feats = 0;
            for (let cc = c; cc <= cEnd; cc++) {
              for (let dr = 0; dr < h; dr++) if (featureTiles.has(`${cc},${r + dr}`)) feats++;
            }
            const isIndoor = g[r][c] === ":";
            if (feats === 0 && (leftClosed || rightClosed || (h === 1 && isIndoor))) {
              violations.push(`${sid}: H${h} r=${r}${h === 2 ? ".." + (r + 1) : ""} c=${c}..${cEnd} (len=${cEnd - c + 1})`);
            }
          }
          c = cEnd + 1;
        }
      }
    }

    for (const w of [1, 2]) {
      for (let c = 1; c <= cols - 1 - w; c++) {
        let r = 1;
        while (r < rows - 1) {
          const ok = (row) => {
            if (!isWall(g[row][c - 1]) || !isWall(g[row][c + w])) return false;
            for (let dc = 0; dc < w; dc++) if (!isCorr(c + dc, row)) return false;
            return true;
          };
          if (!ok(r)) { r++; continue; }
          let rEnd = r;
          while (rEnd + 1 < rows - 1 && ok(rEnd + 1)) rEnd++;
          if (rEnd - r + 1 >= 4) {
            let topClosed = true, botClosed = true;
            for (let dc = 0; dc < w; dc++) {
              if (!isWall(g[r - 1][c + dc])) topClosed = false;
              if (!isWall(g[rEnd + 1][c + dc])) botClosed = false;
            }
            let feats = 0;
            for (let rr = r; rr <= rEnd; rr++) {
              for (let dc = 0; dc < w; dc++) if (featureTiles.has(`${c + dc},${rr}`)) feats++;
            }
            const isIndoor = g[r][c] === ":";
            if (feats === 0 && (topClosed || botClosed || (w === 1 && isIndoor))) {
              violations.push(`${sid}: V${w} c=${c}${w === 2 ? ".." + (c + 1) : ""} r=${r}..${rEnd} (len=${rEnd - r + 1})`);
            }
          }
          r = rEnd + 1;
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found ${violations.length} fake dead-end wall-gap tunnel(s) / indoor 1-tile sliver(s):\n${violations.join("\n")}`
  );
});

test("area-scaled indoor room furnishing density across all 36 scenes: zero bare medium/large rooms (B940, D724 LRC, studios, labs, offices, halls)", () => {
  const sparseRooms = [];
  let checkedRooms = 0;

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    const { byRoom } = computeSceneRoomFurniture(sc, 48);
    for (let rmIdx = 0; rmIdx < (sc.rooms || []).length; rmIdx++) {
      const rm = sc.rooms[rmIdx];
      const isWaterOrCourt = rm.style === "pool_deck" || rm.style === "court";
      const isBBQ = /bbq|燒烤/i.test(`${rm.code || ""} ${rm.title || ""}`);
      const area = rm.wCols * rm.hRows;
      if (isWaterOrCourt || isBBQ || area < 60) continue;

      checkedRooms++;
      const roomKey = `${rm.code || "RM"}#${rmIdx}`;
      const solidItems = (byRoom.get(roomKey) || []).filter((it) => it.solid);
      const minExpected = Math.max(4, Math.floor(area / 32));
      if (solidItems.length < minExpected) {
        sparseRooms.push(`${sid} ${rm.code} (${rm.wCols}x${rm.hRows}=${area} tiles, style=${rm.style}): has ${solidItems.length} solid props, expected >= ${minExpected}`);
      }
    }
  }

  assert.ok(checkedRooms >= 150, `expected >= 150 medium/large indoor rooms checked, got ${checkedRooms}`);
  assert.deepEqual(
    sparseRooms,
    [],
    `Found ${sparseRooms.length} under-furnished indoor room(s):\n${sparseRooms.join("\n")}`
  );

  // Spot-check signature flagship rooms explicitly (B940 Language Centre & 7/F L-shaped LRC Library)
  const b940Idx = SCENES.sanctuary.rooms.findIndex((r) => r.code === "B940");
  const b940Solid = (computeSceneRoomFurniture(SCENES.sanctuary, 48).byRoom.get(`B940#${b940Idx}`) || []).filter((it) => it.solid);
  assert.ok(b940Solid.length >= 12, `9/F B940 Language Centre must have >= 12 solid furniture pieces, got ${b940Solid.length}`);

  const f7ByRoom = computeSceneRoomFurniture(SCENES.forest, 48).byRoom;
  let lrcTotalSolid = 0;
  for (const code of ["D724", "D724s", "D723", "D724w"]) {
    const idx = SCENES.forest.rooms.findIndex((r) => r.code === code);
    const cnt = (f7ByRoom.get(`${code}#${idx}`) || []).filter((it) => it.solid).length;
    assert.ok(cnt >= 4, `7/F LRC wing ${code} must have >= 4 solid furniture pieces, got ${cnt}`);
    lrcTotalSolid += cnt;
  }
  assert.ok(lrcTotalSolid >= 35, `7/F combined L-shaped LRC Library must have >= 35 solid bookshelves/study tables/lounges, got ${lrcTotalSolid}`);
});

test("campus Arcade stations match the catalog, avoid obstacles and are reachable from spawn", () => {
  const webRoot = path.resolve(process.cwd(), "web-game");
  const VALID_MINIGAME_IDS = new Set([
    "vpc_firewall",
    "gke_stacker",
    "iam_inspector",
    "bq_optimizer",
    "rooftop_hoops",
    "lb_router",
    "kms_vault",
    "pubsub_wiring",
    "tf_plan_audit",
    "cloudrun_scaler",
    "gcs_lifecycle",
    "cloudsql_ha",
    "workflows_orchestrator",
    "vertex_rag_tuner",
    "observability_sre",
    "cloud_pairs",
    "cdn_cache",
    "swim_sprint",
    "canteen_rush",
  ]);
  assert.equal(MINIGAMES_CATALOG.length, VALID_MINIGAME_IDS.size);
  const gcpGames = MINIGAMES_CATALOG.filter((g) => g.category === "gcp");
  const campusGames = MINIGAMES_CATALOG.filter((g) => g.category === "campus");
  assert.equal(gcpGames.length, 16);
  assert.equal(campusGames.length, 3, `expected 3 Campus breaks in MINIGAMES_CATALOG, got ${campusGames.length}`);

  for (const game of MINIGAMES_CATALOG) {
    assert.ok(VALID_MINIGAME_IDS.has(game.id), `unexpected minigame id '${game.id}' in MINIGAMES_CATALOG`);
    assert.ok(game.title && game.zhTitle && game.icon && game.badge && game.description, `minigame '${game.id}' missing title/zhTitle/icon/badge/description`);
    assert.ok(game.gcpIcon && typeof game.gcpIcon === "string", `minigame '${game.id}' missing gcpIcon`);
    const iconDiskPath = path.join(webRoot, game.gcpIcon.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(iconDiskPath), `minigame '${game.id}' gcpIcon '${game.gcpIcon}' missing on disk at ${iconDiskPath}`);
    assert.ok(SCENES[game.defaultScene], `minigame '${game.id}' references unknown defaultScene '${game.defaultScene}'`);
    assert.ok(
      game.thresholds &&
        typeof game.thresholds.S === "number" &&
        typeof game.thresholds.A === "number" &&
        typeof game.thresholds.B === "number" &&
        game.thresholds.S > game.thresholds.A &&
        game.thresholds.A > game.thresholds.B &&
        game.thresholds.B > 0,
      `minigame '${game.id}' has invalid thresholds: ${JSON.stringify(game.thresholds)}`
    );
  }

  const seenStationIds = new Set();
  const representedGames = new Set();
  let totalStations = 0;

  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    assert.ok(Array.isArray(sc.minigameStations), `${sid}: sc.minigameStations must be an array`);
    assert.deepEqual(sc.minigameStations, getArcadeStationsForScene(sid), `${sid}: station catalogs disagree`);
    if (sc.minigameStations.length === 0) continue;

    const unifiedSolid = getSceneSolidTileKeys(sc, 48);
    // BFS from spawn respecting ALL solid props + indoor room furniture
    const seen = new Set([`${sc.spawn.col},${sc.spawn.row}`]);
    const q = [[sc.spawn.col, sc.spawn.row]];
    while (q.length > 0) {
      const [c, r] = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, nk = `${nc},${nr}`;
        if (!seen.has(nk) && isWalkable(sc, nc, nr) && !unifiedSolid.has(nk)) {
          seen.add(nk);
          q.push([nc, nr]);
        }
      }
    }

    // Build door/portal/NPC/pickup/prop conflict sets
    const busy = new Set(unifiedSolid);
    busy.add(`${sc.spawn.col},${sc.spawn.row}`);
    if (sc.iveSpawn) busy.add(`${sc.iveSpawn.col},${sc.iveSpawn.row}`);
    if (sc.cloudStop) busy.add(`${sc.cloudStop.col},${sc.cloudStop.row}`);
    for (const lm of sc.gcpLandmarks || []) busy.add(`${lm.col},${lm.row}`);
    for (const n of [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])]) busy.add(`${n.col},${n.row}`);
    for (const it of sc.itemPickups || []) busy.add(`${it.col},${it.row}`);
    for (const gt of sc.gates || []) {
      for (let r = gt.row - 1; r <= gt.row + gt.h; r++) {
        for (let c = gt.col - 1; c <= gt.col + gt.w; c++) busy.add(`${c},${r}`);
      }
    }
    for (const rm of sc.rooms || []) {
      const c1 = rm.col - 1, c2 = rm.col + rm.wCols, r1 = rm.row - 1, r2 = rm.row + rm.hRows;
      const markDoor = (c, r) => {
        for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) busy.add(`${c + dc},${r + dr}`);
      };
      for (let c = rm.col; c < rm.col + rm.wCols; c++) {
        if (isWalkable(sc, c, r1)) markDoor(c, r1);
        if (isWalkable(sc, c, r2)) markDoor(c, r2);
      }
      for (let r = rm.row; r < rm.row + rm.hRows; r++) {
        if (isWalkable(sc, c1, r)) markDoor(c1, r);
        if (isWalkable(sc, c2, r)) markDoor(c2, r);
      }
    }

    for (const st of sc.minigameStations) {
      assert.ok(st.id && typeof st.id === "string", `${sid}: minigame station missing string id`);
      assert.ok(!seenStationIds.has(st.id), `${sid}: duplicate minigame station id '${st.id}'`);
      seenStationIds.add(st.id);
      assert.ok(VALID_MINIGAME_IDS.has(st.minigameId), `${sid}: station '${st.id}' invalid minigameId '${st.minigameId}'`);
      assert.ok(st.label && typeof st.label === "string", `${sid}: station '${st.id}' missing label`);
      assert.ok(st.roomCode && typeof st.roomCode === "string", `${sid}: station '${st.id}' missing roomCode`);
      assert.ok(st.sprite && typeof st.sprite === "string", `${sid}: station '${st.id}' missing sprite`);
      assert.ok(st.col >= 0 && st.col < sc.cols && st.row >= 0 && st.row < sc.rows, `${sid}: station '${st.id}' out of bounds`);
      assert.ok(isWalkable(sc, st.col, st.row) && sc.grid[st.row][st.col] !== "G", `${sid}: station '${st.id}' at (${st.col},${st.row}) must sit on walkable non-gate tile`);

      const k = `${st.col},${st.row}`;
      assert.ok(!busy.has(k), `${sid}: station '${st.id}' at (${k}) overlaps a doorway, portal, NPC, pickup, solid prop, or room furniture!`);
      busy.add(k);

      // Must be reachable AND have at least 1 orthogonally adjacent BFS-reachable walkable tile for walk-up interaction
      assert.ok(seen.has(k), `${sid}: station '${st.id}' at (${k}) is unreachable from spawn with solid props/furniture blocking`);
      const adjWalkable = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dc, dr]) => seen.has(`${st.col + dc},${st.row + dr}`));
      assert.ok(adjWalkable.length >= 1, `${sid}: station '${st.id}' at (${k}) has zero adjacent BFS-reachable interaction tiles`);

      representedGames.add(st.minigameId);
      totalStations++;
    }
  }

  assert.equal(totalStations, 38);
  assert.equal(getAllArcadeStations().length, totalStations);
  assert.equal(Object.keys(ARCADE_STATIONS).length, 7, "ARCADE_STATIONS must cover 7 campus floors");
  for (const mgId of VALID_MINIGAME_IDS) {
    assert.ok(representedGames.has(mgId), `minigameId '${mgId}' must be represented by at least one campus station`);
  }
});
