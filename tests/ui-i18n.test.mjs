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
  normalizeVoiceLanguage,
  getUiLanguage,
  setUiLanguage,
  t,
  applyUiLanguage,
} from "../web-game/ui-i18n.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CANTONESE_ONLY_RE = /[嘅喺唔畀佢哋乜啲揀嚟]/u;
const TRADITIONAL_ONLY_RE =
  /[網設語體點進選離連雲資學習問題說話關閉開啟錄傳儲數據權認證計費監蹤負載術機檔檢欄標樣橫毀決沒況洩淨測減準滿濾瀏熱獨獲環現電盡確碼礎種稱穩竊競筆築篩簡簽範節類粵紀純級細組終結絕給統絲經維線緣編練縫縮織繼續綁絡義聯聲聽脅腳臨與舊萬葉蓋處虛號衝裝補裡製複視覺覽觀規觸訂訊訓託記許診詐評詢試該詳誌誤調請論諾講識譯護讀變讓財責貴貼賺賽軟軸較輕輪輸轉辯這遠週運過達遞適遲遷遺還邊郵鄰釋針銷錨錯鍵鎖鏈鏡鑑鑰長門閃問閒間閘閱隊階際隨險隱雜靜頁項順須預頭頸頻額顧顯風飆駐驗驟鬆麥麼龐]/u;
// Unambiguous Simplified-only characters (excluding chars identical in both scripts)
const STRICT_SIMPLIFIED_ONLY_RE =
  /[网设语体点进选离连云资学习问题说话关闭开启录传输储数据权认证计费监踪负载术机档检栏标样横毁决没况泄净测减满滤浏热独获环现电确码础种称稳窃竞笔筑筛简签节类粤纪纯级细组终结绝给统丝经维线缘编练缝缩织继续绑络义联声听胁脚临与旧万叶盖处虚号冲装补视觉览观规触订讯训托记许诊诈评询试该详志误调请论诺讲识译护读变让财责贵贴赚赛软轴较轻轮输转辩这远运过达递适迟迁遗还边邮邻释针销锚错键锁链镜鉴钥长门闪问闲间闸阅队阶际随险隐杂静页项顺须预头颈频额顾显风飙驻验骤松麦么庞]/u;

test("UI_LANGUAGES exports exact 3 supported locales (EN / 繁體 / 简体)", () => {
  assert.deepEqual(UI_LANGUAGES, ["en-US", "zh-HK", "zh-CN"]);
  assert.equal(UI_LANGUAGE_LABELS["en-US"], "EN");
  assert.equal(UI_LANGUAGE_LABELS["zh-HK"], "繁體");
  assert.equal(UI_LANGUAGE_LABELS["zh-CN"], "简体");
});

test("Every key in UI_STRINGS has non-empty en-US, zh-HK, and zh-CN translations", () => {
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

test("zh-CN translations are 100% Simplified Chinese with zero Traditional-only or Cantonese-only chars", () => {
  const offenders = [];
  for (const [key, entry] of Object.entries(UI_STRINGS)) {
    const cn = entry["zh-CN"] || "";
    if (CANTONESE_ONLY_RE.test(cn)) {
      offenders.push(`[cantonese] ${key}: ${cn}`);
    }
    if (TRADITIONAL_ONLY_RE.test(cn)) {
      const hit = cn.match(TRADITIONAL_ONLY_RE)?.[0];
      offenders.push(`[traditional:${hit}] ${key}: ${cn}`);
    }
  }
  assert.deepEqual(offenders, [], `Script-purity violations in zh-CN:\n${offenders.join("\n")}`);
});

test("zh-HK translations are 100% Traditional Chinese with zero Simplified-only chars", () => {
  const offenders = [];
  for (const [key, entry] of Object.entries(UI_STRINGS)) {
    const hk = entry["zh-HK"] || "";
    if (STRICT_SIMPLIFIED_ONLY_RE.test(hk)) {
      const hit = hk.match(STRICT_SIMPLIFIED_ONLY_RE)?.[0];
      offenders.push(`[simplified:${hit}] ${key}: ${hk}`);
    }
  }
  assert.deepEqual(offenders, [], `Simplified-only chars found in zh-HK:\n${offenders.join("\n")}`);
});

test("normalizeUiLanguage normalizes legacy zh-TW to zh-CN and t() interpolates cleanly", () => {
  assert.equal(normalizeUiLanguage("en"), "en-US");
  assert.equal(normalizeUiLanguage("zh-HK"), "zh-HK");
  assert.equal(normalizeUiLanguage("zh-CN"), "zh-CN");
  assert.equal(normalizeUiLanguage("zh-TW"), "zh-CN");
  assert.equal(normalizeUiLanguage("unknown"), "en-US");
  assert.equal(normalizeVoiceLanguage("zh-TW"), "zh-CN");
  assert.equal(normalizeVoiceLanguage("unknown"), "zh-HK");

  assert.equal(t("dex.run_to", "en-US", { target: "G/F A004" }), "🏃 Run to G/F A004");
  assert.equal(t("dex.run_to", "zh-HK", { target: "G/F A004" }), "🏃 跑去 G/F A004");
  assert.equal(t("dex.run_to", "zh-CN", { target: "G/F A004" }), "🏃 前往 G/F A004");
  assert.equal(t("missing.key.example", "zh-HK"), "missing.key.example");
});

test("setUiLanguage is strictly decoupled from gcp_rpg_oral_lang (Display Language != Voice Language)", () => {
  const store = new Map([[ORAL_LANG_STORAGE_KEY, "zh-HK"]]);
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

  // getUiLanguage must NOT fall back to gcp_rpg_oral_lang
  assert.equal(getUiLanguage(storageRef), "en-US");

  // Changing Display Language to zh-CN must NOT overwrite gcp_rpg_oral_lang ("zh-HK")
  const applied = setUiLanguage("zh-CN", { storageRef, windowRef, documentRef: null });
  assert.equal(applied, "zh-CN");
  assert.equal(store.get(UI_LANG_STORAGE_KEY), "zh-CN");
  assert.equal(store.get(ORAL_LANG_STORAGE_KEY), "zh-HK");
  assert.equal(getUiLanguage(storageRef), "zh-CN");
  assert.equal(events.length, 1);
  assert.equal(events[0].type, UI_LANG_EVENT);
  assert.deepEqual(events[0].detail, { lang: "zh-CN" });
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

  applyUiLanguage(docRef, "zh-CN");
  assert.equal(docRef.documentElement.lang, "zh-CN");
  assert.equal(simpleEl.textContent, "云端图鉴");
  assert.equal(inputEl.placeholder, "输入 RESET");
  assert.equal(titledEl.title, "云端图鉴与分数");
  assert.equal(langSelect.value, "zh-CN");
  // Child counter span must stay intact!
  assert.equal(counterSpan.textContent, "12 / 101");
  assert.match(textNode.nodeValue, /GCP 概念卡/);
});

test("index.html wires 3-language switcher, valid data-i18n keys, and 4-group uniform-30px Top HUD", () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, "../web-game/index.html"), "utf8");
  const stylesCss = fs.readFileSync(path.join(__dirname, "../web-game/styles.css"), "utf8");

  // 3-language switcher in Top HUD (EN / 繁體 / 简体)
  assert.match(indexHtml, /id="ui-lang-switcher"/);
  for (const lang of UI_LANGUAGES) {
    assert.match(indexHtml, new RegExp(`data-ui-lang="${lang}"`));
  }
  assert.match(indexHtml, /data-ui-lang="zh-HK"[^>]*>繁體</);
  assert.match(indexHtml, /data-ui-lang="zh-CN"[^>]*>简体</);
  assert.match(indexHtml, /data-i18n="oral\.voice_lang_label"/);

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
