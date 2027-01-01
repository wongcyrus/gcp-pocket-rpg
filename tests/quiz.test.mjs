import test from "node:test";
import assert from "node:assert/strict";
import { GCP_KIOSK_QUIZZES, createKioskQuizRound } from "../web-game/gcp-world-data.js";

test("a kiosk opening shuffles once and keeps the answer with its option", () => {
  const quiz = Object.freeze({ options: Object.freeze(["one", "two", "three", "four"]), correctIdx: 1 });
  let calls = 0;
  const round = createKioskQuizRound(quiz, (order) => {
    calls++;
    return order.reverse();
  });
  assert.deepEqual(round.options, ["four", "three", "two", "one"]);
  assert.equal(round.correctIdx, 2);
  assert.equal(calls, 1);
});

test("reopening a kiosk preserves its reward identity without reordering a previous round", () => {
  for (const quiz of GCP_KIOSK_QUIZZES) {
    const first = createKioskQuizRound(quiz, (order) => order.reverse());
    const review = createKioskQuizRound(quiz, (order) => order);
    assert.equal(first.id, review.id);
    assert.deepEqual(first.options, [...quiz.options].reverse());
    assert.deepEqual(review.options, quiz.options);
    assert.equal(first.options[first.correctIdx], quiz.options[quiz.correctIdx]);
    assert.equal(review.correctIdx, quiz.correctIdx);
    assert.ok(first.hint?.trim(), `Missing retry hint for ${quiz.id}`);
    assert.notEqual(first.hint, quiz.explanation);
  }
});

test("grading tracks the original index even when two choices have identical text", () => {
  const quiz = { options: ["same", "other", "same"], correctIdx: 0 };
  const round = createKioskQuizRound(quiz, (order) => order.reverse());
  assert.equal(round.correctIdx, 2);
});
