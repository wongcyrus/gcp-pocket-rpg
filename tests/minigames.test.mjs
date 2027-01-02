import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getArcadeGoal, MINIGAMES_CATALOG, createMiniGamesManager } from "../web-game/minigames.js";
import { createCacheRun, createPairBoard, fillCacheSlot } from "../web-game/minigames-gcp-puzzles.js";
import { ALL_GCP_CONCEPT_CATALOG, getConceptCampusTarget } from "../web-game/gcp-world-data.js";
import { SCENES } from "../web-game/scenes.js";
import { findHuntRoute } from "../web-game/campus-path.js";
import { getSceneSolidTileKeys } from "../web-game/room-furniture.js";

test("Cloud Pairs keeps misses visible for recall and locks matched cards on either starting side", () => {
  const board = createPairBoard((cards) => [...cards].reverse());
  assert.equal(board.pick(0), "first");
  assert.equal(board.pick(1), undefined);
  assert.equal(board.pick(6), "miss");
  assert.ok(board.isUp(0) && board.isUp(6));
  assert.equal(board.pick(11), "first");
  assert.ok(!board.isUp(0) && !board.isUp(6));
  assert.equal(board.pick(0), "match");
  assert.equal(board.pick(11), undefined);
  for (let i = 1; i < 6; i++) {
    board.pick(i);
    assert.equal(board.pick(11 - i), "match");
  }
  assert.equal(board.matched.size, 12);
  assert.equal(board.misses, 1);
  assert.equal(board.score, 1120);
});

test("Cache Dash serves only consecutive hits and never credits an origin fetch", () => {
  const run = { requests: ["Map", "Song", "Map", "Logo", "Photo"], slots: ["Logo", "Song", "Video"], cursor: 0, hits: 0 };
  const keepSong = fillCacheSlot(run, 0);
  assert.deepEqual(keepSong.slots, ["Map", "Song", "Video"]);
  assert.equal(keepSong.cursor, 3);
  assert.equal(keepSong.hits, 2);
  assert.equal(fillCacheSlot(run, 1).hits, 0);
  const end = fillCacheSlot(fillCacheSlot(keepSong, 1), 2);
  assert.equal(end.cursor, run.requests.length);
  assert.equal(end.hits, 2);
  assert.equal(fillCacheSlot(end, 0), end);
});

test("Cache Dash can reach S using just the visible five-request preview", () => {
  const game = MINIGAMES_CATALOG.find((g) => g.id === "cdn_cache");
  let run = createCacheRun((files) => [...files]);
  while (run.cursor < run.requests.length) {
    assert.ok(!run.slots.includes(run.requests[run.cursor]));
    const preview = run.requests.slice(run.cursor + 1, run.cursor + 6);
    const distances = run.slots.map((file) => preview.includes(file) ? preview.indexOf(file) : Infinity);
    run = fillCacheSlot(run, distances.indexOf(Math.max(...distances)));
  }
  assert.ok(run.hits * 100 >= game.thresholds.S);
});

test("each arcade game starts with its next unearned rank or a repeatable S goal", () => {
  for (const game of MINIGAMES_CATALOG) {
    const { B, A, S } = game.thresholds;
    assert.equal(getArcadeGoal(game), `Goal: ${B} for Rank B`, game.id);
    assert.equal(getArcadeGoal(game, { previousBest: B }), `Goal: ${A} for Rank A`, game.id);
    assert.equal(getArcadeGoal(game, { previousBest: S - 1 }), `Goal: ${S} for Rank S`, game.id);
    assert.equal(getArcadeGoal(game, { previousBest: S + 20 }), `Rank S · Match your best of ${S + 20}`, game.id);
  }
});

test("results use the current run, even at zero or when the saved best is higher", () => {
  const game = MINIGAMES_CATALOG[0];
  const { B, A, S } = game.thresholds;
  const result = (score) => getArcadeGoal(game, { previousBest: S, score });
  assert.equal(result(0), `${B} points to Rank B (${B})`);
  assert.equal(result(B), `${A - B} points to Rank A (${A})`);
  assert.equal(result(A), `${S - A} points to Rank S (${S})`);
  assert.equal(result(S - 1), `1 point to Rank S (${S})`);
});

test("top rank distinguishes first runs, improvements from zero, ties and near misses", () => {
  const game = MINIGAMES_CATALOG[0];
  const score = game.thresholds.S;
  const result = (previousBest) => getArcadeGoal(game, { score, previousBest });
  assert.equal(result(), "Top rank on your first run!");
  assert.equal(result(0), `Top rank! You beat your best by ${score} points.`);
  assert.equal(result(score - 1), "Top rank! You beat your best by 1 point.");
  assert.equal(result(score), "Top rank! You matched your personal best.");
  assert.equal(result(score + 5), `Top rank! 5 points to match your best of ${score + 5}.`);
});

test("openArcadeHub removes Play Now, promotes Run to Cabinet primary button, and syncs Ignore interruptions", () => {
  let quietState = true;
  let lastGoTo = null;
  let quietHandler = null;
  const gotoHandlers = new Map();
  const mockQuietCheckbox = {
    checked: true,
    addEventListener(ev, fn) {
      if (ev === "change") quietHandler = fn;
    },
  };

  const elements = {
    "modal-arcade": {},
    "arcade-modal-title": { textContent: "" },
    "arcade-modal-subtitle": { textContent: "" },
    "btn-arcade-back": { classList: { add() {}, remove() {} } },
    "arcade-hub-view": { classList: { add() {}, remove() {} } },
    "arcade-play-view": { classList: { add() {}, remove() {} }, innerHTML: "" },
    "arcade-hub-summary": {
      innerHTML: "",
      querySelector(sel) {
        if (sel === ".hunt-quiet") return mockQuietCheckbox;
        return null;
      },
      querySelectorAll() {
        return [];
      },
    },
    "arcade-hub-grid": {
      innerHTML: "",
      querySelectorAll(sel) {
        if (sel === "[data-mg-goto]") {
          return MINIGAMES_CATALOG.map((g) => ({
            dataset: { mgGoto: g.id },
            addEventListener(ev, fn) {
              if (ev === "click") gotoHandlers.set(g.id, fn);
            },
          }));
        }
        return [];
      },
    },
  };

  const prevDoc = globalThis.document;
  globalThis.document = {
    getElementById: (id) => elements[id] || null,
  };
  try {
    const mgr = createMiniGamesManager({
      onOpenModal() {},
      onCloseModal() {},
      onGoToRoom: (st) => {
        lastGoTo = st;
      },
      getIgnoreInterruptions: () => quietState,
      setIgnoreInterruptions: (val) => {
        quietState = Boolean(val);
      },
      getStationsCatalog: () => [
        {
          id: "mg_gf_vpc",
          minigameId: "vpc_firewall",
          col: 53,
          row: 20,
          roomCode: "B001",
          sceneId: "cloudstarter",
          sceneShort: "G/F",
          label: "⚡ VPC Firewall Rush",
        },
      ],
    });

    mgr.openArcadeHub();
    const summaryHtml = elements["arcade-hub-summary"].innerHTML;
    const gridHtml = elements["arcade-hub-grid"].innerHTML;

    assert.match(summaryHtml, /class="hunt-quiet-toggle"/);
    assert.match(summaryHtml, /class="hunt-quiet"\s+checked/);
    assert.match(summaryHtml, /Ignore interruptions/);
    assert.match(
      summaryHtml,
      /Pick a mini-game below to auto-run to its glowing 🕹️ Arcade Cabinet on campus!/
    );
    // Arcade Hub displays ONLY the 16 graded GCP Concept Mini-Games and notes hidden Campus Easter Eggs
    assert.match(summaryHtml, /Cleared:\s*0\s*\/\s*16/);
    assert.match(summaryHtml, /Hidden Campus Easter Eggs/);
    assert.doesNotMatch(summaryHtml, /Campus Breaks/);
    assert.doesNotMatch(summaryHtml, /data-mg-cat="campus"/);

    assert.doesNotMatch(gridHtml, /data-mg-play/);
    assert.doesNotMatch(gridHtml, /▶ Play Now/);
    assert.match(gridHtml, /class="btn btn-sm btn-primary"\s+data-mg-goto="vpc_firewall"/);
    assert.match(gridHtml, /🏃 Run to B001 \(G\/F\)/);
    // Non-GCP Campus Easter Egg mini-games must NOT appear in the Cloud Arcade Hub grid
    assert.doesNotMatch(gridHtml, /data-mg-goto="rooftop_hoops"/);
    assert.doesNotMatch(gridHtml, /data-mg-goto="swim_sprint"/);
    assert.doesNotMatch(gridHtml, /data-mg-goto="canteen_rush"/);
    assert.equal(MINIGAMES_CATALOG.filter((g) => g.category === "gcp").length, 16);
    assert.deepEqual(
      MINIGAMES_CATALOG.filter((g) => g.category === "campus").map((g) => g.id),
      ["rooftop_hoops", "swim_sprint", "canteen_rush"]
    );

    assert.equal(typeof quietHandler, "function");
    mockQuietCheckbox.checked = false;
    quietHandler();
    assert.equal(quietState, false);

    gotoHandlers.get("vpc_firewall")();
    assert.equal(lastGoTo?.minigameId, "vpc_firewall");
    assert.equal(lastGoTo?.roomCode, "B001");
    assert.equal(lastGoTo?.col, 53);
    assert.equal(lastGoTo?.row, 20);
  } finally {
    globalThis.document = prevDoc;
  }
});

test("GCP Concepts and Arcade Cabinets resolve campus targets and support findHuntRoute with Ignore interruptions", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const indexHtml = fs.readFileSync(path.join(__dirname, "../web-game/index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(__dirname, "../web-game/app.js"), "utf8");

  assert.doesNotMatch(indexHtml, /id="btn-concepts-hunt"/);
  assert.match(indexHtml, /id="dex-concepts-panel"[\s\S]*class="hunt-quiet"/);
  assert.match(appJs, /id="dex-concept-service-filter"/);
  assert.match(appJs, /function startAutoArcade\(/);
  assert.match(appJs, /function startAutoConcept\(/);
  assert.match(appJs, /data-concept-run=/);

  const isWalkableInScene = (sc, col, row) => {
    if (col < 0 || col >= sc.cols || row < 0 || row >= sc.rows) return false;
    const ch = sc.grid[row][col];
    if (["#", "=", "T", "W", "f", "s", "N", "P"].includes(ch)) return false;
    const solid = getSceneSolidTileKeys(sc, 48);
    return !(solid && solid.has(`${col},${row}`));
  };

  for (const c of ALL_GCP_CONCEPT_CATALOG) {
    const target = getConceptCampusTarget(c, SCENES);
    assert.ok(target && target.pickup, `Missing campus pickup for concept ${c.id}`);
    assert.ok(target.goLabel.length > 0, `Missing goLabel for concept ${c.id}`);
    const sc = SCENES[target.sceneId];
    const route = findHuntRoute(sc, sc.spawn, [target], [], (col, row) => isWalkableInScene(sc, col, row));
    assert.ok(route, `Expected walkable findHuntRoute to concept ${c.id} on ${target.sceneId}`);
  }

  // Verify Ignore interruptions bypasses an NPC blocking the only step on a route
  const sc = SCENES.cloudstarter;
  const firstConceptTarget = getConceptCampusTarget(ALL_GCP_CONCEPT_CATALOG[0], SCENES);
  const clearRoute = findHuntRoute(sc, sc.spawn, [firstConceptTarget], [], (col, row) =>
    isWalkableInScene(sc, col, row)
  );
  assert.ok(clearRoute && clearRoute.steps.length > 0);
  // Block all 4 adjacent tiles around the target with NPCs when ignoreInterruptions is false
  const surroundingNpcs = [
    { col: firstConceptTarget.col + 1, row: firstConceptTarget.row },
    { col: firstConceptTarget.col - 1, row: firstConceptTarget.row },
    { col: firstConceptTarget.col, row: firstConceptTarget.row + 1 },
    { col: firstConceptTarget.col, row: firstConceptTarget.row - 1 },
  ];
  const blockedRoute = findHuntRoute(
    sc,
    sc.spawn,
    [firstConceptTarget],
    surroundingNpcs,
    (col, row) => isWalkableInScene(sc, col, row)
  );
  assert.equal(blockedRoute, null);
  const ignoredRoute = findHuntRoute(sc, sc.spawn, [firstConceptTarget], [], (col, row) =>
    isWalkableInScene(sc, col, row)
  );
  assert.ok(ignoredRoute && ignoredRoute.steps.length > 0);
});

test("Campus Easter Egg games remain playable with Fun Only (No Mark) badge and never trigger onArcadeComplete", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const minigamesSrc = fs.readFileSync(path.join(__dirname, "../web-game/minigames.js"), "utf8");
  assert.match(minigamesSrc, /🥚 Campus Easter Egg · Fun Only \(No Mark\)/);
  assert.match(minigamesSrc, /if \(isGradedGcp && typeof onArcadeComplete === "function"\)/);

  const mgr = createMiniGamesManager({
    onOpenModal() {},
    onCloseModal() {},
  });
  mgr.syncServerProgress({
    vpc_firewall: { passed: true, best_score: 950, best_rank: "S", plays: 2 },
    rooftop_hoops: { passed: true, best_score: 999, best_rank: "S", plays: 1 },
  });
  const st = mgr.getStats();
  assert.equal(st.vpc_firewall?.bestScore, 950);
  assert.equal(st.vpc_firewall?.bestRank, "S");
  assert.equal(st.vpc_firewall?.passed, true);
  assert.equal(st.rooftop_hoops, undefined);
});
