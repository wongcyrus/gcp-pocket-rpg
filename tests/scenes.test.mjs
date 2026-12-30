import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SCENES, SCENE_ORDER, SCENE_COLS, SCENE_ROWS, canLiftReachScene } from "../web-game/scenes.js";

const BLOCKED = new Set(["#", "=", "T", "W", "f", "s"]);

function isWalkable(sc, c, r) {
  if (c < 0 || c >= SCENE_COLS || r < 0 || r >= SCENE_ROWS) return false;
  return !BLOCKED.has(sc.grid[r][c]);
}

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

test("all 31 HKDI & IVE (LWL) single-floor scenes (incl. 2A/2B/2C↔LW2/2D & 3A–6D/LW3–LW6M) have valid grids, full BFS reachability, and ZERO air gates", () => {
  assert.equal(SCENE_ORDER.length, 31);
  for (const sid of SCENE_ORDER) {
    const sc = SCENES[sid];
    assert.ok(sc, `Missing scene ${sid}`);
    assert.equal(sc.grid.length, SCENE_ROWS, `${sid}: row count`);
    for (let r = 0; r < SCENE_ROWS; r++) {
      assert.equal(sc.grid[r].length, SCENE_COLS, `${sid}: col count at row ${r}`);
    }
    assert.ok(isWalkable(sc, sc.spawn.col, sc.spawn.row), `${sid}: spawn must be walkable`);
    const seen = reachableFrom(sc, sc.spawn.col, sc.spawn.row);
    assert.ok(seen.size >= 250, `${sid}: expected >=250 walkable tiles reachable, got ${seen.size}`);

    // Strictly verify NO Lift/Escalator gate tile sits adjacent to outer empty # air on upper floors
    for (const gate of sc.gates || []) {
      let anyReachable = false;
      for (let r = gate.row; r < gate.row + gate.h; r++) {
        for (let c = gate.col; c < gate.col + gate.w; c++) {
          if (seen.has(`${c},${r}`)) anyReachable = true;
          assert.ok(
            r >= 2 && r <= SCENE_ROWS - 3 && c >= 2 && c <= SCENE_COLS - 3,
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

test("vertical lift shaft rules strictly forbid jumping horizontally between independent pillars (e.g. 3A -> 3B)", () => {
  // From Tower A (3A): vertical A shaft + connected hubs OK; B/C/D/LW strictly forbidden!
  assert.equal(canLiftReachScene("f3_a", "f4_a"), true);
  assert.equal(canLiftReachScene("f3_a", "f2_a"), true);
  assert.equal(canLiftReachScene("f3_a", "route1"), true);
  assert.equal(canLiftReachScene("f3_a", "cloudstarter"), true);
  assert.equal(canLiftReachScene("f3_a", "forest"), true);
  assert.equal(canLiftReachScene("f3_a", "ridge"), true);
  assert.equal(canLiftReachScene("f3_a", "f3_b"), false);
  assert.equal(canLiftReachScene("f3_a", "f4_c"), false);
  assert.equal(canLiftReachScene("f3_a", "f2_d"), false);
  assert.equal(canLiftReachScene("f3_a", "harbor"), false);
  assert.equal(canLiftReachScene("f3_a", "floor_2f"), false);

  // From 2C↔LW2: C and LW vertical shafts + connected hubs OK; A/B/D forbidden!
  assert.equal(canLiftReachScene("floor_2f", "f3_c"), true);
  assert.equal(canLiftReachScene("floor_2f", "harbor"), true);
  assert.equal(canLiftReachScene("floor_2f", "f2_a"), false);
  assert.equal(canLiftReachScene("floor_2f", "f3_b"), false);
  assert.equal(canLiftReachScene("floor_2f", "f3_d"), false);

  // From IVE LW3: IVE vertical shaft + connected hubs (G/F, 1/F, 2C↔LW2, 7–9/F) OK; HKDI pillars & 10/F forbidden!
  assert.equal(canLiftReachScene("harbor", "lw4"), true);
  assert.equal(canLiftReachScene("harbor", "lw6m"), true);
  assert.equal(canLiftReachScene("harbor", "floor_2f"), true);
  assert.equal(canLiftReachScene("harbor", "forest"), true);
  assert.equal(canLiftReachScene("harbor", "f3_a"), false);
  assert.equal(canLiftReachScene("harbor", "floor_10f"), false);

  // From connected floors (G/F, 1/F, 7/F, 8/F, 9/F): can choose any pillar lift!
  for (const hub of ["cloudstarter", "route1", "forest", "ridge", "sanctuary"]) {
    assert.equal(canLiftReachScene(hub, "f3_a"), true);
    assert.equal(canLiftReachScene(hub, "f3_b"), true);
    assert.equal(canLiftReachScene(hub, "f3_c"), true);
    assert.equal(canLiftReachScene(hub, "f3_d"), true);
    assert.equal(canLiftReachScene(hub, "harbor"), true);
  }
});
