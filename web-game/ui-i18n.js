// ===========================================================================
// Trilingual Game UI Localization (`web-game/ui-i18n.js`)
//   - Zero-DOM-dependency ES module (safe for Node tests & browser runtime).
//   - Languages:
//       * "en-US" : English
//       * "zh-HK" : Spoken Hong Kong Cantonese (粵語/香港繁體 + English GCP terms)
//       * "zh-TW" : Standard Traditional Chinese (國語/繁體中文, zero Cantonese-only chars)
// ===========================================================================

export const UI_LANGUAGES = Object.freeze(["en-US", "zh-HK", "zh-TW"]);

export const UI_LANGUAGE_LABELS = Object.freeze({
  "en-US": "EN",
  "zh-HK": "粵語",
  "zh-TW": "國語",
});

export const UI_LANG_STORAGE_KEY = "gcp_rpg_ui_lang";
export const ORAL_LANG_STORAGE_KEY = "gcp_rpg_oral_lang";
export const UI_LANG_EVENT = "gcp-ui-lang-change";

export const UI_STRINGS = Object.freeze({
  // ── Top HUD & Navigation ──────────────────────────────────────────────────
  "hud.game": {
    "en-US": "GAME",
    "zh-HK": "遊戲",
    "zh-TW": "遊戲",
  },
  "hud.caught": {
    "en-US": "CAUGHT",
    "zh-HK": "已收服",
    "zh-TW": "已收服",
  },
  "hud.badges": {
    "en-US": "BADGES",
    "zh-HK": "徽章",
    "zh-TW": "徽章",
  },
  "hud.tokens": {
    "en-US": "TOKENS",
    "zh-HK": "代幣",
    "zh-TW": "代幣",
  },
  "hud.xp": {
    "en-US": "XP",
    "zh-HK": "經驗值",
    "zh-TW": "經驗值",
  },
  "hud.trainer": {
    "en-US": "TRAINER",
    "zh-HK": "訓練員",
    "zh-TW": "訓練家",
  },
  "hud.not_signed_in": {
    "en-US": "Not signed in",
    "zh-HK": "未登入",
    "zh-TW": "尚未登入",
  },
  "hud.story": {
    "en-US": "📖 Story",
    "zh-HK": "📖 故事",
    "zh-TW": "📖 故事",
  },
  "hud.story_title": {
    "en-US": "Operation DriftLock Story",
    "zh-HK": "DriftLock 行動背景故事",
    "zh-TW": "DriftLock 行動背景故事",
  },
  "hud.walk": {
    "en-US": "👟 Walk",
    "zh-HK": "👟 行路",
    "zh-TW": "👟 步行",
  },
  "hud.run": {
    "en-US": "⚡ Run",
    "zh-HK": "⚡ 跑步",
    "zh-TW": "⚡ 奔跑",
  },
  "hud.run_title_on": {
    "en-US": "Running Shoes: Auto-Run ON (press R / click to turn off, hold Shift to walk)",
    "zh-HK": "跑鞋：自動跑步已開（按 R 或撳掣熄咗佢，按住 Shift 行路）",
    "zh-TW": "跑鞋：自動奔跑已開啟（按 R 或點擊關閉，按住 Shift 步行）",
  },
  "hud.run_title_off": {
    "en-US": "Running Shoes: Walk mode (hold Shift to run, or press R / click for Auto-Run)",
    "zh-HK": "跑鞋：行路模式（按住 Shift 跑，或者按 R / 撳掣開自動跑步）",
    "zh-TW": "跑鞋：步行模式（按住 Shift 奔跑，或按 R / 點擊開啟自動奔跑）",
  },
  "hud.audio_all": {
    "en-US": "🔊 All",
    "zh-HK": "🔊 全開",
    "zh-TW": "🔊 全開",
  },
  "hud.audio_sfx": {
    "en-US": "🔔 SFX",
    "zh-HK": "🔔 音效",
    "zh-TW": "🔔 音效",
  },
  "hud.audio_mute": {
    "en-US": "🔇 Mute",
    "zh-HK": "🔇 靜音",
    "zh-TW": "🔇 靜音",
  },
  "hud.audio_title_all": {
    "en-US": "Audio: Music + SFX (click for SFX Only)",
    "zh-HK": "音效：背景音樂 + 音效（撳一下轉淨係開音效）",
    "zh-TW": "音訊：背景音樂 + 音效（點擊切換為僅音效）",
  },
  "hud.audio_title_sfx": {
    "en-US": "Audio: SFX Only, no BGM (click to Mute)",
    "zh-HK": "音效：淨係開音效、冇背景音樂（撳一下靜音）",
    "zh-TW": "音訊：僅音效、無背景音樂（點擊切換為靜音）",
  },
  "hud.audio_title_mute": {
    "en-US": "Audio: Muted (click for Music + SFX)",
    "zh-HK": "音效：已靜音（撳一下開返音樂同音效）",
    "zh-TW": "音訊：已靜音（點擊開啟音樂與音效）",
  },
  "hud.connect_gcp": {
    "en-US": "Connect GCP",
    "zh-HK": "連接 GCP",
    "zh-TW": "連結 GCP",
  },
  "hud.arcade": {
    "en-US": "🕹️ Arcade",
    "zh-HK": "🕹️ 機舖",
    "zh-TW": "🕹️ 街機",
  },
  "hud.arcade_title": {
    "en-US": "HKDI & IVE (Lee Wai Lee) Cloud Arcade — 19 Playable Mini-Games",
    "zh-HK": "HKDI 及 IVE（李惠利）雲端機舖 — 19 款小遊戲任玩",
    "zh-TW": "HKDI 及 IVE（李惠利）雲端街機 — 19 款可玩小遊戲",
  },
  "hud.clouddex": {
    "en-US": "CloudDex",
    "zh-HK": "雲端圖鑑",
    "zh-TW": "雲端圖鑑",
  },
  "hud.clouddex_title": {
    "en-US": "CloudDex & Marks",
    "zh-HK": "雲端圖鑑及分數",
    "zh-TW": "雲端圖鑑與分數",
  },
  "hud.campus_waiting": {
    "en-US": "Waiting for campus",
    "zh-HK": "等緊連去校園",
    "zh-TW": "等待連線校園",
  },
  "hud.solo_mode": {
    "en-US": "Solo mode",
    "zh-HK": "單人模式",
    "zh-TW": "單人模式",
  },
  "hud.solo_closed": {
    "en-US": "Solo mode · Campus closed",
    "zh-HK": "單人模式・校園關閉",
    "zh-TW": "單人模式・校園已關閉",
  },
  "hud.join_campus": {
    "en-US": "Join campus",
    "zh-HK": "加入校園",
    "zh-TW": "加入校園",
  },
  "hud.campus_mode_title": {
    "en-US": "Switch between Solo Mode and Shared Campus",
    "zh-HK": "切換單人模式同多人共享校園",
    "zh-TW": "切換單人模式與多人共享校園",
  },
  "hud.private_chat": {
    "en-US": "Private chat",
    "zh-HK": "私訊",
    "zh-TW": "私人聊天",
  },
  "hud.admin": {
    "en-US": "🛠 Admin",
    "zh-HK": "🛠 管理員",
    "zh-TW": "🛠 管理員",
  },
  "hud.sign_out": {
    "en-US": "Sign Out",
    "zh-HK": "登出",
    "zh-TW": "登出",
  },
  "hud.lang_title": {
    "en-US": "Switch Game & Voice Language (English / Cantonese / Mandarin)",
    "zh-HK": "切換遊戲介面及語音語言（English / 粵語 / 國語）",
    "zh-TW": "切換遊戲介面與語音語言（English / 粵語 / 國語）",
  },
  "hud.lang_aria": {
    "en-US": "Interface Language",
    "zh-HK": "介面語言",
    "zh-TW": "介面語言",
  },
  "hud.nearby_radar": {
    "en-US": "📡 NEARBY RADAR",
    "zh-HK": "📡 附近雷達",
    "zh-TW": "📡 附近雷達",
  },
  "hud.campus_map": {
    "en-US": "CAMPUS MAP",
    "zh-HK": "校園平面圖",
    "zh-TW": "校園平面圖",
  },
  "hud.campus_lift": {
    "en-US": "🛗 Campus Lift",
    "zh-HK": "🛗 校園升降機",
    "zh-TW": "🛗 校園電梯",
  },
  "hud.campus_tour_3d": {
    "en-US": "🔭 3D Real Lab Tour",
    "zh-HK": "🔭 3D 實景參觀",
    "zh-TW": "🔭 3D 實景導覽",
  },
  "hud.mission_objective": {
    "en-US": "MISSION OBJECTIVE",
    "zh-HK": "任務目標",
    "zh-TW": "任務目標",
  },
  "hud.controls_hint": {
    "en-US": "Desktop Chrome only • WASD / Arrows: Move • Shift / R: Run • Click Map: Walk / Interact • M: CloudDex • Esc: Close",
    "zh-HK": "只支援桌面版 Chrome • WASD / 方向鍵：移動 • Shift / R：跑 • 撳地圖：行路 / 互動 • M：雲端圖鑑 • Esc：關閉",
    "zh-TW": "僅支援桌面版 Chrome • WASD / 方向鍵：移動 • Shift / R：奔跑 • 點擊地圖：行走 / 互動 • M：雲端圖鑑 • Esc：關閉",
  },

  // ── CloudDex & Marks (#modal-dex) ─────────────────────────────────────────
  "dex.title": {
    "en-US": "CloudDex & Marks",
    "zh-HK": "雲端圖鑑及分數",
    "zh-TW": "雲端圖鑑與分數",
  },
  "dex.subtitle": {
    "en-US": "Track all CloudMon across GCP regions, inspect grader reports, or jump into an encounter.",
    "zh-HK": "睇晒各個 GCP 區域嘅 CloudMon 進度、查閱評分報告，或者直接開始挑戰。",
    "zh-TW": "追蹤各個 GCP 區域的 CloudMon 進度、檢視評分報告，或直接進入遭遇戰。",
  },
  "dex.exam_banner": {
    "en-US": "📝 EXAM MODE — Direct task launch enabled (overworld exploration skipped).",
    "zh-HK": "📝 考試模式 — 已開啟直接啟動任務（略過地圖探索）。",
    "zh-TW": "📝 考試模式 — 已啟用直接啟動任務（略過地圖探索）。",
  },
  "dex.tab_mon": {
    "en-US": "🐾 CloudMon Dex",
    "zh-HK": "🐾 CloudMon 圖鑑",
    "zh-TW": "🐾 CloudMon 圖鑑",
  },
  "dex.tab_concepts": {
    "en-US": "📘 GCP Concepts",
    "zh-HK": "📘 GCP 概念卡",
    "zh-TW": "📘 GCP 概念卡",
  },
  "dex.tab_oral": {
    "en-US": "🎤 Oral Defense",
    "zh-HK": "🎤 口頭答辯",
    "zh-TW": "🎤 口頭答辯",
  },
  "dex.run_selected_mon": {
    "en-US": "Run to selected monster",
    "zh-HK": "自動跑去揀中嘅怪獸",
    "zh-TW": "自動前往所選怪獸",
  },
  "dex.run_selected_concept": {
    "en-US": "Run to selected concept",
    "zh-HK": "自動跑去揀中嘅概念卡",
    "zh-TW": "自動前往所選概念卡",
  },
  "dex.run_selected_oral": {
    "en-US": "🏃 Run to selected oral kiosk",
    "zh-HK": "🏃 自動跑去揀中嘅口試機",
    "zh-TW": "🏃 自動前往所選口試站",
  },
  "dex.ignore_interruptions": {
    "en-US": "Ignore interruptions",
    "zh-HK": "忽略途中干擾",
    "zh-TW": "忽略途中干擾",
  },
  "dex.ignore_interruptions_title": {
    "en-US": "Walk through NPCs and mute private chat alerts. Other players never block movement.",
    "zh-HK": "穿過 NPC 同靜音私訊提示。其他玩家唔會擋住你行路。",
    "zh-TW": "穿過 NPC 並靜音私人聊天通知。其他玩家不會阻擋移動。",
  },
  "dex.caught_label": {
    "en-US": "Caught:",
    "zh-HK": "已收服：",
    "zh-TW": "已收服：",
  },
  "dex.lab_marks_label": {
    "en-US": "Lab marks:",
    "zh-HK": "實驗分數：",
    "zh-TW": "實驗分數：",
  },
  "dex.champion_cert": {
    "en-US": "🏆 Champion Certificate",
    "zh-HK": "🏆 冠軍證書",
    "zh-TW": "🏆 冠軍證書",
  },
  "dex.filter_all_realms": {
    "en-US": "All Realms",
    "zh-HK": "全部區域",
    "zh-TW": "全部區域",
  },
  "dex.filter_all_services": {
    "en-US": "All GCP Services",
    "zh-HK": "全部 GCP 服務",
    "zh-TW": "全部 GCP 服務",
  },
  "dex.filter_all_status": {
    "en-US": "All Status",
    "zh-HK": "全部狀態",
    "zh-TW": "全部狀態",
  },
  "dex.filter_caught_only": {
    "en-US": "Caught Only",
    "zh-HK": "只睇已收服",
    "zh-TW": "僅顯示已收服",
  },
  "dex.filter_uncaught_only": {
    "en-US": "Uncaught Only",
    "zh-HK": "只睇未收服",
    "zh-TW": "僅顯示未收服",
  },
  "dex.filter_search_placeholder": {
    "en-US": "Search quest, CloudMon, ID...",
    "zh-HK": "搜尋任務、CloudMon、編號...",
    "zh-TW": "搜尋任務、CloudMon、編號...",
  },
  "dex.lore_header": {
    "en-US": "🥚 Campus Lore Easter Eggs ({found} / {total})",
    "zh-HK": "🥚 校園彩蛋故事（{found} / {total}）",
    "zh-TW": "🥚 校園彩蛋故事（{found} / {total}）",
  },
  "dex.lore_sub": {
    "en-US": "HKDI & IVE (LWL) Architecture & Folklore",
    "zh-HK": "HKDI 及 IVE（李惠利）建築與校園趣聞",
    "zh-TW": "HKDI 及 IVE（李惠利）建築與校園逸事",
  },
  "dex.lore_locked_title": {
    "en-US": "🔒 Hidden Campus Lore",
    "zh-HK": "🔒 隱藏校園彩蛋",
    "zh-TW": "🔒 隱藏校園彩蛋",
  },
  "dex.lore_locked_body": {
    "en-US": "Look for a golden ★ scroll on {floor}!",
    "zh-HK": "去 {floor} 搵金色 ★ 卷軸解鎖！",
    "zh-TW": "前往 {floor} 尋找金色 ★ 卷軸以解鎖！",
  },
  "dex.concepts_all": {
    "en-US": "All ({count})",
    "zh-HK": "全部（{count}）",
    "zh-TW": "全部（{count}）",
  },
  "dex.concepts_spoken": {
    "en-US": "Spoken & Marked ({count})",
    "zh-HK": "已朗讀得分（{count}）",
    "zh-TW": "已朗讀得分（{count}）",
  },
  "dex.concepts_spoken_badge": {
    "en-US": "✓ Spoken & Marked · +1 Real Mark",
    "zh-HK": "✓ 已朗讀得分・+1 實分",
    "zh-TW": "✓ 已朗讀得分・+1 實分",
  },
  "dex.concepts_locked_body": {
    "en-US": "Run to {floor} and speak this GCP concept aloud once to earn +1 Real Mark & +5 XP!",
    "zh-HK": "跑去 {floor} 讀出呢張 GCP 概念卡一次，即賺 +1 實分同 +5 XP！",
    "zh-TW": "前往 {floor} 朗讀此 GCP 概念卡一次，即可獲得 +1 實分與 +5 XP！",
  },
  "dex.oral_all": {
    "en-US": "All ({count})",
    "zh-HK": "全部（{count}）",
    "zh-TW": "全部（{count}）",
  },
  "dex.oral_passed": {
    "en-US": "✓ Passed ({count})",
    "zh-HK": "✓ 已通過（{count}）",
    "zh-TW": "✓ 已通過（{count}）",
  },
  "dex.oral_remaining": {
    "en-US": "Remaining ({count})",
    "zh-HK": "未完成（{count}）",
    "zh-TW": "尚未完成（{count}）",
  },
  "dex.oral_passed_pill": {
    "en-US": "✓ Passed",
    "zh-HK": "✓ 已通過",
    "zh-TW": "✓ 已通過",
  },
  "dex.oral_defense_pill": {
    "en-US": "🎤 Voice Defense · +{xp} XP",
    "zh-HK": "🎤 語音答辯・+{xp} XP",
    "zh-TW": "🎤 語音答辯・+{xp} XP",
  },
  "dex.run_to": {
    "en-US": "🏃 Run to {target}",
    "zh-HK": "🏃 跑去 {target}",
    "zh-TW": "🏃 前往 {target}",
  },
  "dex.explore": {
    "en-US": "Explore {target}",
    "zh-HK": "探索 {target}",
    "zh-TW": "探索 {target}",
  },
  "dex.danger_zone_title": {
    "en-US": "Danger Zone — Reset Progress",
    "zh-HK": "危險區域 — 重設進度",
    "zh-TW": "危險區域 — 重設進度",
  },
  "dex.danger_zone_desc": {
    "en-US": "Type RESET to clear all caught CloudMon marks for this game.",
    "zh-HK": "輸入 RESET 清除呢個遊戲所有已收服嘅 CloudMon 分數。",
    "zh-TW": "輸入 RESET 以清除此遊戲所有已收服的 CloudMon 分數。",
  },
  "dex.reset_placeholder": {
    "en-US": "Type RESET",
    "zh-HK": "輸入 RESET",
    "zh-TW": "輸入 RESET",
  },
  "dex.reset_btn": {
    "en-US": "Reset Marks",
    "zh-HK": "重設分數",
    "zh-TW": "重設分數",
  },

  // ── Oral Defense Kiosk (#modal-gcp-quiz) ──────────────────────────────────
  "oral.kicker": {
    "en-US": "GCP ARCHITECTURE ORAL DEFENSE KIOSK",
    "zh-HK": "GCP 架構口頭答辯機",
    "zh-TW": "GCP 架構口頭答辯站",
  },
  "oral.title": {
    "en-US": "GCP Oral Architecture Defense",
    "zh-HK": "GCP 架構口頭答辯",
    "zh-TW": "GCP 架構口頭答辯",
  },
  "oral.reward_badge": {
    "en-US": "+25 Bonus XP · +2 Deploy Tokens",
    "zh-HK": "+25 額外 XP・+2 部署代幣",
    "zh-TW": "+25 額外 XP・+2 部署代幣",
  },
  "oral.solved_pill": {
    "en-US": "✓ Solved",
    "zh-HK": "✓ 已通過",
    "zh-TW": "✓ 已通過",
  },
  "oral.grader_pill": {
    "en-US": "🔒 Server-Authoritative Grading (Deterministic Fast-Pass + Scale-to-Zero Gemini CF)",
    "zh-HK": "🔒 伺服器即時評分（規則快速批改 + Scale-to-Zero Gemini CF）",
    "zh-TW": "🔒 伺服器權威評分（規則快速批改 + Scale-to-Zero Gemini CF）",
  },
  "oral.breakdown_head": {
    "en-US": "Server Grading Breakdown (Revealed After Submission · Pass ≥ 60 / 100):",
    "zh-HK": "伺服器評分細項（提交後顯示・及格 ≥ 60 / 100）：",
    "zh-TW": "伺服器評分細項（提交後顯示・及格 ≥ 60 / 100）：",
  },
  "oral.mic_start": {
    "en-US": "🎤 Click to Speak Explanation Aloud",
    "zh-HK": "🎤 撳呢度開咪講出你嘅架構解釋",
    "zh-TW": "🎤 點擊開始語音說明架構",
  },
  "oral.mic_stop": {
    "en-US": "🔴 Stop Speaking (Listening...)",
    "zh-HK": "🔴 停止錄音（聽緊你講...）",
    "zh-TW": "🔴 停止錄音（正在聆聽...）",
  },
  "oral.voice_status_idle": {
    "en-US": "🔒 Voice-Only Mode (No typing or copy-paste). Choose 粵語 / English / 普通話 and click 🎤 to speak!",
    "zh-HK": "🔒 純語音模式（唔准打字或複製貼上）。揀 粵語 / English / 普通話，再撳 🎤 開始講！",
    "zh-TW": "🔒 純語音模式（禁止打字或複製貼上）。請選擇 粵語 / English / 國語，再點擊 🎤 開始說明！",
  },
  "oral.transcript_label": {
    "en-US": "🎙️ Live Spoken Transcript (Strictly Read-Only — Populated Only by Microphone SpeechRecognition)",
    "zh-HK": "🎙️ 即時語音逐字稿（唯讀 — 只限經咪高峰語音辨識輸入）",
    "zh-TW": "🎙️ 即時語音逐字稿（唯讀 — 僅由麥克風語音辨識填入）",
  },
  "oral.transcript_placeholder": {
    "en-US": "Click '🎤 Click to Speak Explanation Aloud' above and explain the GCP architecture in your own words (Typing & Copy-Paste are disabled)...",
    "zh-HK": "撳上面嘅「🎤 撳呢度開咪講出你嘅架構解釋」，用自己嘅說話解釋 GCP 架構（已停用打字同複製貼上）...",
    "zh-TW": "請點擊上方「🎤 點擊開始語音說明架構」，用自己的話說明 GCP 架構（已停用打字與複製貼上）...",
  },
  "oral.submit_btn": {
    "en-US": "✨ Submit Spoken Explanation",
    "zh-HK": "✨ 提交語音解釋",
    "zh-TW": "✨ 提交語音說明",
  },
  "oral.clear_btn": {
    "en-US": "Clear Speech",
    "zh-HK": "清除語音",
    "zh-TW": "清除語音",
  },

  // ── Speak-Once Flashcard (#modal-concept-speak) ───────────────────────────
  "concept.kicker": {
    "en-US": "GCP CONCEPT · 📘 SPEAK-ONCE FLASHCARD",
    "zh-HK": "GCP 概念・📘 朗讀一次得分卡",
    "zh-TW": "GCP 概念・📘 朗讀一次得分卡",
  },
  "concept.title": {
    "en-US": "GCP Concept Flashcard",
    "zh-HK": "GCP 概念閃卡",
    "zh-TW": "GCP 概念閃卡",
  },
  "concept.reward_badge": {
    "en-US": "+1 Real Mark · +5 Bonus XP (Speak Aloud Once)",
    "zh-HK": "+1 實分・+5 額外 XP（大聲讀一次）",
    "zh-TW": "+1 實分・+5 額外 XP（大聲朗讀一次）",
  },
  "concept.reward_badge_done": {
    "en-US": "✓ Spoken & Marked · +1 Real Mark · +5 Bonus XP",
    "zh-HK": "✓ 已朗讀得分・+1 實分・+5 額外 XP",
    "zh-TW": "✓ 已朗讀得分・+1 實分・+5 額外 XP",
  },
  "concept.status_pill": {
    "en-US": "✓ Spoken & Marked",
    "zh-HK": "✓ 已朗讀得分",
    "zh-TW": "✓ 已朗讀得分",
  },
  "concept.grader_pill": {
    "en-US": "🔒 Voice-Only · Read Aloud Fast-Pass ($0) + Gemini Decision 2",
    "zh-HK": "🔒 純語音・朗讀快速通過 ($0) + Gemini Decision 2",
    "zh-TW": "🔒 純語音・朗讀快速通過 ($0) + Gemini Decision 2",
  },
  "concept.mic_start": {
    "en-US": "🎤 Read / Speak Aloud Once to Earn Mark",
    "zh-HK": "🎤 撳呢度大聲讀一次賺分",
    "zh-TW": "🎤 點擊大聲朗讀一次賺取分數",
  },
  "concept.mic_stop": {
    "en-US": "🔴 Stop Speaking (Listening...)",
    "zh-HK": "🔴 停止錄音（聽緊你讀...）",
    "zh-TW": "🔴 停止錄音（正在聆聽...）",
  },
  "concept.voice_status_idle": {
    "en-US": "🔒 Voice-Only Mode (No typing or paste). Read this GCP concept aloud or explain it in 粵語 / English / 普通話!",
    "zh-HK": "🔒 純語音模式（唔准打字或貼上）。用 粵語 / English / 普通話 讀出或者解釋呢個 GCP 概念！",
    "zh-TW": "🔒 純語音模式（禁止打字或貼上）。請用 粵語 / English / 國語 朗讀或說明這個 GCP 概念！",
  },
  "concept.voice_status_done": {
    "en-US": "✓ Already Spoken & Marked! You can still practice reading it aloud anytime.",
    "zh-HK": "✓ 你已經讀過同拎咗分！隨時可以再練習多幾次。",
    "zh-TW": "✓ 您已完成朗讀並取得分數！隨時可以再次練習。",
  },
  "concept.transcript_placeholder": {
    "en-US": "Click '🎤 Read / Speak Aloud Once to Earn Mark' above and read or explain this GCP concept (Typing & Copy-Paste are disabled)...",
    "zh-HK": "撳上面嘅「🎤 撳呢度大聲讀一次賺分」，讀出或者解釋呢個 GCP 概念（已停用打字同複製貼上）...",
    "zh-TW": "請點擊上方「🎤 點擊大聲朗讀一次賺取分數」，朗讀或說明此 GCP 概念（已停用打字與複製貼上）...",
  },
  "concept.submit_btn": {
    "en-US": "✨ Submit Spoken Concept (+1 Real Mark)",
    "zh-HK": "✨ 提交語音概念（+1 實分）",
    "zh-TW": "✨ 提交語音概念（+1 實分）",
  },
  "concept.clear_btn": {
    "en-US": "Clear Speech",
    "zh-HK": "清除語音",
    "zh-TW": "清除語音",
  },
  "concept.already_spoken_fb": {
    "en-US": "✓ You have already spoken and earned the real mark for this GCP concept!",
    "zh-HK": "✓ 你已經朗讀過並獲得呢個 GCP 概念嘅實分！",
    "zh-TW": "✓ 您已完成朗讀並獲得此 GCP 概念的實分！",
  },

  // ── Cloud Arcade Hub (#modal-arcade) ──────────────────────────────────────
  "arcade.title": {
    "en-US": "🕹️ HKDI & IVE (Lee Wai Lee) Cloud Arcade",
    "zh-HK": "🕹️ HKDI 及 IVE（李惠利）雲端機舖",
    "zh-TW": "🕹️ HKDI 及 IVE（李惠利）雲端街機",
  },
  "arcade.subtitle": {
    "en-US": "19 Playable GCP & Campus Mini-Games",
    "zh-HK": "19 款 GCP 同校園小遊戲任玩",
    "zh-TW": "19 款可玩 GCP 與校園小遊戲",
  },
  "arcade.subtitle_with_count": {
    "en-US": "{count} Playable GCP & Campus Mini-Games · Earn Bonus XP & Deploy Tokens!",
    "zh-HK": "{count} 款 GCP 同校園小遊戲・賺取額外 XP 同部署代幣！",
    "zh-TW": "{count} 款 GCP 與校園小遊戲・賺取額外 XP 與部署代幣！",
  },
  "arcade.back_btn": {
    "en-US": "← All Games",
    "zh-HK": "← 全部遊戲",
    "zh-TW": "← 所有遊戲",
  },
  "arcade.cleared": {
    "en-US": "🏆 Cleared: {cleared} / {total}",
    "zh-HK": "🏆 已通關：{cleared} / {total}",
    "zh-TW": "🏆 已通關：{cleared} / {total}",
  },
  "arcade.score": {
    "en-US": "⭐ Arcade Score: {score}",
    "zh-HK": "⭐ 機舖總分：{score}",
    "zh-TW": "⭐ 街機總分：{score}",
  },
  "arcade.tip": {
    "en-US": "Pick a mini-game below to auto-run to its glowing 🕹️ Arcade Cabinet on campus!",
    "zh-HK": "喺下面揀一款小遊戲，自動跑去校園入面發光嘅 🕹️ 遊戲機台！",
    "zh-TW": "在下方選擇一款小遊戲，自動前往校園中發光的 🕹️ 街機機台！",
  },
  "arcade.cat_all": {
    "en-US": "All ({count})",
    "zh-HK": "全部（{count}）",
    "zh-TW": "全部（{count}）",
  },
  "arcade.cat_gcp": {
    "en-US": "☁️ GCP Drills ({count})",
    "zh-HK": "☁️ GCP 實戰練習（{count}）",
    "zh-TW": "☁️ GCP 實戰演練（{count}）",
  },
  "arcade.cat_campus": {
    "en-US": "🏫 Campus Breaks ({count})",
    "zh-HK": "🏫 校園輕鬆玩（{count}）",
    "zh-TW": "🏫 校園休閒（{count}）",
  },
  "arcade.rank_new": {
    "en-US": "NEW",
    "zh-HK": "新遊戲",
    "zh-TW": "新遊戲",
  },
  "arcade.rank_label": {
    "en-US": "Rank {rank} · {score}",
    "zh-HK": "{rank} 級・{score}",
    "zh-TW": "{rank} 級・{score}",
  },

  // ── Battle Arena (#modal-battle) ──────────────────────────────────────────
  "battle.step1": {
    "en-US": "1. Prepare Lab",
    "zh-HK": "1. 準備實驗",
    "zh-TW": "1. 準備實驗",
  },
  "battle.step2": {
    "en-US": "2. Solve in GCP",
    "zh-HK": "2. 喺 GCP 完成",
    "zh-TW": "2. 在 GCP 完成",
  },
  "battle.step3": {
    "en-US": "3. Verify & Catch",
    "zh-HK": "3. 驗證並收服",
    "zh-TW": "3. 驗證並收服",
  },
  "battle.step4": {
    "en-US": "4. Cleanup",
    "zh-HK": "4. 自動清理",
    "zh-TW": "4. 自動清理",
  },
  "battle.tab_challenge": {
    "en-US": "Challenge Brief",
    "zh-HK": "挑戰簡介",
    "zh-TW": "挑戰簡介",
  },
  "battle.tab_guide": {
    "en-US": "Detailed Guide",
    "zh-HK": "詳細步驟指南",
    "zh-TW": "詳細步驟指南",
  },
  "battle.tab_tutor": {
    "en-US": "✨ AI Tutor (Free)",
    "zh-HK": "✨ AI 導師（免費）",
    "zh-TW": "✨ AI 導師（免費）",
  },
  "battle.tab_log": {
    "en-US": "📋 Log & Flow",
    "zh-HK": "📋 紀錄與流程",
    "zh-TW": "📋 紀錄與流程",
  },
  "battle.btn_prepare": {
    "en-US": "1. Prepare GCP Lab",
    "zh-HK": "1. 準備 GCP 實驗環境",
    "zh-TW": "1. 準備 GCP 實驗環境",
  },
  "battle.btn_verify": {
    "en-US": "Verify lab · Surge Bolt",
    "zh-HK": "驗證實驗・擲部署代幣",
    "zh-TW": "驗證實驗・投擲部署代幣",
  },
  "battle.btn_give_up": {
    "en-US": "Give Up & Clean Up",
    "zh-HK": "放棄並清理環境",
    "zh-TW": "放棄並清理環境",
  },
  "battle.btn_view_marks": {
    "en-US": "View lab marks",
    "zh-HK": "睇實驗分數",
    "zh-TW": "檢視實驗分數",
  },
  "battle.btn_switch_buddy": {
    "en-US": "Switch ▾",
    "zh-HK": "換拍檔 ▾",
    "zh-TW": "切換夥伴 ▾",
  },
  "battle.status_idle": {
    "en-US": "Prepare the lab, then follow the Challenge Brief in Google Cloud Console.",
    "zh-HK": "先準備實驗環境，然後跟住挑戰簡介喺 Google Cloud Console 操作。",
    "zh-TW": "請先準備實驗環境，接著依照挑戰簡介在 Google Cloud Console 操作。",
  },
  "battle.report_hint": {
    "en-US": "Runs the live GCP grader against your project.",
    "zh-HK": "會即時對你嘅 GCP 專案執行評分驗證。",
    "zh-TW": "將即時對您的 GCP 專案執行評分驗證。",
  },
  "battle.loading_brief": {
    "en-US": "Loading mission brief...",
    "zh-HK": "載入緊任務簡介...",
    "zh-TW": "正在載入任務簡介...",
  },

  // ── Sign-In (#modal-signin) ───────────────────────────────────────────────
  "signin.title": {
    "en-US": "Trainer sign-in",
    "zh-HK": "訓練員登入",
    "zh-TW": "訓練家登入",
  },
  "signin.subtitle": {
    "en-US": "Only Google Chrome on desktop is supported.",
    "zh-HK": "只支援桌面版 Google Chrome 瀏覽器。",
    "zh-TW": "僅支援桌面版 Google Chrome 瀏覽器。",
  },
  "signin.closed_note": {
    "en-US": "Use the trainer login from your instructor. You'll use your Google account separately in Cloud Console.",
    "zh-HK": "請用導師派畀你嘅訓練員帳號登入。Google Cloud Console 會分開用你嘅 Google 帳號。",
    "zh-TW": "請使用講師提供的訓練家帳號登入。Google Cloud Console 將另行使用您的 Google 帳號。",
  },
  "signin.tab_signin": {
    "en-US": "Sign In",
    "zh-HK": "登入",
    "zh-TW": "登入",
  },
  "signin.tab_signup": {
    "en-US": "Create Account",
    "zh-HK": "建立帳號",
    "zh-TW": "建立帳號",
  },
  "signin.email_label": {
    "en-US": "Trainer Email *",
    "zh-HK": "訓練員電郵 *",
    "zh-TW": "訓練家電子郵件 *",
  },
  "signin.password_label": {
    "en-US": "Password *",
    "zh-HK": "密碼 *",
    "zh-TW": "密碼 *",
  },
  "signin.password_placeholder": {
    "en-US": "Enter your password",
    "zh-HK": "輸入你嘅密碼",
    "zh-TW": "請輸入密碼",
  },
  "signin.confirm_label": {
    "en-US": "Confirm Password *",
    "zh-HK": "確認密碼 *",
    "zh-TW": "確認密碼 *",
  },
  "signin.confirm_placeholder": {
    "en-US": "Re-enter your password",
    "zh-HK": "再輸入一次密碼",
    "zh-TW": "請再次輸入密碼",
  },
  "signin.submit_btn": {
    "en-US": "Sign In",
    "zh-HK": "登入",
    "zh-TW": "登入",
  },

  // ── Connect GCP (#modal-connect) ──────────────────────────────────────────
  "connect.title": {
    "en-US": "Connect GCP Project",
    "zh-HK": "連接 GCP 專案",
    "zh-TW": "連結 GCP 專案",
  },
  "connect.subtitle": {
    "en-US": "Use a disposable lab project. Never use a shared or production project.",
    "zh-HK": "請用一次性實驗專案，千祈唔好用共用或正式環境專案。",
    "zh-TW": "請使用可拋棄的實驗專案，切勿使用共用或正式環境專案。",
  },
  "connect.status_idle": {
    "en-US": "Start here: copy your setup script, then open Cloud Shell.",
    "zh-HK": "喺度開始：複製你嘅設定腳本，然後打開 Cloud Shell。",
    "zh-TW": "從這裡開始：複製您的設定腳本，然後開啟 Cloud Shell。",
  },
  "connect.setup_summary": {
    "en-US": "Set up your lab in Cloud Shell",
    "zh-HK": "喺 Cloud Shell 設定你嘅實驗環境",
    "zh-TW": "在 Cloud Shell 設定您的實驗環境",
  },
  "connect.copy_script": {
    "en-US": "Copy setup script",
    "zh-HK": "複製設定腳本",
    "zh-TW": "複製設定腳本",
  },
  "connect.open_cloudshell": {
    "en-US": "Open Cloud Shell ↗",
    "zh-HK": "打開 Cloud Shell ↗",
    "zh-TW": "開啟 Cloud Shell ↗",
  },
  "connect.view_script": {
    "en-US": "View script and grader account",
    "zh-HK": "睇腳本內容同評分帳號",
    "zh-TW": "檢視腳本與評分帳號",
  },
  "connect.verify_btn": {
    "en-US": "Verify & connect",
    "zh-HK": "驗證並連接",
    "zh-TW": "驗證並連結",
  },
  "connect.find_lab_btn": {
    "en-US": "Find a lab",
    "zh-HK": "搵個實驗任務",
    "zh-TW": "尋找實驗任務",
  },

  // ── Trainer Creator (#trainer-dialog) & Campus Gate ───────────────────────
  "trainer.title": {
    "en-US": "Create your trainer",
    "zh-HK": "建立你嘅訓練員",
    "zh-TW": "建立您的訓練家",
  },
  "trainer.intro": {
    "en-US": "Design your look before you lock it in. You can change your name anytime.",
    "zh-HK": "鎖定造型之前可以慢慢設計，改名隨時都得。",
    "zh-TW": "鎖定造型前可自由設計外觀，之後隨時都能修改名稱。",
  },
  "trainer.stylist_legend": {
    "en-US": "Trainer stylist",
    "zh-HK": "訓練員造型師",
    "zh-TW": "訓練家造型師",
  },
  "trainer.chat_label": {
    "en-US": "Chat with your stylist",
    "zh-HK": "同造型師傾計設計造型",
    "zh-TW": "與造型師對話設計外觀",
  },
  "trainer.chat_placeholder": {
    "en-US": "Describe a trainer or your next change",
    "zh-HK": "形容你想整嘅造型或者想改啲咩",
    "zh-TW": "描述想要的訓練家造型或修改方向",
  },
  "trainer.send_btn": {
    "en-US": "Send",
    "zh-HK": "傳送",
    "zh-TW": "送出",
  },
  "trainer.local_status": {
    "en-US": "Chat stays on this device.",
    "zh-HK": "對話紀錄只會留喺呢部裝置。",
    "zh-TW": "對話內容僅保留於此裝置。",
  },
  "trainer.adjust_legend": {
    "en-US": "Adjust by hand",
    "zh-HK": "手動微調造型",
    "zh-TW": "手動調整外觀",
  },
  "trainer.name_legend": {
    "en-US": "Trainer name",
    "zh-HK": "訓練員名稱",
    "zh-TW": "訓練家名稱",
  },
  "trainer.name_placeholder": {
    "en-US": "Pick a style-matched name below or click Regenerate",
    "zh-HK": "喺下面揀個襯你造型嘅名，或者撳重新產生",
    "zh-TW": "在下方選擇配對風格的名稱，或點擊重新產生",
  },
  "trainer.regen_btn": {
    "en-US": "🎲 Regenerate",
    "zh-HK": "🎲 重新產生",
    "zh-TW": "🎲 重新產生",
  },
  "trainer.save_name_btn": {
    "en-US": "Save name",
    "zh-HK": "儲存名稱",
    "zh-TW": "儲存名稱",
  },
  "trainer.cancel_btn": {
    "en-US": "Cancel",
    "zh-HK": "取消",
    "zh-TW": "取消",
  },
  "trainer.review_btn": {
    "en-US": "Review trainer",
    "zh-HK": "預覽訓練員",
    "zh-TW": "檢視訓練家",
  },
  "campus_gate.title": {
    "en-US": "Shared campus",
    "zh-HK": "共享校園",
    "zh-TW": "共享校園",
  },
  "campus_gate.connecting": {
    "en-US": "Connecting to campus…",
    "zh-HK": "連接緊校園…",
    "zh-TW": "正在連線至校園…",
  },
  "campus_gate.create_trainer": {
    "en-US": "Create trainer",
    "zh-HK": "建立訓練員",
    "zh-TW": "建立訓練家",
  },
  "campus_gate.play_solo": {
    "en-US": "Play solo",
    "zh-HK": "單人遊玩",
    "zh-TW": "單人遊玩",
  },
  "campus_gate.use_this_tab": {
    "en-US": "Use this tab",
    "zh-HK": "用呢個分頁",
    "zh-TW": "使用此分頁",
  },
});

export function normalizeUiLanguage(lang) {
  const raw = String(lang || "").trim();
  if (UI_LANGUAGES.includes(raw)) return raw;
  const lower = raw.toLowerCase();
  if (lower === "en" || lower.startsWith("en-")) return "en-US";
  if (lower === "hk" || lower === "zh-hk" || lower === "yue" || lower === "cantonese") return "zh-HK";
  if (lower === "tw" || lower === "zh-tw" || lower === "zh-hant" || lower === "mandarin") return "zh-TW";
  return "en-US";
}

function getDefaultStorage() {
  try {
    return typeof globalThis !== "undefined" ? globalThis.localStorage || null : null;
  } catch {
    return null;
  }
}

export function getUiLanguage(storageRef = getDefaultStorage()) {
  try {
    const saved = storageRef?.getItem?.(UI_LANG_STORAGE_KEY);
    if (saved && UI_LANGUAGES.includes(saved)) return saved;
    const oralSaved = storageRef?.getItem?.(ORAL_LANG_STORAGE_KEY);
    if (oralSaved && UI_LANGUAGES.includes(oralSaved)) return oralSaved;
  } catch {
    // ignore storage access failures
  }
  return "en-US";
}

export function t(key, lang = null, vars = null) {
  const resolved = lang ? normalizeUiLanguage(lang) : getUiLanguage();
  const entry = UI_STRINGS[key];
  let text = entry ? entry[resolved] || entry["en-US"] || key : key;
  if (vars && typeof vars === "object") {
    text = text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
    );
  }
  return text;
}

function setElementTextPreservingChildren(el, text) {
  if (!el) return;
  const childElements = el.children;
  if (!childElements || childElements.length === 0) {
    el.textContent = text;
    return;
  }
  const nodes = el.childNodes ? Array.from(el.childNodes) : [];
  // Prefer updating an existing non-whitespace text node without touching child elements
  const firstChildTag = String(childElements[0]?.tagName || "").toUpperCase();
  const preferLast = firstChildTag === "INPUT" || firstChildTag === "IMG";
  const textNodes = nodes.filter((n) => n && n.nodeType === 3 && String(n.nodeValue || "").trim().length > 0);
  if (textNodes.length > 0) {
    const targetNode = preferLast ? textNodes[textNodes.length - 1] : textNodes[0];
    targetNode.nodeValue = preferLast ? ` ${text}` : `${text} `;
    return;
  }
  el.textContent = text;
}

export function applyUiLanguage(documentRef = globalThis.document, lang = null) {
  const resolved = lang ? normalizeUiLanguage(lang) : getUiLanguage();
  if (!documentRef || typeof documentRef.querySelectorAll !== "function") {
    return resolved;
  }

  if (documentRef.documentElement) {
    documentRef.documentElement.lang = resolved;
  }

  const textEls = documentRef.querySelectorAll("[data-i18n]");
  for (const el of textEls) {
    const key = el.dataset?.i18n || el.getAttribute?.("data-i18n");
    if (!key) continue;
    setElementTextPreservingChildren(el, t(key, resolved));
  }

  const phEls = documentRef.querySelectorAll("[data-i18n-placeholder]");
  for (const el of phEls) {
    const key = el.dataset?.i18nPlaceholder || el.getAttribute?.("data-i18n-placeholder");
    if (!key) continue;
    el.placeholder = t(key, resolved);
  }

  const titleEls = documentRef.querySelectorAll("[data-i18n-title]");
  for (const el of titleEls) {
    const key = el.dataset?.i18nTitle || el.getAttribute?.("data-i18n-title");
    if (!key) continue;
    el.title = t(key, resolved);
  }

  const ariaEls = documentRef.querySelectorAll("[data-i18n-aria]");
  for (const el of ariaEls) {
    const key = el.dataset?.i18nAria || el.getAttribute?.("data-i18n-aria");
    if (!key) continue;
    el.setAttribute?.("aria-label", t(key, resolved));
  }

  const langSelect = documentRef.getElementById?.("ui-lang-select");
  if (langSelect && "value" in langSelect) {
    langSelect.value = resolved;
  }

  const langPills = documentRef.querySelectorAll("[data-ui-lang]");
  for (const btn of langPills) {
    const btnLang = btn.dataset?.uiLang || btn.getAttribute?.("data-ui-lang");
    const active = btnLang === resolved;
    btn.classList?.toggle?.("active", active);
    btn.setAttribute?.("aria-pressed", active ? "true" : "false");
  }

  return resolved;
}

export function setUiLanguage(
  lang,
  {
    storageRef = getDefaultStorage(),
    windowRef = typeof globalThis !== "undefined" ? globalThis : null,
    documentRef = typeof globalThis !== "undefined" ? globalThis.document : null,
    syncOral = true,
    dispatch = true,
  } = {}
) {
  const resolved = normalizeUiLanguage(lang);
  try {
    storageRef?.setItem?.(UI_LANG_STORAGE_KEY, resolved);
    if (syncOral) {
      storageRef?.setItem?.(ORAL_LANG_STORAGE_KEY, resolved);
    }
  } catch {
    // ignore storage quota/security errors
  }

  if (documentRef) {
    applyUiLanguage(documentRef, resolved);
  }

  if (dispatch && windowRef && typeof windowRef.dispatchEvent === "function") {
    try {
      const EventCtor = windowRef.CustomEvent || globalThis.CustomEvent;
      if (typeof EventCtor === "function") {
        windowRef.dispatchEvent(new EventCtor(UI_LANG_EVENT, { detail: { lang: resolved } }));
      }
    } catch {
      // ignore non-DOM environments
    }
  }

  return resolved;
}
