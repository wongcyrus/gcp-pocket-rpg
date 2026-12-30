import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SCENES, SCENE_ORDER, SCENE_COLS, SCENE_ROWS } from "../web-game/scenes.js";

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
});
