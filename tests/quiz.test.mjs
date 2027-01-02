import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { GCP_KIOSK_QUIZZES, getQuizForProp } from "../web-game/gcp-world-data.js";
import {
  ORAL_LANGUAGES,
  blockManualTextEntry,
  isMeaningfulVoiceTranscript,
} from "../web-game/oral-quiz.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const oralQuizJs = fs.readFileSync(path.join(__dirname, "../web-game/oral-quiz.js"), "utf8");
const adminJs = fs.readFileSync(path.join(__dirname, "../web-game/admin.js"), "utf8");

test("client JS kiosk stubs contain zero question prompts, options, or answer keys", () => {
  assert.equal(GCP_KIOSK_QUIZZES.length, 24);
  for (const stub of GCP_KIOSK_QUIZZES) {
    assert.ok(stub.id && stub.sceneId && stub.svc && stub.title);
    assert.equal(stub.question, undefined, `Client JS must not contain question text for ${stub.id}`);
    assert.equal(stub.options, undefined, `Client JS must not contain MC options for ${stub.id}`);
    assert.equal(stub.correctIdx, undefined, `Client JS must not contain correctIdx for ${stub.id}`);
    assert.equal(stub.explanation, undefined, `Client JS must not contain answer explanation for ${stub.id}`);
    assert.equal(stub.keywords, undefined, `Client JS must not contain rubric keywords for ${stub.id}`);
  }
});

test("getQuizForProp deterministically resolves kiosk locator stubs without exposing answers", () => {
  const first = getQuizForProp("cloudstarter", 12, 18);
  const second = getQuizForProp("cloudstarter", 12, 18);
  assert.equal(first.id, second.id);
  assert.equal(first.correctIdx, undefined);
  assert.equal(first.options, undefined);
});

test("voice-only transcript quality gate accepts English, Cantonese, and mixed speech and rejects noise", () => {
  assert.equal(isMeaningfulVoiceTranscript(""), false);
  assert.equal(isMeaningfulVoiceTranscript("yes"), false);
  assert.equal(isMeaningfulVoiceTranscript("aaaa"), false);
  assert.equal(
    isMeaningfulVoiceTranscript("Use Cloud Armor security policy at the load balancer edge"),
    true
  );
  assert.equal(
    isMeaningfulVoiceTranscript("我哋應該用 Cloud Armor 喺負載平衡器擋住 DDoS"),
    true
  );
  assert.equal(ORAL_LANGUAGES.length, 3);
});

test("blockManualTextEntry blocks typing, pasting, and dropping into the voice transcript box", () => {
  const handlers = new Map();
  const fakeEl = {
    addEventListener(type, fn) {
      handlers.set(type, fn);
    },
  };
  let blockedCount = 0;
  blockManualTextEntry(fakeEl, () => {
    blockedCount += 1;
  });

  for (const evtType of ["paste", "drop", "input", "beforeinput"]) {
    let prevented = false;
    handlers.get(evtType)({
      type: evtType,
      preventDefault() {
        prevented = true;
      },
      stopPropagation() {},
    });
    assert.equal(prevented, true, `${evtType} must be prevented`);
  }

  let keyPrevented = false;
  handlers.get("keydown")({
    type: "keydown",
    key: "a",
    preventDefault() {
      keyPrevented = true;
    },
    stopPropagation() {},
  });
  assert.equal(keyPrevented, true, "character keydown must be prevented");
  assert.ok(blockedCount >= 5);
});

test("oral-quiz.js enforces 100% server-authoritative grading with zero browser marking", () => {
  assert.doesNotMatch(oralQuizJs, /gradeOralExplanation/);
  assert.doesNotMatch(oralQuizJs, /gemma_assessment/);
  assert.match(
    oralQuizJs,
    /🔒 Server-Authoritative Grading \(Deterministic Fast-Pass \+ Scale-to-Zero Gemini CF\)/
  );
  assert.match(oralQuizJs, /☁️ Server Gemini Grader/);
  assert.match(oralQuizJs, /⚡ Server Rubric Fast-Pass/);
  assert.match(adminJs, /⚡ Server Rubric/);
  assert.match(adminJs, /☁️ Server Gemini CF/);
  assert.match(adminJs, /✨ Gemma 4 Local/);
});
