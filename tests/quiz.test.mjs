import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_GCP_CONCEPT_CATALOG,
  GCP_KIOSK_QUIZZES,
  getOralKioskTargets,
  getQuizForProp,
} from "../web-game/gcp-world-data.js";
import { CONCEPT_SUMMARIES_I18N } from "../web-game/gcp-concept-i18n.js";
import { SCENES } from "../web-game/scenes.js";
import { findHuntRoute } from "../web-game/campus-path.js";
import { getSceneSolidTileKeys } from "../web-game/room-furniture.js";
import {
  ORAL_LANGUAGES,
  blockManualTextEntry,
  createConceptSpeechController,
  isMeaningfulVoiceTranscript,
} from "../web-game/oral-quiz.js";
import {
  ORAL_LANG_STORAGE_KEY,
  UI_LANG_EVENT,
  UI_LANG_STORAGE_KEY,
  setUiLanguage,
} from "../web-game/ui-i18n.js";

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
  assert.match(oralQuizJs, /🎤 Voice-Only Oral Defense · Pass ≥ 60\/100/);
  assert.match(oralQuizJs, /☁️ AI Oral Grader/);
  assert.match(oralQuizJs, /⚡ Instant Rubric Check/);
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
  assert.doesNotMatch(indexHtml, /id="btn-run-oral"/);
  assert.match(indexHtml, /id="gcp-quiz-concepts-wrap"[^>]*class="oral-concepts-wrap hidden"/);
  assert.match(indexHtml, /id="dex-oral-filters"/);
  assert.match(indexHtml, /id="dex-oral-grid"/);
  assert.match(
    stylesCss,
    /#dex-mon-panel,\s*\.dex-concepts-panel\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/s
  );
  const conceptsGridMatch = stylesCss.match(/\.dex-concepts-grid\s*\{[^}]*\}/s);
  assert.ok(conceptsGridMatch, ".dex-concepts-grid rule must exist");
  assert.doesNotMatch(conceptsGridMatch[0], /max-height:/);

  // 1. Oral / Concept modal badge rows wrap cleanly with zero overflow
  assert.match(stylesCss, /\.gcp-quiz-reward-row\s*\{[^}]*flex-wrap:\s*wrap;/s);
  assert.match(stylesCss, /\.oral-grader-pill\s*\{[^}]*max-width:\s*100%;[^}]*white-space:\s*normal;/s);

  // 2. Active unspoken concept cards must NOT be dimmed with low opacity
  const lockedCardMatch = stylesCss.match(/\.concept-card\.is-locked\s*\{[^}]*\}/s);
  assert.ok(lockedCardMatch, ".concept-card.is-locked rule must exist");
  assert.doesNotMatch(lockedCardMatch[0], /opacity:\s*0\./);

  // 3. Undiscovered Easter Eggs must NOT be spoiled with locked cards or data-lore-run buttons
  const appJs = fs.readFileSync(path.join(__dirname, "../web-game/app.js"), "utf8");
  assert.doesNotMatch(appJs, /data-lore-run=/);
  assert.doesNotMatch(appJs, /lore-egg-card is-locked/);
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

test("all 101 GCP Concept Flashcards have non-empty trilingual summaries with strict Traditional vs Simplified purity", () => {
  assert.equal(ALL_GCP_CONCEPT_CATALOG.length, 101);
  assert.equal(Object.keys(CONCEPT_SUMMARIES_I18N).length, 101);
  const cantoneseOnlyRe = /[嘅喺唔畀佢哋乜啲揀嚟]/u;
  const tradOnlyRe =
    /[網設語體點進選離連雲資學習問題說話關閉開啟錄傳儲數據權認證計費監蹤負載術機檔檢欄標樣橫毀決沒況洩淨測減準滿濾瀏熱獨獲環現電盡確碼礎種稱穩竊競筆築篩簡簽範節類粵紀純級細組終結絕給統絲經維線緣編練縫縮織繼續綁絡義聯聲聽脅腳臨與舊萬葉蓋處虛號衝裝補裡製複視覺覽觀規觸訂訊訓託記許診詐評詢試該詳誌誤調請論諾講識譯護讀變讓財責貴貼賺賽軟軸較輕輪輸轉辯這遠週運過達遞適遲遷遺還邊郵鄰釋針銷錨錯鍵鎖鏈鏡鑑鑰長門閃問閒間閘閱隊階際隨險隱雜靜頁項順須預頭頸頻額顧顯風飆駐驗驟鬆麥麼龐]/u;
  const simpOnlyRe =
    /[网设语体点进选离连云资学习问题说话关闭开启录传输储数据权认证计费监踪负载术机档检栏标样横毁决没况泄净测减满滤浏热独获环现电确码础种称稳窃竞笔筑筛简签节类粤纪纯级细组终结绝给统丝经维线缘编练缝缩织继续绑络义联声听胁脚临与旧万叶盖处虚号冲装补视觉览观规触订讯训托记许诊诈评询试该详志误调请论诺讲识译护读变让财责贵贴赚赛软轴较轻轮输转辩这远运过达递适迟迁遗还边邮邻释针销锚错键锁链镜鉴钥长门闪问闲间闸阅队阶际随险隐杂静页项顺须预头颈频额顾显风飙驻验骤松麦么庞]/u;
  const cjkRe = /[\u3400-\u4dbf\u4e00-\u9fff]/;

  for (const concept of ALL_GCP_CONCEPT_CATALOG) {
    assert.ok(concept.summaries, `Concept ${concept.id} must have summaries`);
    assert.ok(
      typeof concept.summaries["en-US"] === "string" && concept.summaries["en-US"].trim().length > 10,
      `Concept ${concept.id} must have non-empty en-US summary`
    );
    assert.ok(
      typeof concept.summaries["zh-HK"] === "string" &&
        concept.summaries["zh-HK"].trim().length > 10 &&
        cjkRe.test(concept.summaries["zh-HK"]),
      `Concept ${concept.id} must have non-empty CJK zh-HK summary`
    );
    assert.doesNotMatch(
      concept.summaries["zh-HK"],
      simpOnlyRe,
      `Concept ${concept.id} zh-HK must not contain Simplified-only characters`
    );
    assert.ok(
      typeof concept.summaries["zh-CN"] === "string" &&
        concept.summaries["zh-CN"].trim().length > 10 &&
        cjkRe.test(concept.summaries["zh-CN"]),
      `Concept ${concept.id} must have non-empty CJK zh-CN summary`
    );
    assert.doesNotMatch(
      concept.summaries["zh-CN"],
      cantoneseOnlyRe,
      `Concept ${concept.id} zh-CN must not contain Cantonese-only characters`
    );
    assert.doesNotMatch(
      concept.summaries["zh-CN"],
      tradOnlyRe,
      `Concept ${concept.id} zh-CN must not contain Traditional-only characters`
    );
    assert.doesNotMatch(
      concept.summaries["zh-CN"],
      /點對點|点对点/,
      `Concept ${concept.id} zh-CN must not mistranslate PITR`
    );
  }
});

test("createConceptSpeechController decouples Display Language (UI) from Voice Input Language (Mic)", async () => {
  const sampleConcept = ALL_GCP_CONCEPT_CATALOG.find((c) => c.id === "cloudstarter-item-2");
  assert.ok(sampleConcept);

  const elements = new Map();
  const makeEl = (id, extras = {}) => {
    const listeners = new Map();
    const classes = new Set();
    const el = {
      id,
      textContent: "",
      value: "",
      src: "",
      disabled: false,
      dataset: {},
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
        contains: (c) => classes.has(c),
      },
      setAttribute() {},
      addEventListener(type, fn) {
        listeners.set(type, fn);
      },
      click() {
        listeners.get("click")?.();
      },
      ...extras,
    };
    elements.set(id, el);
    return el;
  };

  const summaryEl = makeEl("concept-speak-summary");
  makeEl("concept-speak-icon");
  makeEl("concept-speak-domain");
  makeEl("concept-speak-title");
  makeEl("concept-speak-reward-badge");
  makeEl("concept-speak-status-pill");
  makeEl("concept-speak-feedback");
  makeEl("concept-speak-voice-status");
  makeEl("concept-speak-transcript");
  makeEl("btn-concept-speak-mic");
  makeEl("btn-concept-speak-clear");
  const submitBtn = makeEl("btn-concept-speak-submit");

  const langPills = ORAL_LANGUAGES.map((l) =>
    makeEl(`pill-${l.id}`, { dataset: { conceptLang: l.id } })
  );
  const langBar = makeEl("concept-speak-lang-bar", {
    querySelectorAll: (sel) => (sel === "[data-concept-lang]" ? langPills : []),
  });
  let innerHtmlSet = "";
  Object.defineProperty(langBar, "innerHTML", {
    get: () => innerHtmlSet,
    set: (v) => {
      innerHtmlSet = v;
    },
  });

  const fakeDoc = {
    getElementById: (id) => elements.get(id) || null,
    querySelectorAll: (sel) => (sel === "[data-concept-lang]" ? langPills : []),
  };

  const store = new Map([
    [UI_LANG_STORAGE_KEY, "en-US"],
    [ORAL_LANG_STORAGE_KEY, "zh-HK"],
  ]);
  const storageRef = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  const winListeners = new Map();
  let lastPayload = null;
  let fakeRecInstance = null;
  class FakeSpeechRecognition {
    constructor() {
      fakeRecInstance = this;
    }
    start() {}
    stop() {
      this.onend?.();
    }
  }
  const fakeWindow = {
    SpeechRecognition: FakeSpeechRecognition,
    localStorage: storageRef,
    CustomEvent: class FakeCustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatchEvent(ev) {
      for (const fn of winListeners.get(ev.type) || []) fn(ev);
    },
  };

  const ctrl = createConceptSpeechController({
    apiFetch: async (url, opts) => {
      if (url === "/api/concepts/speak") {
        lastPayload = JSON.parse(opts.body);
        return {
          passed: true,
          score: 95,
          first_clear: true,
          xp_awarded: 5,
          grader_mode: "read-aloud-rubric",
          feedback: "ok",
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    },
    playSfx: () => {},
    openModal: () => {},
    state: { spokenConcepts: {}, collectedItems: {}, bonusXp: 0 },
    updateHud: () => {},
    documentRef: fakeDoc,
    windowRef: fakeWindow,
  });

  ctrl.openConceptModal(sampleConcept);
  // Display Language is en-US, Voice Language is zh-HK: displayed text must follow Display Language!
  assert.equal(summaryEl.textContent, sampleConcept.summaries["en-US"]);

  // Clicking a Voice Input Language pill (zh-CN) must NOT change displayed text or gcp_rpg_ui_lang!
  langPills.find((p) => p.dataset.conceptLang === "zh-CN").click();
  assert.equal(store.get(ORAL_LANG_STORAGE_KEY), "zh-CN");
  assert.equal(store.get(UI_LANG_STORAGE_KEY), "en-US");
  assert.equal(summaryEl.textContent, sampleConcept.summaries["en-US"]);

  // Switching Display Language via Top HUD setUiLanguage("zh-HK") updates displayed text,
  // and must NOT overwrite gcp_rpg_oral_lang ("zh-CN")!
  setUiLanguage("zh-HK", { storageRef, windowRef: fakeWindow, documentRef: null });
  assert.equal(store.get(UI_LANG_STORAGE_KEY), "zh-HK");
  assert.equal(store.get(ORAL_LANG_STORAGE_KEY), "zh-CN");
  assert.equal(summaryEl.textContent, sampleConcept.summaries["zh-HK"]);

  // Switch Display Language to zh-CN
  setUiLanguage("zh-CN", { storageRef, windowRef: fakeWindow, documentRef: null });
  assert.equal(summaryEl.textContent, sampleConcept.summaries["zh-CN"]);

  // Simulate speaking in Voice Input Language (zh-CN) and submitting
  elements.get("btn-concept-speak-mic").click();
  assert.equal(fakeRecInstance.lang, "zh-CN");
  fakeRecInstance.onresult({
    results: [[{ transcript: sampleConcept.summaries["zh-CN"] }]],
  });
  elements.get("btn-concept-speak-mic").click();
  submitBtn.click();
  await new Promise((r) => setTimeout(r, 10));

  assert.ok(lastPayload, "POST /api/concepts/speak should have been called");
  assert.equal(lastPayload.language, "zh-CN");
  assert.equal(lastPayload.concept_text, sampleConcept.summaries["zh-CN"]);
});
