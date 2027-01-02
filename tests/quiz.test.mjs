import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { GCP_KIOSK_QUIZZES, getOralKioskTargets, getQuizForProp } from "../web-game/gcp-world-data.js";
import { SCENES } from "../web-game/scenes.js";
import { findHuntRoute } from "../web-game/campus-path.js";
import { getSceneSolidTileKeys } from "../web-game/room-furniture.js";
import {
  ORAL_LANGUAGES,
  blockManualTextEntry,
  createConceptSpeechController,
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

test("getOralKioskTargets locates physical oral kiosks with zero answers and 100% BFS reachability", () => {
  const targets = getOralKioskTargets(SCENES);
  assert.ok(targets.length >= 20, `Expected >=20 physical oral kiosk targets, got ${targets.length}`);
  for (const t of targets) {
    assert.ok(t.quizId && t.sceneId && t.svc && t.title && t.prop);
    assert.equal(t.question, undefined);
    assert.equal(t.options, undefined);
    assert.equal(t.correctIdx, undefined);
    assert.equal(t.keywords, undefined);
    const sc = SCENES[t.sceneId];
    assert.ok(sc, `Scene ${t.sceneId} must exist for ${t.quizId}`);
    const solid = getSceneSolidTileKeys(sc);
    const route = findHuntRoute(
      sc,
      sc.spawn,
      [t],
      [],
      (c, r) =>
        c >= 0 &&
        r >= 0 &&
        r < sc.grid.length &&
        c < sc.grid[0].length &&
        !"#W~".includes(sc.grid[r][c]) &&
        !solid.has(`${c},${r}`)
    );
    assert.ok(route && Array.isArray(route.steps), `Oral kiosk ${t.quizId} on ${t.sceneId} must be BFS-reachable`);
  }
});

test("CloudDex modal has scrollable mon/concepts/oral panels without nested max-height clipping", () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "../web-game/index.html"), "utf8");
  const stylesCss = fs.readFileSync(path.join(__dirname, "../web-game/styles.css"), "utf8");
  assert.match(indexHtml, /id="btn-dex-tab-oral"[^>]*data-dex-tab="oral"/);
  assert.match(indexHtml, /id="dex-oral-count"/);
  assert.match(indexHtml, /id="dex-oral-panel"[^>]*class="dex-concepts-panel hidden"/);
  assert.match(indexHtml, /id="btn-run-oral"/);
  assert.match(indexHtml, /id="dex-oral-filters"/);
  assert.match(indexHtml, /id="dex-oral-grid"/);
  assert.match(
    stylesCss,
    /#dex-mon-panel,\s*\.dex-concepts-panel\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/s
  );
  const conceptsGridMatch = stylesCss.match(/\.dex-concepts-grid\s*\{[^}]*\}/s);
  assert.ok(conceptsGridMatch, ".dex-concepts-grid rule must exist");
  assert.doesNotMatch(conceptsGridMatch[0], /max-height:/);
});

test("Voice-Only Speak-Once Concept modal & Admin Console Concepts Spoken are properly wired", async () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "../web-game/index.html"), "utf8");
  const adminHtml = fs.readFileSync(path.join(__dirname, "../web-game/admin.html"), "utf8");
  assert.match(indexHtml, /id="modal-concept-speak"/);
  assert.match(indexHtml, /id="concept-speak-transcript"[^>]*readonly/s);
  assert.match(indexHtml, /id="btn-concept-speak-mic"/);
  assert.match(indexHtml, /id="btn-concept-speak-submit"/);
  assert.match(adminHtml, /id="kpi-concepts-spoken"/);
  assert.match(adminJs, /kpi-concepts-spoken/);
  assert.match(adminJs, /Concepts Spoken/);
  assert.match(adminJs, /concepts_spoken_count/);

  const state = { spokenConcepts: {}, collectedItems: {}, bonusXp: 0 };
  let hudUpdated = 0;
  const ctrl = createConceptSpeechController({
    apiFetch: async (url) => {
      if (url === "/api/concepts/progress") {
        return {
          user_id: "u1",
          spoken_count: 1,
          total_concepts: 101,
          spoken_concepts: { "c-run-01": { passed: true, concept_mark: 1 } },
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
    playSfx: () => {},
    openModal: () => {},
    state,
    updateHud: () => {
      hudUpdated += 1;
    },
    documentRef: null,
    windowRef: {},
  });
  await ctrl.syncProgressFromServer();
  assert.equal(state.spokenConcepts["c-run-01"], true);
  assert.equal(state.collectedItems["c-run-01"], true);
  assert.ok(hudUpdated >= 1);
});
