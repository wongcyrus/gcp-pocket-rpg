import test from "node:test";
import assert from "node:assert/strict";
import { getArcadeGoal, MINIGAMES_CATALOG } from "../web-game/minigames.js";
import { createCacheRun, createPairBoard, fillCacheSlot } from "../web-game/minigames-gcp-puzzles.js";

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
