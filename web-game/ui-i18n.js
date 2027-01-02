// ===========================================================================
// Trilingual Game UI Localization (`web-game/ui-i18n.js`)
//   - Zero-DOM-dependency ES module (safe for Node tests & browser runtime).
//   - Languages:
//       * "en-US" : English
//       * "zh-HK" : Traditional Chinese (Hong Kong Cantonese / 香港繁體 + English GCP terms)
//       * "zh-CN" : Simplified Chinese (Mainland Mandarin / 简体中文, zero Traditional-only or Cantonese-only chars)
// ===========================================================================

export const UI_LANGUAGES = Object.freeze(["en-US", "zh-HK", "zh-CN"]);

export const UI_LANGUAGE_LABELS = Object.freeze({
  "en-US": "EN",
  "zh-HK": "繁體",
  "zh-CN": "简体",
});

export const UI_LANG_STORAGE_KEY = "gcp_rpg_ui_lang";
export const ORAL_LANG_STORAGE_KEY = "gcp_rpg_oral_lang";
export const UI_LANG_EVENT = "gcp-ui-lang-change";

export const UI_STRINGS = Object.freeze({
  // ── Top HUD & Navigation ──────────────────────────────────────────────────
  "hud.game": {
    "en-US": "GAME",
    "zh-HK": "遊戲",
    "zh-CN": "游戏",
  },
  "hud.caught": {
    "en-US": "CAUGHT",
    "zh-HK": "已收服",
    "zh-CN": "已收服",
  },
  "hud.badges": {
    "en-US": "BADGES",
    "zh-HK": "徽章",
    "zh-CN": "徽章",
  },
  "hud.tokens": {
    "en-US": "TOKENS",
    "zh-HK": "代幣",
    "zh-CN": "代币",
  },
  "hud.xp": {
    "en-US": "XP",
    "zh-HK": "經驗值",
    "zh-CN": "经验值",
  },
  "hud.trainer": {
    "en-US": "TRAINER",
    "zh-HK": "訓練員",
    "zh-CN": "训练师",
  },
  "hud.not_signed_in": {
    "en-US": "Not signed in",
    "zh-HK": "未登入",
    "zh-CN": "尚未登录",
  },
  "hud.story": {
    "en-US": "📖 Story",
    "zh-HK": "📖 故事",
    "zh-CN": "📖 故事",
  },
  "hud.story_title": {
    "en-US": "Operation DriftLock Story",
    "zh-HK": "DriftLock 行動背景故事",
    "zh-CN": "DriftLock 行动背景故事",
  },
  "hud.walk": {
    "en-US": "👟 Walk",
    "zh-HK": "👟 行路",
    "zh-CN": "👟 步行",
  },
  "hud.run": {
    "en-US": "⚡ Run",
    "zh-HK": "⚡ 跑步",
    "zh-CN": "⚡ 奔跑",
  },
  "hud.run_title_on": {
    "en-US": "Running Shoes: Auto-Run ON (press R / click to turn off, hold Shift to walk)",
    "zh-HK": "跑鞋：自動跑步已開（按 R 或撳掣熄咗佢，按住 Shift 行路）",
    "zh-CN": "跑鞋：自动奔跑已打开（按 R 或点击关闭，按住 Shift 步行）",
  },
  "hud.run_title_off": {
    "en-US": "Running Shoes: Walk mode (hold Shift to run, or press R / click for Auto-Run)",
    "zh-HK": "跑鞋：行路模式（按住 Shift 跑，或者按 R / 撳掣開自動跑步）",
    "zh-CN": "跑鞋：步行模式（按住 Shift 奔跑，或按 R / 点击打开自动奔跑）",
  },
  "hud.audio_all": {
    "en-US": "🔊 All",
    "zh-HK": "🔊 全開",
    "zh-CN": "🔊 全开",
  },
  "hud.audio_sfx": {
    "en-US": "🔔 SFX",
    "zh-HK": "🔔 音效",
    "zh-CN": "🔔 音效",
  },
  "hud.audio_mute": {
    "en-US": "🔇 Mute",
    "zh-HK": "🔇 靜音",
    "zh-CN": "🔇 静音",
  },
  "hud.audio_title_all": {
    "en-US": "Audio: Music + SFX (click for SFX Only)",
    "zh-HK": "音效：背景音樂 + 音效（撳一下轉淨係開音效）",
    "zh-CN": "音频：背景音乐 + 音效（点击切换为仅音效）",
  },
  "hud.audio_title_sfx": {
    "en-US": "Audio: SFX Only, no BGM (click to Mute)",
    "zh-HK": "音效：淨係開音效、冇背景音樂（撳一下靜音）",
    "zh-CN": "音频：仅音效、无背景音乐（点击切换为静音）",
  },
  "hud.audio_title_mute": {
    "en-US": "Audio: Muted (click for Music + SFX)",
    "zh-HK": "音效：已靜音（撳一下開返音樂同音效）",
    "zh-CN": "音频：已静音（点击打开音乐与音效）",
  },
  "hud.connect_gcp": {
    "en-US": "Connect GCP",
    "zh-HK": "連接 GCP",
    "zh-CN": "连接 GCP",
  },
  "hud.arcade": {
    "en-US": "🕹️ Arcade",
    "zh-HK": "🕹️ 街機",
    "zh-CN": "🕹️ 街机",
  },
  "hud.arcade_title": {
    "en-US": "HKDI & IVE (Lee Wai Lee) Cloud Arcade — 16 Graded GCP Concept Mini-Games",
    "zh-HK": "HKDI 及 IVE（李惠利）雲端街機 — 16 款計分 GCP 概念小遊戲",
    "zh-CN": "HKDI 及 IVE（李惠利）云端街机 — 16 款计分 GCP 概念小游戏",
  },
  "hud.clouddex": {
    "en-US": "CloudDex",
    "zh-HK": "雲端圖鑑",
    "zh-CN": "云端图鉴",
  },
  "hud.clouddex_title": {
    "en-US": "CloudDex & Marks",
    "zh-HK": "雲端圖鑑及分數",
    "zh-CN": "云端图鉴与分数",
  },
  "hud.campus_waiting": {
    "en-US": "Waiting for campus",
    "zh-HK": "等緊連去校園",
    "zh-CN": "等待连线校园",
  },
  "hud.solo_mode": {
    "en-US": "Solo mode",
    "zh-HK": "個人模式",
    "zh-CN": "单人模式",
  },
  "hud.solo_closed": {
    "en-US": "Solo mode · Campus closed",
    "zh-HK": "個人模式・校園關閉",
    "zh-CN": "单人模式・校园已关闭",
  },
  "hud.join_campus": {
    "en-US": "Join campus",
    "zh-HK": "加入校園",
    "zh-CN": "加入校园",
  },
  "hud.campus_mode_title": {
    "en-US": "Switch between Solo Mode and Shared Campus",
    "zh-HK": "切換個人模式同多人共享校園",
    "zh-CN": "切换单人模式与多人共享校园",
  },
  "hud.private_chat": {
    "en-US": "Private chat",
    "zh-HK": "私訊",
    "zh-CN": "私聊",
  },
  "hud.admin": {
    "en-US": "🛠 Admin",
    "zh-HK": "🛠 管理員",
    "zh-CN": "🛠 管理员",
  },
  "hud.sign_out": {
    "en-US": "Sign Out",
    "zh-HK": "登出",
    "zh-CN": "退出登录",
  },
  "hud.lang_title": {
    "en-US": "Switch Display Language (English / Traditional / Simplified)",
    "zh-HK": "切換顯示語言（English / 繁體 / 簡體）",
    "zh-CN": "切换显示语言（English / 繁体 / 简体）",
  },
  "hud.lang_aria": {
    "en-US": "Display Language",
    "zh-HK": "顯示語言",
    "zh-CN": "显示语言",
  },
  "hud.nearby_radar": {
    "en-US": "📡 NEARBY RADAR",
    "zh-HK": "📡 附近雷達",
    "zh-CN": "📡 附近雷达",
  },
  "hud.campus_map": {
    "en-US": "CAMPUS MAP",
    "zh-HK": "校園平面圖",
    "zh-CN": "校园平面图",
  },
  "hud.campus_lift": {
    "en-US": "🛗 Campus Lift",
    "zh-HK": "🛗 校園升降機",
    "zh-CN": "🛗 校园电梯",
  },
  "hud.campus_tour_3d": {
    "en-US": "🔭 3D Real Lab Tour",
    "zh-HK": "🔭 3D 實景參觀",
    "zh-CN": "🔭 3D 实景导览",
  },
  "hud.mission_objective": {
    "en-US": "MISSION OBJECTIVE",
    "zh-HK": "任務目標",
    "zh-CN": "任务目标",
  },
  "quest.step1": {
    "en-US": "STEP 1",
    "zh-HK": "步驟 1",
    "zh-CN": "步骤 1",
  },
  "quest.live_session": {
    "en-US": "LIVE GCP SESSION",
    "zh-HK": "進行中 GCP 實驗",
    "zh-CN": "进行中 GCP 实验",
  },
  "quest.no_project": {
    "en-US": "No GCP Project",
    "zh-HK": "未連接 GCP 專案",
    "zh-CN": "未连接 GCP 项目",
  },
  "quest.link_desc": {
    "en-US": "Link your GCP lab project to start catching CloudMon.",
    "zh-HK": "連接你嘅 GCP 實驗專案，開始收服 CloudMon。",
    "zh-CN": "连接您的 GCP 实验项目，开始收服 CloudMon。",
  },
  "quest.live_desc": {
    "en-US": "GCP grading session active for {name}.",
    "zh-HK": "{name} 嘅 GCP 評分實驗進行中。",
    "zh-CN": "{name} 的 GCP 评分实验进行中。",
  },
  "quest.return_battle": {
    "en-US": "Return to Battle",
    "zh-HK": "返回對戰",
    "zh-CN": "返回对战",
  },
  "radar.scanning": {
    "en-US": "Scanning region...",
    "zh-HK": "掃描緊區域...",
    "zh-CN": "正在扫描区域...",
  },
  "hud.gemma_ready": {
    "en-US": "✨ Gemma 4",
    "zh-HK": "✨ Gemma 4",
    "zh-CN": "✨ Gemma 4",
  },
  "hud.gemma_loading": {
    "en-US": "⏳ Gemma 4…",
    "zh-HK": "⏳ Gemma 4…",
    "zh-CN": "⏳ Gemma 4…",
  },
  "hud.gemma_loading_pct": {
    "en-US": "⏳ Gemma 4 {pct}%",
    "zh-HK": "⏳ Gemma 4 {pct}%",
    "zh-CN": "⏳ Gemma 4 {pct}%",
  },
  "hud.gemma_retry": {
    "en-US": "↻ Gemma 4",
    "zh-HK": "↻ 重試 Gemma 4",
    "zh-CN": "↻ 重试 Gemma 4",
  },
  "hud.gemma_off": {
    "en-US": "⚡ Gemma Off",
    "zh-HK": "⚡ Gemma 關閉",
    "zh-CN": "⚡ Gemma 关闭",
  },
  "hud.controls_hint": {
    "en-US": "Desktop Chrome only • WASD / Arrows: Move • Shift / R: Run • Click Map: Walk / Interact • M: CloudDex • Esc: Close",
    "zh-HK": "只支援桌面版 Chrome • WASD / 方向鍵：移動 • Shift / R：跑 • 撳地圖：行路 / 互動 • M：雲端圖鑑 • Esc：關閉",
    "zh-CN": "仅支援桌面版 Chrome • WASD / 方向键：移动 • Shift / R：奔跑 • 点击地图：行走 / 互动 • M：云端图鉴 • Esc：关闭",
  },

  // ── CloudDex & Marks (#modal-dex) ─────────────────────────────────────────
  "dex.title": {
    "en-US": "CloudDex & Marks",
    "zh-HK": "雲端圖鑑及分數",
    "zh-CN": "云端图鉴与分数",
  },
  "dex.subtitle": {
    "en-US": "Track all CloudMon across GCP regions, inspect grader reports, or jump into an encounter.",
    "zh-HK": "睇晒各個 GCP 區域嘅 CloudMon 進度、查閱評分報告，或者直接開始挑戰。",
    "zh-CN": "追踪各个 GCP 区域的 CloudMon 进度、查看评分报告，或直接进入遭遇战。",
  },
  "dex.exam_banner": {
    "en-US": "📝 EXAM MODE — Direct task launch enabled (overworld exploration skipped).",
    "zh-HK": "📝 考試模式 — 已開啟直接啟動任務（略過地圖探索）。",
    "zh-CN": "📝 考试模式 — 已启用直接启动任务（略过地图探索）。",
  },
  "dex.tab_mon": {
    "en-US": "🐾 CloudMon Dex",
    "zh-HK": "🐾 CloudMon 圖鑑",
    "zh-CN": "🐾 CloudMon 图鉴",
  },
  "dex.tab_concepts": {
    "en-US": "📘 GCP Concepts",
    "zh-HK": "📘 GCP 概念卡",
    "zh-CN": "📘 GCP 概念卡",
  },
  "dex.tab_oral": {
    "en-US": "🎤 Oral Defense",
    "zh-HK": "🎤 口頭答辯",
    "zh-CN": "🎤 口头答辩",
  },
  "dex.run_selected_mon": {
    "en-US": "Run to selected monster",
    "zh-HK": "自動跑去揀中嘅怪獸",
    "zh-CN": "自动前往所选怪兽",
  },
  "dex.run_selected_concept": {
    "en-US": "Run to selected concept",
    "zh-HK": "自動跑去揀中嘅概念卡",
    "zh-CN": "自动前往所选概念卡",
  },
  "dex.run_selected_oral": {
    "en-US": "🏃 Run to selected oral kiosk",
    "zh-HK": "🏃 自動跑去揀中嘅口試機",
    "zh-CN": "🏃 自动前往所选口试站",
  },
  "dex.ignore_interruptions": {
    "en-US": "Ignore interruptions",
    "zh-HK": "忽略中斷",
    "zh-CN": "忽略中断",
  },
  "dex.ignore_interruptions_title": {
    "en-US": "Walk through NPCs and mute private chat alerts. Other players never block movement.",
    "zh-HK": "穿過 NPC 同靜音私訊提示。其他玩家唔會擋住你行路。",
    "zh-CN": "穿过 NPC 并静音私聊通知。其他玩家不会阻挡移动。",
  },
  "dex.caught_label": {
    "en-US": "Caught:",
    "zh-HK": "已收服：",
    "zh-CN": "已收服：",
  },
  "dex.lab_marks_label": {
    "en-US": "Lab marks:",
    "zh-HK": "實驗分數：",
    "zh-CN": "实验分数：",
  },
  "dex.champion_cert": {
    "en-US": "🏆 Champion Certificate",
    "zh-HK": "🏆 冠軍證書",
    "zh-CN": "🏆 冠军证书",
  },
  "dex.filter_all_realms": {
    "en-US": "All Realms",
    "zh-HK": "全部區域",
    "zh-CN": "全部区域",
  },
  "dex.filter_all_services": {
    "en-US": "All GCP Services",
    "zh-HK": "全部 GCP 服務",
    "zh-CN": "全部 GCP 服务",
  },
  "dex.filter_all_status": {
    "en-US": "All Status",
    "zh-HK": "全部狀態",
    "zh-CN": "全部状态",
  },
  "dex.filter_caught_only": {
    "en-US": "Caught Only",
    "zh-HK": "只睇已收服",
    "zh-CN": "仅显示已收服",
  },
  "dex.filter_uncaught_only": {
    "en-US": "Uncaught Only",
    "zh-HK": "只睇未收服",
    "zh-CN": "仅显示未收服",
  },
  "dex.filter_search_placeholder": {
    "en-US": "Search quest, CloudMon, ID...",
    "zh-HK": "搜尋任務、CloudMon、編號...",
    "zh-CN": "搜寻任务、CloudMon、编号...",
  },
  "dex.lore_header": {
    "en-US": "🥚 Campus Lore Easter Eggs ({found} / {total})",
    "zh-HK": "🥚 校園彩蛋故事（{found} / {total}）",
    "zh-CN": "🥚 校园彩蛋故事（{found} / {total}）",
  },
  "dex.lore_sub": {
    "en-US": "HKDI & IVE (LWL) Architecture & Folklore",
    "zh-HK": "HKDI 及 IVE（李惠利）建築與校園趣聞",
    "zh-CN": "HKDI 及 IVE（李惠利）建筑与校园逸事",
  },
  "dex.lore_hint": {
    "en-US": "Explore campus floors to discover hidden golden ★ scrolls!",
    "zh-HK": "自由探索校園各樓層，發掘隱藏嘅金色 ★ 彩蛋卷軸！",
    "zh-CN": "自由探索校园各楼层，发掘隐藏的金色 ★ 彩蛋卷轴！",
  },
  "dex.lore_locked_title": {
    "en-US": "🔒 Hidden Campus Lore",
    "zh-HK": "🔒 隱藏校園彩蛋",
    "zh-CN": "🔒 隐藏校园彩蛋",
  },
  "dex.lore_locked_body": {
    "en-US": "Look for a golden ★ scroll on {floor}!",
    "zh-HK": "去 {floor} 搵金色 ★ 卷軸解鎖！",
    "zh-CN": "前往 {floor} 寻找金色 ★ 卷轴以解锁！",
  },
  "dex.concepts_all": {
    "en-US": "All ({count})",
    "zh-HK": "全部（{count}）",
    "zh-CN": "全部（{count}）",
  },
  "dex.concepts_all_services": {
    "en-US": "All Services ({count})",
    "zh-HK": "全部服務（{count}）",
    "zh-CN": "全部服务（{count}）",
  },
  "dex.concepts_spoken": {
    "en-US": "Spoken ({count})",
    "zh-HK": "已朗讀（{count}）",
    "zh-CN": "已朗读（{count}）",
  },
  "dex.concepts_spoken_badge": {
    "en-US": "✓ Spoken & Marked · +1 Real Mark",
    "zh-HK": "✓ 已朗讀得分・+1 實分",
    "zh-CN": "✓ 已朗读得分・+1 实分",
  },
  "dex.concepts_locked_body": {
    "en-US": "Run to {floor} and speak this GCP concept aloud once to earn +1 Real Mark & +5 XP!",
    "zh-HK": "跑去 {floor} 讀出呢張 GCP 概念卡一次，即賺 +1 實分同 +5 XP！",
    "zh-CN": "前往 {floor} 朗读此 GCP 概念卡一次，即可获得 +1 实分与 +5 XP！",
  },
  "dex.oral_all": {
    "en-US": "All ({count})",
    "zh-HK": "全部（{count}）",
    "zh-CN": "全部（{count}）",
  },
  "dex.oral_passed": {
    "en-US": "✓ Passed ({count})",
    "zh-HK": "✓ 已通過（{count}）",
    "zh-CN": "✓ 已通过（{count}）",
  },
  "dex.oral_remaining": {
    "en-US": "Remaining ({count})",
    "zh-HK": "未完成（{count}）",
    "zh-CN": "尚未完成（{count}）",
  },
  "dex.oral_passed_pill": {
    "en-US": "✓ Passed",
    "zh-HK": "✓ 已通過",
    "zh-CN": "✓ 已通过",
  },
  "dex.oral_defense_pill": {
    "en-US": "🎤 Voice Defense · +{xp} XP",
    "zh-HK": "🎤 語音答辯・+{xp} XP",
    "zh-CN": "🎤 语音答辩・+{xp} XP",
  },
  "dex.run_to": {
    "en-US": "🏃 Run to {target}",
    "zh-HK": "🏃 跑去 {target}",
    "zh-CN": "🏃 前往 {target}",
  },
  "dex.explore": {
    "en-US": "Explore {target}",
    "zh-HK": "探索 {target}",
    "zh-CN": "探索 {target}",
  },
  "dex.danger_zone_title": {
    "en-US": "Danger Zone — Reset Progress",
    "zh-HK": "危險區域 — 重設進度",
    "zh-CN": "危险区域 — 重置进度",
  },
  "dex.danger_zone_desc": {
    "en-US": "Type RESET to clear all caught CloudMon marks for this game.",
    "zh-HK": "輸入 RESET 清除呢個遊戲所有已收服嘅 CloudMon 分數。",
    "zh-CN": "输入 RESET 以清除此游戏所有已收服的 CloudMon 分数。",
  },
  "dex.reset_placeholder": {
    "en-US": "Type RESET",
    "zh-HK": "輸入 RESET",
    "zh-CN": "输入 RESET",
  },
  "dex.reset_btn": {
    "en-US": "Reset Marks",
    "zh-HK": "重設分數",
    "zh-CN": "重置分数",
  },

  // ── Oral Defense Kiosk (#modal-gcp-quiz) ──────────────────────────────────
  "oral.kicker": {
    "en-US": "GCP ARCHITECTURE ORAL DEFENSE KIOSK",
    "zh-HK": "GCP 架構口頭答辯機",
    "zh-CN": "GCP 架构口头答辩站",
  },
  "oral.title": {
    "en-US": "GCP Oral Architecture Defense",
    "zh-HK": "GCP 架構口頭答辯",
    "zh-CN": "GCP 架构口头答辩",
  },
  "oral.reward_badge": {
    "en-US": "+25 Bonus XP · +2 Deploy Tokens",
    "zh-HK": "+25 額外 XP・+2 部署代幣",
    "zh-CN": "+25 额外 XP・+2 部署代币",
  },
  "oral.solved_pill": {
    "en-US": "✓ Solved",
    "zh-HK": "✓ 已通過",
    "zh-CN": "✓ 已通过",
  },
  "oral.grader_pill": {
    "en-US": "🎤 Voice-Only Oral Defense · Pass ≥ 60/100",
    "zh-HK": "🎤 純語音口頭答辯・及格 ≥ 60/100",
    "zh-CN": "🎤 纯语音口头答辩・及格 ≥ 60/100",
  },
  "oral.breakdown_head": {
    "en-US": "Grading Breakdown (Pass ≥ 60 / 100):",
    "zh-HK": "評分細項（及格 ≥ 60 / 100）：",
    "zh-CN": "评分细项（及格 ≥ 60 / 100）：",
  },
  "oral.voice_lang_label": {
    "en-US": "Voice input language:",
    "zh-HK": "語音輸入語言：",
    "zh-CN": "语音输入语言：",
  },
  "oral.mic_start": {
    "en-US": "🎤 Click to Speak Explanation Aloud",
    "zh-HK": "🎤 撳呢度開咪講出你嘅架構解釋",
    "zh-CN": "🎤 点击开始语音说明架构",
  },
  "oral.mic_stop": {
    "en-US": "🔴 Stop Speaking (Listening...)",
    "zh-HK": "🔴 停止錄音（聽緊你講...）",
    "zh-CN": "🔴 停止录音（正在聆听...）",
  },
  "oral.voice_status_idle": {
    "en-US": "🔒 Voice-only (no typing or paste). Choose a language and click 🎤 to speak.",
    "zh-HK": "🔒 純語音作答（不支援打字或貼上）。揀好語言再撳 🎤 開始講。",
    "zh-CN": "🔒 纯语音作答（不支持打字或粘贴）。选择语言后点击 🎤 开始说明。",
  },
  "oral.transcript_label": {
    "en-US": "🎙️ Live Spoken Transcript",
    "zh-HK": "🎙️ 即時語音逐字稿",
    "zh-CN": "🎙️ 即时语音转写",
  },
  "oral.transcript_placeholder": {
    "en-US": "Your spoken GCP architecture explanation will appear here...",
    "zh-HK": "你講出嚟嘅 GCP 架構解釋會即時顯示喺呢度...",
    "zh-CN": "您口述的 GCP 架构说明将实时显示在这里...",
  },
  "oral.submit_btn": {
    "en-US": "✨ Submit Spoken Explanation",
    "zh-HK": "✨ 提交語音解釋",
    "zh-CN": "✨ 提交语音说明",
  },
  "oral.clear_btn": {
    "en-US": "Clear Speech",
    "zh-HK": "清除語音",
    "zh-CN": "清除语音",
  },

  // ── Speak-Once Flashcard (#modal-concept-speak) ───────────────────────────
  "concept.kicker": {
    "en-US": "GCP CONCEPT · 📘 SPEAK-ONCE FLASHCARD",
    "zh-HK": "GCP 概念・📘 朗讀一次得分卡",
    "zh-CN": "GCP 概念・📘 朗读一次得分卡",
  },
  "concept.title": {
    "en-US": "GCP Concept Flashcard",
    "zh-HK": "GCP 概念閃卡",
    "zh-CN": "GCP 概念闪卡",
  },
  "concept.reward_badge": {
    "en-US": "+1 Real Mark · +5 Bonus XP (Speak Aloud Once)",
    "zh-HK": "+1 實分・+5 額外 XP（大聲讀一次）",
    "zh-CN": "+1 实分・+5 额外 XP（大声朗读一次）",
  },
  "concept.reward_badge_done": {
    "en-US": "✓ Spoken & Marked · +1 Real Mark · +5 Bonus XP",
    "zh-HK": "✓ 已朗讀得分・+1 實分・+5 額外 XP",
    "zh-CN": "✓ 已朗读得分・+1 实分・+5 额外 XP",
  },
  "concept.status_pill": {
    "en-US": "✓ Spoken & Marked",
    "zh-HK": "✓ 已朗讀得分",
    "zh-CN": "✓ 已朗读得分",
  },
  "concept.grader_pill": {
    "en-US": "🎤 Voice-Only · Speak Aloud to Earn Mark",
    "zh-HK": "🎤 純語音・大聲讀出即可得分",
    "zh-CN": "🎤 纯语音・大声朗读即可得分",
  },
  "concept.mic_start": {
    "en-US": "🎤 Read / Speak Aloud Once to Earn Mark",
    "zh-HK": "🎤 撳呢度大聲讀一次賺分",
    "zh-CN": "🎤 点击大声朗读一次赚取分数",
  },
  "concept.mic_stop": {
    "en-US": "🔴 Stop Speaking (Listening...)",
    "zh-HK": "🔴 停止錄音（聽緊你讀...）",
    "zh-CN": "🔴 停止录音（正在聆听...）",
  },
  "concept.voice_status_idle": {
    "en-US": "🔒 Voice-only (no typing or paste). Choose a language and read or explain this concept aloud.",
    "zh-HK": "🔒 純語音作答（不支援打字或貼上）。揀好語言再大聲讀出或解釋呢個概念。",
    "zh-CN": "🔒 纯语音作答（不支持打字或粘贴）。选择语言后大声朗读或说明此概念。",
  },
  "concept.voice_status_done": {
    "en-US": "✓ Already Spoken & Marked! You can still practice reading it aloud anytime.",
    "zh-HK": "✓ 你已經讀過同拎咗分！隨時可以再練習多幾次。",
    "zh-CN": "✓ 您已完成朗读并取得分数！随时可以再次练习。",
  },
  "concept.transcript_placeholder": {
    "en-US": "Your spoken concept reading or explanation will appear here...",
    "zh-HK": "你讀出嚟嘅概念內容會即時顯示喺呢度...",
    "zh-CN": "您朗读或说明的概念内容将实时显示在这里...",
  },
  "concept.submit_btn": {
    "en-US": "✨ Submit Spoken Concept (+1 Real Mark)",
    "zh-HK": "✨ 提交語音概念（+1 實分）",
    "zh-CN": "✨ 提交语音概念（+1 实分）",
  },
  "concept.clear_btn": {
    "en-US": "Clear Speech",
    "zh-HK": "清除語音",
    "zh-CN": "清除语音",
  },
  "concept.already_spoken_fb": {
    "en-US": "✓ You have already spoken and earned the real mark for this GCP concept!",
    "zh-HK": "✓ 你已經朗讀過並獲得呢個 GCP 概念嘅實分！",
    "zh-CN": "✓ 您已完成朗读并获得此 GCP 概念的实分！",
  },

  // ── Cloud Arcade Hub (#modal-arcade) ──────────────────────────────────────
  "arcade.title": {
    "en-US": "🕹️ HKDI & IVE (Lee Wai Lee) Cloud Arcade",
    "zh-HK": "🕹️ HKDI 及 IVE（李惠利）雲端街機",
    "zh-CN": "🕹️ HKDI 及 IVE（李惠利）云端街机",
  },
  "arcade.subtitle": {
    "en-US": "16 Graded GCP Concept Mini-Games",
    "zh-HK": "16 款計分 GCP 概念小遊戲",
    "zh-CN": "16 款计分 GCP 概念小游戏",
  },
  "arcade.subtitle_with_count": {
    "en-US": "{count} Graded GCP Concept Mini-Games · Reach Rank B+ to earn Real Arcade Marks!",
    "zh-HK": "{count} 款計分 GCP 概念小遊戲・達到 B 級或以上即可獲得實分！",
    "zh-CN": "{count} 款计分 GCP 概念小游戏・达到 B 级或以上即可获得实分！",
  },
  "arcade.easter_egg_note": {
    "en-US": "🥚 Hidden Campus Easter Eggs: Explore campus floors to discover 3 secret sports & canteen cabinets (fun only, no marks)!",
    "zh-HK": "🥚 隱藏校園彩蛋：自由探索校園各樓層，發掘 3 部隱藏運動及飯堂遊戲機台（純娛樂、不計分）！",
    "zh-CN": "🥚 隐藏校园彩蛋：自由探索校园各楼层，发掘 3 台隐藏运动与食堂街机（纯娱乐、不计分）！",
  },
  "arcade.back_btn": {
    "en-US": "← All Games",
    "zh-HK": "← 全部遊戲",
    "zh-CN": "← 所有游戏",
  },
  "arcade.cleared": {
    "en-US": "🏆 Cleared: {cleared} / {total}",
    "zh-HK": "🏆 已通關：{cleared} / {total}",
    "zh-CN": "🏆 已通关：{cleared} / {total}",
  },
  "arcade.score": {
    "en-US": "⭐ Arcade Score: {score}",
    "zh-HK": "⭐ 街機總分：{score}",
    "zh-CN": "⭐ 街机总分：{score}",
  },
  "arcade.tip": {
    "en-US": "Pick a mini-game below to auto-run to its glowing 🕹️ Arcade Cabinet on campus!",
    "zh-HK": "喺下面揀一款小遊戲，自動跑去校園入面發光嘅 🕹️ 遊戲機台！",
    "zh-CN": "在下方选择一款小游戏，自动前往校园中发光的 🕹️ 街机机台！",
  },
  "arcade.cat_all": {
    "en-US": "All ({count})",
    "zh-HK": "全部（{count}）",
    "zh-CN": "全部（{count}）",
  },
  "arcade.cat_gcp": {
    "en-US": "☁️ GCP Drills ({count})",
    "zh-HK": "☁️ GCP 實戰練習（{count}）",
    "zh-CN": "☁️ GCP 实战演练（{count}）",
  },
  "arcade.cat_campus": {
    "en-US": "🏫 Campus Breaks ({count})",
    "zh-HK": "🏫 校園輕鬆玩（{count}）",
    "zh-CN": "🏫 校园休闲（{count}）",
  },
  "arcade.rank_new": {
    "en-US": "NEW",
    "zh-HK": "新遊戲",
    "zh-CN": "新游戏",
  },
  "arcade.rank_label": {
    "en-US": "Rank {rank} · {score}",
    "zh-HK": "{rank} 級・{score}",
    "zh-CN": "{rank} 级・{score}",
  },

  // ── Battle Arena (#modal-battle) ──────────────────────────────────────────
  "battle.step1": {
    "en-US": "1. Prepare Lab",
    "zh-HK": "1. 準備實驗",
    "zh-CN": "1. 准备实验",
  },
  "battle.step2": {
    "en-US": "2. Solve in GCP",
    "zh-HK": "2. 喺 GCP 完成",
    "zh-CN": "2. 在 GCP 完成",
  },
  "battle.step3": {
    "en-US": "3. Verify & Catch",
    "zh-HK": "3. 驗證並收服",
    "zh-CN": "3. 验证并收服",
  },
  "battle.step4": {
    "en-US": "4. Cleanup",
    "zh-HK": "4. 自動清理",
    "zh-CN": "4. 自动清理",
  },
  "battle.tab_challenge": {
    "en-US": "Challenge Brief",
    "zh-HK": "挑戰簡介",
    "zh-CN": "挑战简介",
  },
  "battle.tab_guide": {
    "en-US": "Detailed Guide",
    "zh-HK": "詳細步驟指南",
    "zh-CN": "详细步骤指南",
  },
  "battle.tab_tutor": {
    "en-US": "✨ AI Tutor (Free)",
    "zh-HK": "✨ AI 導師（免費）",
    "zh-CN": "✨ AI 导师（免费）",
  },
  "battle.tab_log": {
    "en-US": "📋 Log & Flow",
    "zh-HK": "📋 紀錄與流程",
    "zh-CN": "📋 纪录与流程",
  },
  "battle.btn_prepare": {
    "en-US": "1. Prepare GCP Lab",
    "zh-HK": "1. 準備 GCP 實驗環境",
    "zh-CN": "1. 准备 GCP 实验环境",
  },
  "battle.btn_verify": {
    "en-US": "Verify lab · Surge Bolt",
    "zh-HK": "驗證實驗・擲部署代幣",
    "zh-CN": "验证实验・投掷部署代币",
  },
  "battle.btn_give_up": {
    "en-US": "Give Up & Clean Up",
    "zh-HK": "放棄並清理環境",
    "zh-CN": "放弃并清理环境",
  },
  "battle.btn_view_marks": {
    "en-US": "View lab marks",
    "zh-HK": "睇實驗分數",
    "zh-CN": "查看实验分数",
  },
  "battle.btn_switch_buddy": {
    "en-US": "Switch ▾",
    "zh-HK": "換拍檔 ▾",
    "zh-CN": "切换伙伴 ▾",
  },
  "battle.status_idle": {
    "en-US": "Prepare the lab, then follow the Challenge Brief in Google Cloud Console.",
    "zh-HK": "先準備實驗環境，然後跟住挑戰簡介喺 Google Cloud Console 操作。",
    "zh-CN": "请先准备实验环境，接着依照挑战简介在 Google Cloud Console 操作。",
  },
  "battle.report_hint": {
    "en-US": "Runs the live GCP grader against your project.",
    "zh-HK": "會即時對你嘅 GCP 專案執行評分驗證。",
    "zh-CN": "将即时对您的 GCP 项目执行评分验证。",
  },
  "battle.loading_brief": {
    "en-US": "Loading mission brief...",
    "zh-HK": "載入緊任務簡介...",
    "zh-CN": "正在载入任务简介...",
  },

  // ── Sign-In (#modal-signin) ───────────────────────────────────────────────
  "signin.title": {
    "en-US": "Trainer sign-in",
    "zh-HK": "訓練員登入",
    "zh-CN": "训练师登录",
  },
  "signin.subtitle": {
    "en-US": "Only Google Chrome on desktop is supported.",
    "zh-HK": "只支援桌面版 Google Chrome 瀏覽器。",
    "zh-CN": "仅支援桌面版 Google Chrome 浏览器。",
  },
  "signin.closed_note": {
    "en-US": "Use the trainer login from your instructor. You'll use your Google account separately in Cloud Console.",
    "zh-HK": "請用導師派畀你嘅訓練員帳號登入。Google Cloud Console 會分開用你嘅 Google 帳號。",
    "zh-CN": "请使用讲师提供的训练师帐号登录。Google Cloud Console 将另行使用您的 Google 帐号。",
  },
  "signin.tab_signin": {
    "en-US": "Sign In",
    "zh-HK": "登入",
    "zh-CN": "登录",
  },
  "signin.tab_signup": {
    "en-US": "Create Account",
    "zh-HK": "建立帳號",
    "zh-CN": "建立帐号",
  },
  "signin.email_label": {
    "en-US": "Trainer Email *",
    "zh-HK": "訓練員電郵 *",
    "zh-CN": "训练师电子邮件 *",
  },
  "signin.password_label": {
    "en-US": "Password *",
    "zh-HK": "密碼 *",
    "zh-CN": "密码 *",
  },
  "signin.password_placeholder": {
    "en-US": "Enter your password",
    "zh-HK": "輸入你嘅密碼",
    "zh-CN": "请输入密码",
  },
  "signin.confirm_label": {
    "en-US": "Confirm Password *",
    "zh-HK": "確認密碼 *",
    "zh-CN": "确认密码 *",
  },
  "signin.confirm_placeholder": {
    "en-US": "Re-enter your password",
    "zh-HK": "再輸入一次密碼",
    "zh-CN": "请再次输入密码",
  },
  "signin.submit_btn": {
    "en-US": "Sign In",
    "zh-HK": "登入",
    "zh-CN": "登录",
  },

  // ── Connect GCP (#modal-connect) ──────────────────────────────────────────
  "connect.title": {
    "en-US": "Connect GCP Project",
    "zh-HK": "連接 GCP 專案",
    "zh-CN": "连接 GCP 项目",
  },
  "connect.subtitle": {
    "en-US": "Use a disposable lab project. Never use a shared or production project.",
    "zh-HK": "請用一次性實驗專案，千祈唔好用共用或正式環境專案。",
    "zh-CN": "请使用一次性的实验项目，切勿使用共享或生产环境项目。",
  },
  "connect.status_idle": {
    "en-US": "Start here: copy your setup script, then open Cloud Shell.",
    "zh-HK": "喺度開始：複製你嘅設定腳本，然後打開 Cloud Shell。",
    "zh-CN": "从这里开始：复制您的设置脚本，然后打开 Cloud Shell。",
  },
  "connect.setup_summary": {
    "en-US": "Set up your lab in Cloud Shell",
    "zh-HK": "喺 Cloud Shell 設定你嘅實驗環境",
    "zh-CN": "在 Cloud Shell 设置您的实验环境",
  },
  "connect.copy_script": {
    "en-US": "Copy setup script",
    "zh-HK": "複製設定腳本",
    "zh-CN": "复制设置脚本",
  },
  "connect.open_cloudshell": {
    "en-US": "Open Cloud Shell ↗",
    "zh-HK": "打開 Cloud Shell ↗",
    "zh-CN": "打开 Cloud Shell ↗",
  },
  "connect.view_script": {
    "en-US": "View script and grader account",
    "zh-HK": "睇腳本內容同評分帳號",
    "zh-CN": "查看脚本与评分帐号",
  },
  "connect.verify_btn": {
    "en-US": "Verify & connect",
    "zh-HK": "驗證並連接",
    "zh-CN": "验证并连接",
  },
  "connect.find_lab_btn": {
    "en-US": "Find a lab",
    "zh-HK": "搵個實驗任務",
    "zh-CN": "寻找实验任务",
  },

  // ── Trainer Creator (#trainer-dialog) & Campus Gate ───────────────────────
  "trainer.title": {
    "en-US": "Create your trainer",
    "zh-HK": "建立你嘅訓練員",
    "zh-CN": "建立您的训练师",
  },
  "trainer.intro": {
    "en-US": "Design your look before you lock it in. You can change your name anytime.",
    "zh-HK": "鎖定造型之前可以慢慢設計，改名隨時都得。",
    "zh-CN": "锁定造型前可自由设计外观，之后随时都能修改名称。",
  },
  "trainer.stylist_legend": {
    "en-US": "Trainer stylist",
    "zh-HK": "訓練員造型師",
    "zh-CN": "训练师造型师",
  },
  "trainer.chat_label": {
    "en-US": "Chat with your stylist",
    "zh-HK": "同造型師傾計設計造型",
    "zh-CN": "与造型师对话设计外观",
  },
  "trainer.chat_placeholder": {
    "en-US": "Describe a trainer or your next change",
    "zh-HK": "形容你想整嘅造型或者想改啲咩",
    "zh-CN": "描述想要的训练师造型或修改方向",
  },
  "trainer.send_btn": {
    "en-US": "Send",
    "zh-HK": "傳送",
    "zh-CN": "发送",
  },
  "trainer.local_status": {
    "en-US": "Chat stays on this device.",
    "zh-HK": "對話紀錄只會留喺呢部裝置。",
    "zh-CN": "对话内容仅保留于此设备。",
  },
  "trainer.adjust_legend": {
    "en-US": "Adjust by hand",
    "zh-HK": "手動微調造型",
    "zh-CN": "手动调整外观",
  },
  "trainer.name_legend": {
    "en-US": "Trainer name",
    "zh-HK": "訓練員名稱",
    "zh-CN": "训练师名称",
  },
  "trainer.name_placeholder": {
    "en-US": "Pick a style-matched name below or click Regenerate",
    "zh-HK": "喺下面揀個襯你造型嘅名，或者撳重新產生",
    "zh-CN": "在下方选择配对风格的名称，或点击重新产生",
  },
  "trainer.regen_btn": {
    "en-US": "🎲 Regenerate",
    "zh-HK": "🎲 重新產生",
    "zh-CN": "🎲 重新产生",
  },
  "trainer.save_name_btn": {
    "en-US": "Save name",
    "zh-HK": "儲存名稱",
    "zh-CN": "保存名称",
  },
  "trainer.cancel_btn": {
    "en-US": "Cancel",
    "zh-HK": "取消",
    "zh-CN": "取消",
  },
  "trainer.review_btn": {
    "en-US": "Review trainer",
    "zh-HK": "預覽訓練員",
    "zh-CN": "查看训练师",
  },
  "campus_gate.title": {
    "en-US": "Shared campus",
    "zh-HK": "共享校園",
    "zh-CN": "共享校园",
  },
  "campus_gate.connecting": {
    "en-US": "Connecting to campus…",
    "zh-HK": "連接緊校園…",
    "zh-CN": "正在连线至校园…",
  },
  "campus_gate.create_trainer": {
    "en-US": "Create trainer",
    "zh-HK": "建立訓練員",
    "zh-CN": "建立训练师",
  },
  "campus_gate.play_solo": {
    "en-US": "Play solo",
    "zh-HK": "單人遊玩",
    "zh-CN": "单人游玩",
  },
  "campus_gate.use_this_tab": {
    "en-US": "Use this tab",
    "zh-HK": "用呢個分頁",
    "zh-CN": "使用此标签页",
  },
});

export function normalizeUiLanguage(lang) {
  const raw = String(lang || "").trim();
  if (UI_LANGUAGES.includes(raw)) return raw;
  const lower = raw.toLowerCase();
  if (lower === "en" || lower.startsWith("en-")) return "en-US";
  if (lower === "hk" || lower === "zh-hk" || lower === "zh-hant" || lower === "yue" || lower === "cantonese") return "zh-HK";
  if (lower === "cn" || lower === "zh-cn" || lower === "zh-hans" || lower === "tw" || lower === "zh-tw" || lower === "mandarin") return "zh-CN";
  return "en-US";
}

export function normalizeVoiceLanguage(lang) {
  const raw = String(lang || "").trim();
  if (UI_LANGUAGES.includes(raw)) return raw;
  const lower = raw.toLowerCase();
  if (lower === "en" || lower.startsWith("en-")) return "en-US";
  if (lower === "hk" || lower === "zh-hk" || lower === "zh-hant" || lower === "yue" || lower === "cantonese") return "zh-HK";
  if (lower === "cn" || lower === "zh-cn" || lower === "zh-hans" || lower === "tw" || lower === "zh-tw" || lower === "mandarin") return "zh-CN";
  return "zh-HK";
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
    if (saved) return normalizeUiLanguage(saved);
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
    dispatch = true,
  } = {}
) {
  const resolved = normalizeUiLanguage(lang);
  try {
    // Strictly decoupled: Display Language ONLY updates UI_LANG_STORAGE_KEY,
    // NEVER ORAL_LANG_STORAGE_KEY (Voice Input Language).
    storageRef?.setItem?.(UI_LANG_STORAGE_KEY, resolved);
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
