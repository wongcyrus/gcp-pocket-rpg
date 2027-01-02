import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  UI_LANGUAGES,
  UI_LANGUAGE_LABELS,
  UI_LANG_STORAGE_KEY,
  ORAL_LANG_STORAGE_KEY,
  UI_LANG_EVENT,
  UI_STRINGS,
  normalizeUiLanguage,
  getUiLanguage,
  setUiLanguage,
  t,
  applyUiLanguage,
} from "../web-game/ui-i18n.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CANTONESE_ONLY_RE = /[嘅喺唔畀佢哋乜啲揀嚟]/u;

test("UI_LANGUAGES exports exact 3 supported locales", () => {
  assert.deepEqual(UI_LANGUAGES, ["en-US", "zh-HK", "zh-TW"]);
  assert.equal(UI_LANGUAGE_LABELS["en-US"], "EN");
  assert.equal(UI_LANGUAGE_LABELS["zh-HK"], "粵語");
  assert.equal(UI_LANGUAGE_LABELS["zh-TW"], "國語");
});

test("Every key in UI_STRINGS has non-empty en-US, zh-HK, and zh-TW translations", () => {
  const keys = Object.keys(UI_STRINGS);
  assert.ok(keys.length >= 60, `Expected comprehensive UI_STRINGS dictionary, got ${keys.length}`);
  for (const key of keys) {
    const entry = UI_STRINGS[key];
    for (const lang of UI_LANGUAGES) {
      assert.equal(
        typeof entry?.[lang],
        "string",
        `Missing ${lang} string for key "${key}"`
      );
      assert.ok(
        entry[lang].trim().length > 0,
        `Empty ${lang} string for key "${key}"`
      );
    }
  }
});

test("zh-TW translations contain zero Cantonese-only characters", () => {
  const offenders = [];
  for (const [key, entry] of Object.entries(UI_STRINGS)) {
    const tw = entry["zh-TW"] || "";
    if (CANTONESE_ONLY_RE.test(tw)) {
      offenders.push(`${key}: ${tw}`);
    }
  }
  assert.deepEqual(offenders, [], `Cantonese-only chars found in zh-TW:\n${offenders.join("\n")}`);
});

test("normalizeUiLanguage and t() interpolate variables cleanly", () => {
  assert.equal(normalizeUiLanguage("en"), "en-US");
  assert.equal(normalizeUiLanguage("zh-HK"), "zh-HK");
  assert.equal(normalizeUiLanguage("zh-TW"), "zh-TW");
  assert.equal(normalizeUiLanguage("unknown"), "en-US");

  assert.equal(t("dex.run_to", "en-US", { target: "G/F A004" }), "🏃 Run to G/F A004");
  assert.equal(t("dex.run_to", "zh-HK", { target: "G/F A004" }), "🏃 跑去 G/F A004");
  assert.equal(t("dex.run_to", "zh-TW", { target: "G/F A004" }), "🏃 前往 G/F A004");
  assert.equal(t("missing.key.example", "zh-HK"), "missing.key.example");
});

test("setUiLanguage persists both UI & oral keys and dispatches gcp-ui-lang-change", () => {
  const store = new Map();
  const storageRef = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  const events = [];
  const windowRef = {
    CustomEvent: class FakeCustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
    dispatchEvent: (ev) => events.push(ev),
  };

  assert.equal(getUiLanguage(storageRef), "en-US");
  const applied = setUiLanguage("zh-HK", { storageRef, windowRef, documentRef: null });
  assert.equal(applied, "zh-HK");
  assert.equal(store.get(UI_LANG_STORAGE_KEY), "zh-HK");
  assert.equal(store.get(ORAL_LANG_STORAGE_KEY), "zh-HK");
  assert.equal(getUiLanguage(storageRef), "zh-HK");
  assert.equal(events.length, 1);
  assert.equal(events[0].type, UI_LANG_EVENT);
  assert.deepEqual(events[0].detail, { lang: "zh-HK" });
});

test("applyUiLanguage updates text, placeholders, titles, and preserves child counter spans", () => {
  const textNode = { nodeType: 3, nodeValue: "📘 GCP Concepts (" };
  const counterSpan = { tagName: "SPAN", id: "dex-concepts-count", textContent: "12 / 101" };
  const tabBtn = {
    dataset: { i18n: "dex.tab_concepts" },
    children: [counterSpan],
    childNodes: [textNode, counterSpan],
    textContent: "📘 GCP Concepts (12 / 101)",
  };

  const simpleEl = {
    dataset: { i18n: "hud.clouddex" },
    children: [],
    childNodes: [],
    textContent: "CloudDex",
  };
  const inputEl = {
    dataset: { i18nPlaceholder: "dex.reset_placeholder" },
    placeholder: "Type RESET",
  };
  const titledEl = {
    dataset: { i18nTitle: "hud.clouddex_title" },
    title: "CloudDex & Marks",
  };
  const langSelect = { value: "en-US" };
  const docRef = {
    documentElement: { lang: "en" },
    getElementById: (id) => (id === "ui-lang-select" ? langSelect : null),
    querySelectorAll: (sel) => {
      if (sel === "[data-i18n]") return [tabBtn, simpleEl];
      if (sel === "[data-i18n-placeholder]") return [inputEl];
      if (sel === "[data-i18n-title]") return [titledEl];
      return [];
    },
  };

  applyUiLanguage(docRef, "zh-TW");
  assert.equal(docRef.documentElement.lang, "zh-TW");
  assert.equal(simpleEl.textContent, "雲端圖鑑");
  assert.equal(inputEl.placeholder, "輸入 RESET");
  assert.equal(titledEl.title, "雲端圖鑑與分數");
  assert.equal(langSelect.value, "zh-TW");
  // Child counter span must stay intact!
  assert.equal(counterSpan.textContent, "12 / 101");
  assert.match(textNode.nodeValue, /GCP 概念卡/);
});

test("index.html wires 3-language switcher, valid data-i18n keys, and 4-group uniform-30px Top HUD", () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "../web-game/index.html"), "utf8");
  const stylesCss = fs.readFileSync(path.join(__dirname, "../web-game/styles.css"), "utf8");

  // 3-language switcher in Top HUD
  assert.match(indexHtml, /id="ui-lang-switcher"/);
  for (const lang of UI_LANGUAGES) {
    assert.match(indexHtml, new RegExp(`data-ui-lang="${lang}"`));
  }

  // Every data-i18n* attribute in index.html must resolve to a real key in UI_STRINGS
  const attrRe = /data-i18n(?:-(?:placeholder|title|aria))?="([^"]+)"/g;
  const usedKeys = new Set();
  for (const match of indexHtml.matchAll(attrRe)) {
    usedKeys.add(match[1]);
  }
  assert.ok(usedKeys.size >= 40, `Expected at least 40 data-i18n hooks in index.html, got ${usedKeys.size}`);
  for (const key of usedKeys) {
    assert.ok(UI_STRINGS[key], `index.html references missing UI_STRINGS key "${key}"`);
  }

  // Redesigned 2-row Top HUD with 4 logical groups & uniform 30px height
  assert.match(indexHtml, /class="hud-row-top"/);
  assert.match(indexHtml, /class="hud-group hud-group-play"/);
  assert.match(indexHtml, /class="hud-group hud-group-campus"/);
  assert.match(indexHtml, /class="hud-group hud-group-controls"/);
  assert.match(indexHtml, /class="hud-group hud-group-account"/);

  assert.match(stylesCss, /\.hud-actions \.btn,[\s\S]*?height:\s*30px;/);
  assert.doesNotMatch(stylesCss, /\.campus-room-hud \.btn[^{]*\{\s*min-height:\s*44px;/);
});
