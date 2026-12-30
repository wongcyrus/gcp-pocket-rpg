import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SCENES, SCENE_ORDER, SCENE_COLS, SCENE_ROWS, canLiftReachScene } from "../web-game/scenes.js";

const BLOCKED = new Set(["#", "=", "T", "W", "f", "s", "N", "P"]);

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

test("all 36 HKDI & IVE (LWL) single-floor scenes (incl. 3 M/F zones, 2A·2B↔LW2, 2C/2D, 3A–6D, LW3–LW6M, 10A–10D) have valid grids, full BFS reachability, and ZERO air gates", () => {
  assert.equal(SCENE_ORDER.length, 36);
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

test("vertical lift shaft rules strictly forbid jumping horizontally between independent pillars (incl. A skipping M/F, 2A·2B↔LW2 vs 2C/2D, and 10A–10D standalone)", () => {
  // From Tower A (3A): vertical A shaft + connected hubs (G/F, 1/F, 2A·2B↔LW2, 7–9/F, 10A) OK; M/F, B/C/D/LW strictly forbidden!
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
  assert.equal(canLiftReachScene("f3_a", "harbor"), false);
  assert.equal(canLiftReachScene("f3_a", "f10_b"), false);
  // Tower A skips M/F completely!
  assert.equal(canLiftReachScene("f3_a", "floor_mf_b"), false);
  assert.equal(canLiftReachScene("f3_a", "floor_mf_cd"), false);
  assert.equal(canLiftReachScene("f3_a", "floor_mf_ive"), false);

  // From 2A·2B↔LW2 (floor_2f): A, B, LW vertical shafts + connected hubs OK; C & D forbidden!
  assert.equal(canLiftReachScene("floor_2f", "f3_a"), true);
  assert.equal(canLiftReachScene("floor_2f", "f3_b"), true);
  assert.equal(canLiftReachScene("floor_2f", "harbor"), true);
  assert.equal(canLiftReachScene("floor_2f", "floor_mf_b"), true);
  assert.equal(canLiftReachScene("floor_2f", "floor_mf_ive"), true);
  assert.equal(canLiftReachScene("floor_2f", "f2_c"), false);
  assert.equal(canLiftReachScene("floor_2f", "f3_c"), false);
  assert.equal(canLiftReachScene("floor_2f", "f3_d"), false);
  assert.equal(canLiftReachScene("floor_2f", "floor_mf_cd"), false);

  // Standalone 2C & 2D cannot jump to 2A·2B↔LW2 or each other!
  assert.equal(canLiftReachScene("f2_c", "f3_c"), true);
  assert.equal(canLiftReachScene("f2_c", "floor_mf_cd"), true);
  assert.equal(canLiftReachScene("f2_c", "floor_2f"), false);
  assert.equal(canLiftReachScene("f2_c", "f2_d"), false);
  assert.equal(canLiftReachScene("f2_d", "floor_mf_cd"), true);
  assert.equal(canLiftReachScene("f2_d", "floor_2f"), false);

  // From IVE LW3: IVE vertical shaft + connected hubs (G/F, M/F IVE, 1/F, 2A·2B↔LW2, 7–9/F) OK; HKDI pillars & 10/F forbidden!
  assert.equal(canLiftReachScene("harbor", "lw4"), true);
  assert.equal(canLiftReachScene("harbor", "lw6m"), true);
  assert.equal(canLiftReachScene("harbor", "floor_2f"), true);
  assert.equal(canLiftReachScene("harbor", "floor_mf_ive"), true);
  assert.equal(canLiftReachScene("harbor", "forest"), true);
  assert.equal(canLiftReachScene("harbor", "f3_a"), false);
  assert.equal(canLiftReachScene("harbor", "floor_mf_b"), false);
  assert.equal(canLiftReachScene("harbor", "floor_mf_cd"), false);
  assert.equal(canLiftReachScene("harbor", "f10_a"), false);
  assert.equal(canLiftReachScene("harbor", "f10_d"), false);

  // 10/F: 4 completely standalone rooftop pavilions (no horizontal crossing)
  assert.equal(canLiftReachScene("f10_a", "f10_b"), false);
  assert.equal(canLiftReachScene("f10_b", "f10_c"), false);
  assert.equal(canLiftReachScene("f10_c", "f10_d"), false);
  assert.equal(canLiftReachScene("f10_d", "f10_a"), false);
  assert.equal(canLiftReachScene("f10_b", "f3_b"), true);
  assert.equal(canLiftReachScene("f10_c", "f3_c"), true);
  assert.equal(canLiftReachScene("f10_d", "f3_d"), true);

  // M/F 3 unconnected zones cannot jump horizontally
  assert.equal(canLiftReachScene("floor_mf_b", "floor_mf_cd"), false);
  assert.equal(canLiftReachScene("floor_mf_b", "floor_mf_ive"), false);
  assert.equal(canLiftReachScene("floor_mf_cd", "floor_mf_ive"), false);

  // From connected floors (G/F, 1/F, 7/F, 8/F, 9/F): can choose any pillar lift!
  for (const hub of ["cloudstarter", "route1", "forest", "ridge", "sanctuary"]) {
    assert.equal(canLiftReachScene(hub, "floor_mf_b"), true);
    assert.equal(canLiftReachScene(hub, "floor_mf_cd"), true);
    assert.equal(canLiftReachScene(hub, "floor_mf_ive"), true);
    assert.equal(canLiftReachScene(hub, "floor_2f"), true);
    assert.equal(canLiftReachScene(hub, "f2_c"), true);
    assert.equal(canLiftReachScene(hub, "f2_d"), true);
    assert.equal(canLiftReachScene(hub, "f10_a"), true);
    assert.equal(canLiftReachScene(hub, "f10_d"), true);
  }
});

test("all 254 rooms across 36 scenes have intact 4-sided walls, zero overlaps, wall-recessed lift cores, and solid 9/F tennis net & BBQ", () => {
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

    // 2. Every room has intact perimeter walls (>=60% solid walls, and zero completely open sides)
    for (const rm of rooms) {
      const c1 = rm.col - 1;
      const c2 = rm.col + rm.wCols;
      const r1 = rm.row - 1;
      const r2 = rm.row + rm.hRows;
      let perimWalls = 0;
      const perimTotal = 2 * (c2 - c1 + 1 + (r2 - r1 + 1)) - 4;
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
      const ratio = perimWalls / perimTotal;
      assert.ok(
        ratio >= 0.6,
        `${sid}: room '${rm.code}' perimeter wall ratio ${(ratio * 100).toFixed(1)}% < 60%`
      );
      if (rm.wCols >= 3) {
        assert.ok(nInner > 0, `${sid}: room '${rm.code}' north wall is completely erased!`);
        assert.ok(sInner > 0, `${sid}: room '${rm.code}' south wall is completely erased!`);
      }
      if (rm.hRows >= 3) {
        assert.ok(wInner > 0, `${sid}: room '${rm.code}' west wall is completely erased!`);
        assert.ok(eInner > 0, `${sid}: room '${rm.code}' east wall is completely erased!`);
      }
    }

    // 3. Every Lift gate (excluding Sky Escalators & Stairs) sits flush against solid north wall tiles (= or #)
    for (const gate of sc.gates || []) {
      if (/ESCALATOR|天梯|STAIRS|樓梯/i.test(gate.label || "")) continue;
      for (let c = gate.col; c < gate.col + gate.w; c++) {
        assert.ok(
          isWall(g[gate.row - 1]?.[c]),
          `${sid}: lift gate '${gate.label}' at (${gate.col},${gate.row}) is not flush against a north wall at col ${c}`
        );
      }
    }
  }

  assert.equal(totalRooms, 254, `expected 254 rooms across 36 scenes, got ${totalRooms}`);

  // 4. Verify all newly split/added official PDF rooms across M/F, G/F, 2/F, 4/F, 6M/F, 7/F, 8/F, 9/F, 10/F
  for (const code of ["BM06", "BM07", "BM08", "BM09"]) {
    assert.ok(SCENES.floor_mf_b.rooms.some((r) => r.code === code), `M/F B must include ${code}`);
  }
  assert.ok(SCENES.floor_mf_cd.rooms.some((r) => r.code === "DM11"), "M/F C/D must include DM11");
  for (const code of ["LWM08", "LWM09", "LWM09b", "LWM09g", "LWM09k"]) {
    assert.ok(SCENES.floor_mf_ive.rooms.some((r) => r.code === code), `IVE M/F must include ${code}`);
  }
  for (const code of ["LW004b", "LW004c"]) {
    assert.ok(SCENES.cloudstarter.rooms.some((r) => r.code === code), `G/F must include ${code}`);
  }
  assert.ok(SCENES.lw4.rooms.some((r) => r.code === "LW441a"), "4/F must include LW441a");
  assert.ok(SCENES.lw6m.rooms.some((r) => r.code === "LW6M74a"), "6M/F must include LW6M74a");
  assert.ok(SCENES.forest.rooms.some((r) => r.code === "LW782a"), "7/F must include LW782a");
  for (const code of ["LW883", "LW884", "LW885", "LW886", "LW887", "LW888", "LW896a", "LW896b"]) {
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

  // 5. 9/F LW998 Tennis Court has solid net 'N' on row 15 cols 58..63, and both halves stay reachable via sidelines
  const sc9 = SCENES.sanctuary;
  for (let c = 58; c <= 63; c++) {
    assert.equal(sc9.grid[15][c], "N", `9/F LW998 tennis net missing solid 'N' at (${c},15)`);
    assert.equal(isWalkable(sc9, c, 15), false, `9/F LW998 tennis net at (${c},15) must block walking`);
  }
  const seen9 = reachableFrom(sc9, sc9.spawn.col, sc9.spawn.row);
  assert.ok(seen9.has("60,10"), "9/F LW998 north court half must be reachable around the net");
  assert.ok(seen9.has("60,20"), "9/F LW998 south court half must be reachable");

  // 6. 9/F BBQ area has 2 solid 'P' BBQ grill obstacles at (70,14) & (70,19) with wide walkway around them
  for (const [c, r] of [[70, 14], [70, 19]]) {
    assert.equal(sc9.grid[r][c], "P", `9/F BBQ missing solid 'P' grill at (${c},${r})`);
    assert.equal(isWalkable(sc9, c, r), false, `9/F BBQ grill at (${c},${r}) must block walking`);
  }
  for (const [c, r] of [[68, 14], [68, 19], [69, 12], [71, 16]]) {
    assert.ok(seen9.has(`${c},${r}`), `9/F BBQ walkway (${c},${r}) must be reachable around grills`);
  }
});
