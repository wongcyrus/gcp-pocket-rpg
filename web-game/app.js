import { createLocalAiManager } from "./local-ai.js";
import { getUiLanguage, setUiLanguage, applyUiLanguage, t as tUi, UI_LANG_EVENT } from "./ui-i18n.js";
import { createAuthSession, refreshFirebaseToken } from "./auth-session.js";
import { buildProjectSetup, projectFromReturnHash } from "./project-setup.js";
import { CampusRoom, roomEndpoint } from "./campus-room.js";
import { mountCampusChat } from "./campus-chat.js";
import { TRAINERS, initialTrainerPreview, knownTrainer, trainerSprite } from "./trainer-avatars.js";
import { trainerMapSprite } from "./trainer-art.js";
import { mountTrainerPicker } from "./trainer-picker.js";
import {
  getServiceInfo,
  getServiceIconPath,
  SCENE_GCP_META,
  buildConsoleLinks,
  buildFallbackBattleCallout,
  buildOfflineGcpCoachReply,
} from "./gcp-catalog.js";
import { getPokemonName } from "./guardian-names.js";
import {
  BUDDY_FIGHTERS,
  getBuddyById,
  buildBuddyFromCaughtMon,
  getBuddyBackSprite,
  getBuddyIntroLine,
  getBallSpriteForDifficulty,
  getScoutProgress,
} from "./buddy-catalog.js";
import { findCampusPath, findCardTrail, findHuntRoute, QUIZ_PROP_NAMES, TILE_DIRECTIONS } from "./campus-path.js";
import {
  SCENE_COLS,
  SCENE_ROWS,
  TILE_SIZE,
  SCENES,
  SCENE_ORDER,
  BADGE_SCENE_ORDER,
  CAMPUS_LIFT_ROWS,
  getActiveBuildingContext,
  canLiftReachScene,
  canShaftReachScene,
  getShaftLandingPos,
  getLiftShaftNotice,
} from "./scenes.js";
import { computeSceneRoomFurniture, getSceneSolidTileKeys } from "./room-furniture.js";
import {
  FLOOR_GCP_DOMAINS,
  ALL_GCP_CONCEPT_CATALOG,
  CAMPUS_LORE_EGGS,
  getPickupGcpConcept,
  getConceptCampusTarget,
  getQuizForProp,
  getOralKioskTargets,
  createKioskQuizRound,
  getLandmarkGcpCard,
  getLoreEggsForScene,
  getFloorLoreHint,
} from "./gcp-world-data.js";
import { createSoundEngine } from "./sound-engine.js";
import { createMiniGamesManager } from "./minigames.js";
import { createOralQuizController, createConceptSpeechController } from "./oral-quiz.js";
import { isSafeHttpUrl, formatEtaSeconds, buildBattleTelemetrySnapshot } from "./utils.js";

(() => {
  "use strict";

  function getSceneCols(sc = getScene()) {
    return (sc && (sc.cols || (sc.grid && sc.grid[0] ? sc.grid[0].length : 0))) || SCENE_COLS;
  }

  function getSceneRows(sc = getScene()) {
    return (sc && (sc.rows || (sc.grid ? sc.grid.length : 0))) || SCENE_ROWS;
  }

  const DEFAULT_GAME_ID = "game01";
  const API_BASE = String(window.POCKET_RPG_API_BASE || "").trim().replace(/\/+$/, "");

  // Campus overworld 32x32 tileset coordinates
  const TILE_SRC_OUT = {
    ".": { s: "outdoor", x: 0, y: 0, w: 32, h: 32 },
    ":": { s: "outdoor", x: 32, y: 96, w: 32, h: 32 },
    "G": { s: "outdoor", x: 32, y: 96, w: 32, h: 32 },
    "t": { s: "outdoor", x: 0, y: 2880, w: 32, h: 32, base: "." },
    "T": { s: "outdoor", x: 192, y: 32, w: 32, h: 64, base: "." },
    "W": { s: "outdoor", x: 32, y: 1056, w: 32, h: 32 },
    "F": { s: "flowers", x: 0, y: 0, w: 32, h: 32, base: "." },
    "f": { s: "outdoor", x: 32, y: 768, w: 32, h: 32, base: "." },
    "s": { s: "outdoor", x: 128, y: 96, w: 32, h: 32, base: "." },
  };

  const BUILDING_BODY = {
    house: { x: 0, y: 9, w: 80, h: 89 },
    center: { x: 0, y: 12, w: 64, h: 87 },
    mart: { x: 0, y: 4, w: 64, h: 79 },
  };

  // Map backend /api/dex realms onto the 6 inland scenes
  const REALM_TO_SCENE = {
    "Cloudlands": "cloudstarter",
    "Pub/Sub Forest": "route1",
    "VPC Route": "harbor",
    "Bucket Bay": "harbor",
    "BigQuery Cavern": "forest",
    "Firestore Ruins": "forest",
    "Cloud Run Tower": "ridge",
    "Secret Vault": "ridge",
    "Monitoring Peak": "sanctuary",
  };

  const REALM_TO_ZONE = Object.fromEntries(
    Object.entries(REALM_TO_SCENE).map(([r, sid]) => [r, SCENES[sid].name])
  );

  // True multi-floor campus habitat mapping (encourages exploring all HKDI & IVE floors)
  const HABITAT_SCENE_ORDER = [
    "cloudstarter",
    "route1",
    "floor_2f",
    "harbor",
    "forest",
    "ridge",
    "sanctuary",
  ];

  const HABITAT_FLOOR_BADGE = {
    cloudstarter: "📍 G/F · Plaza",
    route1: "📍 1/F · Podium",
    floor_2f: "📍 2/F · North & LW2",
    harbor: "📍 3/F · LW332",
    forest: "📍 7/F · LRC",
    ridge: "📍 8/F · Studios",
    sanctuary: "📍 9/F · Roof",
  };

  const HABITAT_SHORT_FLOOR = {
    cloudstarter: "G/F",
    route1: "1/F",
    floor_2f: "2/F",
    harbor: "3/F",
    forest: "7/F",
    ridge: "8/F",
    sanctuary: "9/F",
  };

  const SERVICE_TO_HABITAT = {
    // G/F Plaza
    dns: "cloudstarter",
    clouddns: "cloudstarter",
    loadbalancing: "cloudstarter",
    lb: "cloudstarter",
    armor: "cloudstarter",
    cloudarmor: "cloudstarter",
    cdn: "cloudstarter",
    cloudcdn: "cloudstarter",
    sql: "cloudstarter",
    cloudsql: "cloudstarter",
    apigee: "cloudstarter",
    // 1/F Podium
    pubsub: "route1",
    eventarc: "route1",
    scheduler: "route1",
    cloudscheduler: "route1",
    functions: "route1",
    cloudfunctions: "route1",
    storage: "route1",
    gcs: "route1",
    // 2/F North & LW2
    vpc: "floor_2f",
    nat: "floor_2f",
    cloudnat: "floor_2f",
    // 3/F IVE LW332 Cloud Innovation Centre
    gke: "harbor",
    kubernetes: "harbor",
    compute: "harbor",
    gce: "harbor",
    artifactregistry: "harbor",
    cloudbuild: "harbor",
    workflows: "harbor",
    // 7/F Tabletop & LRC
    bigquery: "forest",
    bq: "forest",
    firestore: "forest",
    iam: "forest",
    secretmanager: "forest",
    kms: "forest",
    cloudkms: "forest",
    dataflow: "forest",
    dataproc: "forest",
    // 8/F Tabletop & Studios
    run: "ridge",
    cloudrun: "ridge",
    monitoring: "ridge",
    logging: "ridge",
    trace: "ridge",
    cloudtrace: "ridge",
    // 9/F Roof Sanctuary
    vertexai: "sanctuary",
    vertex: "sanctuary",
    aiplatform: "sanctuary",
    gemma: "sanctuary",
    spanner: "sanctuary",
    terraform: "sanctuary",
    composer: "sanctuary",
  };

  function getHabitatSceneForMon(mon) {
    if (!mon) return "cloudstarter";
    // Keep beginner tier-0 Cloudlands starter quests welcoming on G/F
    if (mon.realm === "Cloudlands" && getMonPowerTier(mon) === 0) {
      return "cloudstarter";
    }
    const rawSvc = getMonPrimaryService(mon).replace(/[^a-z0-9]/g, "");
    const svcKey = String((getServiceInfo(rawSvc) && getServiceInfo(rawSvc).key) || "").replace(/[^a-z0-9]/g, "");
    if (SERVICE_TO_HABITAT[rawSvc]) return SERVICE_TO_HABITAT[rawSvc];
    if (SERVICE_TO_HABITAT[svcKey]) return SERVICE_TO_HABITAT[svcKey];
    if (mon.realm === "VPC Route") {
      return hashMonKey(mon) % 2 === 0 ? "floor_2f" : "harbor";
    }
    return REALM_TO_SCENE[mon.realm] || "route1";
  }

  function getSceneHabitatGroup(sc = getScene()) {
    if (!sc) return "cloudstarter";
    if (HABITAT_SCENE_ORDER.includes(sc.id)) return sc.id;
    return sc.apiScene || "route1";
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function getScene() {
    return SCENES[state.currentScene] || SCENES.cloudstarter;
  }

  // Clear any legacy localStorage auth keys on load
  try {
    localStorage.removeItem("gcp_rpg_id_token");
    localStorage.removeItem("gcp_rpg_refresh_token");
    localStorage.removeItem("gcp_rpg_trainer_email");
    localStorage.removeItem("gcp_rpg_dev_user");
  } catch {
    // Ignore storage access errors
  }

  // App state
  const INITIAL_SCENE = SCENES.cloudstarter;
  const INITIAL_SPAWN = (INITIAL_SCENE && INITIAL_SCENE.spawn) || { col: 25, row: 25 };

  const state = {
    devUser: sessionStorage.getItem("gcp_rpg_dev_user") || "",
    authConfig: { auth_mode: "firebase", api_key: "", auth_domain: "", allow_self_signup: false, exam_mode: false, allow_student_reset: false },
    gameId: localStorage.getItem("gcp_rpg_game") || DEFAULT_GAME_ID,
    availableGames: [],
    authConfigError: false,
    authFormMode: "signin",
    idToken: sessionStorage.getItem("gcp_rpg_id_token") || "",
    refreshToken: sessionStorage.getItem("gcp_rpg_refresh_token") || "",
    trainerEmail: sessionStorage.getItem("gcp_rpg_trainer_email") || "",
    trainerName: "",
    trainerAvatar: initialTrainerPreview(),
    graderServiceAccount: "",
    setupPolicy: null,
    ownershipLabel: "",
    accountStatusLoaded: false,
    account: null,
    connectProject: "",
    dex: [],
    dexProgression: null,
    sceneSpawns: [],
    activeEncounterToken: null,
    activeEncounterSource: "overworld_sprite",
    marksByTask: {},
    totalMarks: 0,
    cloudBalls: Number(localStorage.getItem("gcp_rpg_cloud_balls") || 10),
    bonusXp: Number(localStorage.getItem("gcp_rpg_bonus_xp") || 0),
    collectedItems: (() => {
      try {
        return JSON.parse(localStorage.getItem("gcp_rpg_collected_items") || "{}");
      } catch {
        return {};
      }
    })(),
    spokenConcepts: (() => {
      try {
        return JSON.parse(localStorage.getItem("gcp_rpg_spoken_concepts") || "{}");
      } catch {
        return {};
      }
    })(),
    collectedLoreEggs: (() => {
      try {
        return JSON.parse(localStorage.getItem("gcp_rpg_lore_eggs") || "{}");
      } catch {
        return {};
      }
    })(),
    konamiUnlocked: (() => {
      try {
        return localStorage.getItem("gcp_rpg_konami") === "true";
      } catch {
        return false;
      }
    })(),
    konamiCrown: (() => {
      try {
        return localStorage.getItem("gcp_rpg_konami") === "true";
      } catch {
        return false;
      }
    })(),
    escalatorChamp: (() => {
      try {
        return localStorage.getItem("gcp_rpg_escalator_champ") === "true";
      } catch {
        return false;
      }
    })(),
    escalatorChainStage: 0,
    funEggsFound: (() => {
      try {
        return JSON.parse(localStorage.getItem("gcp_rpg_fun_eggs") || "{}");
      } catch {
        return {};
      }
    })(),
    espressoUntil: 0,
    lastEspressoAutoAt: 0,
    funFxCooldowns: {},
    confettiParticles: [],
    sceneFunAnims: [],
    solvedQuizzes: (() => {
      try {
        return JSON.parse(localStorage.getItem("gcp_rpg_solved_quizzes") || "{}");
      } catch {
        return {};
      }
    })(),
    dexViewMode: "mon",
    dexConceptFilter: "all",
    dexOralFilter: "all",
    selectedOralQuizId: null,
    activeQuiz: null,
    candies: (() => {
      try {
        return JSON.parse(localStorage.getItem("gcp_rpg_candies") || "{}");
      } catch {
        return {};
      }
    })(),
    stopCooldowns: (() => {
      try {
        return JSON.parse(localStorage.getItem("gcp_rpg_stop_cooldowns") || "{}");
      } catch {
        return {};
      }
    })(),
    mapEntities: [],
    combat: { trials: 0, maxTrials: 4, buddyHp: 100 },
    selectedBuddyId: Number(localStorage.getItem("gcp_rpg_buddy_id") || 25),
    fieldBuddy: null,
    buddyFrom: null,
    buddyTrail: null,
    scout: getScoutProgress(0),
    cheerUntil: 0,
    chattingNpc: null,
    npcHistory: [],
    soundMode: (() => {
      const saved = localStorage.getItem("gcp_rpg_sound");
      if (saved === "false" || saved === "mute") return "mute";
      if (saved === "sfx") return "sfx";
      return "all";
    })(),
    audioCtx: null,
    currentScene: "cloudstarter",
    currentZone: "G/F Plaza · 地下廣場",
    activeMon: null,
    activeBrief: null,
    activeTab: "challenge",
    activeDiagnostic: null,
    pendingCoachAutoKind: "",
    coachReply: "",
    coachSource: "fallback",
    coachLoading: false,
    activeSession: null,
    battleTelemetry: {
      briefCopyCount: 0,
      briefCopyChars: 0,
      tabSwitches: 0,
      focusAwayMs: 0,
      hiddenSinceMs: null,
      consoleLinkClicks: 0,
      aiTutorAsks: 0,
    },
    statusPollTimer: null,
    cooldownUntil: 0,
    cooldownTimer: null,
    replacementTimer: null,
    player: {
      col: INITIAL_SPAWN.col,
      row: INITIAL_SPAWN.row,
      x: INITIAL_SPAWN.col * TILE_SIZE,
      y: INITIAL_SPAWN.row * TILE_SIZE,
      dir: "down",
      moving: false,
      targetCol: INITIAL_SPAWN.col,
      targetRow: INITIAL_SPAWN.row,
      stepFrame: 0,
    },
    storySlide: 0,
    keys: new Map(),
    shiftHeld: false,
    autoRun: (() => {
      try {
        return localStorage.getItem("gcp_rpg_autorun") === "true";
      } catch {
        return false;
      }
    })(),
    dustPuffs: [],
    ignoreInterruptions: localStorage.getItem("gcp_rpg_ignore_interruptions") === "true",
    clickPath: [],
    clickTarget: null,
    clickInteract: null,
    encounterLocked: false,
    tick: 0,
  };

  function isPlayerRunning() {
    return state.autoRun ? !state.shiftHeld : state.shiftHeld;
  }

  function updateRunToggleUi() {
    const btn = document.getElementById("btn-run-toggle");
    if (!btn) return;
    const running = isPlayerRunning();
    const uiLang = getUiLanguage();
    btn.classList.toggle("is-running", running);
    btn.setAttribute("aria-pressed", state.autoRun ? "true" : "false");
    btn.textContent = running ? tUi("hud.run", uiLang) : tUi("hud.walk", uiLang);
    btn.title = state.autoRun
      ? tUi("hud.run_title_on", uiLang)
      : tUi("hud.run_title_off", uiLang);
  }

  function toggleAutoRun(announce = true) {
    state.autoRun = !state.autoRun;
    try {
      localStorage.setItem("gcp_rpg_autorun", state.autoRun ? "true" : "false");
    } catch {
      // ignore storage quota errors
    }
    updateRunToggleUi();
    playSfx("pace", { running: isPlayerRunning() });
    if (announce) {
      showDialogue(
        "RUNNING SHOES",
        state.autoRun
          ? "⚡ Auto-Run ON (2× speed)! Hold Shift to walk, or press R to toggle."
          : "👟 Walk Mode restored. Hold Shift to sprint, or press R for Auto-Run."
      );
    }
  }

  function isEspressoTurboActive() {
    return Date.now() < state.espressoUntil;
  }

  function updateTurboPillUi() {
    const pill = document.getElementById("hud-turbo-pill");
    if (!pill) return;
    const remMs = state.espressoUntil - Date.now();
    if (remMs > 0) {
      const secs = Math.max(1, Math.ceil(remMs / 1000));
      pill.textContent = `☕ Turbo ${secs}s`;
      pill.classList.remove("hidden");
    } else {
      pill.classList.add("hidden");
    }
  }

  function triggerEspressoTurbo(reason = "Pacific Coffee Espresso Overdrive!") {
    state.espressoUntil = Date.now() + 15000;
    updateTurboPillUi();
    playSfx("espresso");
    spawnGcpConfetti(state.player.x + TILE_SIZE / 2, state.player.y + TILE_SIZE / 2, 16, ["#f59e0b", "#fde047", "#ffffff", "#fb923c"]);
    showDialogue("☕ ESPRESSO OVERDRIVE!", `${reason} 15s Turbo Speed boost active (16px/frame — zero latency!).`, "./assets/gcp-icons/cdn.svg");
  }

  function spawnGcpConfetti(cx, cy, count = 32, palette = ["#4285F4", "#EA4335", "#FBBC05", "#34A853"]) {
    if (prefersReducedMotion()) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.6 + Math.random() * 3.4;
      state.confettiParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.6,
        color: palette[i % palette.length],
        size: 3 + Math.random() * 2.5,
        age: 0,
        maxAge: 36 + Math.floor(Math.random() * 24),
      });
    }
    if (state.confettiParticles.length > 96) {
      state.confettiParticles.splice(0, state.confettiParticles.length - 96);
    }
  }

  function awardFunEggOnce(eggKey, xp = 10) {
    if (state.funEggsFound[eggKey]) return false;
    state.funEggsFound[eggKey] = true;
    state.bonusXp += xp;
    try {
      localStorage.setItem("gcp_rpg_fun_eggs", JSON.stringify(state.funEggsFound));
      localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
    } catch {
      // ignore
    }
    updateHud();
    return true;
  }

  function triggerKonamiEasterEgg() {
    state.konamiCrown = !state.konamiCrown;
    const firstTime = !state.konamiUnlocked;
    if (firstTime) {
      state.konamiUnlocked = true;
      state.konamiCrown = true;
      state.cloudBalls += 3;
      state.bonusXp += 50;
      try {
        localStorage.setItem("gcp_rpg_konami", "true");
        localStorage.setItem("gcp_rpg_cloud_balls", String(state.cloudBalls));
        localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
      } catch {
        // ignore
      }
      updateHud();
    }
    playSfx("spin");
    spawnGcpConfetti(state.player.x + TILE_SIZE / 2, state.player.y + TILE_SIZE / 2, 38);
    showDialogue(
      "👑 KONAMI CLOUD CROWN!",
      firstTime
        ? "Secret code accepted! +3 DeployTokens & +50 Bonus XP — enjoy your golden Cloud Architect Crown!"
        : state.konamiCrown
          ? "👑 Golden Cloud Architect Crown equipped!"
          : "Crown tucked away — enter the Konami Code anytime to wear it again!",
      "./assets/gcp-icons/gcp-cloud.svg"
    );
  }

  function triggerFacilityFunEgg(kind, sc, rm) {
    const now = Date.now();
    if (now - (state.funFxCooldowns[kind] || 0) < 5000) return false;
    state.funFxCooldowns[kind] = now;
    const firstTime = awardFunEggOnce(kind, 10);
    const xpTag = firstTime ? " (+10 Bonus XP!)" : "";

    if (kind === "basketball" && rm) {
      playSfx("basket");
      const startX = (rm.col + rm.wCols / 2) * TILE_SIZE;
      const startY = (rm.row + rm.hRows / 2 + 0.5) * TILE_SIZE;
      const endX = (rm.col + rm.wCols - 1.5) * TILE_SIZE;
      const endY = startY - 12;
      state.sceneFunAnims.push({ type: "basketball", sceneId: sc.id, startX, startY, endX, endY, age: 0, maxAge: 46 });
      showDialogue("🏀 SWISH! ZERO-LATENCY SHOT!", `Clean 3-pointer at C112 Basketball Court${xpTag} — smooth like Cloud CDN edge delivery!`, "./assets/gcp-icons/cdn.svg");
      return true;
    }
    if (kind === "tennis" && rm) {
      playSfx("tennis");
      const cx = (rm.col + rm.wCols / 2) * TILE_SIZE;
      const topY = (rm.row + 4) * TILE_SIZE;
      const botY = (rm.row + rm.hRows - 4) * TILE_SIZE;
      state.sceneFunAnims.push({ type: "tennis", sceneId: sc.id, cx, topY, botY, age: 0, maxAge: 90 });
      showDialogue("🎾 ACE! MULTI-REGION SERVE!", `Fast rally across LW998 Rooftop Tennis Court${xpTag} — sub-10ms cross-zone ping!`, "./assets/gcp-icons/loadbalancing.svg");
      return true;
    }
    if (kind === "bbq" && rm) {
      playSfx("sizzle");
      const grillPts = [];
      for (let rr = rm.row; rr < rm.row + rm.hRows; rr++) {
        for (let cc = rm.col; cc < rm.col + rm.wCols; cc++) {
          if (sc.grid[rr]?.[cc] === "P") grillPts.push({ x: (cc + 0.5) * TILE_SIZE, y: (rr + 0.5) * TILE_SIZE });
        }
      }
      if (grillPts.length === 0) grillPts.push({ x: (rm.col + rm.wCols / 2) * TILE_SIZE, y: (rm.row + rm.hRows / 2) * TILE_SIZE });
      state.sceneFunAnims.push({ type: "bbq", sceneId: sc.id, grills: grillPts, age: 0, maxAge: 84 });
      showDialogue("🍖 SIZZLE! HOT COMPUTE READY!", `Warm embers rising on the 9/F Rooftop BBQ Terrace${xpTag} — autoscale grill warmed up!`, "./assets/gcp-icons/compute.svg");
      return true;
    }
    if (kind === "lw332" && rm) {
      playSfx("packet", { hits: 4 });
      const cx = (rm.col + rm.wCols / 2) * TILE_SIZE;
      const cy = (rm.row + rm.hRows / 2) * TILE_SIZE;
      state.sceneFunAnims.push({ type: "lw332", sceneId: sc.id, cx, cy, maxR: Math.max(rm.wCols, rm.hRows) * TILE_SIZE * 0.58, age: 0, maxAge: 60 });
      showDialogue("🏆 WORLDSKILLS HK CLOUD LAB ACTIVATED!", `Cobalt circuit pulse engaged inside LW332 Cloud Innovation Centre${xpTag}!`, "./assets/gcp-icons/gke.svg");
      return true;
    }
    return false;
  }

  function updateFunEffects() {
    if (state.espressoUntil > 0) {
      updateTurboPillUi();
      if (Date.now() >= state.espressoUntil) state.espressoUntil = 0;
    }
    for (let i = state.confettiParticles.length - 1; i >= 0; i--) {
      const p = state.confettiParticles[i];
      p.age += 1;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      if (p.age >= p.maxAge) state.confettiParticles.splice(i, 1);
    }
    for (let i = state.sceneFunAnims.length - 1; i >= 0; i--) {
      const a = state.sceneFunAnims[i];
      a.age += 1;
      if (a.age >= a.maxAge) state.sceneFunAnims.splice(i, 1);
    }
  }

  function spawnRunDustPuff() {
    if (prefersReducedMotion()) return;
    const turbo = isEspressoTurboActive();
    const dirOffsets = {
      up: { ox: 0, oy: 12, vx: 0, vy: 0.45 },
      down: { ox: 0, oy: -4, vx: 0, vy: -0.45 },
      left: { ox: 12, oy: 6, vx: 0.45, vy: 0 },
      right: { ox: -12, oy: 6, vx: -0.45, vy: 0 },
    };
    const d = dirOffsets[state.player.dir] || dirOffsets.down;
    const jitterX = (Math.random() - 0.5) * 6;
    const jitterY = (Math.random() - 0.5) * 4;
    state.dustPuffs.push({
      x: state.player.x + TILE_SIZE / 2 + d.ox + jitterX,
      y: state.player.y + TILE_SIZE - 8 + d.oy * 0.35 + jitterY,
      vx: d.vx + (Math.random() - 0.5) * 0.25,
      vy: d.vy - (turbo ? 0.32 : 0.12),
      age: 0,
      maxAge: turbo ? 18 : 14,
      size: (turbo ? 4.2 : 3.2) + Math.random() * 2.2,
      golden: turbo,
    });
    if (state.dustPuffs.length > 22) {
      state.dustPuffs.shift();
    }
  }

  function updateDustPuffs() {
    if (state.dustPuffs.length === 0) return;
    for (let i = state.dustPuffs.length - 1; i >= 0; i--) {
      const p = state.dustPuffs[i];
      p.age += 1;
      p.x += p.vx;
      p.y += p.vy;
      p.size += 0.18;
      if (p.age >= p.maxAge) {
        state.dustPuffs.splice(i, 1);
      }
    }
  }

  let autoHunt = null, huntEnabled = false, conceptHuntEnabled = true;
  function clearClickMove(huntStatus = "") {
    if (autoHunt) {
      autoHunt.controller.abort();
      autoHunt = null;
      updateHuntUi(huntStatus);
    }
    state.clickPath = [];
    state.clickTarget = null;
    state.clickInteract = null;
  }

  function clearMovementKeys() {
    state.keys.clear();
    if (state.shiftHeld) {
      state.shiftHeld = false;
      updateRunToggleUi();
    }
  }

  function pressMovementKey(dir, isRepeat) {
    if (!dir) return;
    const now = performance.now();
    const prev = state.keys.get(dir);
    if (prev && isRepeat) {
      prev.lastSeenAt = now;
      prev.repeated = true;
    } else {
      state.keys.set(dir, { downAt: now, lastSeenAt: now, repeated: false });
    }
  }

  function releaseMovementKey(dir) {
    if (!dir) return;
    state.keys.delete(dir);
  }

  function getActiveCloudStops() {
    const sc = getScene();
    return sc.cloudStop ? [sc.cloudStop] : [];
  }

  function getActiveItemPickups(sc = getScene()) {
    if (!sc || !Array.isArray(sc.itemPickups)) return [];
    return sc.itemPickups.filter((it) => it && it.id && !state.collectedItems[it.id]);
  }

  function getActiveLoreEggs(sc = getScene()) {
    if (!sc) return [];
    return getLoreEggsForScene(sc.id).filter((egg) => egg && egg.id && !state.collectedLoreEggs[egg.id]);
  }

  function collectLoreEgg(egg) {
    if (!egg || !egg.id || state.collectedLoreEggs[egg.id]) return false;
    state.collectedLoreEggs[egg.id] = true;
    const xpAmt = Math.max(1, Number(egg.xpReward || 25));
    state.bonusXp += xpAmt;
    try {
      localStorage.setItem("gcp_rpg_lore_eggs", JSON.stringify(state.collectedLoreEggs));
      localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
    } catch {
      // ignore storage errors
    }
    updateHud();
    playSfx("spin");
    const foundCount = CAMPUS_LORE_EGGS.filter((e) => Boolean(state.collectedLoreEggs[e.id])).length;
    const titlePart = egg.titleZh ? `${egg.title} · ${egg.titleZh}` : egg.title;
    const tieInPart = egg.gcpTieIn ? ` ☁️ ${egg.gcpTieIn}` : "";
    showDialogue(
      `🥚 CAMPUS EASTER EGG FOUND! (${foundCount} / ${CAMPUS_LORE_EGGS.length})`,
      `${egg.icon || "📜"} ${titlePart} (+${xpAmt} Bonus XP) — ${egg.summary}${tieInPart}`,
      "./assets/gcp-icons/gcp-cloud.svg"
    );
    if (egg.id === "egg-design-night-owl") {
      state.espressoUntil = Date.now() + 15000;
      updateTurboPillUi();
      spawnGcpConfetti(state.player.x + TILE_SIZE / 2, state.player.y + TILE_SIZE / 2, 18, ["#f59e0b", "#fde047", "#ffffff", "#fb923c"]);
    }
    return true;
  }

  function collectItemPickup(item) {
    if (!item || !item.id) return false;
    const concept = getPickupGcpConcept(item, state.currentScene);
    if (concept) {
      // Voice-Only Speak-Once: never silently award concept credit without reading/speaking aloud
      openConceptSpeakModal(concept, item);
      return true;
    }
    if (state.collectedItems[item.id]) return false;
    const wasScouting = Boolean(state.buddyTrail);
    const previousLevel = state.scout.level;
    state.buddyTrail = null;
    state.collectedItems[item.id] = true;
    try {
      localStorage.setItem("gcp_rpg_collected_items", JSON.stringify(state.collectedItems));
    } catch {
      // ignore storage quota errors
    }
    const amt = Math.max(1, Number(item.amount || (item.kind === "cloud_balls" ? 2 : 25)));
    if (item.kind === "cloud_balls") {
      state.cloudBalls += amt;
      try {
        localStorage.setItem("gcp_rpg_cloud_balls", String(state.cloudBalls));
      } catch {
        // ignore
      }
    } else {
      state.bonusXp += amt;
      try {
        localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
      } catch {
        // ignore
      }
    }
    updateHud();
    playSfx(item.kind === "cloud_balls" ? "token" : item.kind === "coffee" ? "espresso" : "unlock");
    const rewardSummary =
      item.kind === "cloud_balls"
        ? `+${amt} DeployTokens`
        : item.kind === "coffee"
          ? `+${amt} Espresso Bonus XP`
          : `+${amt} Bonus XP`;
    const body = `Picked up ${item.label || rewardSummary} (${rewardSummary})${item.note ? ` — ${item.note}` : ""}`;
    const leveledUp = state.fieldBuddy && state.scout.level > previousLevel;
    if (state.fieldBuddy && wasScouting && !leveledUp) cheerForBuddy();
    const title = leveledUp
      ? `Scout Lv.${state.scout.level}! Trails now show ${state.scout.range} steps`
      : wasScouting && state.fieldBuddy ? `${state.fieldBuddy.name} found a card!` : "SUPPLY COLLECTED!";
    showDialogue(title, body, "./assets/gcp-icons/gcp-cloud.svg");
    return true;
  }

  function getAdjacentQuizProp(sc = getScene()) {
    const p = state.player;
    return (
      (sc && sc.props ? sc.props : []).find(
        (pr) =>
          pr &&
          QUIZ_PROP_NAMES.has(pr.name) &&
          Math.abs(pr.col - p.col) + Math.abs(pr.row - p.row) <= 1
      ) || null
    );
  }

  let oralQuizController = null;
  function getOralQuizController() {
    if (!oralQuizController) {
      oralQuizController = createOralQuizController({
        apiFetch,
        localAi,
        playSfx,
        openModal,
        state,
        updateHud,
        escapeHtml,
      });
    }
    return oralQuizController;
  }

  function openGcpQuizModal(prop) {
    const sc = getScene();
    if (!sc || !prop) return;
    void getOralQuizController().openQuizForProp(sc, prop);
  }

  let conceptSpeechController = null;
  function getConceptSpeechController() {
    if (!conceptSpeechController) {
      conceptSpeechController = createConceptSpeechController({
        apiFetch,
        playSfx,
        openModal,
        state,
        updateHud,
        onConceptSpoken: () => {
          state.buddyTrail = null;
          if (!document.getElementById("modal-dex")?.classList.contains("hidden")) {
            renderDexConceptsPanel();
          }
        },
      });
    }
    return conceptSpeechController;
  }

  function openConceptSpeakModal(concept, pickup = null) {
    if (!concept) return;
    getConceptSpeechController().openConceptModal(concept, pickup);
  }

  function getActiveNpcs() {
    const sc = getScene();
    if (!sc._npcRuntime) {
      const rawList = [];
      const seen = new Set();
      const pushNpc = (n, isPrimary) => {
        if (!n || !Number.isInteger(n.col) || !Number.isInteger(n.row)) return;
        const k = `${n.col},${n.row}`;
        if (seen.has(k)) return;
        seen.add(k);
        rawList.push({ ...n, isPrimary });
      };
      if (sc.npc) pushNpc(sc.npc, true);
      for (const extra of sc.npcs || []) pushNpc(extra, false);
      sc._npcRuntime = rawList.map((n, idx) => ({
        ...n,
        homeCol: n.col,
        homeRow: n.row,
        x: n.col * TILE_SIZE,
        y: n.row * TILE_SIZE,
        targetCol: n.col,
        targetRow: n.row,
        moving: false,
        dir: n.dir || "down",
        stepFrame: 0,
        nextMoveAt: Date.now() + 1400 + idx * 340 + Math.floor(Math.random() * 1400),
      }));
    }
    return sc._npcRuntime;
  }

  const SERVICE_PALETTE = {
    pubsub: ["#22c55e", "#86efac"],
    vpc: ["#f59e0b", "#fde68a"],
    bigquery: ["#3b82f6", "#93c5fd"],
    run: ["#a855f7", "#d8b4fe"],
    monitoring: ["#f43f5e", "#fda4af"],
    logging: ["#14b8a6", "#99f6e4"],
    storage: ["#06b6d4", "#a5f3fc"],
    firestore: ["#f97316", "#fed7aa"],
    secretmanager: ["#eab308", "#fef08a"],
    workflows: ["#6366f1", "#c7d2fe"],
  };

  // Canon Pokémon power tiers ordered strictly by Base Stat Total (BST) & evolution stage:
  // Tier 0 (GCP 101 starters, BST 195-255) -> Tier 1 (Beginner create, BST 290-350)
  // -> Tier 2 (Beginner modify, BST 385-425) -> Tier 3 (Beginner debug / Inter create, BST 465-525)
  // -> Tier 4 (Inter modify/debug / Adv create, BST 525-600) -> Tier 5 (Adv bosses, Legendaries BST 580-680)
  const SPRITE_TIERS = {
    tier0_101: [10, 13, 129, 172, 194, 175, 41, 183, 16, 19],
    tier1_basic: [1, 4, 7, 25, 37, 52, 54, 58, 63, 74, 81, 92, 133, 152, 155, 158, 252, 255, 258],
    tier2_mid: [2, 5, 8, 17, 42, 64, 67, 75, 93, 148, 153, 156, 159, 180, 247, 253, 256, 259, 281, 305],
    tier3_strong: [26, 82, 112, 123, 125, 126, 134, 135, 136, 181, 196, 197, 212, 282, 306, 330],
    tier4_elite: [3, 6, 9, 18, 34, 65, 68, 76, 94, 130, 131, 143, 149, 154, 157, 160, 248, 254, 257, 260, 373, 376],
    tier5_legendary: [144, 145, 146, 150, 151, 249, 250, 251, 380, 381, 382, 383, 384, 385, 386],
  };
  const imgCache = new Map();

  function getImg(src) {
    if (!imgCache.has(src)) {
      const img = new Image();
      img.src = src;
      imgCache.set(src, img);
    }
    const cached = imgCache.get(src);
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }

  function hashMonKey(mon) {
    let hash = 2166136261;
    const key = `${(mon && (mon.task_id || mon.dex_index || mon.name)) || ""}:${getMonPrimaryService(mon)}`;
    for (let i = 0; i < key.length; i++) {
      hash ^= key.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function getMonServiceCount(mon) {
    if (!mon || !Array.isArray(mon.services)) return 1;
    const real = mon.services.filter((s) => String(s || "").toLowerCase() !== "project");
    return Math.max(1, real.length);
  }

  function getMonPowerTier(mon) {
    if (!mon) return 1;
    if (typeof mon.power_tier === "number" && Number.isFinite(mon.power_tier)) {
      return Math.max(0, Math.min(5, Math.floor(mon.power_tier)));
    }
    if (typeof mon.starter_rank === "number" && mon.starter_rank < 10) return 0;
    const diff = String(mon.difficulty || "beginner").toLowerCase();
    const ttype = String(mon.task_type || "create").toLowerCase();
    if (diff === "advanced") {
      return ttype === "create" ? 4 : 5;
    }
    if (diff === "intermediate") {
      return ttype === "create" ? 3 : 4;
    }
    if (ttype === "debug") return 3;
    if (ttype === "modify") return 2;
    return 1;
  }

  function getSpriteIdForMon(mon) {
    if (!mon) return 25;
    if (
      typeof mon.pokemon_id === "number" &&
      mon.pokemon_id >= 1 &&
      mon.pokemon_id <= 386
    ) {
      return Math.floor(mon.pokemon_id);
    }
    const tier = getMonPowerTier(mon);
    const tierPools = [
      SPRITE_TIERS.tier0_101,
      SPRITE_TIERS.tier1_basic,
      SPRITE_TIERS.tier2_mid,
      SPRITE_TIERS.tier3_strong,
      SPRITE_TIERS.tier4_elite,
      SPRITE_TIERS.tier5_legendary,
    ];
    const pool = tierPools[tier] || SPRITE_TIERS.tier1_basic;
    return pool[hashMonKey(mon) % pool.length];
  }

  function getMonDisplayName(mon) {
    return getPokemonName(getSpriteIdForMon(mon));
  }

  function getMonLevel(mon) {
    if (!mon) return 5;
    if (typeof mon.level === "number" && mon.level > 0) {
      return Math.floor(mon.level);
    }
    const tier = getMonPowerTier(mon);
    const svcCount = getMonServiceCount(mon);
    if (tier === 0) {
      const rank =
        typeof mon.starter_rank === "number" && mon.starter_rank < 10
          ? mon.starter_rank
          : hashMonKey(mon) % 4;
      return 3 + rank; // Lv.3, Lv.4, Lv.5, Lv.6
    }
    const ranges = {
      1: [8, 14],
      2: [16, 22],
      3: [24, 34],
      4: [40, 52],
      5: [60, 75],
    };
    const [minLv, maxLv] = ranges[tier] || [8, 14];
    const span = maxLv - minLv;
    const svcBoost = Math.min(span, Math.max(0, svcCount - 1) * 2);
    const jitter = hashMonKey(mon) % Math.max(1, span - svcBoost + 1);
    return minLv + svcBoost + jitter;
  }

  function getMonPrimaryService(mon) {
    return (mon && mon.services && mon.services[0] ? mon.services[0] : "gcp").toLowerCase();
  }

  function getMonCp(mon) {
    if (mon && typeof mon.cp === "number" && mon.cp > 0) {
      return Math.floor(mon.cp);
    }
    const tier = getMonPowerTier(mon);
    const lv = getMonLevel(mon);
    const tierBase = [50, 95, 145, 210, 310, 440][tier] || 100;
    return Math.round(tierBase + lv * 4 + getMonServiceCount(mon) * 10);
  }

  function getTaskEaseScore(mon) {
    if (!mon) return 999;
    const tier = getMonPowerTier(mon);
    const lv = getMonLevel(mon);
    const svcCount = getMonServiceCount(mon);
    const starterTie =
      tier === 0 && typeof mon.starter_rank === "number" ? mon.starter_rank : 0;
    return tier * 100 + lv * 2 + svcCount * 3 + starterTie * 0.5;
  }

  function getBandRangeForDifficulty(mon, idx = null) {
    const tier = getMonPowerTier(mon);
    if (tier === 0) return idx === 0 ? [3, 5] : [4, 7];
    if (tier === 1) return [6, 11];
    if (tier === 2) return [11, 17];
    if (tier === 3) return [16, 23];
    if (tier === 4) return [21, 28];
    return [24, Infinity];
  }

  function pickBandSlot(slots, minDist, maxDist, placed) {
    const hasSpacing = (s) =>
      placed.every((p) => Math.hypot(s.col - p.col, s.row - p.row) >= 3);
    const inBand = slots.filter((s) => s.dist >= minDist && s.dist <= maxDist && hasSpacing(s));
    if (inBand.length > 0) return inBand[0];
    const anySpaced = slots.filter((s) => hasSpacing(s));
    if (anySpaced.length > 0) return anySpaced[0];
    return slots.find((s) => !placed.some((p) => p.col === s.col && p.row === s.row)) || slots[0];
  }

  const FEATURED_HABITAT_ROOMS = new Set([
    "D724", "LW332", "B002", "D001", "LW896", "LW007",
    "C112", "D114", "LW998", "LW214", "A001", "C005", "B004", "LW776",
  ]);

  function getEntityLocationClue(ent, sc = getScene()) {
    if (!ent || !sc) return "Campus";
    const rm = getRoomAt(ent.col, ent.row, sc);
    if (rm && (rm.code || rm.title)) {
      const rawTitle = String(rm.title || "")
        .replace(/[\u4e00-\u9fff\u3000-\u303f·]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const shortTitle = rawTitle ? rawTitle.split(" ").slice(0, 2).join(" ") : "";
      const combined = rm.code && shortTitle
        ? `${rm.code} ${shortTitle}`
        : (rm.code || shortTitle || "Room");
      const clipped = combined.length > 18 ? `${combined.slice(0, 17)}…` : combined;
      return `in ${clipped}`;
    }
    const scCols = getSceneCols(sc);
    const scRows = getSceneRows(sc);
    const iveSplit = sc.building === "BOTH" && sc.iveSpawn ? (sc.iveSplitCol || Math.floor(scCols * 0.68)) : null;
    if (iveSplit && ent.col >= iveSplit) {
      return ent.row < scRows / 2 ? "in IVE Wing N" : "in IVE Wing S";
    }
    if (sc.building === "BOTH") {
      return ent.row < scRows / 2 ? "HKDI North" : "HKDI South";
    }
    if (sc.building === "IVE") {
      return ent.row < scRows / 2 ? "IVE North" : "IVE South";
    }
    return ent.row < scRows / 2 ? "North Wing" : "South Wing";
  }

  function spawnMapEntities(preferred = null) {
    const sc = getScene();
    const stops = getActiveCloudStops();
    const sceneNpcs = getActiveNpcs();
    const landmarks = sc.gcpLandmarks || [];
    const activePickups = getActiveItemPickups(sc);
    const activeLoreEggs = getActiveLoreEggs(sc);
    const origin = sc.spawn || { col: state.player.col, row: state.player.row };
    const scCols = getSceneCols(sc);
    const scRows = getSceneRows(sc);
    const isUnifiedBig = scCols >= 100 || scRows >= 70;
    const targetCount = isUnifiedBig ? 15 : 8;
    const floorHabitat = getSceneHabitatGroup(sc);

    // Preserve backend encounter tokens when merging with state.dex
    const tokenByTaskId = new Map();
    for (const sp of state.sceneSpawns || []) {
      if (sp && sp.task_id && sp.encounter_token) {
        tokenByTaskId.set(sp.task_id, sp.encounter_token);
      }
    }

    const nativePool = [];
    const seenTaskIds = new Set();
    const addNative = (m) => {
      if (!m || !m.task_id || m.caught || seenTaskIds.has(m.task_id)) return;
      if (getHabitatSceneForMon(m) !== floorHabitat) return;
      seenTaskIds.add(m.task_id);
      const token = m.encounter_token || tokenByTaskId.get(m.task_id) || null;
      nativePool.push(token && !m.encounter_token ? { ...m, encounter_token: token } : m);
    };
    for (const m of state.sceneSpawns || []) addNative(m);
    for (const m of state.dex || []) addNative(m);

    let rawPool = nativePool;
    let isVisitorOnly = false;
    if (!rawPool.length && preferred) {
      rawPool = [preferred];
      isVisitorOnly = getHabitatSceneForMon(preferred) !== floorHabitat;
    }
    if (rawPool.length === 0) {
      if (state.dex.length === 0 && (state.sceneSpawns || []).length > 0) {
        rawPool = (state.sceneSpawns || []).filter((m) => m && !m.caught && m.task_id);
      } else {
        // At most 1 rare wandering visitor when 0 native uncaught CloudMon remain on this floor
        const otherUncaught = (state.dex || []).filter((m) => m && !m.caught && m.task_id);
        if (otherUncaught.length > 0) {
          const visitor = otherUncaught[Math.floor(Math.random() * otherUncaught.length)];
          rawPool = [visitor];
          isVisitorOnly = true;
        }
      }
    }
    if (rawPool.length === 0) {
      state.mapEntities = [];
      return;
    }

    // Genuine randomized subset & spawn ordering (keep G/F tier-0 starters included, shuffled)
    let chosenPool;
    if (floorHabitat === "cloudstarter" && rawPool.length > targetCount) {
      const starters = shuffleInPlace(rawPool.filter((m) => getMonPowerTier(m) === 0));
      const others = shuffleInPlace(rawPool.filter((m) => getMonPowerTier(m) !== 0));
      chosenPool = shuffleInPlace([...starters.slice(0, targetCount), ...others].slice(0, targetCount));
    } else {
      chosenPool = shuffleInPlace([...rawPool]).slice(0, targetCount);
    }

    if (preferred) {
      chosenPool = [preferred, ...chosenPool.filter(m => m.task_id !== preferred.task_id)].slice(0, targetCount);
    }

    // BFS from walkable origin so CloudMon never spawn inside unreachable voids or table legs
    const bfsSeed = isWalkableInScene(sc, origin.col, origin.row)
      ? origin
      : resolveWalkableTile(sc, origin.col, origin.row);
    const reachable = new Set();
    if (isWalkableInScene(sc, bfsSeed.col, bfsSeed.row)) {
      const q = [[bfsSeed.col, bfsSeed.row]];
      reachable.add(`${bfsSeed.col},${bfsSeed.row}`);
      for (let head = 0; head < q.length; head++) {
        const [cc, rr] = q[head];
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = cc + dc;
          const nr = rr + dr;
          const k = `${nc},${nr}`;
          if (!reachable.has(k) && isWalkableInScene(sc, nc, nr)) {
            reachable.add(k);
            q.push([nc, nr]);
          }
        }
      }
    }

    const isDoorBottleneck = (c, r) => {
      const up = sc.grid[r - 1]?.[c];
      const dn = sc.grid[r + 1]?.[c];
      const lt = sc.grid[r]?.[c - 1];
      const rt = sc.grid[r]?.[c + 1];
      return (up === "=" && dn === "=") || (lt === "=" && rt === "=");
    };

    const iveSplit = sc.building === "BOTH" && sc.iveSpawn ? (sc.iveSplitCol || Math.floor(scCols * 0.68)) : null;
    const hkdiMidCol = iveSplit ? Math.floor(iveSplit / 2) : Math.floor(scCols / 2);
    const midRow = Math.floor(scRows / 2);
    const getSectorKey = (c, r) => {
      if (iveSplit && c >= iveSplit) return r < midRow ? "IVE_N" : "IVE_S";
      const ns = r < midRow ? "N" : "S";
      const ew = c < hkdiMidCol ? "W" : "E";
      return iveSplit ? `HKDI_${ns}${ew}` : `${ns}${ew}`;
    };

    const slots = [];
    const roomBuckets = new Map();
    const sectorBuckets = new Map();

    for (let r = 2; r < scRows - 2; r++) {
      for (let c = 2; c < scCols - 2; c++) {
        const dist = Math.hypot(c - origin.col, r - origin.row);
        if (
          dist >= 3 &&
          reachable.has(`${c},${r}`) &&
          isWalkableInScene(sc, c, r) &&
          sc.grid[r][c] !== "G" &&
          !isDoorBottleneck(c, r) &&
          !stops.some((s) => s.col === c && s.row === r) &&
          !sceneNpcs.some((n) => n.col === c && n.row === r) &&
          !landmarks.some((lm) => lm.col === c && lm.row === r) &&
          !activePickups.some((it) => it.col === c && it.row === r) &&
          !activeLoreEggs.some((eg) => eg.col === c && eg.row === r) &&
          !(c === state.player.col && r === state.player.row)
        ) {
          const rm = getRoomAt(c, r, sc);
          const isEligibleRoom = Boolean(
            rm &&
            rm.code &&
            !/^(wc|lift|stair|corridor)/i.test(rm.code) &&
            !/lift\s*lobby|washroom|toilet/i.test(rm.title || "")
          );
          const sector = getSectorKey(c, r);
          const slot = { col: c, row: r, dist, roomCode: isEligibleRoom ? rm.code : null, sector };
          slots.push(slot);
          if (isEligibleRoom) {
            if (!roomBuckets.has(rm.code)) {
              roomBuckets.set(rm.code, { room: rm, slots: [] });
            }
            roomBuckets.get(rm.code).slots.push(slot);
          } else {
            if (!sectorBuckets.has(sector)) sectorBuckets.set(sector, []);
            sectorBuckets.get(sector).push(slot);
          }
        }
      }
    }

    if (slots.length === 0) {
      state.mapEntities = [];
      return;
    }

    // Fisher-Yates shuffle every room bucket, every open-area sector bucket, and the global fallback list
    for (const bucket of roomBuckets.values()) shuffleInPlace(bucket.slots);
    for (const arr of sectorBuckets.values()) shuffleInPlace(arr);
    const allShuffled = shuffleInPlace([...slots]);

    const visibleList = chosenPool.slice(0, Math.min(targetCount, slots.length));
    const roomQuota = roomBuckets.size > 0
      ? Math.min(visibleList.length, Math.max(1, Math.round(visibleList.length * 0.55)))
      : 0;
    const baseMinSpacing = isUnifiedBig ? 7 : 4;
    const spacingSteps = isUnifiedBig ? [7, 5, 3, 1] : [4, 3, 2, 1];

    const placed = [];
    const usedRoomCodes = new Set();
    const sectorOrder = shuffleInPlace(Array.from(sectorBuckets.keys()));
    let sectorCursor = 0;

    const pickFromListWithSpacing = (candList) => {
      for (const minSp of spacingSteps) {
        const match = candList.find((s) =>
          placed.every((p) => Math.hypot(s.col - p.col, s.row - p.row) >= minSp)
        );
        if (match) return match;
      }
      return null;
    };

    const pickRoomSlotForMon = (mon) => {
      const svcKey = String((getServiceInfo(getMonPrimaryService(mon)) || {}).key || "").toLowerCase();
      const unusedEntries = Array.from(roomBuckets.values()).filter((b) => !usedRoomCodes.has(b.room.code));
      const poolEntries = unusedEntries.length > 0 ? unusedEntries : Array.from(roomBuckets.values());
      const scored = poolEntries
        .map((b) => {
          let score = Math.random() * 2.5;
          if (b.room.gcpIcon && String(b.room.gcpIcon).toLowerCase() === svcKey) score += 3.0;
          if (FEATURED_HABITAT_ROOMS.has(b.room.code)) score += 1.8;
          return { bucket: b, score };
        })
        .sort((a, b) => b.score - a.score);

      for (const minSp of [baseMinSpacing, Math.max(3, baseMinSpacing - 2), 1]) {
        for (const { bucket } of scored) {
          const hit = bucket.slots.find((s) =>
            placed.every((p) => Math.hypot(s.col - p.col, s.row - p.row) >= minSp)
          );
          if (hit) {
            usedRoomCodes.add(bucket.room.code);
            return hit;
          }
        }
      }
      return null;
    };

    const pickOpenSectorSlot = () => {
      if (sectorOrder.length > 0) {
        for (let attempt = 0; attempt < sectorOrder.length; attempt++) {
          const secKey = sectorOrder[(sectorCursor + attempt) % sectorOrder.length];
          const secSlots = sectorBuckets.get(secKey) || [];
          const hit = secSlots.find((s) =>
            placed.every((p) => Math.hypot(s.col - p.col, s.row - p.row) >= baseMinSpacing)
          );
          if (hit) {
            sectorCursor = (sectorCursor + attempt + 1) % sectorOrder.length;
            return hit;
          }
        }
      }
      return pickFromListWithSpacing(allShuffled) || allShuffled[0];
    };

    // Interleave room-placed (~55%) and open-sector (~45%) slots across visibleList
    const roomSlotFlags = visibleList.map((_, i) => i < roomQuota);
    shuffleInPlace(roomSlotFlags);

    state.mapEntities = visibleList.map((mon, idx) => {
      let pos = null;
      if (roomSlotFlags[idx]) {
        pos = pickRoomSlotForMon(mon);
      }
      if (!pos) {
        pos = pickOpenSectorSlot();
      }
      placed.push(pos);
      return {
        mon,
        encounterToken: mon.encounter_token || tokenByTaskId.get(mon.task_id) || null,
        col: pos.col,
        row: pos.row,
        homeCol: pos.col,
        homeRow: pos.row,
        homeRoomCode: pos.roomCode || null,
        isWanderingVisitor: isVisitorOnly || (mon === preferred && getHabitatSceneForMon(mon) !== floorHabitat),
        x: pos.col * TILE_SIZE,
        y: pos.row * TILE_SIZE,
        targetCol: pos.col,
        targetRow: pos.row,
        moving: false,
        moveTimer: 55 + Math.floor(Math.random() * 95),
        dir: "down",
        stepFrame: 0,
        isBoss: mon.task_type === "modify" || mon.task_type === "debug",
        level: getMonLevel(mon),
        cp: getMonCp(mon),
        svc: getMonPrimaryService(mon),
      };
    });
  }

  // Retro Web Audio Engine (Unlock + 8-Bit BGM + Audible SFX)
  let stepSfxCounter = 0;

  function getDesiredBgmMode() {
    if (!document.getElementById("modal-battle").classList.contains("hidden")) return "battle";
    if (!document.getElementById("modal-arcade").classList.contains("hidden")) return "arcade";
    const floor = state.currentScene;
    return ["forest", "ridge", "sanctuary"].includes(floor) || floor.startsWith("f10_") ? "sky" : "overworld";
  }

  const soundEngine = createSoundEngine({
    getMode: () => state.soundMode,
    getBgmContext: getDesiredBgmMode,
  });

  function ensureAudioReady() {
    return soundEngine.ensureReady();
  }

  function syncBgm() {
    if (state.soundMode === "all" && soundEngine.isUnlocked()) soundEngine.startBgm();
  }

  function stopBgm() {
    soundEngine.stopBgm();
  }

  function playSfx(type, opts = {}) {
    soundEngine.playSfx(type, opts);
  }

  // HKDI & HKIIT Cloud Arcade
  const miniGames = createMiniGamesManager({
    onOpenModal: (id) => openModal(id),
    onCloseModal: (id) => closeModal(id),
    onReward: ({ title, rank, score, xp, cloudBalls, isFirstClear, isNewBest }) => {
      if (xp > 0) {
        state.bonusXp += xp;
        try {
          localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
        } catch {
          // Ignore storage error
        }
      }
      if (cloudBalls > 0) {
        state.cloudBalls += cloudBalls;
        try {
          localStorage.setItem("gcp_rpg_cloud_balls", String(state.cloudBalls));
        } catch {
          // Ignore storage error
        }
      }
      updateHud();
      spawnGcpConfetti(state.player.x + TILE_SIZE / 2, state.player.y + TILE_SIZE / 2, 28);
      const bonusTag = isFirstClear ? "First Clear!" : isNewBest ? "New High Score!" : "Practice Run";
      showDialogue(
        "🕹️ CLOUD ARCADE",
        `${title} — Rank ${rank} (${score} pts, ${bonusTag})! Earned +${xp} Bonus XP${cloudBalls > 0 ? ` & +${cloudBalls} Deploy Token${cloudBalls > 1 ? "s" : ""}` : ""}!`,
        "./assets/gcp-icons/gcp-cloud.svg"
      );
    },
    onGoToRoom: (station) => startAutoArcade(station),
    getIgnoreInterruptions: () => state.ignoreInterruptions,
    setIgnoreInterruptions: (val) => {
      state.ignoreInterruptions = Boolean(val);
      try {
        localStorage.setItem("gcp_rpg_ignore_interruptions", String(state.ignoreInterruptions));
      } catch {
        // Ignore storage error
      }
      if (state.ignoreInterruptions && state.chattingNpc) closeNpcChat();
      document.querySelectorAll(".hunt-quiet").forEach((cb) => {
        cb.checked = state.ignoreInterruptions;
      });
      campusChat?.setQuiet(state.ignoreInterruptions);
      if (autoHunt) autoHunt.steps = [];
    },
    playSfx: (type, opts) => playSfx(type, opts),
    prefersReducedMotion: () => prefersReducedMotion(),
    getStationsCatalog: () => {
      const list = [];
      const order = [
        state.currentScene,
        ...SCENE_ORDER.filter((sid) => sid !== state.currentScene),
      ];
      for (const sid of order) {
        const scObj = SCENES[sid];
        if (!scObj || !Array.isArray(scObj.minigameStations)) continue;
        for (const st of scObj.minigameStations) {
          list.push({
            ...st,
            sceneId: sid,
            sceneName: scObj.name,
            sceneShort: HABITAT_SHORT_FLOOR[sid] || scObj.floorCode || scObj.name,
          });
        }
      }
      return list;
    },
  });

  function spinCloudStop(stop) {
    const now = Date.now();
    const cooldownMs = 5 * 60 * 1000;
    const readyAt = state.stopCooldowns[stop.id] || 0;
    if (now < readyAt) {
      const secs = Math.ceil((readyAt - now) / 1000);
      showDialogue(stop.name, `CloudStop recharging! Ready in ${Math.floor(secs / 60)}m ${secs % 60}s.`);
      return;
    }
    state.stopCooldowns[stop.id] = now + cooldownMs;
    state.cloudBalls += 3;
    state.bonusXp += 10;
    localStorage.setItem("gcp_rpg_stop_cooldowns", JSON.stringify(state.stopCooldowns));
    localStorage.setItem("gcp_rpg_cloud_balls", String(state.cloudBalls));
    localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
    updateHud();
    playSfx("spin");
    showDialogue(stop.name, `Spun ${stop.name}! Received +3 DeployTokens and +10 Bonus XP!`);
  }

  let minimapTerrainCanvas = null;

  function buildOverworldMap() {
    [
      "./assets/overworld/outdoor.png",
      "./assets/overworld/flowers.png",
      "./assets/overworld/house.png",
      "./assets/overworld/center.png",
      "./assets/overworld/mart.png",
      "./assets/overworld/characters/player.png",
      "./assets/overworld/characters/prof.png",
      "./assets/overworld/characters/leader.png",
      "./assets/overworld/characters/rival.png",
      "./assets/overworld/characters/scout.png",
      "./assets/overworld/characters/nurse.png",
      "./assets/overworld/characters/hiker.png",
      ...TRAINERS.map(({ id }) => trainerSprite(id)),
      "./assets/props/arcade_cabinet.png",
      "./assets/gcp-icons/gcp-cloud.svg",
      "./assets/gcp-icons/gemma.svg",
      "./assets/gcp-icons/run.svg",
      "./assets/gcp-icons/iam.svg",
      "./assets/gcp-icons/storage.svg",
      "./assets/gcp-icons/vpc.svg",
      "./assets/gcp-icons/pubsub.svg",
      "./assets/gcp-icons/bigquery.svg",
      "./assets/gcp-icons/firestore.svg",
      "./assets/gcp-icons/scheduler.svg",
      "./assets/gcp-icons/secretmanager.svg",
      "./assets/gcp-icons/monitoring.svg",
      "./assets/gcp-icons/logging.svg",
      "./assets/gcp-icons/workflows.svg",
      "./assets/gcp-icons/gke.svg",
      "./assets/gcp-icons/compute.svg",
      "./assets/gcp-icons/cloudshell.svg",
      "./assets/gcp-icons/kms.svg",
      "./assets/gcp-icons/sql.svg",
      "./assets/gcp-icons/artifactregistry.svg",
      "./assets/gcp-icons/cloudbuild.svg",
      "./assets/gcp-icons/functions.svg",
      "./assets/gcp-icons/terraform.svg",
      "./assets/gcp-icons/loadbalancing.svg",
      "./assets/gcp-icons/cdn.svg",
      "./assets/gcp-icons/dns.svg",
      "./assets/gcp-icons/nat.svg",
      "./assets/gcp-icons/armor.svg",
      "./assets/gcp-icons/spanner.svg",
      "./assets/gcp-icons/dataflow.svg",
      "./assets/gcp-icons/dataproc.svg",
      "./assets/gcp-icons/eventarc.svg",
      "./assets/gcp-icons/apigee.svg",
      "./assets/gcp-icons/trace.svg",
      "./assets/gcp-icons/composer.svg",
    ].forEach((src) => getImg(src));
    buildMinimapTerrainCache();
  }

  function buildMinimapTerrainCache() {
    const sc = getScene();
    const scCols = getSceneCols(sc);
    const scRows = getSceneRows(sc);
    const mm = document.createElement("canvas");
    mm.width = 160;
    mm.height = 106;
    const mctx = mm.getContext("2d");
    const sx = mm.width / scCols;
    const sy = mm.height / scRows;
    const colorMap = {
      "#": "#0f172a", // Atrium void / diagrid
      "=": "#475569", // Architectural wall
      ".": "#cbd5e1", // Open plaza / roof terrace
      ":": "#e2e8f0", // Corridor / Design Boulevard
      A: "#fde047",   // HKDI Tower A (Yellow)
      B: "#93c5fd",   // HKDI Tower B (Blue)
      C: "#86efac",   // HKDI Tower C (Green)
      D: "#fdba74",   // HKDI Tower D (Peach)
      L: "#f8fafc",   // IVE (Lee Wai Lee) Wing (White)
      K: "#38bdf8",   // Skybridge
      E: "#06b6d4",   // Iconic Sky Escalator (天梯)
      W: "#0284c7",   // D114 Swimming Pool
      Q: sc.courtType === "tennis" ? "#0d9488" : "#ea580c", // Tennis / Basketball Court
      N: "#0d9488",   // Solid Tennis Net (LW998)
      P: "#b45309",   // Solid Prop Obstacle (9/F BBQ Grill)
      t: "#22c55e",   // Encounter lawn / lab zone
      G: "#f43f5e",   // Floor transfer gate / lift
    };
    for (let r = 0; r < scRows; r++) {
      for (let c = 0; c < scCols; c++) {
        const ch = sc.grid[r][c];
        mctx.fillStyle = colorMap[ch] || "#cbd5e1";
        mctx.fillRect(Math.floor(c * sx), Math.floor(r * sy), Math.ceil(sx), Math.ceil(sy));
      }
    }
    minimapTerrainCanvas = mm;
  }

  function isWalkableInScene(sc, col, row) {
    const scCols = getSceneCols(sc);
    const scRows = getSceneRows(sc);
    if (col < 0 || col >= scCols || row < 0 || row >= scRows) return false;
    const ch = sc.grid[row][col];
    if (ch === "#" || ch === "=" || ch === "T" || ch === "W" || ch === "f" || ch === "s" || ch === "N" || ch === "P") return false;
    const solidKeys = getSceneSolidTileKeys(sc, TILE_SIZE);
    if (solidKeys && solidKeys.has(`${col},${row}`)) return false;
    for (const b of sc.buildings || []) {
      if (col >= b.col && col < b.col + b.wCols && row >= b.row && row < b.row + b.hRows) {
        return false;
      }
    }
    return true;
  }

  function isWalkable(col, row) {
    const sc = getScene();
    if (!isWalkableInScene(sc, col, row)) return false;
    if (getActiveNpcs().some((n) => n.col === col && n.row === row)) return false;
    return true;
  }

  function isPlayerWalkable(col, row) {
    return state.ignoreInterruptions ? isWalkableInScene(getScene(), col, row) : isWalkable(col, row);
  }

  function resolveWalkableTile(sc, col, row) {
    if (!sc) return { col: col || 0, row: row || 0 };
    const npcs = sc._npcRuntime || [...(sc.npc ? [sc.npc] : []), ...(sc.npcs || [])];
    const isClear = (c, r) =>
      isWalkableInScene(sc, c, r) && !npcs.some((n) => n.col === c && n.row === r);
    if (Number.isInteger(col) && Number.isInteger(row) && isClear(col, row)) {
      return { col, row };
    }
    if (sc.spawn && isClear(sc.spawn.col, sc.spawn.row)) {
      return { col: sc.spawn.col, row: sc.spawn.row };
    }
    const scCols = getSceneCols(sc);
    const scRows = getSceneRows(sc);
    const startC = Math.max(0, Math.min(scCols - 1, Number.isInteger(col) ? col : (sc.spawn?.col ?? Math.floor(scCols / 2))));
    const startR = Math.max(0, Math.min(scRows - 1, Number.isInteger(row) ? row : (sc.spawn?.row ?? Math.floor(scRows / 2))));
    const visited = new Uint8Array(scCols * scRows);
    const q = [[startC, startR]];
    visited[startR * scCols + startC] = 1;
    let head = 0;
    while (head < q.length) {
      const [cc, rr] = q[head++];
      if (isClear(cc, rr) && sc.grid[rr]?.[cc] !== "G") {
        return { col: cc, row: rr };
      }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = cc + dc;
        const nr = rr + dr;
        if (nc < 0 || nc >= scCols || nr < 0 || nr >= scRows) continue;
        const idx = nr * scCols + nc;
        if (!visited[idx]) {
          visited[idx] = 1;
          q.push([nc, nr]);
        }
      }
    }
    return sc.spawn ? { col: sc.spawn.col, row: sc.spawn.row } : { col: startC, row: startR };
  }

  function placePlayer({ col, row }) {
    Object.assign(state.player, {
      col, row, targetCol: col, targetRow: row,
      x: col * TILE_SIZE, y: row * TILE_SIZE, moving: false,
    });
    state.buddyFrom = null;
    state.buddyTrail = null;
    state.cheerUntil = 0;
    campusRoom?.move();
  }

  function switchScene(sceneId, targetCol = null, targetRow = null, arrivalSpawns = null) {
    const sc = SCENES[sceneId];
    if (!sc) return;
    clearMovementKeys();
    if (!arrivalSpawns) clearClickMove();
    state.dustPuffs.length = 0;
    if (state.replacementTimer) {
      clearTimeout(state.replacementTimer);
      state.replacementTimer = null;
    }
    state.currentScene = sc.id;
    state.currentZone = sc.name;
    const rawCol = targetCol !== null ? targetCol : sc.spawn.col;
    const rawRow = targetRow !== null ? targetRow : sc.spawn.row;
    placePlayer(resolveWalkableTile(sc, rawCol, rawRow));
    closeNpcChat();
    state.sceneSpawns = arrivalSpawns || [];
    spawnMapEntities(arrivalSpawns?.[0]);
    if (!arrivalSpawns) fetchSceneSpawns(sc.id);
    buildMinimapTerrainCache();
    updateHud();
    updateNearbyRadar();
    syncBgm();
    playSfx("gate");
    showZoneEntryBanner(sc.id);
    showDialogue("GATE TRANSIT", `Arrived at ${sc.name}!`);
  }

  let zoneBannerTimer = null;
  function showZoneEntryBanner(sceneId) {
    const banner = document.getElementById("zone-entry-banner");
    const sc = SCENES[sceneId];
    const meta = SCENE_GCP_META[sceneId];
    const dom = FLOOR_GCP_DOMAINS[sceneId] || null;
    if (!banner || !sc || (!meta && !dom)) return;
    const iconEl = document.getElementById("zone-entry-icon");
    const nameEl = document.getElementById("zone-entry-name");
    const gcpZoneEl = document.getElementById("zone-entry-gcp-zone");
    const svcsEl = document.getElementById("zone-entry-services");
    if (iconEl) iconEl.src = dom ? `./assets/gcp-icons/${dom.primarySvc}.svg` : meta.icon;
    if (nameEl) nameEl.textContent = sc.name;
    if (gcpZoneEl) gcpZoneEl.textContent = dom ? dom.zoneTag : meta.gcpZone;
    if (svcsEl) svcsEl.textContent = dom ? `${dom.domain} — ${dom.subtitle}` : meta.gcpServicesLabel;
    banner.classList.remove("hidden");
    if (zoneBannerTimer) clearTimeout(zoneBannerTimer);
    zoneBannerTimer = setTimeout(() => {
      banner.classList.add("hidden");
    }, 3000);
  }

  // API Helpers
  function defaultLabRegion() {
    return state.authConfig?.default_region || "asia-east2";
  }

  function isFirebaseAuthActive() {
    return Boolean(
      state.authConfig &&
      state.authConfig.auth_mode === "firebase" &&
      state.authConfig.api_key
    );
  }

  function isLocalAuthActive() {
    return Boolean(state.authConfig && state.authConfig.auth_mode === "local");
  }

  function isExamModeActive() {
    return Boolean(state.authConfig && state.authConfig.exam_mode === true);
  }

  function formatTrainerHandle(raw) {
    const str = String(raw || "").trim();
    if (!str) return "Not signed in";
    const local = str.includes("@") ? (str.split("@")[0] || str) : str;
    return local.length > 16 ? `${local.slice(0, 15)}…` : local;
  }

  function updateTrainerHudLabel() {
    const full = state.trainerName || (isFirebaseAuthActive() ? state.trainerEmail : isLocalAuthActive() ? state.devUser : "");
    elHudTrainer.textContent = formatTrainerHandle(full);
    elHudTrainer.title = full;
  }

  function updateAuthUi() {
    syncCampusRoomHud();
    const signOutBtn = document.getElementById("btn-sign-out");
    if (isFirebaseAuthActive() && state.idToken) {
      signOutBtn.classList.remove("hidden");
    } else {
      signOutBtn.classList.add("hidden");
    }
    updateTrainerHudLabel();

    const devUserField = document.getElementById("field-dev-user");
    if (devUserField) {
      devUserField.classList.toggle("hidden", !isLocalAuthActive());
    }
    const resetBox = document.querySelector(".dex-reset-box");
    if (resetBox) {
      resetBox.classList.toggle("hidden", !(state.authConfig && state.authConfig.allow_student_reset === true));
    }
    updateSignInModeUi();
  }

  function updateSignInModeUi() {
    const allowSignup = Boolean(state.authConfig && state.authConfig.allow_self_signup === true);
    if (!allowSignup) state.authFormMode = "signin";

    const closedNote = document.getElementById("signin-closed-note");
    const modeTabs = document.getElementById("signin-mode-tabs");
    const tabSignin = document.getElementById("tab-auth-signin");
    const tabSignup = document.getElementById("tab-auth-signup");
    const confirmField = document.getElementById("field-signin-confirm");
    const confirmInput = document.getElementById("input-signin-confirm");
    const submitBtn = document.getElementById("btn-signin-submit");
    const passInput = document.getElementById("input-signin-password");

    if (closedNote) closedNote.classList.toggle("hidden", allowSignup);
    if (modeTabs) modeTabs.classList.toggle("hidden", !allowSignup);

    const isSignup = allowSignup && state.authFormMode === "signup";
    if (tabSignin) tabSignin.classList.toggle("active", !isSignup);
    if (tabSignup) tabSignup.classList.toggle("active", isSignup);
    if (confirmField) confirmField.classList.toggle("hidden", !isSignup);
    if (confirmInput) confirmInput.required = isSignup;
    if (passInput) passInput.autocomplete = isSignup ? "new-password" : "current-password";
    if (submitBtn) submitBtn.textContent = isSignup ? "Create Account" : "Sign In";
  }

  async function fetchAuthConfig() {
    try {
      const res = await fetch(`${API_BASE}/api/auth/config`);
      if (res.ok) {
        const data = await res.json();
        state.authConfig = {
          default_region: data.default_region || "asia-east2",
          auth_mode: data.auth_mode || "firebase",
          api_key: data.api_key || "",
          auth_domain: data.auth_domain || "",
          trainer_name_suggestions: Array.isArray(data.trainer_name_suggestions) ? data.trainer_name_suggestions : [],
          allow_self_signup: Boolean(data.allow_self_signup === true),
          exam_mode: Boolean(data.exam_mode === true),
          allow_student_reset: Boolean(data.allow_student_reset === true),
        };
        state.authConfigError = false;
      } else {
        state.authConfig = { auth_mode: "firebase", api_key: "", auth_domain: "", allow_self_signup: false, exam_mode: false, allow_student_reset: false };
        state.authConfigError = true;
      }
    } catch (err) {
      console.warn("Could not fetch /api/auth/config (fail-closed):", err);
      state.authConfig = { auth_mode: "firebase", api_key: "", auth_domain: "", allow_self_signup: false, exam_mode: false, allow_student_reset: false };
      state.authConfigError = true;
    }
    updateAuthUi();
  }

  function validateSignupPassword(password, confirmPassword) {
    if (password.length < 12) {
      throw new Error("Password must be at least 12 characters.");
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      throw new Error("Password must include uppercase, lowercase, number, and symbol.");
    }
    if (password !== confirmPassword) {
      throw new Error("Passwords do not match.");
    }
  }

  const authSession = createAuthSession();

  async function signUpWithPassword(email, password) {
    const session = authSession.change();
    const apiKey = state.authConfig.api_key;
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const data = await res.json();
    session.throwIfAborted();
    if (!res.ok) {
      const msg = (data.error && data.error.message) || `Sign-up failed (${res.status})`;
      throw new Error(msg);
    }
    authSession.change();
    state.idToken = data.idToken || "";
    state.refreshToken = data.refreshToken || "";
    state.trainerEmail = data.email || email;
    sessionStorage.setItem("gcp_rpg_id_token", state.idToken);
    sessionStorage.setItem("gcp_rpg_refresh_token", state.refreshToken);
    sessionStorage.setItem("gcp_rpg_trainer_email", state.trainerEmail);
    updateAuthUi();
  }

  async function signInWithPassword(email, password) {
    const session = authSession.change();
    const apiKey = state.authConfig.api_key;
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
      apiKey
    )}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const data = await res.json();
    session.throwIfAborted();
    if (!res.ok) {
      const msg = (data.error && data.error.message) || `Sign-in failed (${res.status})`;
      throw new Error(msg);
    }
    authSession.change();
    state.idToken = data.idToken || "";
    state.refreshToken = data.refreshToken || "";
    state.trainerEmail = data.email || email;
    sessionStorage.setItem("gcp_rpg_id_token", state.idToken);
    sessionStorage.setItem("gcp_rpg_refresh_token", state.refreshToken);
    sessionStorage.setItem("gcp_rpg_trainer_email", state.trainerEmail);
    updateAuthUi();
  }

  function signOutTrainer() {
    authSession.change();
    resetTrainerProfile();
    state.idToken = "";
    state.refreshToken = "";
    state.trainerEmail = "";
    state.accountStatusLoaded = false;
    state.account = null;
    state.graderServiceAccount = "";
    state.setupPolicy = null;
    state.ownershipLabel = "";
    state.dex = [];
    state.marksByTask = {};
    state.totalMarks = 0;
    sessionStorage.removeItem("gcp_rpg_id_token");
    sessionStorage.removeItem("gcp_rpg_refresh_token");
    sessionStorage.removeItem("gcp_rpg_trainer_email");
    const adminBtn = document.getElementById("btn-admin-console");
    if (adminBtn) adminBtn.classList.add("hidden");
    try {
      localStorage.removeItem("gcp_rpg_id_token");
      localStorage.removeItem("gcp_rpg_refresh_token");
      localStorage.removeItem("gcp_rpg_trainer_email");
    } catch {
      // Ignore storage access errors
    }
    updateAuthUi();
    updateConnectUi();
    updateHud();
    if (isFirebaseAuthActive()) {
      const banner = document.getElementById("signin-status-banner");
      banner.className = "status-banner status-idle";
      banner.textContent = "Signed out. Please sign in with your Trainer credentials.";
      openModal("modal-signin");
    }
  }

  function getAuthHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (isLocalAuthActive()) {
      if (state.devUser) {
        headers["X-Dev-User"] = state.devUser;
      }
    } else if (state.idToken) {
      headers["Authorization"] = `Bearer ${state.idToken}`;
    }
    return headers;
  }

  async function apiFetch(path, options = {}, _retried = false, session = authSession.signal) {
    session.throwIfAborted();
    const headers = getAuthHeaders();
    const { optional = false, withHeaders = false, ...init } = options;
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...headers, ...(options.headers || {}) },
    });
    const text = await res.text();
    session.throwIfAborted();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { detail: text };
    }
    if (res.status === 401 && isFirebaseAuthActive()) {
      if (!_retried && (await refreshFirebaseToken(state, session, options.signal))) {
        return apiFetch(path, options, true, session);
      }
      session.throwIfAborted();
      options.signal?.throwIfAborted();
      if (!optional) signOutTrainer();
      throw new Error(data.detail || "Session expired. Please sign in again.");
    }
    if (!res.ok) {
      throw new Error(data.detail || `HTTP ${res.status}`);
    }
    return withHeaders ? { data, headers: res.headers } : data;
  }

  // DOM Elements
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const roomUrl = roomEndpoint(window.POCKET_RPG_ROOM_URL);
  const campusRoom = roomUrl && typeof WebSocket === "function" ? new CampusRoom({
    url: roomUrl, eligible: canJoinCampusRoom, getGame: () => state.gameId,
    request: async (path, options) => {
      const { data, headers } = await apiFetch(path, { ...options, optional: true, withHeaders: true });
      return { ...data, windowTag: headers.get("ETag") };
    },
    getPosition: () => {
      const { col, row, dir, moving } = state.player;
      const inLab = !document.getElementById("modal-battle").classList.contains("hidden");
      const area = getRoomAt(col, row);
      const room = area ? `r${area.col}_${area.row}` : "common";
      return { floor: state.currentScene, room, col, row, dir, moving: moving && !inLab, inLab };
    },
    getBounds: () => ({ cols: getSceneCols(), rows: getSceneRows() }),
    onChat: (frame) => campusChat.receive(frame),
    onSpaceChange: () => campusChat.resetSpace(),
    onSocial: (profile, rejected) => {
      campusChat.setPolicy(profile, rejected);
      const reason = rejected !== "name" || !profile ? "" : profile.gemma ?
        "The room didn't approve that name. " : "This room can only show suggested names or a random nickname. ";
      document.getElementById("campus-name-status").textContent = !profile ? "" :
        `${reason}Classmates see: ${profile.name}.`;
    },
    onChange: (phase, note, count) => {
      const busy = [...campusRoom.peers.values()].filter((p) => p.inLab).map((p) => p.name || "Classmate");
      document.getElementById("nearby-lab-status").textContent = busy.length ? `In a lab: ${busy.join(", ")}.` : "";
      campusChat.setOnline(phase === "online" && !!campusRoom.social);
      paintCampusEntrance();
    },
  }) : null;
  const campusChat = campusRoom && mountCampusChat((frame) => campusRoom.sendChat(frame), () => !isAnyModalOpen());
  let nameVersion = 0;
  function applyTrainerName(name) {
    state.trainerName = typeof name === "string" ? name : "";
    updateTrainerHudLabel();
    campusRoom?.setTrainerName(state.trainerName);
  }
  const trainerPicker = mountTrainerPicker({
    getTrainer: () => state.trainerAvatar,
    getName: () => state.trainerName,
    canRename: () => isLocalAuthActive() || (isFirebaseAuthActive() && !!state.idToken),
    nameSuggestions: () => state.authConfig?.trainer_name_suggestions || [],
    rename: async name => {
      const session = authSession.signal;
      const signal = AbortSignal.any([session, AbortSignal.timeout(15_000)]);
      const result = await apiFetch("/api/trainer/name", {
        method: "PUT", body: JSON.stringify({ name }), optional: true, signal,
      });
      const savedName = typeof result?.name === "string" && result.name.trim() ? result.name.trim() : name;
      nameVersion++;
      applyTrainerName(savedName);
    },
    choose: async (id) => {
      const session = authSession.signal;
      const signal = AbortSignal.any ? AbortSignal.any([session, AbortSignal.timeout(15_000)]) : session;
      const { avatar } = await apiFetch("/api/trainer/appearance", {
        method: "PUT", body: JSON.stringify({ avatar: id }), optional: true, signal,
      });
      if (!knownTrainer(avatar)) throw new Error("Unknown trainer");
      const prevAvatar = state.trainerAvatar;
      state.trainerAvatar = avatar;
      if (prevAvatar && prevAvatar !== avatar && campusRoom?.session) {
        campusRoom.leave("Updating trainer appearance…");
        campusRoom.join();
      }
      return avatar;
    },
    reloadProfile: refreshAuthProfile,
    suggest: (description, current, history) => localAi.suggestTrainer(description, current, history),
    suggestNames: (current, exclude, history) => localAi.suggestTrainerNames(current, exclude, 5, history),
    fetchTakenNames: async () => {
      try {
        const res = await apiFetch("/api/trainer/names", { optional: true });
        return Array.isArray(res?.taken) ? res.taken : [];
      } catch {
        return [];
      }
    },
    beforeOpen: () => {
      if (isAnyModalOpen()) return false;
      campusChat?.minimize();
      clearMovementKeys();
      clearClickMove();
      return true;
    },
    onProfileChange: syncCampusRoomHud,
  });

  function resetTrainerProfile() {
    nameVersion++;
    applyTrainerName("");
    state.trainerAvatar = initialTrainerPreview();
    trainerPicker.reset();
  }

  function canJoinCampusRoom() {
    return !state.authConfigError && !isExamModeActive() &&
      isFirebaseAuthActive() && !!state.idToken;
  }

  let soloMode = false;
  function syncCampusRoomHud() {
    campusRoom?.follow(!soloMode && canJoinCampusRoom() && trainerPicker.hasSaved());
    paintCampusEntrance();
  }

  let mapBlocked = true;
  function paintCampusEntrance() {
    const online = !soloMode && campusRoom?.phase === "online";
    const hasAccount = canJoinCampusRoom(), needsTrainer = hasAccount && !!campusRoom && !trainerPicker.hasSaved();
    const unblocked = online || soloMode || (hasAccount && !!campusRoom && trainerPicker.hasSaved() && !campusRoom?.replaced);
    const note = soloMode ? "Solo mode" :
      online ? `Online · ${campusRoom.peers.size} nearby` :
      isExamModeActive() ? "Campus is closed for the exam. Use CloudDex for your assigned labs." :
      !hasAccount ? "Sign in with your class account to enter the shared campus." :
      !campusRoom ? "Campus has not been configured on this host. Contact your instructor." :
      needsTrainer ? "Create your trainer to appear automatically alongside nearby classmates." :
      campusRoom.phase === "joining" ? "Connecting to campus…" : campusRoom.phase === "retrying" ? "Reconnecting to campus…" :
      campusRoom.note || "Waiting for campus connection…";
    const uiLang = getUiLanguage();
    const hud = document.getElementById("campus-room-hud");
    hud.classList.toggle("hidden", !hasAccount || !campusRoom);
    document.getElementById("campus-room-status").textContent = soloMode
      ? tUi("hud.solo_mode", uiLang)
      : online
        ? note
        : (campusRoom?.note && /closed/i.test(campusRoom.note) ? tUi("hud.solo_closed", uiLang) : tUi("hud.campus_waiting", uiLang));
    const modeBtn = document.getElementById("btn-campus-mode");
    if (modeBtn) {
      modeBtn.classList.toggle("hidden", !hasAccount || !campusRoom || needsTrainer);
      modeBtn.textContent = soloMode ? tUi("hud.join_campus", uiLang) : tUi("hud.solo_mode", uiLang);
    }
    const gate = document.getElementById("campus-gate");
    document.getElementById("campus-gate-note").textContent = unblocked ? "" : note;
    const action = document.getElementById("campus-gate-action");
    action.classList.toggle("hidden", unblocked);
    action.textContent = needsTrainer
      ? tUi("campus_gate.create_trainer", uiLang)
      : campusRoom?.replaced
        ? tUi("campus_gate.use_this_tab", uiLang)
        : tUi("campus_gate.play_solo", uiLang);
    gate.classList.toggle("hidden", unblocked);
    for (const child of gate.parentElement.children) if (child !== gate) child.inert = !unblocked;
    if (!mapBlocked && !unblocked) {
      clearMovementKeys();
      clearClickMove();
      if (state.player.moving) placePlayer(state.player);
    }
    mapBlocked = !unblocked;
  }

  const elHudZone = document.getElementById("hud-zone-label");
  const elHudCaught = document.getElementById("hud-caught");
  const elHudXp = document.getElementById("hud-xp");
  const elHudTrainer = document.getElementById("hud-trainer");
  const btnConnectGcp = document.getElementById("btn-connect-gcp");
  const btnConnectLabel = document.getElementById("btn-connect-label");
  const elDialogueBox = document.getElementById("overworld-dialogue");
  const elDialogueSpeaker = document.getElementById("dialogue-speaker");
  const elDialogueText = document.getElementById("dialogue-text");
  const elEncounterFlash = document.getElementById("encounter-flash");

  // Modal helpers
  function isAnyModalOpen() {
    if (trainerPicker.isOpen()) return true;
    return ["modal-battle", "modal-connect", "modal-dex", "modal-signin", "modal-story", "modal-buddy", "modal-lift", "modal-tour3d", "modal-gcp-quiz", "modal-concept-speak", "modal-arcade", "modal-champion"].some((id) => {
      const el = document.getElementById(id);
      return el && !el.classList.contains("hidden");
    });
  }

  const lastFocusedByModal = Object.create(null);
  let arenaFeedbackTimer = null;
  let activeLiftShaft = null;
  let dismissedLiftGate = null;

  function isLiftGate(gate) {
    if (!gate) return false;
    if (gate.gateType === "lift") return true;
    if (gate.gateType) return false;
    const lbl = gate.label || "";
    if (/天梯|escalator|stair|樓梯|天橋|bridge|廣場|courtyard/i.test(lbl)) return false;
    return /lift|電梯|升降機/i.test(lbl);
  }

  function prefersReducedMotion() {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function triggerArenaFeedback(arenaEl, { shake = false, flash = false, durationMs = 320 } = {}) {
    if (!arenaEl || prefersReducedMotion()) return;
    if (arenaFeedbackTimer) {
      clearTimeout(arenaFeedbackTimer);
      arenaFeedbackTimer = null;
    }
    arenaEl.classList.remove("arena-shake", "arena-flash");
    void arenaEl.offsetWidth;
    if (shake) arenaEl.classList.add("arena-shake");
    if (flash) arenaEl.classList.add("arena-flash");
    arenaFeedbackTimer = setTimeout(() => {
      arenaEl.classList.remove("arena-shake", "arena-flash");
      arenaFeedbackTimer = null;
    }, durationMs);
  }

  function openModal(id) {
    clearMovementKeys();
    clearClickMove();
    state.dustPuffs.length = 0;
    const modal = document.getElementById(id);
    if (!modal) return;
    campusChat?.minimize();
    if (document.activeElement && !modal.contains(document.activeElement)) {
      lastFocusedByModal[id] = document.activeElement;
    }
    modal.classList.remove("hidden");
    if (id === "modal-battle") campusRoom?.move();
    if (id === "modal-battle" || id === "modal-arcade") syncBgm();
    const firstFocusable = id === "modal-signin" ? document.getElementById("input-signin-email")
      : id === "modal-connect" && !state.account
      ? modal.querySelector("#btn-copy-tf:not([disabled]), #btn-open-cloudshell")
      : modal.querySelector(
      "button:not([disabled]):not(.hidden), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])"
    );
    if (firstFocusable && typeof firstFocusable.focus === "function") {
      firstFocusable.focus({ preventScroll: true });
    }
  }
  function closeModal(id) {
    clearMovementKeys();
    const modal = document.getElementById(id);
    if (modal) {
      if (document.activeElement && modal.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      modal.classList.add("hidden");
    }
    if (id === "modal-buddy" && state.buddyPickerForEncounter) {
      // Closing the encounter partner modal without picking a partner cancels the encounter in 1 click
      state.buddyPickerForEncounter = false;
      const battleModal = document.getElementById("modal-battle");
      if (battleModal && !battleModal.classList.contains("hidden")) {
        battleModal.classList.add("hidden");
        stopSessionStatusPolling();
        syncBgm();
      }
    }
    if (id === "modal-battle") stopSessionStatusPolling();
    if (id === "modal-gcp-quiz") oralQuizController?.stopVoiceCapture?.();
    if (id === "modal-concept-speak") conceptSpeechController?.stopVoiceCapture?.();
    if (id === "modal-battle" || id === "modal-buddy") campusRoom?.move();
    if (id === "modal-battle" || id === "modal-arcade") syncBgm();
    if (id === "modal-tour3d") {
      const frame = document.getElementById("tour3d-iframe");
      if (frame) frame.src = "about:blank";
    }
    if (id === "modal-lift") {
      const nearLift = getNearGate();
      const shaftToExit = activeLiftShaft || (nearLift && nearLift.shaft) || null;
      activeLiftShaft = null;
      if (nearLift && isLiftGate(nearLift)) {
        dismissedLiftGate = nearLift;
        if (shaftToExit) {
          const exitPos = getShaftLandingPos(state.currentScene, shaftToExit);
          if (exitPos && isWalkable(exitPos.col, exitPos.row)) {
            placePlayer(exitPos);
            updateBuddyHud();
            dismissedLiftGate = null;
          }
        }
      }
    }
    const prevFocus = lastFocusedByModal[id];
    delete lastFocusedByModal[id];
    if (!isAnyModalOpen() && canvas) {
      canvas.focus({ preventScroll: true });
    } else if (prevFocus && document.body.contains(prevFocus) && typeof prevFocus.focus === "function" && !prevFocus.disabled) {
      prevFocus.focus({ preventScroll: true });
    }
  }

  function renderCampusLiftModal(shaft = null) {
    const body = document.getElementById("lift-matrix-body");
    if (!body) return;
    const pCol = state.player.col;
    const fromCtx = getActiveBuildingContext(state.currentScene, pCol);
    const effectiveBuilding = shaft ? (shaft === "LW" ? "IVE" : "HKDI") : fromCtx.building;
    const noticeEl = document.getElementById("lift-shaft-notice");
    if (noticeEl) {
      noticeEl.textContent = getLiftShaftNotice(state.currentScene, pCol, shaft);
    }
    const canReachFloor = (sid, colKey = null) => {
      if (!sid || !SCENES[sid]) return false;
      if (shaft) {
        if (colKey && colKey !== shaft) return false;
        return canShaftReachScene(shaft, sid);
      }
      return canLiftReachScene(state.currentScene, sid, pCol);
    };
    const renderLinkCell = (linkType) => {
      if (linkType === "bridge") {
        return `<div class="lift-link-cell lift-link-bridge" title="天橋貫通 HKDI ↔ IVE (可直接步行過天橋)">🌉</div>`;
      }
      if (linkType === "courtyard") {
        return `<div class="lift-link-cell lift-link-courtyard" title="地面露天廣場貫通 HKDI ↔ IVE (無天橋)">🚶</div>`;
      }
      return `<div class="lift-link-cell lift-link-gap" title="兩座大樓此層不相通">—</div>`;
    };
    body.innerHTML = CAMPUS_LIFT_ROWS.map((row) => {
      if (row.span === "dual") {
        const hkdiCur = state.currentScene === row.hkdiSceneId;
        const hkdiOk = effectiveBuilding === "HKDI" && canReachFloor(row.hkdiSceneId);
        const iveCur = state.currentScene === row.iveSceneId;
        const iveOk = effectiveBuilding === "IVE" && canReachFloor(row.iveSceneId);
        const hkdiTip = hkdiOk ? row.hkdiLabel : "你現正位於 IVE 李惠利大樓 — 請行地面廣場或天橋過 HKDI 再搭電梯";
        const iveTip = iveOk ? row.iveLabel : "你現正位於 HKDI 大樓 — 請行地面廣場或天橋過 IVE 李惠利再搭電梯";
        return `<div class="lift-row">
          <div class="lift-floor-tag">${escapeHtml(row.floor)}</div>
          <button type="button" class="lift-btn lift-btn-hkdi${hkdiCur ? " is-current" : ""}${hkdiOk ? "" : " is-locked"}" ${hkdiOk ? "" : "disabled"} data-lift-scene="${escapeHtml(row.hkdiSceneId)}" data-lift-shaft="${escapeHtml(shaft || "")}" title="${escapeHtml(hkdiTip)}">
            <span>${hkdiOk ? "" : "🔒 "}${escapeHtml(row.hkdiLabel)}</span><span class="lift-bridge-pill">HKDI</span>
          </button>
          ${renderLinkCell(row.linkType)}
          <button type="button" class="lift-btn lift-btn-ive lift-btn-lw${iveCur ? " is-current" : ""}${iveOk ? "" : " is-locked"}" ${iveOk ? "" : "disabled"} data-lift-scene="${escapeHtml(row.iveSceneId)}" data-lift-shaft="LW" title="${escapeHtml(iveTip)}">${iveOk ? escapeHtml(row.iveLabel) : `🔒 ${escapeHtml(row.iveLabel)}`}</button>
        </div>`;
      }
      if (row.span === "full") {
        const isCur = state.currentScene === row.sceneId;
        const ok = canReachFloor(row.sceneId);
        const sideBadge = shaft
          ? `<span class="lift-bridge-pill">${shaft === "LW" ? "IVE 電梯" : `LIFT ${shaft}`}</span>`
          : effectiveBuilding === "IVE"
            ? `<span class="lift-bridge-pill">IVE 電梯落客</span>`
            : `<span class="lift-bridge-pill">HKDI 電梯</span>`;
        const linkBadge =
          row.linkType === "courtyard" || !row.bridge
            ? `<span class="lift-bridge-pill" style="opacity:0.8">🚶 Open Courtyard 露天廣場</span>`
            : `<span class="lift-bridge-pill">🌉 Link-Bridge 天橋相通</span>`;
        return `<div class="lift-row">
          <div class="lift-floor-tag">${escapeHtml(row.floor)}</div>
          <button type="button" class="lift-btn lift-btn-full${isCur ? " is-current" : ""}${ok ? "" : " is-locked"}" ${ok ? "" : "disabled"} data-lift-scene="${escapeHtml(row.sceneId)}" data-lift-shaft="${escapeHtml(shaft || (effectiveBuilding === "IVE" ? "LW" : ""))}">
            <span>${escapeHtml(row.label)}</span><span style="display:inline-flex;gap:6px;align-items:center;">${sideBadge}${linkBadge}</span>
          </button>
        </div>`;
      }
      if (row.span === "hkdi_towers") {
        const cols = ["A", "B", "C", "D"].map((k) => {
          const sid = row.cells[k];
          const sc = SCENES[sid];
          const isCur = state.currentScene === sid;
          const ok = canReachFloor(sid, k);
          const cls = `lift-btn-${k.toLowerCase()}`;
          const label = sc ? sc.floorCode : `10${k}`;
          const tip = ok
            ? (sc ? sc.name : sid)
            : `10/F 各座獨立天台 — 請乘搭 ${k} 座升降機直上 10${k}`;
          return `<button type="button" class="lift-btn ${cls}${isCur ? " is-current" : ""}${ok ? "" : " is-locked"}" ${ok ? "" : "disabled"} data-lift-scene="${escapeHtml(sid)}" data-lift-shaft="${k}" title="${escapeHtml(tip)}">${ok ? escapeHtml(label) : `🔒 ${escapeHtml(label)}`}</button>`;
        }).join("");
        return `<div class="lift-row"><div class="lift-floor-tag">${escapeHtml(row.floor)}</div>${cols}${renderLinkCell(null)}<div class="lift-void-cell">${escapeHtml(row.iveNote || "IVE ends 9/F")}</div></div>`;
      }
      if (row.span === "mf_towers") {
        const mfLabels = { B: "BM06–09", C: "DM11", D: "DM11", LW: "LWM08–09" };
        const hkdiCols = ["A", "B", "C", "D"].map((k) => {
          const sid = row.cells[k];
          if (!sid) {
            return `<div class="lift-void-cell" title="Tower A 升降機不停 M/F 閣樓">No M/F</div>`;
          }
          const sc = SCENES[sid];
          const isCur = state.currentScene === sid;
          const ok = canReachFloor(sid, k);
          const cls = `lift-btn-${k.toLowerCase()}`;
          const label = mfLabels[k] || (sc ? sc.floorCode : sid);
          const tip = ok
            ? (sc ? sc.name : sid)
            : `M/F 各區不相通 — 請乘搭 ${k} 座升降機前往`;
          return `<button type="button" class="lift-btn ${cls}${isCur ? " is-current" : ""}${ok ? "" : " is-locked"}" ${ok ? "" : "disabled"} data-lift-scene="${escapeHtml(sid)}" data-lift-shaft="${k}" title="${escapeHtml(tip)}">${ok ? escapeHtml(label) : `🔒 ${escapeHtml(label)}`}</button>`;
        }).join("");
        const lwSid = row.cells.LW;
        const lwSc = SCENES[lwSid];
        const lwCur = state.currentScene === lwSid;
        const lwOk = canReachFloor(lwSid, "LW");
        const lwLabel = mfLabels.LW;
        const lwTip = lwOk ? (lwSc ? lwSc.name : lwSid) : "IVE 獨立大樓 — 請行地面廣場或天橋過 IVE 東翼再搭電梯";
        return `<div class="lift-row"><div class="lift-floor-tag">${escapeHtml(row.floor)}</div>${hkdiCols}${renderLinkCell(null)}<button type="button" class="lift-btn lift-btn-ive lift-btn-lw${lwCur ? " is-current" : ""}${lwOk ? "" : " is-locked"}" ${lwOk ? "" : "disabled"} data-lift-scene="${escapeHtml(lwSid)}" data-lift-shaft="LW" title="${escapeHtml(lwTip)}">${lwOk ? escapeHtml(lwLabel) : `🔒 ${escapeHtml(lwLabel)}`}</button></div>`;
      }
      if (row.span === "hkdi") {
        const isCur = state.currentScene === row.sceneId;
        const ok = canReachFloor(row.sceneId);
        return `<div class="lift-row">
          <div class="lift-floor-tag">${escapeHtml(row.floor)}</div>
          <button type="button" class="lift-btn lift-btn-hkdi${isCur ? " is-current" : ""}${ok ? "" : " is-locked"}" ${ok ? "" : "disabled"} data-lift-scene="${escapeHtml(row.sceneId)}" data-lift-shaft="${escapeHtml(shaft || "")}" title="${ok ? "" : "IVE ends at 9/F — go to 9/F or 7–8/F first"}">
            <span>${ok ? "" : "🔒 "}${escapeHtml(row.label)}</span><span class="lift-bridge-pill">HKDI Only</span>
          </button>
          ${renderLinkCell(null)}
          <div class="lift-void-cell">IVE ends 9/F</div>
        </div>`;
      }
      if (row.span === "split") {
        const hkdiCur = state.currentScene === row.hkdiSceneId;
        const hkdiOk = effectiveBuilding === "HKDI" && canReachFloor(row.hkdiSceneId);
        const iveCur = state.currentScene === row.iveSceneId;
        const iveOk = effectiveBuilding === "IVE" && canReachFloor(row.iveSceneId);
        return `<div class="lift-row">
          <div class="lift-floor-tag">${escapeHtml(row.floor)}</div>
          <button type="button" class="lift-btn lift-btn-hkdi${hkdiCur ? " is-current" : ""}${hkdiOk ? "" : " is-locked"}" ${hkdiOk ? "" : "disabled"} data-lift-scene="${escapeHtml(row.hkdiSceneId)}" data-lift-shaft="${escapeHtml(shaft || "")}" title="${hkdiOk ? escapeHtml(row.hkdiLabel) : "M/F HKDI 與 IVE 無天橋 — 請先搭升降機去 G/F 或 1/F"}">
            <span>${hkdiOk ? "" : "🔒 "}${escapeHtml(row.hkdiLabel)}</span><span class="lift-bridge-pill">HKDI</span>
          </button>
          ${renderLinkCell(null)}
          <button type="button" class="lift-btn lift-btn-ive lift-btn-lw${iveCur ? " is-current" : ""}${iveOk ? "" : " is-locked"}" ${iveOk ? "" : "disabled"} data-lift-scene="${escapeHtml(row.iveSceneId)}" data-lift-shaft="LW" title="${iveOk ? escapeHtml(row.iveLabel) : "M/F HKDI 與 IVE 無天橋 — 請先搭升降機去 G/F 或 1/F"}">${iveOk ? escapeHtml(row.iveLabel) : `🔒 ${escapeHtml(row.iveLabel)}`}</button>
        </div>`;
      }
      if (row.span === "ive_only") {
        const isCur = state.currentScene === row.sceneId;
        const ok = canReachFloor(row.sceneId, "LW");
        return `<div class="lift-row">
          <div class="lift-floor-tag">${escapeHtml(row.floor)}</div>
          <div class="lift-void-cell lift-void-hkdi">HKDI 4 Table Legs (No 6M/F)</div>
          ${renderLinkCell(null)}
          <button type="button" class="lift-btn lift-btn-ive lift-btn-lw${isCur ? " is-current" : ""}${ok ? "" : " is-locked"}" ${ok ? "" : "disabled"} data-lift-scene="${escapeHtml(row.sceneId)}" data-lift-shaft="LW" title="${ok ? "IVE (LWL) 6M/F" : "IVE 獨立大樓 — 請行地面廣場或天橋過 IVE 東翼再搭電梯"}">${ok ? "LW6M" : "🔒 LW6M"}</button>
        </div>`;
      }
      const hkdiCols = ["A", "B", "C", "D"].map((k) => {
        const sid = row.cells[k];
        if (!sid) {
          return `<div class="lift-void-cell">—</div>`;
        }
        const sc = SCENES[sid];
        const isCur = state.currentScene === sid && (sc.building !== "BOTH" || effectiveBuilding === "HKDI") && (!shaft || shaft === k);
        const ok = effectiveBuilding === "HKDI" && canReachFloor(sid, k);
        const cls = `lift-btn-${k.toLowerCase()}`;
        const label = sid === "floor_2f" ? `2${k}·北平台` : sc ? sc.floorCode : sid;
        const tip = ok
          ? (sc ? sc.name : sid)
          : `唔可以直接跳柱或跨大樓 — 請先搭本座升降機至大平台或行天橋`;
        return `<button type="button" class="lift-btn ${cls}${isCur ? " is-current" : ""}${ok ? "" : " is-locked"}" ${ok ? "" : "disabled"} data-lift-scene="${escapeHtml(sid)}" data-lift-shaft="${k}" title="${escapeHtml(tip)}">${ok ? escapeHtml(label) : `🔒 ${escapeHtml(label)}`}</button>`;
      }).join("");
      const lwSid = row.cells.LW;
      const lwSc = SCENES[lwSid];
      const lwCur = state.currentScene === lwSid && (lwSc.building !== "BOTH" || effectiveBuilding === "IVE") && (!shaft || shaft === "LW");
      const lwOk = effectiveBuilding === "IVE" && canReachFloor(lwSid, "LW");
      const lwLabel = lwSid === "floor_2f" ? "LW2↔2B" : lwSc ? lwSc.floorCode : lwSid;
      const lwTip = lwOk ? (lwSc ? lwSc.name : lwSid) : "IVE 獨立大樓 — 請行地面廣場或天橋過 IVE 東翼再搭電梯";
      return `<div class="lift-row"><div class="lift-floor-tag">${escapeHtml(row.floor)}</div>${hkdiCols}${renderLinkCell(row.linkType || null)}<button type="button" class="lift-btn lift-btn-ive lift-btn-lw${lwCur ? " is-current" : ""}${lwOk ? "" : " is-locked"}" ${lwOk ? "" : "disabled"} data-lift-scene="${escapeHtml(lwSid)}" data-lift-shaft="LW" title="${escapeHtml(lwTip)}">${lwOk ? escapeHtml(lwLabel) : `🔒 ${escapeHtml(lwLabel)}`}</button></div>`;
    }).join("");

    body.querySelectorAll("[data-lift-scene]:not([disabled])").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.dataset.liftScene;
        const targetSc = sid && SCENES[sid];
        const chosenShaft = activeLiftShaft || btn.dataset.liftShaft || (effectiveBuilding === "IVE" ? "LW" : null);
        const allowed = activeLiftShaft
          ? canShaftReachScene(activeLiftShaft, sid)
          : canLiftReachScene(state.currentScene, sid, state.player.col);
        if (targetSc && allowed) {
          const curBuilding = effectiveBuilding;
          activeLiftShaft = null;
          dismissedLiftGate = null;
          closeModal("modal-lift");
          const landing = chosenShaft ? getShaftLandingPos(sid, chosenShaft) : null;
          if (sid === state.currentScene) {
            if (landing && isWalkable(landing.col, landing.row)) {
              placePlayer(landing);
              updateBuddyHud();
            }
          } else if (landing) {
            switchScene(sid, landing.col, landing.row);
          } else if (targetSc.building === "BOTH" && curBuilding === "IVE" && targetSc.iveSpawn) {
            switchScene(sid, targetSc.iveSpawn.col, targetSc.iveSpawn.row);
          } else {
            switchScene(sid);
          }
        }
      });
    });
  }

  function openLiftModal(shaft = null) {
    activeLiftShaft = shaft || null;
    renderCampusLiftModal(activeLiftShaft);
    playSfx("lift");
    openModal("modal-lift");
  }

  // 3D Real Lab Tour (HKIIT / VTC Marzipano 360° viewer — HTTP 200, iframe-embeddable per #592)
  const TOUR3D_DEFAULT_EMBEDDABLE = true;
  let activeDialogueTour3d = null;
  let activeModalTour3d = null;

  function setDialogueTour3d(tourInfo = null) {
    const btn = document.getElementById("btn-dialogue-tour3d");
    if (tourInfo && tourInfo.url && isSafeHttpUrl(tourInfo.url)) {
      activeDialogueTour3d = tourInfo;
      if (btn) {
        btn.classList.remove("hidden");
        btn.title = `Open 3D Real Lab Tour: ${tourInfo.title || "HKIIT Lab"}`;
      }
    } else {
      activeDialogueTour3d = null;
      if (btn) btn.classList.add("hidden");
    }
  }

  function applyTour3dUrlToModal(url, { title, subtitle, embeddable }) {
    if (!url || !isSafeHttpUrl(url)) return;
    const frameWrap = document.getElementById("tour3d-frame-wrap");
    const iframeEl = document.getElementById("tour3d-iframe");
    const fallbackEl = document.getElementById("tour3d-fallback");
    const fallbackTitleEl = document.getElementById("tour3d-fallback-title");
    const fallbackDescEl = document.getElementById("tour3d-fallback-desc");
    const urlHintEl = document.getElementById("tour3d-url-hint");
    const extBtns = [
      document.getElementById("btn-tour3d-external"),
      document.getElementById("btn-tour3d-fallback-open"),
      document.getElementById("btn-tour3d-footer-open"),
    ];
    if (urlHintEl) urlHintEl.textContent = url;
    for (const a of extBtns) {
      if (a) a.href = url;
    }
    const allowEmbed = embeddable !== false;
    if (frameWrap && iframeEl && fallbackEl) {
      if (allowEmbed) {
        frameWrap.classList.remove("hidden");
        fallbackEl.classList.add("hidden");
        iframeEl.src = url;
      } else {
        iframeEl.src = "about:blank";
        frameWrap.classList.add("hidden");
        fallbackEl.classList.remove("hidden");
        if (fallbackTitleEl) fallbackTitleEl.textContent = title;
        if (fallbackDescEl) {
          fallbackDescEl.textContent =
            subtitle || "This HKIIT / VTC 3D virtual lab tour opens in a full interactive 360° viewer in a new tab.";
        }
      }
    }
  }

  function openTour3dModal({
    url,
    urlTc = null,
    title = "HKIIT Lee Wai Lee Lab",
    subtitle = "",
    embeddable = TOUR3D_DEFAULT_EMBEDDABLE,
  } = {}) {
    if (!url || !isSafeHttpUrl(url)) return;
    const safeUrlTc = urlTc && isSafeHttpUrl(urlTc) ? urlTc : null;
    activeModalTour3d = { url, urlTc: safeUrlTc, title, subtitle, embeddable };
    const titleEl = document.getElementById("tour3d-title");
    const subEl = document.getElementById("tour3d-subtitle");
    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.textContent = subtitle || "HKIIT & IVE (Lee Wai Lee) Interactive 3D Virtual Lab Tour";

    const langWrap = document.getElementById("tour3d-lang-toggle");
    const btnEn = document.getElementById("btn-tour3d-lang-en");
    const btnTc = document.getElementById("btn-tour3d-lang-tc");
    if (langWrap && btnEn && btnTc) {
      if (safeUrlTc) {
        langWrap.classList.remove("hidden");
        btnEn.classList.add("active");
        btnTc.classList.remove("active");
      } else {
        langWrap.classList.add("hidden");
      }
    }
    applyTour3dUrlToModal(url, { title, subtitle, embeddable });
    playSfx("click");
    openModal("modal-tour3d");
  }

  let dialogueAutoHideTimer = null;

  function hideDialogueBox() {
    if (dialogueAutoHideTimer) {
      clearTimeout(dialogueAutoHideTimer);
      dialogueAutoHideTimer = null;
    }
    if (elDialogueBox) elDialogueBox.classList.add("hidden");
  }

  function showDialogue(speaker, text, iconPath = "./assets/gcp-icons/gcp-cloud.svg", tourInfo = null, aiSource = null) {
    if (dialogueAutoHideTimer) {
      clearTimeout(dialogueAutoHideTimer);
      dialogueAutoHideTimer = null;
    }
    if (elDialogueBox) elDialogueBox.classList.remove("hidden");
    elDialogueSpeaker.textContent = speaker;
    elDialogueText.textContent = text;
    if (!state.chattingNpc && elDialogueText) {
      elDialogueText.classList.remove("hidden");
    }
    const spIcon = document.getElementById("dialogue-speaker-icon");
    if (spIcon && iconPath) spIcon.src = iconPath;
    const aiBadge = document.getElementById("dialogue-ai-badge");
    if (aiBadge) {
      aiBadge.classList.toggle("hidden", aiSource !== "gemma4");
    }
    setDialogueTour3d(tourInfo);
    if (!state.chattingNpc) {
      const durationMs = tourInfo ? 7500 : 5000;
      dialogueAutoHideTimer = setTimeout(() => {
        dialogueAutoHideTimer = null;
        if (!state.chattingNpc && elDialogueBox) {
          elDialogueBox.classList.add("hidden");
        }
      }, durationMs);
    }
  }

  function getRoomAt(col, row, sc = getScene()) {
    return (sc && sc.rooms ? sc.rooms : []).find(
      (rm) => col >= rm.col && col < rm.col + rm.wCols && row >= rm.row && row < rm.row + rm.hRows
    ) || null;
  }

  function inspectLandmark(lm, { openTour = false } = {}) {
    if (!lm) return;
    playSfx("talk");
    const sc = getScene();
    const card = getLandmarkGcpCard(lm, sc ? sc.id : "cloudstarter");
    const hasTour = Boolean(lm.tour3dUrl && isSafeHttpUrl(lm.tour3dUrl));
    const tourInfo = hasTour
      ? {
          url: lm.tour3dUrl,
          urlTc: lm.tour3dUrlTc || null,
          title: lm.label || "HKIIT Lee Wai Lee Lab",
          subtitle: lm.note || "",
          embeddable: lm.tour3dEmbeddable !== undefined ? lm.tour3dEmbeddable : TOUR3D_DEFAULT_EMBEDDABLE,
        }
      : null;
    const text = card
      ? `${card.serviceName} (${card.domain}): ${card.campusAnalogy} 💡 ${card.labTip}`
      : lm.note;
    showDialogue(
      lm.label.toUpperCase(),
      text,
      `./assets/gcp-icons/${card ? card.svc : lm.svc || "gcp-cloud"}.svg`,
      tourInfo
    );
    if (openTour && tourInfo) {
      openTour3dModal(tourInfo);
    }
  }

  function inspectRoomTour(rm, { openTour = true } = {}) {
    if (!rm || !rm.tour3dUrl || !isSafeHttpUrl(rm.tour3dUrl)) return false;
    const title = rm.title ? `${rm.code} · ${rm.title}` : rm.code;
    const subtitle = rm.tour3dNote || `${title} — HKIIT & IVE (Lee Wai Lee) 3D Real Lab Tour`;
    const tourInfo = {
      url: rm.tour3dUrl,
      urlTc: rm.tour3dUrlTc || null,
      title,
      subtitle,
      embeddable: rm.tour3dEmbeddable !== undefined ? rm.tour3dEmbeddable : TOUR3D_DEFAULT_EMBEDDABLE,
    };
    showDialogue(
      title.toUpperCase(),
      rm.tour3dNote || `Inspecting ${title}. Click "🔭 3D Real Lab Tour · 3D 實景參觀" to explore the real HKIIT lab in 3D!`,
      getServiceIconPath(rm.gcpIcon || "gcp-cloud"),
      tourInfo
    );
    if (openTour) {
      openTour3dModal(tourInfo);
    }
    return true;
  }

  function isActiveMissionPending() {
    if (!state.activeSession || !state.activeMon) return false;
    const st = state.activeSession.status;
    return st === "setting_up" || st === "ready" || st === "checking" || st === "cleaning_up";
  }

  function updateQuestCard() {
    updateBuddyHud();
    const huntAvailable = canAutoHunt();
    for (const label of document.querySelectorAll(".hunt-toggle")) label.classList.toggle("hidden", !huntAvailable);
    if (!huntAvailable && autoHunt) clearClickMove();
    const questCard = document.getElementById("quest-card");
    const badge = document.getElementById("quest-step-badge");
    const text = document.getElementById("quest-text");
    const btn = document.getElementById("btn-quest-action");
    const projBadge = document.getElementById("quest-gcp-project");
    if (projBadge) {
      projBadge.textContent = state.account
        ? `${state.account.project_id} · ${state.account.region || defaultLabRegion()}`
        : "No GCP Project";
    }
    const regionIconsEl = document.getElementById("quest-region-icons");
    if (regionIconsEl) {
      const sc = getScene();
      const lms = (sc && sc.gcpLandmarks) || [];
      regionIconsEl.innerHTML = lms
        .slice(0, 4)
        .map(
          (lm) =>
            `<span class="quest-svc-chip"><img src="${escapeHtml(getServiceIconPath(lm.svc))}" alt="" />${escapeHtml(lm.label)}</span>`
        )
        .join("");
    }
    if (!questCard || !badge || !text || !btn) return;

    if (!state.accountStatusLoaded || (!isLocalAuthActive() && !state.idToken)) {
      questCard.classList.add("hidden");
      return;
    }

    if (!state.account) {
      questCard.classList.remove("hidden");
      badge.textContent = "STEP 1";
      text.textContent = "Link your GCP lab project to start catching CloudMon.";
      btn.textContent = "Connect GCP";
      btn.className = "btn btn-sm btn-primary";
    } else if (isActiveMissionPending()) {
      questCard.classList.remove("hidden");
      badge.textContent = "LIVE GCP SESSION";
      text.textContent = `GCP grading session active for ${state.activeMon.name}.`;
      btn.textContent = "Return to Battle";
      btn.className = "btn btn-sm btn-accent";
    } else {
      questCard.classList.add("hidden");
    }
  }

  function getAdjacentNpc() {
    const p = state.player;
    return getActiveNpcs().find(
      (n) => Math.abs(n.col - p.col) + Math.abs(n.row - p.row) === 1
    );
  }

  function getNearCloudStop() {
    const p = state.player;
    return getActiveCloudStops().find(
      (s) => Math.abs(s.col - p.col) + Math.abs(s.row - p.row) <= 1
    );
  }

  function getNearMapEntity() {
    const p = state.player;
    return state.mapEntities.find(
      (ent) => Math.abs(ent.col - p.col) + Math.abs(ent.row - p.row) <= 1
    );
  }

  function getNearGate() {
    const p = state.player;
    const sc = getScene();
    return (sc.gates || []).find(
      (g) => p.col >= g.col && p.col < g.col + g.w && p.row >= g.row && p.row < g.row + g.h
    );
  }

  function updateInteractPrompt() {
    const el = document.getElementById("interact-prompt");
    if (!el) return;
    if (isAnyModalOpen()) {
      el.classList.add("hidden");
      return;
    }
    const p = state.player;
    let fc = p.col;
    let fr = p.row;
    if (p.dir === "up") fr -= 1;
    if (p.dir === "down") fr += 1;
    if (p.dir === "left") fc -= 1;
    if (p.dir === "right") fc += 1;

    const nearGate = getNearGate();
    if (nearGate && isLiftGate(nearGate)) {
      el.textContent = `[Space] 🛗 Select Floor · ${nearGate.label}`;
      el.classList.remove("hidden");
      return;
    }
    const nearStop = getNearCloudStop();
    if (nearStop) {
      el.textContent = `[Space] Spin ${nearStop.name}`;
      el.classList.remove("hidden");
      return;
    }
    const sc = getScene();
    const nearLm = (sc.gcpLandmarks || []).find(
      (lm) => Math.abs(lm.col - p.col) + Math.abs(lm.row - p.row) <= 1
    );
    if (nearLm) {
      const hasTour = Boolean(nearLm.tour3dUrl && isSafeHttpUrl(nearLm.tour3dUrl));
      el.textContent = hasTour
        ? `[Space] 🔭 3D Real Lab Tour · ${nearLm.label}`
        : `[Space] Inspect ${nearLm.label}`;
      el.classList.remove("hidden");
      return;
    }
    const nearEgg = getActiveLoreEggs(sc).find(
      (egg) => Math.abs(egg.col - p.col) + Math.abs(egg.row - p.row) <= 1
    );
    if (nearEgg) {
      el.textContent = `[Space] 🥚 Discover Campus Lore · ${nearEgg.title}`;
      el.classList.remove("hidden");
      return;
    }
    const nearPickup = getActiveItemPickups(sc).find(
      (it) => Math.abs(it.col - p.col) + Math.abs(it.row - p.row) <= 1
    );
    if (nearPickup) {
      el.textContent = `[Space] ✨ Pick up ${nearPickup.label || "Campus Supply"}`;
      el.classList.remove("hidden");
      return;
    }
    const adjQuizProp = getAdjacentQuizProp(sc);
    if (adjQuizProp) {
      const qz = getQuizForProp(sc.id, adjQuizProp.col, adjQuizProp.row);
      const solvedTag = qz && state.solvedQuizzes[qz.id] ? " ✓" : "";
      el.textContent = `[Space] 💡 GCP Quiz Kiosk${solvedTag}`;
      el.classList.remove("hidden");
      return;
    }
    const nearStation = (sc.minigameStations || []).find(
      (st) => Math.abs(st.col - p.col) + Math.abs(st.row - p.row) <= 1
    );
    if (nearStation) {
      el.textContent = `[Space] 🕹️ Play ${nearStation.label || "Mini-Game"}`;
      el.classList.remove("hidden");
      return;
    }
    const adjNpc = getAdjacentNpc();
    if (adjNpc) {
      el.textContent = `[Space] Talk to ${adjNpc.name}`;
      el.classList.remove("hidden");
      return;
    }
    const nearEnt = getNearMapEntity();
    if (nearEnt) {
      el.textContent = `[Space] Battle ${getMonDisplayName(nearEnt.mon)} (Lv.${getMonLevel(nearEnt.mon)})`;
      el.classList.remove("hidden");
      return;
    }
    const curRoom = getRoomAt(p.col, p.row, sc);
    if (curRoom && curRoom.tour3dUrl && isSafeHttpUrl(curRoom.tour3dUrl)) {
      el.textContent = `[Space] 🔭 3D Real Lab Tour · ${curRoom.code} ${curRoom.title || ""}`.trim();
      el.classList.remove("hidden");
      return;
    }
    el.classList.add("hidden");
  }

  function scGridChar(r, c) {
    const sc = getScene();
    return sc.grid[r] ? sc.grid[r][c] : ".";
  }

  // Data Refresh
  async function refreshAccountStatus() {
    try {
      const res = await apiFetch("/api/gcpaccount/status", { cache: "no-store" });
      state.graderServiceAccount = res.grader_service_account || "";
      state.setupPolicy = res.setup_policy || null;
      state.ownershipLabel = res.ownership_label?.["cloud-guardians-trainer"] || "";
      state.account = res.connected ? res.account : null;
      state.accountStatusLoaded = true;
      updateConnectUi();
    } catch (err) {
      console.warn("Account status error:", err);
    }
  }

  function requestSceneSpawns(sceneId, signal, taskId) {
    const apiScene = SCENES[sceneId]?.apiScene || sceneId;
    const target = taskId ? `&task_id=${encodeURIComponent(taskId)}` : "";
    return apiFetch(`/api/overworld/spawns?game=${encodeURIComponent(state.gameId)}&scene=${encodeURIComponent(apiScene)}${target}`, { signal, cache: "no-store" });
  }

  let spawnRevision = 0;
  async function fetchSceneSpawns(sceneId = state.currentScene, { forceRespawn = false } = {}) {
    try {
      const revision = ++spawnRevision;
      const game = state.gameId;
      const res = await requestSceneSpawns(sceneId);
      if (state.currentScene !== sceneId || state.gameId !== game || revision !== spawnRevision || autoHunt?.target) return;
      state.sceneSpawns = res.spawns || [];
      if (res.progression) state.dexProgression = res.progression;

      const floorHabitat = getSceneHabitatGroup(getScene());
      const tokenByTaskId = new Map();
      let hasNewNative = false;
      const existingIds = new Set(state.mapEntities.map((e) => e.mon && e.mon.task_id));
      for (const sp of state.sceneSpawns) {
        if (!sp || !sp.task_id || sp.caught) continue;
        if (sp.encounter_token) tokenByTaskId.set(sp.task_id, sp.encounter_token);
        if (getHabitatSceneForMon(sp) === floorHabitat && !existingIds.has(sp.task_id)) {
          hasNewNative = true;
        }
      }
      if (!forceRespawn && state.mapEntities.length > 0 && !hasNewNative) {
        for (const ent of state.mapEntities) {
          const tok = ent.mon && tokenByTaskId.get(ent.mon.task_id);
          if (tok) ent.encounterToken = tok;
        }
      } else {
        spawnMapEntities();
      }
      updateNearbyRadar();
    } catch (err) {
      console.warn("Overworld spawns error:", err);
    }
  }

  async function refreshDexAndMarks() {
    try {
      const game = state.gameId;
      const [dexRes, marksRes] = await Promise.all([
        apiFetch(`/api/dex?game=${encodeURIComponent(game)}`),
        apiFetch("/api/marks"),
      ]);
      if (state.gameId !== game) return;
      state.dex = dexRes.cloudmons || [];
      state.dexProgression = dexRes.progression || null;
      state.totalMarks = marksRes.total_marks || 0;
      state.marksByTask = {};
      for (const m of marksRes.items || []) {
        if (m.game === game) state.marksByTask[m.task_id] = m;
      }
      if (!state.replacementTimer && !autoHunt?.target) {
        spawnMapEntities();
      }
      void getOralQuizController().syncProgressFromServer();
      void getConceptSpeechController().syncProgressFromServer();
      updateHud();
      updateNearbyRadar();
      renderDexGrid();
    } catch (err) {
      showDialogue("SYSTEM", `Could not load CloudDex: ${err.message}`);
    }
  }

  function computeRegionBadges() {
    const caughtScenes = new Set();
    for (const mon of state.dex) {
      if (mon.caught) {
        caughtScenes.add(REALM_TO_SCENE[mon.realm] || "route1");
        const hab = getHabitatSceneForMon(mon);
        caughtScenes.add(hab === "floor_2f" ? "route1" : hab);
      }
    }
    return BADGE_SCENE_ORDER.map((sid, idx) => {
      const sc = SCENES[sid];
      const meta = SCENE_GCP_META[sid];
      return {
        sceneId: sid,
        zone: sc.name,
        badgeName: sc.badgeName,
        icon: (meta && meta.icon) || "./assets/gcp-icons/gcp-cloud.svg",
        earned: idx === 0 ? caughtScenes.size > 0 : caughtScenes.has(sid),
      };
    });
  }

  function updateHud() {
    const caughtCount = state.dex.filter((m) => m.caught).length;
    const totalCount = state.dex.length;
    const badges = computeRegionBadges();
    const earnedCount = badges.filter((b) => b.earned).length;
    elHudCaught.textContent = `${caughtCount} / ${totalCount}`;
    const elBadges = document.getElementById("hud-badges");
    if (elBadges) elBadges.textContent = `${earnedCount} / ${badges.length}`;
    const elBalls = document.getElementById("hud-balls");
    if (elBalls) elBalls.textContent = `${state.cloudBalls}`;
    // Keep HUD XP 100% server-authoritative (matches CloudDex Total Score in Firestore)
    elHudXp.textContent = `${state.totalMarks}`;
    updateTrainerHudLabel();
    const sc = getScene();
    const dom = sc ? FLOOR_GCP_DOMAINS[sc.id] : null;
    const domainSuffix = dom ? ` · ${dom.domain}` : "";
    const regionTag = state.account && state.account.region ? ` · ${state.account.region}` : "";
    elHudZone.textContent = `${state.currentZone}${domainSuffix}${regionTag}`;

    const conceptsCountEl = document.getElementById("dex-concepts-count");
    if (conceptsCountEl) {
      const spoken = ALL_GCP_CONCEPT_CATALOG.filter((c) => Boolean(state.spokenConcepts[c.id])).length;
      conceptsCountEl.textContent = `${spoken} / ${ALL_GCP_CONCEPT_CATALOG.length}`;
    }

    const oralCountEl = document.getElementById("dex-oral-count");
    if (oralCountEl) {
      const oralTargets = getOralKioskTargets(SCENES);
      const passedOral = oralTargets.filter((t) => Boolean(state.solvedQuizzes[t.quizId])).length;
      oralCountEl.textContent = `${passedOral} / ${oralTargets.length}`;
    }

    document.querySelectorAll(".zone-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.zone === state.currentZone);
    });
    const champBtn = document.getElementById("btn-open-champion");
    if (champBtn) {
      const isComplete = totalCount > 0 && caughtCount >= totalCount;
      champBtn.classList.toggle("hidden", !isComplete);
    }
    updateQuestCard();
  }

  function openChampionModal() {
    const caughtMons = state.dex.filter((m) => m.caught);
    const totalCount = state.dex.length;
    const badges = computeRegionBadges();
    const earnedBadges = badges.filter((b) => b.earned);
    const trainerRaw =
      isFirebaseAuthActive() && state.trainerEmail
        ? state.trainerEmail
        : isLocalAuthActive()
          ? state.devUser
          : "Trainer";
    const projId = (state.account && state.account.project_id) || "N/A";
    const aces = caughtMons.filter((m) => {
      const rec = state.marksByTask[m.task_id];
      return rec && rec.trials_used === 1;
    }).length;
    const dateStr = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    const elTrainer = document.getElementById("champion-trainer");
    const elProj = document.getElementById("champion-project");
    const elDate = document.getElementById("champion-date");
    const elCaught = document.getElementById("champion-caught");
    const elBadgesCnt = document.getElementById("champion-badges-count");
    const elXp = document.getElementById("champion-xp");
    const elAces = document.getElementById("champion-aces");
    const elBadges = document.getElementById("champion-badges");

    if (elTrainer) elTrainer.textContent = trainerRaw;
    if (elProj) elProj.textContent = projId;
    if (elDate) elDate.textContent = dateStr;
    if (elCaught) elCaught.textContent = `${caughtMons.length} / ${totalCount}`;
    if (elBadgesCnt) elBadgesCnt.textContent = `${earnedBadges.length} / ${badges.length}`;
    if (elXp) elXp.textContent = `${state.totalMarks} XP`;
    if (elAces) elAces.textContent = `${aces}`;
    if (elBadges) {
      elBadges.innerHTML = earnedBadges
        .map(
          (b) =>
            `<span class="champion-badge-chip"><img src="${escapeHtml(b.icon)}" alt="" />${escapeHtml(b.badgeName)}</span>`
        )
        .join("");
    }
    openModal("modal-champion");
    playSfx("champion");
  }

  function projectChangeLocked() {
    return !isLocalAuthActive() && state.account && !state.account.unlocked_for_change;
  }

  function updateConnectUi() {
    const banner = document.getElementById("gcp-status-banner");
    const devInput = document.getElementById("input-dev-user");
    const resetForm = document.getElementById("modal-connect").classList.contains("hidden") ||
      (!isLocalAuthActive() && !state.idToken);
    const locked = projectChangeLocked();
    if (resetForm) {
      state.connectProject = "";
      document.getElementById("connect-setup").open = !state.account;
    }

    devInput.value = state.devUser;

    if (state.account) {
      btnConnectGcp.classList.remove("btn-gcp-disconnected");
      btnConnectGcp.classList.add("btn-gcp-connected");
      btnConnectLabel.textContent = state.account.project_id;
      btnConnectGcp.title = `Connected GCP Project: ${state.account.project_id}`;
      banner.className = "status-banner status-success";
      const verifiedTag = state.account.verified ? "Verified & Connected" : "Connected";
      banner.textContent = `${verifiedTag} to ${state.account.project_id} (${state.account.region}).`;
    } else {
      btnConnectGcp.classList.add("btn-gcp-disconnected");
      btnConnectGcp.classList.remove("btn-gcp-connected");
      btnConnectLabel.textContent = "Connect GCP";
      btnConnectGcp.title = "Connect GCP Project";
      banner.className = "status-banner status-idle";
      banner.textContent = "Start here: copy your setup script, then open Cloud Shell.";
    }
    updateQuestCard();
    showConnectNext(Boolean(locked && state.account.verified));
    renderConnectAction();
    renderConnectSnippets();
  }

  function showConnectNext(connected) {
    const next = document.getElementById("btn-connect-next");
    next.classList.toggle("hidden", !connected);
    next.textContent = isActiveMissionPending() ? "Return to your lab" : isExamModeActive() ? "Choose an exam task" : "Find a lab";
    document.getElementById("connect-setup").classList.toggle("hidden", connected);
  }

  function renderConnectAction() {
    const save = document.getElementById("btn-save-gcp");
    const project = state.connectProject;
    const busy = save.form.getAttribute("aria-busy") === "true";
    save.form.classList.toggle("hidden", !project);
    save.disabled = !project || busy;
    save.textContent = busy ? "Verifying GCP IAM..." : project ? `Verify & connect to ${project}` : "Verify & connect";
  }

  function renderConnectSnippets() {
    const { script, error } = buildProjectSetup({
      graderSa: state.graderServiceAccount,
      ownerLabel: state.ownershipLabel,
      local: isLocalAuthActive(),
      policy: state.setupPolicy,
    });
    document.getElementById("grader-identity").textContent = state.graderServiceAccount ? `Grader: ${state.graderServiceAccount}` : "";
    document.getElementById("btn-copy-tf").disabled = Boolean(error);
    document.getElementById("setup-message").textContent = error || "";
    document.getElementById("tf-snippet").textContent = script || "";
  }

  function openProjectReturn() {
    if (!location.hash.startsWith("#connect-project=") || !state.accountStatusLoaded ||
        (!isLocalAuthActive() && !state.idToken) || isActiveMissionPending()) return false;
    const project = projectFromReturnHash(location.hash);
    history.replaceState(history.state, "", location.pathname + location.search);
    const banner = document.getElementById("gcp-status-banner");
    showConnectNext(false);
    openModal("modal-connect");
    state.connectProject = "";
    const locked = projectChangeLocked();
    const setup = document.getElementById("connect-setup");
    setup.open = !project && !locked;
    setup.classList.toggle("hidden", Boolean(locked));
    if (!project) {
      banner.className = "status-banner status-warn";
      banner.textContent = locked ? `Invalid return link. This trainer is still linked to ${state.account.project_id}.`
        : "Invalid return link. Copy the entire game link from Cloud Shell into Chrome. If you no longer have the link, run the setup script again.";
    } else if (locked && state.account.project_id !== project) {
      banner.className = "status-banner status-warn";
      banner.textContent = `This trainer is linked to ${state.account.project_id}, not ${project}. Nothing was changed. Contact your instructor to switch projects.`;
    } else {
      state.connectProject = project;
      banner.className = "status-banner status-info";
      banner.textContent = "Ready to verify grader access.";
    }
    renderConnectAction();
    const focus = state.connectProject ? document.getElementById("btn-save-gcp") : banner;
    focus.focus();
    return true;
  }

  // CloudMon Artwork / Sprite Renderer (real downloaded PNGs with SVG fallback)
  function renderCloudMonSvg(mon) {
    const id = getSpriteIdForMon(mon);
    return `<img class="mon-art-img" src="./assets/artwork/${id}.png" data-fallback-src="./assets/monsters/${id}.png" alt="${escapeHtml(mon.name)}" />`;
  }

  // Lightweight safe Markdown renderer
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderMarkdown(md) {
    if (!md) return "<p>No content available.</p>";
    const lines = escapeHtml(md).split(/\r?\n/);
    let html = "";
    let inCode = false;
    let inList = false;

    for (const line of lines) {
      if (line.startsWith("```")) {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        html += inCode ? "</code></pre>" : "<pre><code>";
        inCode = !inCode;
        continue;
      }
      if (inCode) {
        html += line + "\n";
        continue;
      }
      if (/^###\s+/.test(line)) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h3>${inlineFormat(line.replace(/^###\s+/, ""))}</h3>`;
      } else if (/^##\s+/.test(line)) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h2>${inlineFormat(line.replace(/^##\s+/, ""))}</h2>`;
      } else if (/^#\s+/.test(line)) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h1>${inlineFormat(line.replace(/^#\s+/, ""))}</h1>`;
      } else if (/^[-*]\s+/.test(line)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += `<li>${inlineFormat(line.replace(/^[-*]\s+/, ""))}</li>`;
      } else if (line.trim() === "") {
        if (inList) { html += "</ul>"; inList = false; }
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<p>${inlineFormat(line)}</p>`;
      }
    }
    if (inList) html += "</ul>";
    if (inCode) html += "</code></pre>";
    return html;
  }

  function inlineFormat(s) {
    return s
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  function syncCombatFromSession(sess) {
    const maxTrials = Number(sess && sess.max_trials) || 4;
    const trials = Math.max(0, Math.min(maxTrials, Number(sess && sess.trials_used) || 0));
    const buddyHp =
      sess && typeof sess.buddy_hp === "number"
        ? Math.max(0, Math.min(100, sess.buddy_hp))
        : Math.max(0, 100 - trials * 25);
    state.combat = { trials, maxTrials, buddyHp };
    const hpFill = document.getElementById("buddy-hp-fill");
    const hpText = document.getElementById("buddy-hp-text");
    const trialBadge = document.getElementById("battle-trial-badge");
    if (hpFill) hpFill.style.width = `${buddyHp}%`;
    if (hpText) hpText.textContent = `HP ${buddyHp}/100`;
    if (trialBadge) trialBadge.textContent = `Trial ${trials} / ${maxTrials}`;
  }

  function getActiveBuddy() {
    const selId = Number(state.selectedBuddyId || 25);
    const preset = BUDDY_FIGHTERS.find((b) => b.id === selId);
    if (preset) return preset;
    const caughtMon = state.dex.find((m) => m.caught && getSpriteIdForMon(m) === selId);
    if (caughtMon) {
      const svcInfo = getServiceInfo(getMonPrimaryService(caughtMon));
      return buildBuddyFromCaughtMon(
        { ...caughtMon, pokemon_id: selId, pokemon_name: getMonDisplayName(caughtMon) },
        svcInfo
      );
    }
    return getBuddyById(25);
  }

  function updateBuddyHud() {
    const visible = state.account && !isExamModeActive() && !isActiveMissionPending();
    const panel = document.getElementById("buddy-scout");
    panel.classList.toggle("hidden", !visible);
    if (!visible) {
      state.fieldBuddy = null;
      state.buddyTrail = null;
      return;
    }
    const buddy = getActiveBuddy();
    const scout = getScoutProgress(state.bonusXp);
    const leveledUp = state.fieldBuddy && scout.level > state.scout.level;
    state.fieldBuddy = buddy;
    state.scout = scout;
    panel.style.setProperty("--buddy-color", buddy.color);
    const portrait = document.getElementById("scout-portrait");
    const src = `./assets/monsters/${buddy.id}.png`;
    if (portrait.getAttribute("src") !== src) portrait.src = src;
    document.getElementById("scout-name").textContent = `${buddy.name} · Scout ${scout.level}`;
    document.getElementById("scout-rank").textContent = scout.next
      ? `${scout.xp} Bonus XP · ${scout.next - scout.xp} to go`
      : `${scout.xp} Bonus XP · MAX`;
    document.getElementById("scout-fill").style.width = `${scout.fraction * 100}%`;
    const picker = document.getElementById("btn-field-buddy");
    picker.title = `Switch partner · Scout Lv.${scout.level} reveals ${scout.range} steps. Bonus XP is shared by all partners and doesn't affect grades.`;
    picker.setAttribute("aria-label", `Switch partner: ${buddy.name}, Scout level ${scout.level}`);
    if (leveledUp) cheerForBuddy();
    updateTrailAction();
  }

  function cheerForBuddy() {
    state.cheerUntil = state.tick + 65;
    spawnGcpConfetti(state.player.x + TILE_SIZE / 2, state.player.y + TILE_SIZE / 2, 14,
      [state.fieldBuddy.color, "#fef08a", "#ffffff"]);
  }

  function updateTrailAction() {
    const total = getScene().itemPickups.length;
    const remaining = getActiveItemPickups().length;
    const steps = state.buddyTrail?.length;
    const button = document.getElementById("btn-scout");
    button.disabled = !remaining;
    button.setAttribute("aria-pressed", String(Boolean(steps)));
    button.textContent = steps ? "Stop [F]" : remaining ? "Find card [F]" : total ? "All found!" : "No cards";
    document.getElementById("scout-cards").textContent = steps
      ? `${state.buddyTrail[0].dir} · ${steps} step${steps === 1 ? "" : "s"}`
      : total ? `Cards ${total - remaining}/${total}` : "Try another floor";
  }

  function scoutForCard() {
    const sc = getScene();
    state.buddyTrail = findCardTrail(
      sc, state.player, getActiveItemPickups(sc),
      [...getActiveNpcs(), ...state.mapEntities],
      (col, row) => isWalkableInScene(sc, col, row)
    );
    if (!state.buddyTrail?.length) {
      state.buddyTrail = null;
      showDialogue(state.fieldBuddy.name, "No clear trail right now. Try scouting again after moving a few steps.");
    }
    updateTrailAction();
  }

  function toggleBuddyTrail() {
    if (!state.fieldBuddy || isAnyModalOpen() || !getActiveItemPickups().length) return;
    if (state.buddyTrail) {
      playSfx("click");
      state.buddyTrail = null;
      if (state.clickInteract?.type === "trail") clearClickMove();
      if (elDialogueSpeaker.textContent === state.fieldBuddy.name) hideDialogueBox();
      updateTrailAction();
      return;
    }
    if (state.chattingNpc) closeNpcChat();
    clearClickMove();
    scoutForCard();
    playSfx(state.buddyTrail ? "scout" : "bump");
    if (state.buddyTrail) {
      const hint = state.scout.next ? " Earn Bonus XP to extend my trail." : "";
      showDialogue(state.fieldBuddy.name, `Follow the gold arrows to a hidden card! I can see ${state.scout.range} steps ahead.${hint}`,
        `./assets/monsters/${state.fieldBuddy.id}.png`);
    }
  }

  function advanceBuddyTrail() {
    const next = state.buddyTrail[0];
    if (next.col !== state.player.col || next.row !== state.player.row) {
      scoutForCard();
      return;
    }
    state.buddyTrail.shift();
    if (!state.buddyTrail.length) state.buddyTrail = null;
    updateTrailAction();
  }

  function avoidTrailBlocker(col, row) {
    if (!state.buddyTrail?.some((step) => step.col === col && step.row === row)) return;
    if (state.clickInteract?.type === "trail") clearClickMove();
    scoutForCard();
  }

  function applySelectedBuddyUi() {
    const buddy = getActiveBuddy();
    const spriteEl = document.getElementById("battle-buddy-sprite");
    if (spriteEl) {
      spriteEl.src = getBuddyBackSprite(buddy.id);
      spriteEl.alt = buddy.name;
      spriteEl.onerror = () => {
        spriteEl.onerror = null;
        spriteEl.src = `./assets/monsters/${buddy.id}.png`;
      };
    }
    const nameEl = document.getElementById("battle-buddy-name");
    if (nameEl) nameEl.textContent = buddy.name.toUpperCase();
    const btnThrow = document.getElementById("btn-throw-ball");
    if (btnThrow) {
      btnThrow.textContent = `Verify lab · ${buddy.moveName}`;
    }
  }

  function renderBuddyCard(b, { unlocked, isSelected, metaText }) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `buddy-card${isSelected ? " is-selected" : ""}`;
    card.style.setProperty("--buddy-color", b.color);
    card.disabled = !unlocked;
    const img = document.createElement("img");
    img.src = getBuddyBackSprite(b.id);
    img.alt = b.name;
    img.onerror = () => {
      img.onerror = null;
      img.src = `./assets/monsters/${b.id}.png`;
    };
    const nameDiv = document.createElement("div");
    nameDiv.className = "buddy-card-name";
    nameDiv.textContent = `${b.name}${isSelected ? " ★" : ""}`;
    const moveDiv = document.createElement("div");
    moveDiv.className = "buddy-card-move";
    moveDiv.textContent = b.moveName;
    const metaDiv = document.createElement("div");
    metaDiv.className = "buddy-card-meta";
    metaDiv.textContent = metaText;
    card.appendChild(img);
    card.appendChild(nameDiv);
    card.appendChild(moveDiv);
    card.appendChild(metaDiv);
    if (unlocked) {
      card.addEventListener("click", () => {
        state.selectedBuddyId = b.id;
        try {
          localStorage.setItem("gcp_rpg_buddy_id", String(b.id));
        } catch {
          // Ignore storage errors
        }
        applySelectedBuddyUi();
        updateBuddyHud();
        playSfx("buddy", { vfx: b.vfx });
        const wasForEncounter = Boolean(state.buddyPickerForEncounter);
        state.buddyPickerForEncounter = false;
        closeModal("modal-buddy");
        if (wasForEncounter) {
          triggerPartnerBattleIntro(b);
        }
      });
    }
    return card;
  }

  function triggerPartnerBattleIntro(buddy = getActiveBuddy()) {
    const mon = state.activeMon;
    if (!mon) return;
    const wildName = getMonDisplayName(mon);
    const svc = getMonPrimaryService(mon);
    const svcLabel = getServiceInfo(svc).label;
    const fallbackLine = getBuddyIntroLine(buddy, wildName, svcLabel);
    setPartnerLine(fallbackLine, "fallback");

    localAi
      .narrateBattleEvent({
        event: "encounter",
        monName: `${buddy.name} (partner using ${buddy.moveName}) vs wild ${wildName}`,
        taskTitle: mon.name || "",
        services: mon.services || [],
        trial: state.combat.trials,
        maxTrials: state.combat.maxTrials,
        failureDetail: "",
        fallbackText: fallbackLine,
      })
      .then((res) => {
        if (state.activeMon !== mon) return;
        const modal = document.getElementById("modal-battle");
        if (!modal || modal.classList.contains("hidden")) return;
        if (state.activeSession && state.activeSession.status !== "pending") return;
        if (res && res.text) {
          const line = res.text.startsWith(`${buddy.name}:`) ? res.text : `${buddy.name}: "${res.text.replace(/^"+|"+$/g, "")}"`;
          setPartnerLine(line, res.source);
        }
      })
      .catch(() => {});
  }

  function openBuddyPicker({ forEncounter = false } = {}) {
    const grid = document.getElementById("buddy-grid");
    if (!grid) return;
    const titleEl = document.getElementById("buddy-modal-title");
    const subEl = document.getElementById("buddy-modal-sub");
    const skipBtn = document.getElementById("btn-buddy-skip");
    if (titleEl) {
      titleEl.textContent =
        forEncounter && state.activeMon
          ? `A wild ${getMonDisplayName(state.activeMon)} (Lv.${getMonLevel(state.activeMon)}) appeared! Pick your partner:`
          : "Choose Your Partner";
    }
    if (subEl) {
      if (forEncounter && state.activeMon) {
        const setupSec = Number(state.activeMon.setup_seconds_estimate || 15);
        const cleanupSec = Number(state.activeMon.cleanup_seconds_estimate || 15);
        const etaIcon = Math.max(setupSec, cleanupSec) >= 120 ? "🐢" : "⏱";
        subEl.textContent = `Quest: ${state.activeMon.name} · ${etaIcon} Setup ~${formatEtaSeconds(setupSec)} · Clean ~${formatEtaSeconds(cleanupSec)} — pick a partner to battle, or click Run / Skip.`;
      } else {
        subEl.textContent =
          "Each Cloud Guardian brings its signature cloud move and battle animation. Certify more CloudMon to unlock evolved & legendary fighters!";
      }
    }
    if (skipBtn) {
      skipBtn.classList.toggle("hidden", !(forEncounter && state.activeMon));
    }
    const caughtMons = state.dex.filter((m) => m.caught);
    const caughtCount = caughtMons.length;
    const activeId = getActiveBuddy().id;
    state.buddyPickerForEncounter = Boolean(forEncounter);
    grid.innerHTML = "";

    const seenIds = new Set();
    // 1. Show every caught CloudMon first so passing a task immediately unlocks that fighter!
    for (const m of caughtMons) {
      const pid = getSpriteIdForMon(m);
      if (seenIds.has(pid)) continue;
      seenIds.add(pid);
      const svcInfo = getServiceInfo(getMonPrimaryService(m));
      const b = buildBuddyFromCaughtMon(
        { ...m, pokemon_id: pid, pokemon_name: getMonDisplayName(m) },
        svcInfo
      );
      grid.appendChild(
        renderBuddyCard(b, {
          unlocked: true,
          isSelected: activeId === b.id,
          metaText: `Caught · ${b.type}`,
        })
      );
    }

    // 2. Show Starters & Milestone Fighters
    for (const b of BUDDY_FIGHTERS) {
      if (seenIds.has(b.id)) continue;
      seenIds.add(b.id);
      const unlocked = caughtCount >= (b.unlockCaught || 0);
      grid.appendChild(
        renderBuddyCard(b, {
          unlocked,
          isSelected: activeId === b.id,
          metaText: `${b.type} · ${unlocked ? "Starter / Ready" : `🔒 ${b.unlockCaught} caught`}`,
        })
      );
    }
    openModal("modal-buddy");
  }

  function stopBattleVfx() {
    const layer = document.getElementById("battle-vfx-layer");
    if (!layer) return;
    layer.classList.add("hidden");
    layer.innerHTML = "";
  }

  function playAttackVfx(buddy = getActiveBuddy()) {
    const layer = document.getElementById("battle-vfx-layer");
    if (!layer) return;
    layer.style.setProperty("--vfx-color", buddy.color);
    layer.style.setProperty("--vfx-glow", buddy.glow);
    layer.innerHTML = "";
    if (buddy.vfx === "bolt") {
      layer.innerHTML = `<svg class="vfx-bolt-svg" viewBox="0 0 250 120" fill="none">
        <polyline points="8,98 62,62 96,76 146,38 178,52 238,16"
          stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
        <polyline points="8,98 62,62 96,76 146,38 178,52 238,16"
          stroke="${escapeHtml(buddy.color)}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    } else if (buddy.vfx === "beam") {
      const div = document.createElement("div");
      div.className = "vfx-beam-line";
      layer.appendChild(div);
    } else if (buddy.vfx === "wave") {
      for (let i = 0; i < 3; i++) {
        const ring = document.createElement("div");
        ring.className = "vfx-wave-ring";
        ring.style.animationDelay = `${i * 0.22}s`;
        layer.appendChild(ring);
      }
    } else if (buddy.vfx === "slash") {
      const slash = document.createElement("div");
      slash.className = "vfx-slash-mark";
      layer.appendChild(slash);
    } else if (buddy.vfx === "stars") {
      const stars = document.createElement("div");
      stars.className = "vfx-stars-wrap";
      stars.textContent = "★ ✦ ★";
      layer.appendChild(stars);
    } else {
      const orb = document.createElement("div");
      orb.className = "vfx-orb-dot";
      layer.appendChild(orb);
    }
    layer.classList.remove("hidden");
    const buddyEl = document.getElementById("battle-buddy-sprite");
    if (buddyEl) {
      buddyEl.classList.add("buddy-lunge");
      setTimeout(() => buddyEl.classList.remove("buddy-lunge"), 360);
    }
  }

  function playEnemyCounterVfx() {
    const layer = document.getElementById("battle-vfx-layer");
    if (!layer) return;
    layer.innerHTML = `<div class="vfx-counter-pulse"></div>`;
    layer.classList.remove("hidden");
    setTimeout(() => stopBattleVfx(), 480);
  }

  function getCooldownRemainingSec() {
    return Math.max(0, Math.ceil((state.cooldownUntil - Date.now()) / 1000));
  }

  function updateStartButtonCooldownUi() {
    const btnStart = document.getElementById("btn-start-setup");
    if (!btnStart) return;
    if (isActiveMissionPending()) return;
    const rem = getCooldownRemainingSec();
    if (rem > 0) {
      btnStart.disabled = true;
      btnStart.textContent = `Cooldown (${rem}s)`;
    } else if (btnStart.textContent.startsWith("Cooldown (")) {
      btnStart.disabled = false;
      btnStart.textContent = "1. Prepare GCP Lab";
    }
  }

  function setCooldownSeconds(seconds) {
    const sec = Math.max(0, Number(seconds || 0));
    if (sec <= 0) return;
    const nextUntil = Date.now() + sec * 1000;
    if (nextUntil > state.cooldownUntil) {
      state.cooldownUntil = nextUntil;
    }
    if (!state.cooldownTimer) {
      state.cooldownTimer = setInterval(() => {
        updateStartButtonCooldownUi();
        if (getCooldownRemainingSec() <= 0) {
          clearInterval(state.cooldownTimer);
          state.cooldownTimer = null;
        }
      }, 1000);
    }
    updateStartButtonCooldownUi();
  }

  function resetBattleTelemetry() {
    state.battleTelemetry = {
      briefCopyCount: 0,
      briefCopyChars: 0,
      tabSwitches: 0,
      focusAwayMs: 0,
      hiddenSinceMs: null,
      consoleLinkClicks: 0,
      aiTutorAsks: 0,
    };
  }

  function flushBattleHiddenTime() {
    const bt = state.battleTelemetry;
    if (bt && bt.hiddenSinceMs != null) {
      bt.focusAwayMs += Math.max(0, Date.now() - bt.hiddenSinceMs);
      bt.hiddenSinceMs = null;
    }
  }

  function getBattleTelemetrySnapshot() {
    flushBattleHiddenTime();
    return buildBattleTelemetrySnapshot(state.battleTelemetry);
  }

  // Encounter / Battle Modal (Direct 3-Step GCP Capture Flow)
  async function startEncounter(
    mon,
    { encounterToken = null, encounterSource = "overworld_sprite", resumeSession = null } = {}
  ) {
    if (
      !resumeSession &&
      isActiveMissionPending() &&
      state.activeMon &&
      state.activeMon.task_id !== mon.task_id
    ) {
      playSfx("bump");
      updateQuestCard();
      showDialogue(
        "ACTIVE LAB LOCKED",
        `Finish or Skip your active lab on ${getMonDisplayName(state.activeMon)} before battling ${getMonDisplayName(mon)}!`
      );
      return;
    }
    clearMovementKeys();
    clearClickMove();
    state.dustPuffs.length = 0;
    playSfx("encounter");
    const reusingActive =
      resumeSession ||
      (isActiveMissionPending() &&
        state.activeMon &&
        state.activeMon.task_id === mon.task_id
        ? state.activeSession
        : null);
    state.activeMon = mon;
    state.activeEncounterToken = encounterToken || mon.encounter_token || null;
    state.activeEncounterSource = encounterSource || "overworld_sprite";
    state.activeSession = reusingActive || null;
    if (!reusingActive) {
      resetBattleTelemetry();
    }
    state.activeTab = "challenge";
    state.activeDiagnostic = null;
    state.pendingCoachAutoKind = "";
    state.coachReply = "";
    state.coachSource = "fallback";
    state.coachLoading = false;
    updateTestLogTabDot();
    stopSessionStatusPolling();
    syncCombatFromSession(reusingActive);
    updatePhaseEtaUi(mon, reusingActive);

    const svc = getMonPrimaryService(mon);
    const isBoss = mon.task_type === "modify" || mon.task_type === "debug";

    document.getElementById("battle-realm").textContent = mon.realm;
    document.getElementById("battle-difficulty").textContent = isBoss
      ? `BOSS (${(mon.difficulty || "beginner").toUpperCase()})`
      : (mon.difficulty || "beginner").toUpperCase();
    document.getElementById("battle-mon-name").textContent = getMonDisplayName(mon);
    document.getElementById("battle-cp").textContent = `Lv.${getMonLevel(mon)} · CP ${getMonCp(mon)}`;
    document.getElementById("battle-caught-pill").classList.toggle("hidden", !mon.caught);
    const monSpriteContainer = document.getElementById("battle-mon-sprite");
    monSpriteContainer.classList.remove("mon-caught-shrink");
    monSpriteContainer.innerHTML = renderCloudMonSvg(mon);
    const monArtImg = monSpriteContainer.querySelector("img[data-fallback-src]");
    if (monArtImg) {
      const swapToFallback = () => {
        const fallbackSrc = monArtImg.getAttribute("data-fallback-src");
        if (fallbackSrc && monArtImg.getAttribute("src") !== fallbackSrc) {
          monArtImg.removeAttribute("data-fallback-src");
          monArtImg.src = fallbackSrc;
        }
      };
      monArtImg.addEventListener("error", swapToFallback, { once: true });
      if (monArtImg.complete && monArtImg.naturalWidth === 0) {
        swapToFallback();
      }
    }
    document.getElementById("battle-cloudball-anim").classList.add("hidden");
    document.getElementById("battle-cloudball-anim").classList.remove("is-catch-throw");
    stopBattleVfx();
    applySelectedBuddyUi();
    const ballImg = document.getElementById("battle-cloudball-img");
    if (ballImg) ballImg.src = getBallSpriteForDifficulty(mon.difficulty);
    document.getElementById("battle-dmg-float").classList.add("hidden");
    const candyCount = state.candies[svc] || 0;
    const candyLabel = `${candyCount} ${getServiceInfo(svc).label} Candy`;
    const candyEl = document.getElementById("battle-candy-badge");
    if (candyEl) {
      candyEl.textContent = candyLabel;
      candyEl.title = candyLabel;
    }
    const candyIcon = document.getElementById("battle-candy-icon");
    if (candyIcon) candyIcon.src = getServiceIconPath(svc);

    document.getElementById("battle-hp-fill").style.width = mon.caught ? "0%" : "100%";
    document.getElementById("battle-hp-text").textContent = mon.caught ? "SHIELD 0% — CAUGHT" : "SHIELD 100%";
    syncCombatFromSession(reusingActive);
    document.getElementById("battle-report-hint").textContent = "Only a passing check on your Google Cloud resources earns lab marks.";
    document.getElementById("battle-diagnostic").classList.add("hidden");

    const svcWrap = document.getElementById("battle-services");
    svcWrap.innerHTML = "";
    for (const s of mon.services || []) {
      const info = getServiceInfo(s);
      const pill = document.createElement("span");
      pill.className = "svc-tag";
      pill.style.setProperty("--svc-color", info.color);
      const icon = document.createElement("img");
      icon.className = "svc-tag-icon";
      icon.src = getServiceIconPath(s);
      icon.alt = "";
      const txt = document.createTextNode(`${info.label} · ${info.domain}`);
      pill.appendChild(icon);
      pill.appendChild(txt);
      svcWrap.appendChild(pill);
    }

    const holoEl = document.getElementById("battle-gcp-hologram");
    if (holoEl) {
      holoEl.src = getServiceIconPath(svc);
    }

    renderBattleWorkbench(mon);
    updateGcpPipelineUi(null);
    updateBattleXpUi();
    setBattleStatus(
      "idle",
      `To catch ${getMonDisplayName(mon)}, prepare the lab and follow the Challenge Brief in Google Cloud Console.`
    );

    const btnThrow = document.getElementById("btn-throw-ball");
    const btnStart = document.getElementById("btn-start-setup");
    btnThrow.disabled = true;
    btnStart.disabled = false;
    btnStart.textContent = "1. Prepare GCP Lab";

    openModal("modal-battle");
    if (reusingActive) {
      btnStart.disabled = true;
      btnStart.textContent = "1. Lab Active";
      await loadMissionBrief(mon.task_id, reusingActive.session_id);
      if (state.activeMon !== mon) return;
      handleSessionUpdate(reusingActive, { fromResume: true });
      if (
        reusingActive.status === "setting_up" ||
        reusingActive.status === "checking" ||
        reusingActive.status === "cleaning_up"
      ) {
        startSessionStatusPolling(reusingActive.session_id);
      }
    } else {
      await loadMissionBrief(mon.task_id);
      if (state.activeMon !== mon || document.getElementById("modal-battle").classList.contains("hidden")) return;
      openBuddyPicker({ forEncounter: true });
    }
  }

  function updateBattleXpUi() {
    const mon = state.activeMon;
    if (!mon) return;
    const hintUsed = Boolean(mon.hint_used || (state.activeBrief && !state.activeBrief.locked));
    const xp = hintUsed ? Math.floor(mon.full_marks / 2) : mon.full_marks;
    const pct = hintUsed ? "50%" : "100%";
    document.getElementById("battle-xp").textContent = `${xp} XP (${pct})`;

    document.getElementById("guide-lock-icon").textContent = hintUsed ? "🔓" : "🔒";
  }

  function setBattleStatus(kind, msg) {
    const el = document.getElementById("battle-status-banner");
    el.className = `status-banner status-${kind}`;
    el.textContent = msg;
    document.getElementById("battle-partner-line").textContent = "";
  }

  function setPartnerLine(text, source) {
    const line = document.getElementById("battle-partner-line");
    line.textContent = text;
    const badge = document.createElement("span");
    badge.className = "battle-ai-badge";
    badge.textContent = source === "gemma4" ? "✨ Gemma 4" : "Partner";
    line.appendChild(badge);
  }

  function renderBattleWorkbench(mon) {
    const wrap = document.getElementById("battle-console-links");
    if (!wrap) return;
    wrap.innerHTML = "";
    const pid = (state.account && state.account.project_id) || "";
    const links = buildConsoleLinks((mon && mon.services) || [], pid);
    for (const item of links) {
      if (!isSafeHttpUrl(item.url)) continue;
      const a = document.createElement("a");
      a.className = "gcp-console-link";
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.setProperty("--svc-color", item.color);
      if (item.icon) {
        const ic = document.createElement("img");
        ic.className = "console-link-icon";
        ic.src = item.icon;
        ic.alt = "";
        a.appendChild(ic);
      }
      a.appendChild(document.createTextNode(item.label));
      wrap.appendChild(a);
    }
  }

  let phaseWaitTimerId = null;
  let phaseWaitStartedMs = 0;
  let phaseWaitKey = "";

  function applyEtaTone(el, sec) {
    if (!el) return;
    el.classList.remove("is-warn", "is-slow");
    if (sec >= 120) el.classList.add("is-slow");
    else if (sec >= 60) el.classList.add("is-warn");
  }

  function stopPhaseWaitTimer() {
    if (phaseWaitTimerId) {
      clearInterval(phaseWaitTimerId);
      phaseWaitTimerId = null;
    }
    phaseWaitKey = "";
    phaseWaitStartedMs = 0;
  }

  function updatePhaseEtaUi(mon = state.activeMon, sess = state.activeSession) {
    const setupSec = Math.max(1, Number((mon && mon.setup_seconds_estimate) || 15));
    const solveMin = Math.max(1, Number((mon && mon.estimated_minutes) || 5));
    const checkSec = Math.max(1, Number((mon && mon.check_seconds_estimate) || 5));
    const checkFailSec = Math.max(checkSec, Number((mon && mon.check_fail_seconds_estimate) || 15));
    const cleanupSec = Math.max(1, Number((mon && mon.cleanup_seconds_estimate) || 15));

    const p1 = document.getElementById("pipe-eta-1");
    const p2 = document.getElementById("pipe-eta-2");
    const p3 = document.getElementById("pipe-eta-3");
    const p4 = document.getElementById("pipe-eta-4");
    if (p1) {
      p1.textContent = setupSec >= 120 ? `🐢 ~${formatEtaSeconds(setupSec)}` : `~${formatEtaSeconds(setupSec)}`;
      applyEtaTone(p1, setupSec);
    }
    if (p2) {
      p2.textContent = `~${solveMin}m`;
      applyEtaTone(p2, 0);
    }
    if (p3) {
      p3.textContent =
        checkFailSec > checkSec + 10
          ? `~${formatEtaSeconds(checkSec)}–${formatEtaSeconds(checkFailSec)}`
          : `~${formatEtaSeconds(checkSec)}`;
      applyEtaTone(p3, Math.max(checkSec, checkFailSec));
    }
    if (p4) {
      p4.textContent = cleanupSec >= 120 ? `🐢 ~${formatEtaSeconds(cleanupSec)}` : `~${formatEtaSeconds(cleanupSec)}`;
      applyEtaTone(p4, cleanupSec);
    }

    const notice = document.getElementById("battle-wait-notice");
    if (notice) {
      const isSlow = setupSec >= 120 || cleanupSec >= 120;
      const isWarn = setupSec >= 60 || cleanupSec >= 60;
      const showBeforeStart = !sess || sess.status === "pending" || sess.status === "setting_up" || sess.status === "cleaning_up";
      if (isWarn && showBeforeStart) {
        notice.classList.remove("hidden", "is-slow");
        if (isSlow) notice.classList.add("is-slow");
        const icon = isSlow ? "🐢" : "⏳";
        notice.textContent =
          `${icon} Long-running GCP lab: Setup ~${formatEtaSeconds(setupSec)} · Verify ~${formatEtaSeconds(checkSec)}–${formatEtaSeconds(checkFailSec)} · Cleanup ~${formatEtaSeconds(cleanupSec)}. ` +
          `Close this window anytime before clicking "1. Prepare GCP Lab" to skip for later — no penalty!`;
      } else {
        notice.classList.add("hidden");
      }
    }

    const st = sess && sess.status;
    if (st === "setting_up" || st === "checking" || st === "cleaning_up") {
      const estSec = st === "setting_up" ? setupSec : st === "cleaning_up" ? cleanupSec : Math.max(checkSec, checkFailSec);
      const label =
        st === "setting_up"
          ? "Preparing GCP Lab"
          : st === "checking"
            ? "Verifying in GCP"
            : "Cleaning up GCP Lab";
      const key = `${sess.session_id || ""}:${st}`;
      if (phaseWaitKey !== key) {
        stopPhaseWaitTimer();
        phaseWaitKey = key;
        const parsedStart = sess.updated_at ? Date.parse(sess.updated_at) : NaN;
        phaseWaitStartedMs = Number.isFinite(parsedStart) ? parsedStart : Date.now();
        const tick = () => {
          const hintEl = document.getElementById("battle-report-hint");
          if (!hintEl) return;
          const elapsed = Math.max(0, Math.floor((Date.now() - phaseWaitStartedMs) / 1000));
          if (elapsed <= estSec) {
            hintEl.textContent = `⏳ ${label}: ${formatEtaSeconds(elapsed)} / ~${formatEtaSeconds(estSec)} est. (progress resumes automatically on refresh)`;
          } else {
            hintEl.textContent = `⏳ Still working on ${label} (${formatEtaSeconds(elapsed)} elapsed — GCP resources can take extra time)`;
          }
        };
        tick();
        phaseWaitTimerId = setInterval(tick, 1000);
      }
    } else {
      stopPhaseWaitTimer();
    }
  }

  function updateGcpPipelineUi(sess) {
    updatePhaseEtaUi(state.activeMon, sess);
    document.getElementById("btn-skip-mission").classList.toggle("hidden", sess?.status !== "ready");
    document.getElementById("btn-lab-marks").classList.toggle("hidden", sess?.status !== "caught");
    const bar = document.getElementById("battle-gcp-pipeline");
    if (!bar) return;
    const steps = bar.querySelectorAll(".pipe-step");
    let activeStep = 0;
    let errorStep = 0;
    let doneUpTo = 0;

    if (sess) {
      const st = sess.status;
      const phase = sess.failed_phase || "";
      if (st === "pending" || st === "setting_up") {
        activeStep = 1;
      } else if (st === "ready") {
        doneUpTo = 1;
        activeStep = 2;
        if (sess.check_failed) {
          errorStep = 3;
        }
      } else if (st === "checking") {
        doneUpTo = 2;
        activeStep = 3;
      } else if (st === "cleaning_up" || st === "cleaned_up") {
        doneUpTo = 3;
        activeStep = 4;
      } else if (st === "caught") {
        doneUpTo = 4;
      } else if (st === "failed" || st === "escaped") {
        if (phase === "check" || phase === "no_checks" || st === "escaped") {
          doneUpTo = 2;
          errorStep = 3;
        } else {
          errorStep = 1;
        }
      }
    }

    steps.forEach((el) => {
      const n = Number(el.dataset.step);
      el.classList.remove("is-done", "is-active", "is-error");
      if (errorStep === n) el.classList.add("is-error");
      else if (n <= doneUpTo) el.classList.add("is-done");
      else if (activeStep === n) el.classList.add("is-active");
    });
  }

  function triggerGemmaBattleCallout(event, sess) {
    const mon = state.activeMon;
    if (!mon) return;
    const monName = getMonDisplayName(mon);
    const services = mon.services || [];
    const trial = state.combat.trials;
    const maxTrials = state.combat.maxTrials;
    const failureDetail =
      event === "setup_ready" || event === "caught"
        ? ""
        : (sess && (sess.failure_detail || (sess.last_phase === "check" && sess.last_passed === false ? sess.last_test_log : ""))) || "";
    const fallbackText = buildFallbackBattleCallout({
      event,
      monName,
      services,
      trial,
      maxTrials,
    });

    localAi
      .narrateBattleEvent({
        event,
        monName,
        taskTitle: mon.name || "",
        services,
        trial,
        maxTrials,
        failureDetail,
        fallbackText,
      })
      .then((res) => {
        if (state.activeMon !== mon || state.activeSession?.session_id !== sess?.session_id ||
            state.activeSession?.status !== sess?.status) return;
        const modal = document.getElementById("modal-battle");
        if (!modal || modal.classList.contains("hidden")) return;
        if (res && res.text) {
          setPartnerLine(res.text, res.source);
        }
      })
      .catch(() => {});
  }

  async function loadMissionBrief(taskId) {
    const game = state.gameId, mon = state.activeMon;
    const elContent = document.getElementById("brief-content");
    elContent.innerHTML = "<p>Loading mission brief...</p>";
    try {
      const sessParam =
        state.activeSession && state.activeSession.session_id
          ? `&session_id=${encodeURIComponent(state.activeSession.session_id)}`
          : "";
      const tokParam =
        state.activeEncounterToken
          ? `&encounter_token=${encodeURIComponent(state.activeEncounterToken)}`
          : "";
      const brief = await apiFetch(
        `/api/mission/brief?game=${encodeURIComponent(game)}&task_id=${encodeURIComponent(taskId)}${sessParam}${tokParam}`
      );
      if (state.gameId !== game || state.activeMon !== mon) return;
      state.activeBrief = brief;
      if (state.activeMon && brief.hint_used !== undefined) {
        state.activeMon.hint_used = Boolean(brief.hint_used);
      }
      updateBattleXpUi();
      renderBriefTab();
      if (!isExamModeActive() && (!state.activeMon || state.activeMon.discovered === false)) {
        apiFetch(`/api/dex?game=${encodeURIComponent(game)}`)
          .then((dexRes) => {
            if (state.gameId !== game) return;
            state.dex = dexRes.cloudmons || [];
            if (dexRes.progression) state.dexProgression = dexRes.progression;
            renderDexGrid();
          })
          .catch(() => {});
      }
    } catch (err) {
      if (state.gameId !== game || state.activeMon !== mon) return;
      elContent.innerHTML = `<p>Could not load brief from API (${escapeHtml(err.message)}).</p>`;
    }
  }

  function getCoachStatusLabel() {
    const st = localAi.getStatus();
    if (st.status === "ready") return "✨ Gemma 4 Ready";
    if (st.status === "loading" || st.status === "checking") return "⏳ Loading Gemma 4...";
    return "⚡ Offline GCP Coach";
  }

  function renderCoachTab(elContent) {
    const mon = state.activeMon;
    const pid = (state.account && state.account.project_id) || "";
    const reg = (state.account && state.account.region) || defaultLabRegion();
    const services = (mon && mon.services) || [];

    elContent.innerHTML = "";
    const pane = document.createElement("div");
    pane.className = "coach-pane";
    pane.id = "coach-panel";

    // Gemma 4 AI Tutor (Free, 0% XP Penalty)
    const aiSec = document.createElement("div");
    aiSec.className = "coach-section";
    const aiHead = document.createElement("div");
    aiHead.className = "coach-section-head";
    const aiTitle = document.createElement("span");
    aiTitle.style.display = "inline-flex";
    aiTitle.style.alignItems = "center";
    aiTitle.style.gap = "6px";
    const gemmaIc = document.createElement("img");
    gemmaIc.className = "console-link-icon";
    gemmaIc.src = "./assets/gcp-icons/gemma.svg";
    gemmaIc.alt = "";
    aiTitle.appendChild(gemmaIc);
    aiTitle.appendChild(document.createTextNode("Gemma 4 AI Tutor (0% XP Penalty)"));
    const statusPill = document.createElement("span");
    statusPill.className = "coach-status-pill";
    statusPill.textContent = getCoachStatusLabel();
    aiHead.appendChild(aiTitle);
    aiHead.appendChild(statusPill);
    aiSec.appendChild(aiHead);

    const guideUnlocked = Boolean(
      state.activeBrief &&
        !state.activeBrief.locked &&
        (state.activeBrief.instruction_md || state.activeBrief.instruction)
    );
    const hasErrorLog = Boolean(
      (state.activeSession && (state.activeSession.failure_detail || (state.activeSession.last_phase === "check" && state.activeSession.last_passed === false && state.activeSession.last_test_log))) ||
        (state.activeDiagnostic && state.activeDiagnostic.isError !== false && state.activeDiagnostic.detail)
    );
    const intro = document.createElement("p");
    intro.className = "coach-intro-banner";
    const errTag = hasErrorLog ? " + Latest Error Log" : "";
    intro.textContent = guideUnlocked
      ? `Context loaded: Challenge Brief + Unlocked Detailed Guide${errTag}. Ask Gemma 4 (local in browser — 0% XP penalty) to clarify any GCP concept, Console step, or failed check.`
      : `Context loaded: Challenge Brief${errTag} (Detailed Guide stays server-locked until you unlock -50% XP). Ask Gemma 4 (local in browser — 0% XP penalty) about GCP concepts or failed checks.`;
    aiSec.appendChild(intro);

    const chipRow = document.createElement("div");
    chipRow.className = "coach-chip-row";
    const quickButtons = [
      {
        label: "Explain this GCP concept",
        prompt: guideUnlocked
          ? "Explain the core GCP concepts in this mission and summarize what we are configuring based on the Challenge Brief and Unlocked Detailed Guide."
          : "Explain the core GCP concepts needed for this Challenge Brief in plain English without giving away exact step-by-step clicks.",
        kind: "concept",
      },
      {
        label: "Why did my last check fail?",
        prompt: "Explain what my last pytest check error means in plain English and what GCP setting from this mission to double-check.",
        kind: "failure",
      },
    ];
    const replyBox = document.createElement("div");
    replyBox.id = "coach-reply";
    replyBox.className = "coach-reply-box";
    replyBox.textContent =
      state.coachReply ||
      "Click a quick question above or ask Gemma 4 below for GCP guidance grounded in this mission (0% XP penalty).";

    async function askCoach(questionText, kind = "") {
      const q = String(questionText || "").trim();
      if (!q || state.coachLoading || !state.activeMon) return;
      state.coachLoading = true;
      if (state.battleTelemetry) {
        state.battleTelemetry.aiTutorAsks += 1;
      }
      replyBox.textContent = "Thinking with Gemma 4 / AI Tutor...";
      const sess = state.activeSession;
      const failureDetail =
        (state.activeDiagnostic && state.activeDiagnostic.isError !== false && state.activeDiagnostic.detail) ||
        (sess &&
          (sess.failure_detail ||
            (sess.last_passed === false ? sess.last_test_log : ""))) ||
        "";
      const challengeMd = (state.activeBrief && (state.activeBrief.challenge_md || state.activeBrief.challenge)) || "";
      const isUnlockedNow = Boolean(
        state.activeBrief &&
          !state.activeBrief.locked &&
          (state.activeBrief.instruction_md || state.activeBrief.instruction)
      );
      const instructionMd = isUnlockedNow
        ? (state.activeBrief.instruction_md || state.activeBrief.instruction || "")
        : "";
      const fallbackText = buildOfflineGcpCoachReply({
        services,
        taskTitle: state.activeMon.name || "",
        challengeMd,
        instructionMd,
        guideUnlocked: isUnlockedNow,
        failureDetail,
        question: q,
        kind,
      });
      if (kind === "failure" && !failureDetail.trim()) {
        state.coachReply = fallbackText;
        state.coachSource = "fallback";
        replyBox.textContent = `⚡ AI Tutor: ${fallbackText}`;
        state.coachLoading = false;
        return;
      }
      try {
        const res = await localAi.coachBattleTask({
          monName: getMonDisplayName(state.activeMon),
          taskTitle: state.activeMon.name || "",
          services,
          challengeMd,
          instructionMd,
          guideUnlocked: isUnlockedNow,
          failureDetail,
          question: q,
          projectId: pid,
          region: reg,
          fallbackText,
        });
        state.coachReply = res.text;
        state.coachSource = res.source;
        replyBox.textContent = `${res.source === "gemma4" ? "✨ Gemma 4: " : "⚡ AI Tutor: "}${res.text}`;
      } catch {
        state.coachReply = fallbackText;
        replyBox.textContent = `⚡ AI Tutor: ${fallbackText}`;
      } finally {
        state.coachLoading = false;
      }
    }

    for (const item of quickButtons) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "coach-chip";
      chip.dataset.coachPrompt = item.prompt;
      chip.dataset.coachKind = item.kind;
      chip.textContent = item.label;
      chip.addEventListener("click", () => askCoach(item.prompt, item.kind));
      chipRow.appendChild(chip);
    }
    aiSec.appendChild(chipRow);

    const form = document.createElement("form");
    form.className = "coach-form";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "coach-input";
    input.placeholder = "Ask Gemma 4 about this GCP concept (0% XP)...";
    const sendBtn = document.createElement("button");
    sendBtn.type = "submit";
    sendBtn.className = "btn btn-primary";
    sendBtn.textContent = "Ask";
    form.appendChild(input);
    form.appendChild(sendBtn);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      input.value = "";
      askCoach(q);
    });
    aiSec.appendChild(form);
    aiSec.appendChild(replyBox);
    pane.appendChild(aiSec);

    elContent.appendChild(pane);

    if (state.pendingCoachAutoKind) {
      const autoKind = state.pendingCoachAutoKind;
      state.pendingCoachAutoKind = "";
      const matched = quickButtons.find((b) => b.kind === autoKind);
      if (matched) {
        askCoach(matched.prompt, matched.kind);
      }
    }
  }

  function extractFailureSummary(rawLog) {
    const text = String(rawLog || "").trim();
    if (!text) {
      return "Check your GCP Console resources or View Full Log for details.";
    }
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.trim() !== "");

    // 1. Prefer pytest "E   ..." assertion / exception lines (most actionable for students!)
    const eLines = lines
      .filter((l) => /^E\s{1,}/.test(l))
      .map((l) => l.replace(/^E\s+/, "").trim())
      .filter(Boolean);
    if (eLines.length > 0) {
      return eLines.slice(-4).join("\n");
    }

    // 2. Next prefer pytest short test summary "FAILED ..." or "ERROR ..." lines
    const failedLines = lines.filter((l) => /^(FAILED|ERROR)\s+/.test(l));
    if (failedLines.length > 0) {
      return failedLines.slice(-3).join("\n");
    }

    // 3. Fallback to explicit Exception / Assertion lines
    const excLines = lines.filter((l) =>
      /(AssertionError|NotFound|Forbidden|PermissionDenied|BadRequest|InvalidArgument|Error:)/i.test(l)
    );
    if (excLines.length > 0) {
      return excLines.slice(-3).join("\n");
    }

    // 4. Otherwise show the tail (ignoring divider lines like "=====")
    const meaningful = lines.filter((l) => !/^[=_\-\s]{4,}$/.test(l));
    return (meaningful.length > 0 ? meaningful : lines).slice(-4).join("\n");
  }

  function updateTestLogTabDot() {
    const dot = document.getElementById("test-log-dot");
    if (!dot) return;
    if (!state.activeDiagnostic) {
      dot.classList.add("hidden");
      dot.classList.remove("is-pass");
      return;
    }
    dot.classList.remove("hidden");
    dot.classList.toggle("is-pass", state.activeDiagnostic.isError === false);
  }

  function openTestLogTab() {
    state.activeTab = "log";
    renderBriefTab();
  }

  function formatTimelineStep(item) {
    const step = String(item.step || "");
    const status = String(item.status || "");
    const trialTag = item.trial ? ` (Trial ${item.trial})` : "";
    const labels = {
      session_started: "Session Started",
      setup: "Prepare Lab",
      ready: "Readiness Check",
      awaiting_player: `Waiting for You${trialTag}`,
      check: `Verify Check${trialTag}`,
      cleanup: "Cleanup",
      completed:
        status === "caught"
          ? "Completed — Caught!"
          : status === "escaped"
            ? "Completed — Escaped"
            : "Completed — Failed",
    };
    let icon = "•";
    if (status === "passed" || status === "caught") icon = "✓";
    else if (status === "failed" || status === "escaped") icon = "✗";
    else if (status === "waiting") icon = "⏸";
    else if (status === "running") icon = "⏳";
    else if (status === "info") icon = "▶";

    let timeText = "";
    if (item.at) {
      const dt = new Date(item.at);
      if (!Number.isNaN(dt.getTime())) {
        timeText = dt.toLocaleTimeString([], { hour12: false });
      }
    }
    const durText = typeof item.duration_s === "number" ? `${item.duration_s.toFixed(1)}s` : "";
    return {
      icon,
      label: labels[step] || step || "Step",
      status,
      durText,
      timeText,
    };
  }

  function renderTestLogTab(elContent) {
    elContent.innerHTML = "";
    const pane = document.createElement("div");
    pane.className = "test-log-pane";

    const sess = state.activeSession;
    const timeline = sess && Array.isArray(sess.timeline) ? sess.timeline : [];
    if (timeline.length > 0) {
      const flowCard = document.createElement("div");
      flowCard.className = "flow-card";
      const flowHead = document.createElement("div");
      flowHead.className = "flow-card-head";
      const fhTitle = document.createElement("span");
      fhTitle.textContent = `Execution Flow (${sess.session_id})`;
      const fhStatus = document.createElement("span");
      fhStatus.textContent = String(sess.status || "").toUpperCase();
      flowHead.appendChild(fhTitle);
      flowHead.appendChild(fhStatus);
      flowCard.appendChild(flowHead);

      const list = document.createElement("ul");
      list.className = "flow-list";
      for (const item of timeline) {
        const meta = formatTimelineStep(item);
        const li = document.createElement("li");
        li.className = `flow-item${meta.status ? ` is-${meta.status}` : ""}`;
        const left = document.createElement("span");
        left.className = "flow-item-left";
        const ic = document.createElement("span");
        ic.className = "flow-item-icon";
        ic.textContent = meta.icon;
        const lbl = document.createElement("span");
        lbl.textContent = meta.label;
        left.appendChild(ic);
        left.appendChild(lbl);

        const right = document.createElement("span");
        right.className = "flow-item-meta";
        if (meta.durText) {
          const d = document.createElement("span");
          d.textContent = meta.durText;
          right.appendChild(d);
        }
        if (meta.timeText) {
          const t = document.createElement("span");
          t.textContent = meta.timeText;
          right.appendChild(t);
        }
        li.appendChild(left);
        li.appendChild(right);
        list.appendChild(li);
      }
      flowCard.appendChild(list);
      pane.appendChild(flowCard);
    }

    const diag = state.activeDiagnostic;
    if (!diag) {
      const empty = document.createElement("div");
      empty.className = "test-log-empty";
      empty.innerHTML = `
        <p style="font-size:28px; margin:0 0 8px;">📋</p>
        <p><strong>No grader test output yet</strong></p>
        <p style="font-size:12px;">Prepare the lab, complete the Challenge Brief in Cloud Console, then choose <strong>Verify lab</strong>. Your grader report will appear here.</p>`;
      pane.appendChild(empty);
      elContent.appendChild(pane);
      return;
    }

    const sumCard = document.createElement("div");
    sumCard.className = `test-log-summary-card${diag.isError === false ? " is-pass" : ""}`;
    const sumHead = document.createElement("div");
    sumHead.className = "test-log-summary-head";
    const headTitle = document.createElement("span");
    headTitle.textContent = diag.phaseLabel || "Grader Result";
    sumHead.appendChild(headTitle);
    if (diag.cleanupPassed === false) {
      const cSpan = document.createElement("span");
      cSpan.textContent = "⚠️ Cleanup issue";
      sumHead.appendChild(cSpan);
    } else if (diag.cleanupPassed === true) {
      const cSpan = document.createElement("span");
      cSpan.textContent = "✓ Lab cleaned up";
      sumHead.appendChild(cSpan);
    }
    const sumText = document.createElement("pre");
    sumText.className = "test-log-summary-text";
    sumText.textContent = diag.summary || extractFailureSummary(diag.detail);
    sumCard.appendChild(sumHead);
    sumCard.appendChild(sumText);
    pane.appendChild(sumCard);

    const toolbar = document.createElement("div");
    toolbar.className = "test-log-toolbar";

    const btnCopy = document.createElement("button");
    btnCopy.type = "button";
    btnCopy.className = "btn btn-sm btn-secondary";
    btnCopy.textContent = "📋 Copy Full Log";
    btnCopy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(diag.detail || "");
        btnCopy.textContent = "✓ Copied!";
        setTimeout(() => {
          btnCopy.textContent = "📋 Copy Full Log";
        }, 1600);
      } catch {
        btnCopy.textContent = "Select & Copy Below";
      }
    });
    toolbar.appendChild(btnCopy);

    if (diag.isError !== false) {
      const btnAskAi = document.createElement("button");
      btnAskAi.type = "button";
      btnAskAi.className = "btn btn-sm btn-primary";
      btnAskAi.textContent = "✨ Ask AI Tutor Why It Failed";
      btnAskAi.addEventListener("click", () => {
        state.pendingCoachAutoKind = "failure";
        state.activeTab = "coach";
        renderBriefTab();
      });
      toolbar.appendChild(btnAskAi);
    }

    if (isSafeHttpUrl(diag.reportUrl)) {
      const reportLink = document.createElement("a");
      reportLink.className = "btn btn-sm btn-secondary";
      reportLink.href = diag.reportUrl;
      reportLink.target = "_blank";
      reportLink.rel = "noopener noreferrer";
      reportLink.textContent = "↗ Full HTML Report";
      toolbar.appendChild(reportLink);
    }

    pane.appendChild(toolbar);

    const pre = document.createElement("pre");
    pre.className = "test-log-full";
    pre.textContent = diag.detail || "(empty output)";
    pane.appendChild(pre);

    elContent.appendChild(pane);
  }

  function renderBriefTab() {
    const elContent = document.getElementById("brief-content");
    const brief = state.activeBrief;
    document.querySelectorAll(".brief-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === state.activeTab);
    });

    if (state.activeTab === "log") {
      renderTestLogTab(elContent);
      return;
    }

    if (state.activeTab === "coach") {
      renderCoachTab(elContent);
      return;
    }

    if (!brief) {
      elContent.innerHTML = "<p>No brief loaded.</p>";
      return;
    }

    if (state.activeTab === "challenge") {
      const md = brief.challenge_md || brief.challenge || "No challenge brief is available for this lab. Contact your instructor.";
      elContent.innerHTML = renderMarkdown(md);
    } else {
      if (brief.locked) {
        elContent.innerHTML = `
          <div style="text-align:center; padding: 28px 14px;">
            <p style="font-size: 28px; margin: 0 0 8px;">🔒</p>
            <p><strong>Use the walkthrough for this lab?</strong></p>
            <p style="color: #94a3b8; font-size: 12px;">
              Reading the Challenge Brief is free. Unlocking this guide halves the available marks for this lab.
            </p>
            <button id="btn-inline-unlock" class="btn btn-warning" type="button">
              Unlock guide for half marks
            </button>
          </div>`;
        const inlineBtn = document.getElementById("btn-inline-unlock");
        if (inlineBtn) inlineBtn.addEventListener("click", unlockDetailedGuide);
      } else {
        const md = brief.instruction_md || brief.instruction || "Guide unlocked!";
        elContent.innerHTML = renderMarkdown(md);
      }
    }
  }

  async function unlockDetailedGuide() {
    if (!state.activeMon) return;
    try {
      await apiFetch("/api/mission/unlock-guide", {
        method: "POST",
        body: JSON.stringify({ game: state.gameId, task_id: state.activeMon.task_id }),
      });
      state.activeMon.hint_used = true;
      state.activeTab = "instruction";
      playSfx("unlock");
      await loadMissionBrief(state.activeMon.task_id);
      await refreshDexAndMarks();
      setBattleStatus("info", "Detailed Guide unlocked (-50% XP). Read the instructions and Start Setup!");
    } catch (err) {
      setBattleStatus("error", `Failed to unlock guide: ${err.message}`);
    }
  }

  async function handleStartSetup() {
    if (!state.activeMon || state.startingLab) return;
    if (!state.account) {
      setBattleStatus("error", "Please connect your GCP Project first using 'Connect GCP'!");
      return;
    }
    const btnStart = document.getElementById("btn-start-setup");
    const btnThrow = document.getElementById("btn-throw-ball");
    btnStart.disabled = true;
    btnThrow.disabled = true;
    state.activeDiagnostic = null;
    state.coachReply = "";
    state.coachLoading = false;
    updateTestLogTabDot();
    document.getElementById("battle-diagnostic").classList.add("hidden");
    if (state.activeTab === "log") renderBriefTab();
    setBattleStatus("info", `⏳ Starting GCP Lab setup for ${state.activeMon.name}...`);

    state.startingLab = true;
    try {
      const res = await apiFetch("/api/mission/start", {
        method: "POST",
        body: JSON.stringify({
          game: state.gameId,
          task_id: state.activeMon.task_id,
          encounter_token: state.activeEncounterToken,
          encounter_source: state.activeEncounterSource || "overworld_sprite",
        }),
      });
      state.activeSession = res.session;
      if (res.session.status === "setting_up") playSfx("setup");
      handleSessionUpdate(res.session);
      startSessionStatusPolling(res.session.session_id);
      await loadMissionBrief(state.activeMon.task_id);
    } catch (err) {
      btnStart.disabled = false;
      showBattleDiagnostic({
        phaseLabel: "Setup Request Failed",
        detail: err.message,
      });
      setBattleStatus("error", `Start Setup failed: ${err.message}`);
    } finally {
      state.startingLab = false;
    }
  }

  async function handleThrowDeployToken() {
    if (!state.activeSession || state.activeSession.status !== "ready") {
      setBattleStatus("error", "⏳ Lab setup is still in progress. Wait until status is READY before throwing!");
      return;
    }
    if (state.cloudBalls <= 0) {
      setBattleStatus("error", "Out of DeployTokens! Spin a blue CloudStop on the map to get +3 DeployTokens.");
      return;
    }
    state.cloudBalls -= 1;
    localStorage.setItem("gcp_rpg_cloud_balls", String(state.cloudBalls));
    updateHud();

    const btnThrow = document.getElementById("btn-throw-ball");
    const buddy = getActiveBuddy();
    btnThrow.disabled = true;
    state.activeDiagnostic = null;
    state.coachReply = "";
    state.coachLoading = false;
    updateTestLogTabDot();
    document.getElementById("battle-diagnostic").classList.add("hidden");
    if (state.activeTab === "log") renderBriefTab();
    playAttackVfx(buddy);
    playSfx("attack", { vfx: buddy.vfx, type: buddy.type });
    setTimeout(() => playSfx("shake"), 240);
    setBattleStatus("info", `${buddy.name} used ${buddy.moveName}! Verifying resources in your GCP project...`);

    try {
      const res = await apiFetch("/api/mission/submit", {
        method: "POST",
        body: JSON.stringify({
          session_id: state.activeSession.session_id,
          telemetry: getBattleTelemetrySnapshot(),
        }),
      });
      if (res.status === "checking" || res.callback_sent) {
        if (res.session) {
          state.activeSession = res.session;
          syncCombatFromSession(res.session);
          updateGcpPipelineUi(res.session);
        } else if (state.activeSession && state.activeSession.session_id === res.session_id) {
          state.activeSession = { ...state.activeSession, status: "checking" };
          updateGcpPipelineUi(state.activeSession);
        }
        setBattleStatus(
          "info",
          "Checking your Google Cloud resources. Your result will appear here."
        );
        startSessionStatusPolling(res.session_id);
      } else {
        stopBattleVfx();
        if (res.caught) {
          onCloudMonCaught(res.mark);
        } else {
          onDeployTokenDeflected("escaped");
        }
        await refreshDexAndMarks();
      }
    } catch (err) {
      stopBattleVfx();
      btnThrow.disabled = false;
      showBattleDiagnostic({ phaseLabel: "Check Request Failed", detail: err.message });
      setBattleStatus("error", `Attack failed: ${err.message}`);
    }
  }

  function stopSessionStatusPolling() {
    if (state.statusPollTimer) {
      clearInterval(state.statusPollTimer);
      state.statusPollTimer = null;
    }
    if (state.statusPollVisHandler) {
      document.removeEventListener("visibilitychange", state.statusPollVisHandler);
      state.statusPollVisHandler = null;
    }
  }

  function startSessionStatusPolling(sessionId) {
    stopSessionStatusPolling();
    if (!sessionId) return;
    let consecutiveErrors = 0;
    let inFlight = false;
    const pollOnce = async () => {
      if (inFlight) return;
      if (!state.activeSession || state.activeSession.session_id !== sessionId) {
        stopSessionStatusPolling();
        return;
      }
      if (document.hidden) return;
      inFlight = true;
      try {
        const res = await apiFetch(`/api/mission/status/${encodeURIComponent(sessionId)}`);
        consecutiveErrors = 0;
        if (res && res.session) {
          handleSessionUpdate(res.session);
        }
      } catch {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 8) {
          stopSessionStatusPolling();
        }
      } finally {
        inFlight = false;
      }
    };
    state.statusPollVisHandler = () => {
      if (!document.hidden) pollOnce();
    };
    document.addEventListener("visibilitychange", state.statusPollVisHandler);
    state.statusPollTimer = setInterval(pollOnce, 4000);
  }

  function handleSessionUpdate(sess, { fromResume = false } = {}) {
    if (!sess) return;
    const prevStatus = state.activeSession ? state.activeSession.status : null;
    state.activeSession = sess;
    syncCombatFromSession(sess);
    updateGcpPipelineUi(sess);
    updateQuestCard();
    if (state.activeTab === "log") {
      renderBriefTab();
    }
    const ballAnim = document.getElementById("battle-cloudball-anim");
    const btnThrow = document.getElementById("btn-throw-ball");
    const st = sess.status;

    if (st === "setting_up") {
      btnThrow.disabled = true;
      setBattleStatus("info", "Preparing your lab. Wait for it to be ready before making changes in Cloud Console.");
    } else if (st === "ready") {
      stopSessionStatusPolling();
      ballAnim.classList.add("hidden");
      const isCheckDeflection =
        Boolean(sess.check_failed) ||
        (!fromResume && prevStatus === "checking") ||
        Boolean(sess.failure_detail) ||
        (sess.last_phase === "check" && sess.last_passed === false);
      if (isCheckDeflection) {
        onDeployTokenDeflected("check", sess, { silent: fromResume });
        btnThrow.disabled = state.combat.buddyHp <= 0;
      } else {
        setBattleStatus("success", "Lab ready. Complete the Challenge Brief in Cloud Console, then choose Verify lab.");
        if (!fromResume) {
          playSfx("ready");
          triggerGemmaBattleCallout("setup_ready", sess);
        }
        btnThrow.disabled = false;
      }
    } else if (st === "checking") {
      btnThrow.disabled = true;
      ballAnim.classList.add("hidden");
      const buddy = getActiveBuddy();
      playAttackVfx(buddy);
      setBattleStatus("info", `${buddy.name} used ${buddy.moveName}! Checking your Google Cloud resources.`);
    } else if (st === "cleaning_up" || st === "cleaned_up") {
      if (!fromResume && prevStatus !== "cleaning_up" && prevStatus !== "cleaned_up") playSfx("cleanup");
      btnThrow.disabled = true;
      stopBattleVfx();
      setBattleStatus("info", st === "cleaning_up" ? "Cleaning up temporary lab resources. No action needed." : "Cleanup finished. Waiting for your lab result.");
    } else if (st === "caught") {
      stopSessionStatusPolling();
      stopBattleVfx();
      btnThrow.disabled = true;
      state.coachReply = "";
      state.coachLoading = false;
      document.getElementById("battle-diagnostic").classList.add("hidden");
      if (sess.last_test_log || sess.report_url) {
        state.activeDiagnostic = {
          phaseLabel: "Check Passed (CloudMon Caught!)",
          detail: sess.last_test_log || "All GCP verification checks passed.",
          summary: "All GCP verification checks passed!",
          cleanupPassed: sess.cleanup_passed != null ? sess.cleanup_passed : true,
          reportUrl: isSafeHttpUrl(sess.report_url) ? sess.report_url : null,
          isError: false,
        };
        updateTestLogTabDot();
        if (state.activeTab === "log") renderBriefTab();
      }
      onCloudMonCaught(null);
      refreshDexAndMarks();
    } else if (st === "failed") {
      stopSessionStatusPolling();
      btnThrow.disabled = true;
      ballAnim.classList.add("hidden");
      if (!fromResume) playSfx("error");
      onLabSetupFailed(sess);
    } else if (st === "escaped") {
      stopSessionStatusPolling();
      btnThrow.disabled = true;
      ballAnim.classList.add("hidden");
      onDeployTokenDeflected(st, sess, { silent: fromResume });
    } else if (st === "skipped") {
      stopSessionStatusPolling();
      btnThrow.disabled = true;
      ballAnim.classList.add("hidden");
      const taskName = state.activeMon ? state.activeMon.name : "mission";
      state.activeSession = null;
      updateQuestCard();
      closeModal("modal-battle");
      showDialogue("MISSION SKIPPED", `Cleaned up & skipped ${taskName}. Cooldown active before starting a new lab.`);
    }
  }

  function formatFailedPhase(phase) {
    if (phase === "setup") return "Setup Failed";
    if (phase === "ready") return "Readiness Failed";
    if (phase === "timeout_or_error") return "Workflow Timeout / Error";
    if (phase === "no_checks") return "Lab Ungraded";
    if (phase === "check") return "Check Failed";
    return "Mission Failed";
  }

  function showBattleDiagnostic({ phaseLabel, detail, cleanupPassed = null, reportUrl = null, isError = true }) {
    const box = document.getElementById("battle-diagnostic");
    const phaseEl = document.getElementById("diag-phase");
    const cleanupEl = document.getElementById("diag-cleanup");
    const detailEl = document.getElementById("diag-detail");
    const reportWrap = document.getElementById("diag-report-wrap");
    if (!box) return;

    const rawDetail = String(detail || "Check your GCP Console resources or Grader Report for details.");
    const summaryText = extractFailureSummary(rawDetail);
    state.activeDiagnostic = {
      phaseLabel: phaseLabel || "Mission Issue",
      detail: rawDetail,
      summary: summaryText,
      cleanupPassed,
      reportUrl: isSafeHttpUrl(reportUrl) ? reportUrl : null,
      isError,
    };
    updateTestLogTabDot();

    phaseEl.textContent = state.activeDiagnostic.phaseLabel;
    // Keep the cramped left-hand diagnostic box hidden; show failures directly
    // in the spacious right-hand "Log & Flow" tab instead.
    box.classList.add("hidden");
    if (cleanupPassed === false) {
      cleanupEl.textContent = "⚠️ Cleanup issue";
    } else if (cleanupPassed === true) {
      cleanupEl.textContent = "✓ Lab cleaned up";
    } else {
      cleanupEl.textContent = "";
    }
    detailEl.innerHTML = "";
    reportWrap.innerHTML = "";
    reportWrap.classList.add("hidden");

    if (isError) {
      openTestLogTab();
    } else if (state.activeTab === "log") {
      renderBriefTab();
    }
  }

  function onLabSetupFailed(sess) {
    const failedPhase = sess.failed_phase || "setup";
    const btnStart = document.getElementById("btn-start-setup");
    const btnThrow = document.getElementById("btn-throw-ball");
    btnThrow.disabled = true;
    btnStart.disabled = false;
    btnStart.textContent = "Retry: 1. Prepare GCP Lab";
    setBattleStatus(
      "error",
      failedPhase === "no_checks"
        ? "Lab ungraded. The server could not verify your work. Your marks are unchanged. Contact your instructor."
        : `❌ Lab ${failedPhase} failed — check GCP permissions/APIs or View Report, then retry.`
    );
    const logDetail = sess.last_test_log || sess.failure_detail || sess.summary || `Lab ${failedPhase} returned passed=false.`;
    showBattleDiagnostic({
      phaseLabel: formatFailedPhase(failedPhase),
      detail: logDetail,
      cleanupPassed: sess.cleanup_passed,
      reportUrl: sess.report_url || null,
    });
    refreshDexAndMarks().then(() => {
      const markRec = state.activeMon ? state.marksByTask[state.activeMon.task_id] : null;
      const rUrl = sess.report_url || (markRec && markRec.report_url) || null;
      const hintEl = document.getElementById("battle-report-hint");
      if (isSafeHttpUrl(rUrl)) {
        if (hintEl) {
          const label = failedPhase === "no_checks" ? "Lab ungraded" : `Lab ${escapeHtml(failedPhase)} failed`;
          hintEl.innerHTML = `${label}. <a class="report-link" href="${escapeHtml(rUrl)}" target="_blank" rel="noopener noreferrer">View Full Pytest Report</a>`;
        }
        showBattleDiagnostic({
          phaseLabel: formatFailedPhase(failedPhase),
          detail: logDetail,
          cleanupPassed: sess.cleanup_passed,
          reportUrl: rUrl,
        });
      }
    });
  }

  async function handleSkipMission() {
    const sess = state.activeSession;
    const sessId = sess && sess.session_id;
    const taskName = state.activeMon ? state.activeMon.name : "mission";
    if (!sessId) {
      closeModal("modal-battle");
      return;
    }
    if (sess.status === "setting_up" || sess.status === "checking" || sess.status === "cleaning_up") {
      setBattleStatus(
        "error",
        `Cannot give up while lab is ${sess.status.replace("_", " ")}. Wait for this step to finish.`
      );
      return;
    }
    const confirmed = window.confirm(
      `Give up "${taskName}" and automatically clean up temporary GCP resources?\n\nA 60s cooldown applies before starting another lab.`
    );
    if (!confirmed) return;
    try {
      const res = await apiFetch("/api/mission/skip", {
        method: "POST",
        body: JSON.stringify({ session_id: sessId }),
      });
      if (res && res.cooldown_seconds) {
        setCooldownSeconds(res.cooldown_seconds);
      }
      if (res && res.status === "cleaning_up") {
        playSfx("cleanup");
        state.activeSession = { ...sess, status: "cleaning_up" };
        updateGcpPipelineUi(state.activeSession);
        updateQuestCard();
        document.getElementById("btn-throw-ball").disabled = true;
        document.getElementById("btn-start-setup").disabled = true;
        setBattleStatus("info", "🧹 Skipping mission — cleaning up temporary GCP resources before unlocking...");
        startSessionStatusPolling(sessId);
        return;
      }
    } catch (err) {
      setBattleStatus("error", `Skip failed: ${err.message}`);
      return;
    }
    stopSessionStatusPolling();
    state.activeSession = null;
    updateQuestCard();
    closeModal("modal-battle");
    const rem = getCooldownRemainingSec();
    const cdNote = rem > 0 ? ` Cooldown: ${rem}s before starting a new lab.` : "";
    showDialogue("MISSION SKIPPED", `Skipped ${taskName}.${cdNote}`);
  }

  function onDeployTokenDeflected(statusLabel, sess = state.activeSession, { silent = false } = {}) {
    if (sess && typeof sess.trials_used === "number") {
      syncCombatFromSession(sess);
    } else {
      state.combat.trials = Math.min(state.combat.maxTrials, state.combat.trials + 1);
      state.combat.buddyHp = Math.max(0, 100 - state.combat.trials * 25);
      document.getElementById("buddy-hp-fill").style.width = `${state.combat.buddyHp}%`;
      document.getElementById("buddy-hp-text").textContent = `HP ${state.combat.buddyHp}/100`;
      document.getElementById("battle-trial-badge").textContent =
        `Trial ${state.combat.trials} / ${state.combat.maxTrials}`;
    }

    const arenaEl = document.querySelector(".arena-sky");
    const buddyEl = document.getElementById("battle-buddy-sprite");
    const dmgEl = document.getElementById("battle-dmg-float");
    if (!silent) {
      playSfx("hit");
      playEnemyCounterVfx();
      if (arenaEl) {
        triggerArenaFeedback(arenaEl, { shake: true, flash: true, durationMs: 320 });
      }
      if (buddyEl) {
        buddyEl.classList.add("buddy-hit");
        setTimeout(() => buddyEl.classList.remove("buddy-hit"), 360);
      }
      if (dmgEl) {
        dmgEl.textContent = "-25 HP!";
        dmgEl.classList.remove("hidden");
        setTimeout(() => dmgEl.classList.add("hidden"), 600);
      }
    }

    const buddy = getActiveBuddy();
    const btnThrow = document.getElementById("btn-throw-ball");
    const btnStart = document.getElementById("btn-start-setup");
    const canRetryThrow = Boolean(sess && sess.status === "ready" && state.combat.buddyHp > 0);
    btnThrow.disabled = !canRetryThrow;
    if (state.combat.buddyHp <= 0) {
      btnStart.disabled = true;
      setBattleStatus(
        "error",
        `${buddy.name} fainted after 4 failed trials! Retreating to CloudCenter — inspect the report & retry.`
      );
    } else if (canRetryThrow) {
      btnStart.disabled = true;
      setBattleStatus(
        "error",
        `Check ${state.combat.trials} didn't pass. Read Log & Flow, fix your resources in Cloud Console, then choose Verify lab to retry.`
      );
    } else {
      btnStart.disabled = false;
      btnStart.textContent = "1. Prepare Next Trial (Setup)";
      setBattleStatus(
        "error",
        `Trial #${state.combat.trials} failed (${statusLabel})! ${state.activeMon.name} hit ${buddy.name} for -25 HP. Click "1. Prepare Next Trial (Setup)" to retry!`
      );
    }

    const diagDetail =
      (sess && (sess.last_test_log || sess.failure_detail || sess.summary)) ||
      `Verification failed (${statusLabel}). Inspect the Pytest Report and fix the resource in GCP Console.`;
    const directReportUrl = (sess && sess.report_url) || null;

    triggerGemmaBattleCallout("attack_fail", sess);

    showBattleDiagnostic({
      phaseLabel: "Check Failed (Counter-Attacked!)",
      detail: diagDetail,
      cleanupPassed: sess ? sess.cleanup_passed : null,
      reportUrl: directReportUrl,
    });

    refreshDexAndMarks().then(() => {
      const markRec = state.activeMon ? state.marksByTask[state.activeMon.task_id] : null;
      const rUrl = directReportUrl || (markRec && markRec.report_url) || null;
      const hintEl = document.getElementById("battle-report-hint");
      if (isSafeHttpUrl(rUrl)) {
        if (hintEl) {
          hintEl.innerHTML = `Deflected! <a class="report-link" href="${escapeHtml(rUrl)}" target="_blank" rel="noopener noreferrer">View Full Pytest Report</a> to see what to fix.`;
        }
        showBattleDiagnostic({
          phaseLabel: "Check Failed (Counter-Attacked!)",
          detail: diagDetail,
          cleanupPassed: sess ? sess.cleanup_passed : null,
          reportUrl: rUrl,
        });
      }
    });
  }

  function scheduleReplacementSpawn(sceneId, nearCol, nearRow) {
    if (state.replacementTimer) clearTimeout(state.replacementTimer);
    state.replacementTimer = setTimeout(() => {
      state.replacementTimer = null;
      if (state.currentScene !== sceneId) return;
      fetchSceneSpawns(sceneId, { forceRespawn: true });
    }, 4000);
  }

  function onCloudMonCaught(markRec) {
    if (state.activeSession && typeof state.activeSession.trials_used === "number") {
      syncCombatFromSession(state.activeSession);
    } else {
      state.combat.trials = Math.min(state.combat.maxTrials, state.combat.trials + 1);
      document.getElementById("battle-trial-badge").textContent =
        `Trial ${state.combat.trials} / ${state.combat.maxTrials}`;
    }
    document.getElementById("battle-caught-pill").classList.remove("hidden");
    document.getElementById("battle-hp-fill").style.width = "0%";
    document.getElementById("battle-hp-text").textContent = "SHIELD 0% — CAUGHT!";
    const svc = getMonPrimaryService(state.activeMon);
    state.candies[svc] = (state.candies[svc] || 0) + 3;
    localStorage.setItem("gcp_rpg_candies", JSON.stringify(state.candies));
    const aceTag = state.combat.trials === 1 ? " 🏆 First-Try Ace!" : "";
    const xpMsg = markRec ? ` (+${markRec.mark} XP)` : "";
    const buddyEl = document.getElementById("battle-buddy-sprite");
    const monSpriteEl = document.getElementById("battle-mon-sprite");
    const arenaEl = document.querySelector(".arena-sky");
    if (arenaEl) {
      triggerArenaFeedback(arenaEl, { shake: false, flash: true, durationMs: 260 });
    }
    if (buddyEl) {
      buddyEl.classList.add("buddy-lunge");
      setTimeout(() => buddyEl.classList.remove("buddy-lunge"), 360);
    }
    if (monSpriteEl) {
      monSpriteEl.classList.add("mon-hit");
      setTimeout(() => {
        monSpriteEl.classList.remove("mon-hit");
        monSpriteEl.classList.add("mon-caught-shrink");
        const ballAnim = document.getElementById("battle-cloudball-anim");
        const ballImg = document.getElementById("battle-cloudball-img");
        if (ballImg && state.activeMon) ballImg.src = getBallSpriteForDifficulty(state.activeMon.difficulty);
        if (ballAnim) {
          ballAnim.classList.remove("hidden");
          ballAnim.classList.add("is-catch-throw");
        }
      }, 280);
    }
    const candyLabel = `${state.candies[svc]} ${getServiceInfo(svc).label} Candy`;
    const candyEl = document.getElementById("battle-candy-badge");
    if (candyEl) {
      candyEl.textContent = candyLabel;
      candyEl.title = candyLabel;
    }
    const candyIcon = document.getElementById("battle-candy-icon");
    if (candyIcon) candyIcon.src = getServiceIconPath(svc);
    playSfx("gotcha");
    triggerGemmaBattleCallout("attack_pass", state.activeSession);
    document.getElementById("btn-lab-marks").classList.remove("hidden");
    document.getElementById("btn-skip-mission").classList.add("hidden");

    if (state.activeMon) {
      state.activeMon.caught = true;
      state.activeMon.mark =
        markRec && markRec.mark != null
          ? markRec.mark
          : state.activeMon.mark || state.activeMon.full_marks;
      const idx = state.mapEntities.findIndex((e) => e.mon.task_id === state.activeMon.task_id);
      let nearCol = state.player.col;
      let nearRow = state.player.row;
      if (idx >= 0) {
        nearCol = state.mapEntities[idx].homeCol;
        nearRow = state.mapEntities[idx].homeRow;
        state.mapEntities.splice(idx, 1);
      }
      renderDexGrid();
      updateHud();
      updateNearbyRadar();
      scheduleReplacementSpawn(state.currentScene, nearCol, nearRow);
    }

    const monDisp = getMonDisplayName(state.activeMon);
    setBattleStatus(
      "success",
      `GOTCHA! ${monDisp} was caught!${xpMsg}${aceTag}`
    );
    showDialogue("CLOUD-DEX", `Purified & registered ${monDisp} (${state.activeMon.name}) in your CloudDex!${aceTag}`);

    // Celebrate once per session when the trainer catches 100% of all CloudMon
    const caughtNow = state.dex.filter((m) => m.caught).length;
    if (state.dex.length > 0 && caughtNow >= state.dex.length) {
      const seenKey = `gcp_rpg_champion_shown_${state.trainerEmail || state.devUser || "trainer"}`;
      if (!sessionStorage.getItem(seenKey)) {
        const caughtMon = state.activeMon;
        setTimeout(() => {
          if (state.activeMon !== caughtMon || document.getElementById("modal-battle").classList.contains("hidden") ||
              sessionStorage.getItem(seenKey)) return;
          sessionStorage.setItem(seenKey, "1");
          openChampionModal();
        }, 1600);
      }
    }
  }

  // CloudDex & Marks Grid
  function populateDexServiceFilter() {
    const sel = document.getElementById("dex-filter-service");
    if (!sel) return;
    const prev = sel.value || "all";
    const seen = new Map();
    for (const m of state.dex) {
      for (const s of m.services || []) {
        const info = getServiceInfo(s);
        if (!seen.has(info.key)) seen.set(info.key, info.label);
      }
    }
    const opts = ['<option value="all">All GCP Services</option>'];
    for (const [key, label] of Array.from(seen.entries()).sort((a, b) => a[1].localeCompare(b[1]))) {
      opts.push(`<option value="${escapeHtml(key)}">${escapeHtml(label)}</option>`);
    }
    sel.innerHTML = opts.join("");
    if (seen.has(prev)) sel.value = prev;
  }

  function renderDexConceptsPanel() {
    const uiLang = getUiLanguage();
    const countEl = document.getElementById("dex-concepts-count");
    const unlockedCount = ALL_GCP_CONCEPT_CATALOG.filter((c) => Boolean(state.spokenConcepts[c.id])).length;
    if (countEl) countEl.textContent = `${unlockedCount} / ${ALL_GCP_CONCEPT_CATALOG.length}`;

    const loreStripEl = document.getElementById("dex-lore-strip");
    if (loreStripEl) {
      const eggsFound = CAMPUS_LORE_EGGS.filter((e) => Boolean(state.collectedLoreEggs[e.id])).length;
      loreStripEl.innerHTML = `
        <div class="dex-lore-strip-head">
          <span>${escapeHtml(tUi("dex.lore_header", uiLang, { found: eggsFound, total: CAMPUS_LORE_EGGS.length }))}</span>
          <span style="font-weight:600;color:#cbd5e1;font-size:11px;">${escapeHtml(tUi("dex.lore_sub", uiLang))}</span>
        </div>
        <div class="dex-lore-grid">
          ${CAMPUS_LORE_EGGS.map((egg) => {
            const found = Boolean(state.collectedLoreEggs[egg.id]);
            const sc = SCENES[egg.sceneId];
            const floorName = sc ? sc.name : egg.sceneId;
            const floorShort = HABITAT_SHORT_FLOOR[egg.sceneId] || (sc && sc.floorCode) || egg.sceneId;
            const eggRm = sc ? getRoomAt(egg.col, egg.row, sc) : null;
            const eggLocLabel = eggRm && eggRm.code ? `${eggRm.code} (${floorShort})` : floorShort;
            const loreAction = conceptHuntEnabled
              ? `<button type="button" class="btn btn-sm btn-primary" data-lore-run="${escapeHtml(egg.id)}">${escapeHtml(tUi("dex.run_to", uiLang, { target: eggLocLabel }))}</button>`
              : `<button type="button" class="btn btn-sm btn-secondary" data-travel-scene="${escapeHtml(egg.sceneId)}" data-travel-zone="${escapeHtml(floorName)}">${escapeHtml(tUi("dex.explore", uiLang, { target: floorShort }))}</button>`;
            if (found) {
              return `<div class="lore-egg-card">
                <div class="lore-egg-title">${escapeHtml(egg.icon || "📜")} ${escapeHtml(egg.titleZh || egg.title)}</div>
                <div class="lore-egg-body">${escapeHtml(egg.summary)}</div>
                <div class="lore-egg-tiein">☁️ ${escapeHtml(egg.gcpTieIn || "")}</div>
                <div class="dex-card-actions"><span class="dex-card-meta">📍 ${escapeHtml(eggLocLabel)}</span>${loreAction}</div>
              </div>`;
            }
            return `<div class="lore-egg-card is-locked">
              <div class="lore-egg-title">${escapeHtml(tUi("dex.lore_locked_title", uiLang))}</div>
              <div class="lore-egg-body">${escapeHtml(tUi("dex.lore_locked_body", uiLang, { floor: floorName }))}</div>
              <div class="dex-card-actions"><span class="dex-card-meta">📍 ${escapeHtml(eggLocLabel)}</span>${loreAction}</div>
            </div>`;
          }).join("")}
        </div>
      `;
      loreStripEl.querySelectorAll("[data-lore-run]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const egg = CAMPUS_LORE_EGGS.find((e) => e.id === btn.dataset.loreRun);
          if (!egg) return;
          playSfx("click");
          closeModal("modal-dex");
          startAutoLoreEgg(egg);
        });
      });
      loreStripEl.querySelectorAll("[data-travel-scene]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const zName = btn.dataset.travelZone;
          const sid = btn.dataset.travelScene || null;
          closeModal("modal-dex");
          if (!mapBlocked && (zName || sid)) teleportToZone(zName, sid);
        });
      });
    }

    const filtersEl = document.getElementById("dex-concepts-filters");
    const gridEl = document.getElementById("dex-concepts-grid");
    if (!filtersEl || !gridEl) return;

    const svcCounts = new Map();
    for (const c of ALL_GCP_CONCEPT_CATALOG) {
      svcCounts.set(c.svc, (svcCounts.get(c.svc) || 0) + 1);
    }
    const svcs = Array.from(svcCounts.keys()).sort();
    filtersEl.innerHTML = [
      `<button type="button" class="concept-filter-pill${state.dexConceptFilter === "all" ? " active" : ""}" data-concept-svc="all">${escapeHtml(tUi("dex.concepts_all", uiLang, { count: ALL_GCP_CONCEPT_CATALOG.length }))}</button>`,
      `<button type="button" class="concept-filter-pill${state.dexConceptFilter === "__unlocked__" ? " active" : ""}" data-concept-svc="__unlocked__">${escapeHtml(tUi("dex.concepts_spoken", uiLang, { count: unlockedCount }))}</button>`,
      ...svcs.map(
        (s) =>
          `<button type="button" class="concept-filter-pill${state.dexConceptFilter === s ? " active" : ""}" data-concept-svc="${escapeHtml(s)}">${escapeHtml(s.toUpperCase())} (${svcCounts.get(s)})</button>`
      ),
    ].join("");
    filtersEl.querySelectorAll("[data-concept-svc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dexConceptFilter = btn.dataset.conceptSvc || "all";
        renderDexConceptsPanel();
      });
    });

    const filtered = ALL_GCP_CONCEPT_CATALOG.filter((c) => {
      if (state.dexConceptFilter === "__unlocked__") return Boolean(state.spokenConcepts[c.id]);
      if (state.dexConceptFilter !== "all") return c.svc === state.dexConceptFilter;
      return true;
    });
    // Sort spoken & marked cards first so earned marks shine at the top
    filtered.sort((a, b) => Number(Boolean(state.spokenConcepts[b.id])) - Number(Boolean(state.spokenConcepts[a.id])));

    gridEl.innerHTML = filtered
      .map((c) => {
        const spoken = Boolean(state.spokenConcepts[c.id]);
        const sc = SCENES[c.sceneId];
        const floorHint = sc ? sc.name : c.sceneId;
        const targetInfo = getConceptCampusTarget(c, SCENES);
        const goLabel = (targetInfo && targetInfo.goLabel) || (sc && sc.floorCode) || c.sceneId;
        const conceptAction = conceptHuntEnabled
          ? `<button type="button" class="btn btn-sm btn-primary" data-concept-run="${escapeHtml(c.id)}">${escapeHtml(tUi("dex.run_to", uiLang, { target: goLabel }))}</button>`
          : `<button type="button" class="btn btn-sm btn-secondary" data-travel-scene="${escapeHtml(c.sceneId)}" data-travel-zone="${escapeHtml(floorHint)}">${escapeHtml(tUi("dex.explore", uiLang, { target: (targetInfo && targetInfo.floorCode) || goLabel }))}</button>`;
        const localizedConceptBody = (c.summaries && c.summaries[uiLang]) || c.concept;
        if (spoken) {
          return `<div class="concept-card is-solved">
            <div class="concept-card-head">
              <img class="concept-card-icon" src="./assets/gcp-icons/${escapeHtml(c.svc)}.svg" alt="" />
              <div>
                <div class="concept-card-title">${escapeHtml(c.conceptTitle)}</div>
                <div class="concept-card-domain">${escapeHtml(c.domain)} · ${escapeHtml(floorHint)}</div>
              </div>
            </div>
            <div class="concept-card-body">${escapeHtml(localizedConceptBody)}</div>
            <div class="dex-card-actions">
              <span class="dex-card-meta">${escapeHtml(tUi("dex.concepts_spoken_badge", uiLang))} · 📍 ${escapeHtml(goLabel)}</span>
              ${conceptAction}
            </div>
          </div>`;
        }
        return `<div class="concept-card is-locked">
          <div class="concept-card-head">
            <img class="concept-card-icon" src="./assets/gcp-icons/${escapeHtml(c.svc)}.svg" alt="" />
            <div>
              <div class="concept-card-title">🎤 ${escapeHtml(c.conceptTitle)}</div>
              <div class="concept-card-domain">${escapeHtml(c.domain)}</div>
            </div>
          </div>
          <div class="concept-card-body">${escapeHtml(tUi("dex.concepts_locked_body", uiLang, { floor: floorHint }))}</div>
          <div class="dex-card-actions">
            <span class="dex-card-meta">📍 ${escapeHtml(goLabel)}</span>
            ${conceptAction}
          </div>
        </div>`;
      })
      .join("");

    gridEl.querySelectorAll("[data-concept-run]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cid = btn.dataset.conceptRun;
        playSfx("click");
        closeModal("modal-dex");
        startAutoConcept(cid);
      });
    });
    gridEl.querySelectorAll("[data-travel-scene]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const zName = btn.dataset.travelZone;
        const sid = btn.dataset.travelScene || null;
        closeModal("modal-dex");
        if (!mapBlocked && (zName || sid)) teleportToZone(zName, sid);
      });
    });
  }

  function renderDexOralPanel() {
    const uiLang = getUiLanguage();
    const oralTargets = getOralKioskTargets(SCENES);
    const passedCount = oralTargets.filter((t) => Boolean(state.solvedQuizzes[t.quizId])).length;
    const countEl = document.getElementById("dex-oral-count");
    if (countEl) countEl.textContent = `${passedCount} / ${oralTargets.length}`;

    const filtersEl = document.getElementById("dex-oral-filters");
    const gridEl = document.getElementById("dex-oral-grid");
    const runSelectedBtn = document.getElementById("btn-run-oral");
    if (!filtersEl || !gridEl) return;

    const svcCounts = new Map();
    for (const t of oralTargets) {
      svcCounts.set(t.svc, (svcCounts.get(t.svc) || 0) + 1);
    }
    const svcs = Array.from(svcCounts.keys()).sort();
    filtersEl.innerHTML = [
      `<button type="button" class="concept-filter-pill${state.dexOralFilter === "all" ? " active" : ""}" data-oral-svc="all">${escapeHtml(tUi("dex.oral_all", uiLang, { count: oralTargets.length }))}</button>`,
      `<button type="button" class="concept-filter-pill${state.dexOralFilter === "__passed__" ? " active" : ""}" data-oral-svc="__passed__">${escapeHtml(tUi("dex.oral_passed", uiLang, { count: passedCount }))}</button>`,
      `<button type="button" class="concept-filter-pill${state.dexOralFilter === "__remaining__" ? " active" : ""}" data-oral-svc="__remaining__">${escapeHtml(tUi("dex.oral_remaining", uiLang, { count: oralTargets.length - passedCount }))}</button>`,
      ...svcs.map(
        (s) =>
          `<button type="button" class="concept-filter-pill${state.dexOralFilter === s ? " active" : ""}" data-oral-svc="${escapeHtml(s)}">${escapeHtml(s.toUpperCase())} (${svcCounts.get(s)})</button>`
      ),
    ].join("");
    filtersEl.querySelectorAll("[data-oral-svc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dexOralFilter = btn.dataset.oralSvc || "all";
        renderDexOralPanel();
      });
    });

    const filtered = oralTargets.filter((t) => {
      if (state.dexOralFilter === "__passed__") return Boolean(state.solvedQuizzes[t.quizId]);
      if (state.dexOralFilter === "__remaining__") return !state.solvedQuizzes[t.quizId];
      if (state.dexOralFilter !== "all") return t.svc === state.dexOralFilter;
      return true;
    });

    if (
      state.selectedOralQuizId &&
      !oralTargets.some((t) => t.quizId === state.selectedOralQuizId)
    ) {
      state.selectedOralQuizId = null;
    }
    const syncRunSelectedBtn = () => {
      if (!runSelectedBtn) return;
      const sel = oralTargets.find((t) => t.quizId === state.selectedOralQuizId) || null;
      runSelectedBtn.disabled = !sel;
      runSelectedBtn.textContent = sel
        ? tUi("dex.run_to", uiLang, { target: `${sel.goLabel} · ${sel.title}` })
        : tUi("dex.run_selected_oral", uiLang);
    };
    syncRunSelectedBtn();

    gridEl.innerHTML = filtered
      .map((t) => {
        const passed = Boolean(state.solvedQuizzes[t.quizId]);
        const selected = state.selectedOralQuizId === t.quizId;
        const statusPill = passed
          ? `<span class="oral-status-pill is-passed">${escapeHtml(tUi("dex.oral_passed_pill", uiLang))}</span>`
          : `<span class="oral-status-pill">${escapeHtml(tUi("dex.oral_defense_pill", uiLang, { xp: t.xpReward }))}</span>`;
        return `<div class="concept-card oral-kiosk-card${passed ? " is-solved" : ""}${selected ? " is-selected" : ""}" data-oral-card="${escapeHtml(t.quizId)}" tabindex="0" role="button" aria-pressed="${selected ? "true" : "false"}">
          <div class="concept-card-head">
            <img class="concept-card-icon" src="./assets/gcp-icons/${escapeHtml(t.svc || "gcp-cloud")}.svg" alt="" />
            <div>
              <div class="concept-card-title">${escapeHtml(t.title)}</div>
              <div class="concept-card-domain">${escapeHtml(t.domain)} · ${escapeHtml(t.sceneName)}</div>
            </div>
          </div>
          ${statusPill}
          <div class="dex-card-actions">
            <span class="dex-card-meta">📍 ${escapeHtml(t.goLabel)}</span>
            <button type="button" class="btn btn-sm btn-primary" data-oral-run="${escapeHtml(t.quizId)}">${escapeHtml(tUi("dex.run_to", uiLang, { target: t.goLabel }))}</button>
          </div>
        </div>`;
      })
      .join("");

    gridEl.querySelectorAll("[data-oral-card]").forEach((card) => {
      const selectCard = () => {
        state.selectedOralQuizId = card.dataset.oralCard || null;
        gridEl.querySelectorAll("[data-oral-card]").forEach((el) => {
          const isSel = el.dataset.oralCard === state.selectedOralQuizId;
          el.classList.toggle("is-selected", isSel);
          el.setAttribute("aria-pressed", isSel ? "true" : "false");
        });
        syncRunSelectedBtn();
      };
      card.addEventListener("click", (e) => {
        if (e.target && e.target.closest && e.target.closest("[data-oral-run]")) return;
        selectCard();
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectCard();
        }
      });
    });

    gridEl.querySelectorAll("[data-oral-run]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const target = oralTargets.find((t) => t.quizId === btn.dataset.oralRun);
        if (!target) return;
        state.selectedOralQuizId = target.quizId;
        playSfx("click");
        closeModal("modal-dex");
        startAutoOralKiosk(target);
      });
    });
  }

  function setDexViewMode(mode) {
    state.dexViewMode = mode === "concepts" || mode === "oral" ? mode : "mon";
    const monPanel = document.getElementById("dex-mon-panel");
    const conceptsPanel = document.getElementById("dex-concepts-panel");
    const oralPanel = document.getElementById("dex-oral-panel");
    const btnMon = document.getElementById("btn-dex-tab-mon");
    const btnConcepts = document.getElementById("btn-dex-tab-concepts");
    const btnOral = document.getElementById("btn-dex-tab-oral");
    const isMon = state.dexViewMode === "mon";
    const isConcepts = state.dexViewMode === "concepts";
    const isOral = state.dexViewMode === "oral";
    if (monPanel) monPanel.classList.toggle("hidden", !isMon);
    if (conceptsPanel) conceptsPanel.classList.toggle("hidden", !isConcepts);
    if (oralPanel) oralPanel.classList.toggle("hidden", !isOral);
    if (btnMon) {
      btnMon.classList.toggle("active", isMon);
      btnMon.setAttribute("aria-selected", isMon ? "true" : "false");
    }
    if (btnConcepts) {
      btnConcepts.classList.toggle("active", isConcepts);
      btnConcepts.setAttribute("aria-selected", isConcepts ? "true" : "false");
    }
    if (btnOral) {
      btnOral.classList.toggle("active", isOral);
      btnOral.setAttribute("aria-selected", isOral ? "true" : "false");
    }
    if (isConcepts) renderDexConceptsPanel();
    if (isOral) renderDexOralPanel();
  }

  function renderDexGrid() {
    renderDexConceptsPanel();
    renderDexOralPanel();
    populateDexServiceFilter();
    const examActive = isExamModeActive();
    const examBanner = document.getElementById("dex-exam-banner");
    if (examBanner) examBanner.classList.toggle("hidden", !examActive);
    const resetBox = document.querySelector(".dex-reset-box");
    if (resetBox) {
      resetBox.classList.toggle("hidden", !(state.authConfig && state.authConfig.allow_student_reset === true));
    }
    const grid = document.getElementById("dex-grid");
    const realmFilter = document.getElementById("dex-filter-realm").value;
    const serviceEl = document.getElementById("dex-filter-service");
    const serviceFilter = serviceEl ? serviceEl.value : "all";
    const statusFilter = document.getElementById("dex-filter-status").value;
    const searchEl = document.getElementById("dex-filter-search");
    const searchQuery = searchEl ? searchEl.value.trim().toLowerCase() : "";

    const total = state.dex.length;
    const caught = state.dex.filter((m) => m.caught).length;
    document.getElementById("dex-caught-count").textContent = `${caught} / ${total}`;
    document.getElementById("dex-total-marks").textContent = String(state.totalMarks);
    document.getElementById("dex-progress-fill").style.width = `${total > 0 ? Math.round((caught / total) * 100) : 0}%`;

    const badgesBar = document.getElementById("dex-badges-bar");
    if (badgesBar) {
      const badges = computeRegionBadges();
      let progPill = "";
      const p = state.dexProgression;
      if (!examActive && p) {
        if (p.intermediate_total > 0 && !p.intermediate_unlocked) {
          const req = Math.min(p.required_per_tier || 3, p.beginner_total || 3);
          progPill = `<div class="dex-tier-pill">🔒 Intermediate: ${p.beginner_caught}/${req} Beginner caught</div>`;
        } else if (p.advanced_total > 0 && !p.advanced_unlocked) {
          const req = Math.min(p.required_per_tier || 3, p.intermediate_total || 3);
          progPill = `<div class="dex-tier-pill">🔒 Advanced: ${p.intermediate_caught}/${req} Intermediate caught</div>`;
        }
      }
      badgesBar.innerHTML =
        badges
          .map(
            (b) => `
          <div class="gym-badge-pill ${b.earned ? "earned" : ""}" title="${escapeHtml(b.zone)}">
            <span class="gym-badge-hex"><img src="${escapeHtml(b.icon)}" alt="" /></span>
            <span>${escapeHtml(b.badgeName)}</span>
          </div>`
          )
          .join("") + progPill;
    }

    const filtered = state.dex.filter((m) => {
      if (realmFilter !== "all" && m.realm !== realmFilter) return false;
      if (serviceFilter !== "all") {
        const hasSvc = (m.services || []).some((s) => getServiceInfo(s).key === serviceFilter);
        if (!hasSvc) return false;
      }
      if (statusFilter === "caught" && !m.caught) return false;
      if (statusFilter === "uncaught" && m.caught) return false;
      if (searchQuery) {
        const isMystery = !examActive && m.discovered === false;
        const haystack = isMystery
          ? `${m.realm || ""} ${m.difficulty || ""} ${(m.services || []).join(" ")}`.toLowerCase()
          : `${m.name || ""} ${m.task_id || ""} ${getMonDisplayName(m)} ${m.realm || ""} ${(m.services || []).join(" ")}`.toLowerCase();
        if (!haystack.includes(searchQuery)) return false;
      }
      return true;
    });
    filtered.sort((a, b) => getTaskEaseScore(a) - getTaskEaseScore(b));

    if (filtered.length === 0) {
      grid.innerHTML = `<p style="color:#94a3b8; grid-column:1/-1;">No CloudMon match this filter.</p>`;
      return;
    }

    grid.innerHTML = filtered
      .map((m) => {
        const isMystery = !examActive && m.discovered === false;
        const habitatSid = getHabitatSceneForMon(m);
        const habitatBadge = HABITAT_FLOOR_BADGE[habitatSid] || "📍 1/F · Podium";
        const zName = (SCENES[habitatSid] && SCENES[habitatSid].name) || REALM_TO_ZONE[m.realm] || "1/F Podium · 一樓平台";
        const habitatPill = `<span class="dex-habitat-pill" title="Campus Habitat Floor">${escapeHtml(habitatBadge)}</span>`;
        const huntable = huntEnabled && canAutoHunt() && !mapBlocked && !m.caught && !!m.task_id;
        const travelAction = huntable
          ? `<button class="btn btn-sm btn-primary" data-hunt-id="${escapeHtml(m.task_id)}" type="button">Run to this monster</button>`
          : `<button class="btn btn-sm btn-secondary" data-travel-scene="${escapeHtml(habitatSid)}" data-travel-zone="${escapeHtml(zName)}" type="button">Explore ${escapeHtml(HABITAT_SHORT_FLOOR[habitatSid] || zName)}</button>`;
        const svcPills = (m.services || [])
          .map((s) => {
            const info = getServiceInfo(s);
            return `<span class="dex-svc-pill" style="--svc-color:${escapeHtml(info.color)}"><img src="${escapeHtml(getServiceIconPath(s))}" alt="" />${escapeHtml(info.label)}</span>`;
          })
          .join("");

        if (isMystery) {
          const dexNum = m.dex_index != null ? `#${m.dex_index}` : "#?";
          return `
            <div class="dex-card${huntable ? " dex-huntable" : ""}">
              <div class="dex-card-top">
                <div class="dex-mystery-thumb" aria-hidden="true">?</div>
                <div style="flex:1; min-width:0;">
                  <div class="dex-card-title">${escapeHtml(dexNum)} ???</div>
                  <div class="dex-card-meta">Undiscovered CloudMon &bull; ${escapeHtml(m.difficulty || "beginner")}</div>
                  <div class="dex-card-meta" style="color:#94a3b8;">${escapeHtml(m.realm)} &bull; ${escapeHtml(habitatBadge)}</div>
                </div>
                <span class="badge badge-realm">${m.full_marks} XP</span>
              </div>
              <div class="dex-svc-row">${habitatPill}${svcPills}</div>
              <div class="dex-card-actions">
                <span class="dex-card-meta">Undiscovered</span>
                ${travelAction}
              </div>
            </div>`;
        }

        const markRec = m.task_id ? state.marksByTask[m.task_id] : null;
        const rawUrl = markRec && markRec.report_url ? markRec.report_url : null;
        const reportUrl = isSafeHttpUrl(rawUrl) ? rawUrl : null;
        const hintBadge = m.hint_used ? " &bull; Guide (-50%)" : "";
        const spriteId = getSpriteIdForMon(m);
        const setupSec = Number(m.setup_seconds_estimate || 15);
        const cleanupSec = Number(m.cleanup_seconds_estimate || 15);
        const maxWait = Math.max(setupSec, cleanupSec);
        const etaCls = maxWait >= 120 ? " is-slow" : maxWait >= 60 ? " is-warn" : "";
        const etaIcon = maxWait >= 120 ? "🐢" : "⏱";
        const etaPill = `<span class="dex-eta-pill${etaCls}" title="Estimated setup / cleanup time">${etaIcon} Setup ~${formatEtaSeconds(setupSec)} · Clean ~${formatEtaSeconds(cleanupSec)}</span>`;
        return `
          <div class="dex-card ${m.caught ? "is-caught" : huntable ? "dex-huntable" : ""}">
            <div class="dex-card-top">
              <img class="dex-mon-thumb" src="./assets/monsters/${spriteId}.png" alt="${escapeHtml(m.name)}" />
              <div style="flex:1; min-width:0;">
                <div class="dex-card-title">${escapeHtml(getMonDisplayName(m))}</div>
                <div class="dex-card-meta">Lv.${getMonLevel(m)} &bull; ${escapeHtml(m.realm)} &bull; ${escapeHtml(m.difficulty)}</div>
                <div class="dex-card-meta" style="color:#cbd5e1;">Quest: ${escapeHtml(m.name)}</div>
              </div>
              <span class="badge ${m.caught ? "badge-xp" : "badge-realm"}">
                ${m.caught ? `${m.mark}/${m.full_marks} XP` : `${m.full_marks} XP`}
              </span>
            </div>
            <div class="dex-svc-row">
              ${habitatPill}${svcPills}${etaPill}${hintBadge ? `<span class="dex-card-meta">${hintBadge}</span>` : ""}
            </div>
            <div class="dex-card-actions">
              ${
                reportUrl
                  ? `<a class="report-link" href="${escapeHtml(reportUrl)}" target="_blank" rel="noopener noreferrer">View Report</a>`
                  : `<span class="dex-card-meta">${m.caught ? "Caught" : "Wild"}</span>`
              }
              ${
                m.caught
                  ? `<button class="btn btn-sm btn-primary" data-encounter-id="${escapeHtml(m.task_id)}" data-encounter-source="rematch" type="button">Rematch</button>`
                  : examActive
                    ? `<button class="btn btn-sm btn-primary" data-encounter-id="${escapeHtml(m.task_id)}" data-encounter-source="exam_dex" type="button">Encounter</button>`
                    : travelAction
              }
            </div>
          </div>`;
      })
      .join("");

    grid.querySelectorAll("[data-encounter-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mon = state.dex.find((x) => x.task_id === btn.dataset.encounterId);
        if (mon && (mon.caught || isExamModeActive())) {
          closeModal("modal-dex");
          startEncounter(mon, {
            encounterToken: null,
            encounterSource: btn.dataset.encounterSource || (mon.caught ? "rematch" : "exam_dex"),
          });
        }
      });
    });

    grid.querySelectorAll("[data-hunt-id]").forEach(btn => btn.addEventListener("click", () => {
      const mon = state.dex.find(m => m.task_id === btn.dataset.huntId);
      if (mapBlocked || !huntEnabled || !mon) return;
      closeModal("modal-dex");
      startAutoHunt(mon);
    }));
    grid.querySelectorAll("[data-travel-zone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const zName = btn.dataset.travelZone;
        const sid = btn.dataset.travelScene || null;
        closeModal("modal-dex");
        if (!mapBlocked && (zName || sid)) teleportToZone(zName, sid);
      });
    });
  }

  const localAi = createLocalAiManager({
    onStatus: (st) => updateWebAiBadge(st),
  });

  function updateWebAiBadge(st) {
    trainerPicker.setAiStatus(st.status);
    campusRoom?.setAiReady(st.status === "ready");
    const pct = Math.round(Math.max(0, Math.min(1, Number(st?.progress) || 0)) * 100);
    const reasonText = String(st?.reason || "").trim();
    const canRetry = st?.status === "error" || st?.status === "idle";
    const hudPill = document.getElementById("hud-gemma-pill");
    const hudLabel = document.getElementById("hud-gemma-label");
    if (hudPill) {
      hudPill.classList.remove("is-ready", "is-loading", "is-offline", "is-retryable");
      if (st.status === "ready") {
        hudPill.classList.add("is-ready");
        hudPill.title = "Gemma 4 E2B On-Device Ready — live AI NPC chat active";
        if (hudLabel) hudLabel.textContent = "✨ Gemma 4";
      } else if (st.status === "loading" || st.status === "checking") {
        hudPill.classList.add("is-loading");
        hudPill.title = `Loading Gemma 4 E2B (${pct}%) — ${reasonText || "warming up"}`;
        if (hudLabel) hudLabel.textContent = pct > 0 ? `⏳ Gemma 4 ${pct}%` : "⏳ Gemma 4…";
      } else if (canRetry) {
        hudPill.classList.add("is-offline", "is-retryable");
        hudPill.title = `Click to retry loading Gemma 4 E2B${reasonText ? ` (${reasonText})` : ""}`;
        if (hudLabel) hudLabel.textContent = "↻ Gemma 4";
      } else {
        hudPill.classList.add("is-offline");
        hudPill.title = `Gemma 4 E2B unavailable (${reasonText || "needs WebGPU"}) — Campus Dialogue active`;
        if (hudLabel) hudLabel.textContent = "⚡ Gemma Off";
      }
    }
    const statusEl = document.getElementById("webai-status");
    if (!statusEl) return;
    statusEl.classList.toggle("is-clickable", canRetry);
    if (st.status === "ready") {
      statusEl.textContent = "✨ Gemma 4 E2B On-Device — live AI chat active";
    } else if (st.status === "loading" || st.status === "checking") {
      statusEl.textContent = `⏳ Loading Gemma 4 E2B (${pct}%) — ${reasonText || "warming up"}`;
    } else if (canRetry) {
      statusEl.textContent = "↻ Retry loading Gemma 4 E2B";
    } else {
      statusEl.textContent = "📜 Campus Dialogue (Gemma 4 needs WebGPU)";
    }
    if (state.chattingNpc) {
      statusEl.classList.remove("hidden");
    }
  }

  function getNpcRole(npc) {
    const raw = String((npc && npc.name) || "").trim();
    const upper = raw.toUpperCase();
    const directRoles = {
      "PROF. CLOUD": "Chief Google Cloud Professor & HKDI/IVE Campus Host",
      "RANGER MEI": "1–2/F Podium & Pub/Sub / Compute Ranger",
      "ENGINEER KAI": "3–4/F IVE HKIIT & Storage Systems Engineer",
      "MINER LEO": "5–7/F LRC Data, BigQuery & IAM Specialist",
      "LEADER SORA": "8/F HKIIT Server Room & Cloud Run Gym Leader",
      "SUMMIT SAGE": "9–10/F Rooftop Garden & Cloud Monitoring Sage",
    };
    if (directRoles[upper]) return directRoles[upper];
    if (npc && npc.role) return String(npc.role);
    if (upper.startsWith("STUDENT")) {
      const deptMatch = raw.match(/\(([^)]+)\)/);
      const dept = deptMatch ? deptMatch[1].trim() : "";
      if (/it114115|hkiit|lw332|cloud|worldskills|fyp|cyber|ai|data|swe|se/i.test(dept || raw)) {
        return dept
          ? `HKIIT Cloud & Computing Student (${dept}) at IVE (Lee Wai Lee)`
          : "HKIIT Cloud Student at IVE (Lee Wai Lee)";
      }
      if (/hkdi|fashion|design|graphic|arch|product|jewel|anim|media|vr|film|photo|music|audio|interior|draw|studio|art/i.test(dept || raw)) {
        return dept
          ? `HKDI Design Student (${dept}) at Hong Kong Design Institute`
          : "HKDI Design Student at Hong Kong Design Institute";
      }
      if (dept) {
        return `HKDI & IVE (Lee Wai Lee) Student (${dept})`;
      }
      return "HKDI & IVE (Lee Wai Lee) Campus Student";
    }
    const cleaned = raw.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
    return cleaned ? `${cleaned} at HKDI & IVE (Lee Wai Lee)` : "HKDI & IVE (Lee Wai Lee) Campus Member";
  }

  function getNpcCampusLocation(npc, sc = getScene()) {
    if (!sc) return state.currentZone || "HKDI & IVE (Lee Wai Lee)";
    const col = Number.isInteger(npc?.col) ? npc.col : state.player.col;
    const row = Number.isInteger(npc?.row) ? npc.row : state.player.row;
    const ctxInfo = getActiveBuildingContext(sc.id, col);
    const wingLabel =
      ctxInfo.building === "IVE"
        ? "IVE (Lee Wai Lee) / HKIIT Wing"
        : "HKDI Wing";
    const insideRoom = getRoomAt(col, row, sc);
    if (insideRoom) {
      const rmLabel = insideRoom.title ? `${insideRoom.code} ${insideRoom.title}` : insideRoom.code;
      return `${rmLabel} · ${sc.name} (${wingLabel})`;
    }
    let nearest = null;
    let bestDist = Infinity;
    for (const rm of sc.rooms || []) {
      const cx = rm.col + rm.wCols / 2;
      const cy = rm.row + rm.hRows / 2;
      const d = Math.hypot(cx - col, cy - row);
      if (d < bestDist) {
        bestDist = d;
        nearest = rm;
      }
    }
    if (nearest && bestDist <= 14) {
      const rmLabel = nearest.title ? `${nearest.code} ${nearest.title}` : nearest.code;
      return `near ${rmLabel} · ${sc.name} (${wingLabel})`;
    }
    return `${sc.name} (${wingLabel})`;
  }

  function getNpcSpeakerIcon(npc) {
    const name = String((npc && npc.name) || "");
    if (NPC_SPEAKER_ICONS[name]) return NPC_SPEAKER_ICONS[name];
    const lower = name.toLowerCase();
    if (/it114115|hkiit|lw332|worldskills|cloud|dev|ai|principal/i.test(lower)) return "./assets/gcp-icons/gemma.svg";
    if (/server|run|stage|audio|media|vr|anim|film|music/i.test(lower)) return "./assets/gcp-icons/run.svg";
    if (/librarian|archive|data|curator|lrc|study|bigquery/i.test(lower)) return "./assets/gcp-icons/bigquery.svg";
    if (/security|fso|info|mtr|guide|commuter|bridge|escalator/i.test(lower)) return "./assets/gcp-icons/vpc.svg";
    return "./assets/gcp-icons/gcp-cloud.svg";
  }

  function stripSpeakerPrefix(text, npcName) {
    let out = String(text || "").trim();
    if (!out || !npcName) return out;
    const escaped = String(npcName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`^(?:${escaped}\\s*(?:\\([^)]*\\))?\\s*[:：]\\s*)+`, "i");
    out = out.replace(re, "").trim();
    return out;
  }

  function getPreGenNpcReply(npc, userText, scene, activeMon) {
    const q = String(userText || "").toLowerCase();
    const who = (npc && npc.name) || "PROF. CLOUD";
    const sceneName = (scene && scene.name) || "G/F Plaza · 地下廣場";
    const campusLoc = getNpcCampusLocation(npc, scene);
    const bio = stripSpeakerPrefix(String((npc && npc.dialogue) || "").trim(), who);

    if (/^(hi|hello|hey|yo|morning|你好|哈囉|喂|早晨)\b/i.test(q.trim()) || q.includes("你好") || q.includes("早晨")) {
      return bio
        ? `${bio} I'm right here at ${campusLoc} — ask me about nearby rooms, campus life, or GCP hints!`
        : `Hello from ${campusLoc}! Explore the floor, grab glowing Cloud Supply Capsules, or ask for a GCP tip.`;
    }
    if (/(傳說|彩蛋|冷知識|故事|天梯|迷宮|白紙|照鏡灣|\blore\b|\beaster\b|\bsecret\b|\btrivia\b|\bhistory\b)/i.test(q)) {
      const loreHint = getFloorLoreHint(scene ? scene.id : "cloudstarter");
      if (loreHint) {
        return `${loreHint} Look for sparkling golden ★ scrolls across HKDI & IVE (LWL) to unlock all ${CAMPUS_LORE_EGGS.length} Campus Lore Easter Eggs!`;
      }
    }
    if (q.includes("coffee") || q.includes("espresso") || q.includes("food") || q.includes("eat") || q.includes("drink") || q.includes("咖啡") || q.includes("食")) {
      return `Need caffeine? Head to B002 Pacific Coffee on G/F HKDI or LW007 Food+ on G/F IVE — and keep an eye out for Espresso Supply Capsules around campus!`;
    }
    if (q.includes("lift") || q.includes("elevator") || q.includes("escalator") || q.includes("stair") || q.includes("bridge") || q.includes("電梯") || q.includes("升降機") || q.includes("天梯") || q.includes("天橋")) {
      return `Each HKDI Tower (A/B/C/D) and IVE (LW) has its own vertical lift shaft! Cross between HKDI and IVE via the G/F Courtyard or the 1/F, 2/F, 7/F, 8/F, or 9/F Link-Bridges.`;
    }
    if (q.includes("hkiit") || q.includes("lw332") || q.includes("3d") || q.includes("tour") || q.includes("lab") || q.includes("實驗室")) {
      return `Visit LW332 Cloud Innovation Centre (3/F IVE), B004 Auditorium, or C822 Interactive Media Lab to launch the interactive 🔭 3D Real Lab Tour — and check LW896–897 on 8/F for HKIIT HQ!`;
    }
    if (!/cloud\s*run/.test(q) && (/\b(run|sprint|fast|slow|running)\b/.test(q) || q.includes("跑"))) {
      return `Hold Shift to sprint at 2× speed with Running Shoes, or press R (or click ⚡ Run in the top bar) to toggle Auto-Run across our 112×78 campus!`;
    }
    if (q.includes("item") || q.includes("capsule") || q.includes("pickup") || q.includes("sparkle")) {
      return `Watch for golden sparkles on the minimap — those glowing Cloud Supply Capsules unlock GCP Concept Flashcards plus DeployTokens & Bonus XP!`;
    }
    if (q.includes("pool") || q.includes("swim") || q.includes("basketball") || q.includes("tennis") || q.includes("bbq") || q.includes("sport") || q.includes("gym")) {
      return `Check out D114 Swimming Pool, C112 Basketball Court, and B115–116 Fitness Centre on 1/F, or ride up to 9/F for the LW998 Tennis Court and Rooftop BBQ area!`;
    }
    if (q.includes("quiz") || q.includes("kiosk")) {
      const dom = scene && FLOOR_GCP_DOMAINS[scene.id];
      return `Click or bump into any glowing ? GCP Console Kiosk on ${sceneName} to test your ${dom ? dom.domain : "Google Cloud"} knowledge for +15 Bonus XP & +1 Deploy Token!`;
    }
    if (q.includes("gate") || q.includes("route") || q.includes("where") || q.includes("go") || q.includes("room") || q.includes("邊度") || q.includes("點去")) {
      const gateList = (scene && scene.gates ? scene.gates.slice(0, 5).map((g) => g.label).join(", ") : "") || "the floor lifts and bridges";
      return `You're at ${campusLoc}. Nearby transit: ${gateList}. Use the Campus Lift button or walk right into any lift door or skybridge!`;
    }
    if (q.includes("setup") || q.includes("prepare")) {
      return `First connect your GCP Project in the top bar, then open an encounter, click "1. Prepare GCP Lab", and wait until status turns READY.`;
    }
    if (q.includes("cloudball") || q.includes("catch") || q.includes("throw") || q.includes("ball")) {
      return `Spin blue CloudStops for +3 Deploy Tokens or collect Cloud Supply Capsules on the floor. When your lab is ready, finish the task and choose Verify lab.`;
    }
    if (q.includes("armor") || q.includes("waf") || q.includes("ddos") || q.includes("ingress") || q.includes("cdn") || q.includes("dns")) {
      return `Cloud Armor sits on your External Application Load Balancer to block L3–L7 DDoS & OWASP attacks at Google's edge, while Cloud CDN caches static responses right beside users.`;
    }
    if (q.includes("iam") || q.includes("permission") || q.includes("role")) {
      return `Always follow least-privilege IAM! Double-check that your target GCP project grants the Grader Worker service account only the required roles.`;
    }
    if (q.includes("gke") || q.includes("cloud run") || q.includes("cluster") || q.includes("container")) {
      return `In Cloud Run & GKE challenges, check the service region, environment variables, Secret Manager references, and ingress settings in Google Cloud Console.`;
    }
    if (q.includes("storage") || q.includes("bucket") || q.includes("gcs")) {
      return `For Cloud Storage tasks, inspect bucket lifecycle rules, uniform bucket-level access, and object retention policies carefully.`;
    }
    if (q.includes("pubsub") || q.includes("pub/sub") || q.includes("topic") || q.includes("sub")) {
      return `Check your Pub/Sub topics, subscriptions, schemas, dead-letter policies, and message filters in the GCP Console.`;
    }
    if (q.includes("vpc") || q.includes("firewall") || q.includes("network")) {
      return `For VPC tasks, verify firewall rule priorities (lower number = higher priority), network tags, and custom route next-hops.`;
    }
    if (q.includes("bigquery") || q.includes("bq") || q.includes("dataset") || q.includes("table")) {
      return `Inspect BigQuery partition expiration, authorized views, and external table schemas in BigQuery Studio.`;
    }
    if (q.includes("hint") || q.includes("help") || q.includes("guide") || q.includes("gcp") || q.includes("cloud") || q.includes("tip") || q.includes("explain")) {
      const dom = scene && FLOOR_GCP_DOMAINS[scene.id];
      if (dom) {
        return `${sceneName} focuses on ${dom.domain} (${dom.subtitle}). Collect glowing capsules for flashcards, or open a CloudMon battle for hands-on GCP practice!`;
      }
      const monHint = activeMon ? ` for ${activeMon.name}` : "";
      return `Need a GCP walkthrough${monHint}? Open a CloudMon battle and use Challenge Mode for 100% XP, or click "Unlock Guide (-50% XP)" if you want step-by-step hints!`;
    }

    const byRole = {
      "PROF. CLOUD": `You're in ${sceneName}. Connect your GCP project, battle roaming CloudMon across HKDI & IVE (LWL), and earn all 6 Campus Badges!`,
      "RANGER MEI": `1–2/F Studios (一至二樓) is full of Pub/Sub & Compute CloudMon. Spin the CloudStop near A111 SAO for extra DeployTokens!`,
      "ENGINEER KAI": `3–4/F Labs (三至四樓) links Tower A/B/C/D with IVE HKIIT Labs (LW322–333). Check the Nearby Radar for closest CloudMon!`,
      "MINER LEO": `5–7/F LRC (五至七樓空中平台) hides BigQuery, Firestore, and IAM CloudMon around D724 LRC & LW663 Optics!`,
      "LEADER SORA": `At 8/F Server & HKIIT (B817 中央伺服器房 · LW896 HKIIT), Cloud Run & Secret Manager CloudMon await!`,
      "SUMMIT SAGE": `Welcome to 9–10/F Roof (LW998 網球場 · D1039 會議室)! Conquer Cloud Monitoring & Logging for the Summit Badge.`,
    };
    if (byRole[who]) return byRole[who];
    if (bio) return bio;
    return `Welcome to ${campusLoc}! Explore nearby rooms, pick up Cloud Supply Capsules, and catch roaming CloudMon across HKDI & IVE (LWL).`;
  }

  const NPC_SPEAKER_ICONS = {
    "PROF. CLOUD": "./assets/gcp-icons/gcp-cloud.svg",
    "RANGER MEI": "./assets/gcp-icons/pubsub.svg",
    "ENGINEER KAI": "./assets/gcp-icons/storage.svg",
    "MINER LEO": "./assets/gcp-icons/iam.svg",
    "LEADER SORA": "./assets/gcp-icons/gke.svg",
    "SUMMIT SAGE": "./assets/gcp-icons/gemma.svg",
  };

  function renderNpcChatLog() {
    const logEl = document.getElementById("npc-chat-log");
    if (!logEl) return;
    if (!state.chattingNpc || state.npcHistory.length === 0) {
      logEl.classList.add("hidden");
      logEl.innerHTML = "";
      return;
    }
    const npcName = state.chattingNpc.name || "NPC";
    logEl.innerHTML = state.npcHistory
      .slice(-10)
      .map((turn) => {
        if (turn.role === "player") {
          return `<div class="npc-chat-msg npc-chat-msg-player"><strong>You:</strong> ${escapeHtml(turn.text)}</div>`;
        }
        const badge = turn.source === "gemma4" ? `<span class="npc-chat-tag-gemma">✨ Gemma 4</span>` : "";
        return `<div class="npc-chat-msg npc-chat-msg-npc"><strong>${escapeHtml(npcName)}</strong>${badge}: ${escapeHtml(turn.text)}</div>`;
      })
      .join("");
    logEl.classList.remove("hidden");
    logEl.scrollTop = logEl.scrollHeight;
  }

  async function submitNpcChatMessage(rawMsg) {
    const npc = state.chattingNpc;
    const inp = document.getElementById("input-npc-chat");
    const btn = document.getElementById("btn-npc-ask");
    const msg = String(rawMsg || "").trim();
    if (!npc || !msg) return;
    const sc = getScene();
    const speakerIcon = getNpcSpeakerIcon(npc);
    const npcRole = getNpcRole(npc);
    const npcBio = String(npc.dialogue || "");
    const campusLocation = getNpcCampusLocation(npc, sc);
    const fallbackReply = stripSpeakerPrefix(getPreGenNpcReply(npc, msg, sc, state.activeMon), npc.name);
    if (btn) btn.disabled = true;
    state.npcHistory.push({ role: "player", text: msg });
    renderNpcChatLog();
    showDialogue(npc.name, "Thinking...", speakerIcon);
    const caughtCount = state.dex.filter((m) => m.caught).length;
    const totalTasks = state.dex.length;
    const activeTask = state.activeMon ? state.activeMon.task_id : null;

    try {
      let replyText = "";
      let replySource = "fallback";
      if (localAi.getStatus().status === "ready") {
        try {
          const localRes = await localAi.replyAsNpc({
            npcName: npc.name,
            npcRole,
            npcBio,
            campusLocation,
            floorLoreHint: getFloorLoreHint(sc ? sc.id : "cloudstarter"),
            zone: state.currentZone,
            caughtCount,
            totalTasks,
            activeTask,
            history: state.npcHistory,
            message: msg,
            fallbackReply,
          });
          if (localRes && localRes.source === "gemma4" && localRes.text) {
            replyText = stripSpeakerPrefix(localRes.text, npc.name);
            replySource = "gemma4";
          }
        } catch {
          // Fall back to campus NPC dialogue
        }
      }
      if (!replyText) {
        replyText = fallbackReply;
        replySource = "fallback";
      }
      if (inp) inp.value = "";
      state.npcHistory.push({ role: "npc", text: replyText, source: replySource });
      renderNpcChatLog();
      showDialogue(npc.name, replyText, speakerIcon, null, replySource);
      if (/barista|coffee/i.test(String(npc.name || "")) && /(espresso|coffee|latte|turbo|咖啡|飲)/i.test(msg)) {
        state.espressoUntil = Date.now() + 15000;
        updateTurboPillUi();
        spawnGcpConfetti(state.player.x + TILE_SIZE / 2, state.player.y + TILE_SIZE / 2, 16, ["#f59e0b", "#fde047", "#ffffff", "#fb923c"]);
      }
    } finally {
      if (btn) btn.disabled = false;
      if (inp && state.chattingNpc) inp.focus();
    }
  }

  let npcChatSeq = 0;

  function openNpcChat(npc) {
    if (!npc) return;
    const seq = ++npcChatSeq;
    state.chattingNpc = npc;
    const sc = getScene();
    const speakerIcon = getNpcSpeakerIcon(npc);
    const introText = stripSpeakerPrefix(npc.dialogue || `Hello from ${state.currentZone}!`, npc.name);
    const gemmaReady = localAi.getStatus().status === "ready";
    state.npcHistory = [
      {
        role: "npc",
        text: gemmaReady ? "✨ Thinking of a fresh greeting..." : introText,
        source: gemmaReady ? "loading" : "intro",
      },
    ];
    playSfx("talk");
    showDialogue(npc.name, gemmaReady ? "✨ Thinking of a fresh greeting..." : introText, speakerIcon, null, gemmaReady ? "gemma4" : null);
    if (elDialogueText) elDialogueText.classList.add("hidden");
    document.getElementById("form-npc-chat").classList.remove("hidden");
    document.getElementById("btn-close-npc-chat").classList.remove("hidden");
    updateWebAiBadge(localAi.getStatus());
    renderNpcChatLog();
    const inp = document.getElementById("input-npc-chat");
    if (inp) {
      inp.placeholder = `Ask ${npc.name}...`;
      setTimeout(() => {
        if (state.chattingNpc === npc && !isAnyModalOpen()) {
          inp.focus({ preventScroll: true });
        }
      }, 20);
    }

    if (gemmaReady) {
      const caughtCount = state.dex.filter((m) => m.caught).length;
      const totalTasks = state.dex.length;
      localAi
        .greetAsNpc({
          npcName: npc.name,
          npcRole: getNpcRole(npc),
          npcBio: String(npc.dialogue || ""),
          campusLocation: getNpcCampusLocation(npc, sc),
          floorLoreHint: getFloorLoreHint(sc ? sc.id : "cloudstarter"),
          zone: state.currentZone,
          caughtCount,
          totalTasks,
          fallbackGreeting: introText,
        })
        .then((res) => {
          if (seq !== npcChatSeq || state.chattingNpc !== npc) return;
          const freshText = stripSpeakerPrefix((res && res.text) || introText, npc.name) || introText;
          const src = res && res.source === "gemma4" ? "gemma4" : "intro";
          if (state.npcHistory.length > 0 && state.npcHistory[0].source === "loading") {
            state.npcHistory[0] = { role: "npc", text: freshText, source: src };
          }
          renderNpcChatLog();
          showDialogue(npc.name, freshText, speakerIcon, null, src === "gemma4" ? "gemma4" : null);
          if (elDialogueText) elDialogueText.classList.add("hidden");
        })
        .catch(() => {
          if (seq !== npcChatSeq || state.chattingNpc !== npc) return;
          if (state.npcHistory.length > 0 && state.npcHistory[0].source === "loading") {
            state.npcHistory[0] = { role: "npc", text: introText, source: "intro" };
          }
          renderNpcChatLog();
        });
    }
  }

  function closeNpcChat() {
    npcChatSeq += 1;
    state.chattingNpc = null;
    if (elDialogueText) elDialogueText.classList.remove("hidden");
    document.getElementById("form-npc-chat").classList.add("hidden");
    document.getElementById("btn-close-npc-chat").classList.add("hidden");
    document.getElementById("webai-status").classList.add("hidden");
    const logEl = document.getElementById("npc-chat-log");
    if (logEl) logEl.classList.add("hidden");
    hideDialogueBox();
    const inp = document.getElementById("input-npc-chat");
    if (document.activeElement === inp) inp.blur();
    if (!isAnyModalOpen() && canvas) canvas.focus({ preventScroll: true });
  }

  function closeNpcChatIfTooFar() {
    if (!state.chattingNpc) return;
    const dist =
      Math.abs(state.player.col - state.chattingNpc.col) +
      Math.abs(state.player.row - state.chattingNpc.row);
    if (dist > 2) {
      closeNpcChat();
    }
  }

  function updateMapEntities() {
    if (isAnyModalOpen()) return;
    const sc = getScene();
    const stops = getActiveCloudStops();
    const activePickups = getActiveItemPickups(sc);
    const landmarks = sc.gcpLandmarks || [];
    for (const ent of state.mapEntities) {
      if (ent.moving) {
        const tx = ent.targetCol * TILE_SIZE;
        const ty = ent.targetRow * TILE_SIZE;
        const speed = 1.5;
        const dx = tx - ent.x;
        const dy = ty - ent.y;
        if (Math.abs(dx) <= speed && Math.abs(dy) <= speed) {
          ent.x = tx;
          ent.y = ty;
          ent.col = ent.targetCol;
          ent.row = ent.targetRow;
          ent.moving = false;
          ent.moveTimer = 55 + Math.floor(Math.random() * 95);

          if (
            !state.encounterLocked && !autoHunt &&
            !isAnyModalOpen() &&
            ent.col === state.player.col &&
            ent.row === state.player.row
          ) {
            startEncounter(ent.mon, {
              encounterToken: ent.encounterToken || ent.mon.encounter_token || null,
              encounterSource: "overworld_sprite",
            });
          }
        } else {
          ent.x += Math.sign(dx) * speed;
          ent.y += Math.sign(dy) * speed;
        }
        continue;
      }

      ent.moveTimer -= 1;
      if (ent.moveTimer > 0) continue;
      ent.moveTimer = 55 + Math.floor(Math.random() * 95);

      const choice = TILE_DIRECTIONS[Math.floor(Math.random() * TILE_DIRECTIONS.length)];
      const nc = ent.col + choice.dc;
      const nr = ent.row + choice.dr;
      ent.dir = choice.dir;

      if (Math.abs(nc - ent.homeCol) > 6 || Math.abs(nr - ent.homeRow) > 6) continue;
      if (!isWalkable(nc, nr)) continue;
      if (sc.grid[nr][nc] === "G") continue;
      if (stops.some((s) => s.col === nc && s.row === nr)) continue;
      if (activePickups.some((it) => it.col === nc && it.row === nr)) continue;
      if (landmarks.some((lm) => lm.col === nc && lm.row === nr)) continue;
      if (state.mapEntities.some((other) => other !== ent && other.col === nc && other.row === nr)) continue;

      ent.targetCol = nc;
      ent.targetRow = nr;
      ent.moving = true;
      avoidTrailBlocker(nc, nr);
      ent.stepFrame = (ent.stepFrame + 1) % 4;
    }
  }

  function updateNpcs() {
    const now = Date.now();
    const sc = getScene();
    const activeNpcs = getActiveNpcs();
    if (activeNpcs.length === 0) return;

    // Lazy-compute collision sets only on frames where at least one NPC is picking a new step
    let stops = null;
    let activePickups = null;
    let activeLoreEggs = null;
    let landmarks = null;
    const isDoorBottleneck = (c, r) => {
      const up = sc.grid[r - 1]?.[c];
      const dn = sc.grid[r + 1]?.[c];
      const lt = sc.grid[r]?.[c - 1];
      const rt = sc.grid[r]?.[c + 1];
      return (up === "=" && dn === "=") || (lt === "=" && rt === "=");
    };
    for (const npc of activeNpcs) {
      if (state.chattingNpc === npc) continue;

      if (npc.moving) {
        const tx = npc.targetCol * TILE_SIZE;
        const ty = npc.targetRow * TILE_SIZE;
        const speed = 2.0;
        const dx = tx - npc.x;
        const dy = ty - npc.y;
        if (Math.abs(dx) <= speed && Math.abs(dy) <= speed) {
          npc.x = tx;
          npc.y = ty;
          npc.col = npc.targetCol;
          npc.row = npc.targetRow;
          npc.moving = false;
          npc.nextMoveAt = now + 1800 + Math.floor(Math.random() * 1400);
        } else {
          npc.x += Math.sign(dx) * speed;
          npc.y += Math.sign(dy) * speed;
        }
        continue;
      }

      if (now < npc.nextMoveAt) continue;
      const choice = TILE_DIRECTIONS[Math.floor(Math.random() * TILE_DIRECTIONS.length)];
      const nc = npc.col + choice.dc;
      const nr = npc.row + choice.dr;
      npc.dir = choice.dir;
      npc.nextMoveAt = now + 2000 + Math.floor(Math.random() * 1200);

      if (Math.abs(nc - npc.homeCol) > 2 || Math.abs(nr - npc.homeRow) > 2) continue;
      if (!isWalkable(nc, nr)) continue;
      if (sc.grid[nr][nc] === "G") continue;
      if (isDoorBottleneck(nc, nr)) continue;
      if (nc === state.player.col && nr === state.player.row) continue;
      if (sc.spawn && nc === sc.spawn.col && nr === sc.spawn.row) continue;
      if (sc.iveSpawn && nc === sc.iveSpawn.col && nr === sc.iveSpawn.row) continue;

      if (!stops) {
        stops = getActiveCloudStops();
        activePickups = getActiveItemPickups(sc);
        activeLoreEggs = getActiveLoreEggs(sc);
        landmarks = sc.gcpLandmarks || [];
      }
      if (stops.some((s) => s.col === nc && s.row === nr)) continue;
      if (activePickups.some((it) => it.col === nc && it.row === nr)) continue;
      if (activeLoreEggs.some((eg) => eg.col === nc && eg.row === nr)) continue;
      if (landmarks.some((lm) => lm.col === nc && lm.row === nr)) continue;
      if (activeNpcs.some((o) => o !== npc && ((o.col === nc && o.row === nr) || (o.targetCol === nc && o.targetRow === nr)))) continue;

      npc.targetCol = nc;
      npc.targetRow = nr;
      npc.moving = true;
      avoidTrailBlocker(nc, nr);
      npc.stepFrame = (npc.stepFrame + 1) % 4;
    }
  }

  // Player Movement & Interaction
  function tryStep(dir) {
    if (mapBlocked || state.player.moving || state.encounterLocked || isAnyModalOpen()) return;

    state.player.dir = dir;
    let nc = state.player.col;
    let nr = state.player.row;
    if (dir === "up") nr -= 1;
    if (dir === "down") nr += 1;
    if (dir === "left") nc -= 1;
    if (dir === "right") nc += 1;

    // Bump into ANY NPC to immediately open Gemma 4 / NPC chat!
    const hitNpc = getActiveNpcs().find((n) => n.col === nc && n.row === nr);
    if (hitNpc && !state.ignoreInterruptions) {
      clearMovementKeys();
      clearClickMove();
      openNpcChat(hitNpc);
      return;
    }

    // Bump into ANY GCP Quiz Kiosk prop to open its Scenario Micro-Quiz!
    const sc = getScene();
    const hitQuizProp = (sc && sc.props ? sc.props : []).find(
      (pr) => pr && QUIZ_PROP_NAMES.has(pr.name) && pr.col === nc && pr.row === nr
    );
    if (hitQuizProp) {
      clearMovementKeys();
      clearClickMove();
      openGcpQuizModal(hitQuizProp);
      return;
    }

    // Bump into ANY Cloud Arcade Mini-Game Station to launch it!
    const hitStation = (sc && sc.minigameStations ? sc.minigameStations : []).find(
      (st) => st && st.col === nc && st.row === nr
    );
    if (hitStation) {
      clearMovementKeys();
      clearClickMove();
      miniGames.openMiniGame(hitStation.minigameId, hitStation);
      return;
    }

    if (!isPlayerWalkable(nc, nr)) return;

    state.player.targetCol = nc;
    state.player.targetRow = nr;
    state.player.moving = true;
    campusRoom?.move();
    state.player.stepFrame = (state.player.stepFrame + 1) % 4;
    if (state.chattingNpc) {
      const nextDist = Math.abs(nc - state.chattingNpc.col) + Math.abs(nr - state.chattingNpc.row);
      if (nextDist > 2) closeNpcChat();
    }
  }

  function canvasEventToTile(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const canvasAspect = canvas.width / canvas.height;
    const rectAspect = rect.width / rect.height;
    let drawW, drawH, offsetX, offsetY;
    if (rectAspect > canvasAspect) {
      drawH = rect.height;
      drawW = drawH * canvasAspect;
      offsetX = (rect.width - drawW) / 2;
      offsetY = 0;
    } else {
      drawW = rect.width;
      drawH = drawW / canvasAspect;
      offsetX = 0;
      offsetY = (rect.height - drawH) / 2;
    }
    const localX = ((e.clientX - rect.left - offsetX) / drawW) * canvas.width;
    const localY = ((e.clientY - rect.top - offsetY) / drawH) * canvas.height;
    if (localX < 0 || localX >= canvas.width || localY < 0 || localY >= canvas.height) return null;
    const sc = getScene();
    const scCols = getSceneCols(sc);
    const scRows = getSceneRows(sc);
    const worldW = scCols * TILE_SIZE;
    const worldH = scRows * TILE_SIZE;
    const camX = Math.max(0, Math.min(Math.max(0, worldW - canvas.width), state.player.x - canvas.width / 2 + TILE_SIZE / 2));
    const camY = Math.max(0, Math.min(Math.max(0, worldH - canvas.height), state.player.y - canvas.height / 2 + TILE_SIZE / 2));
    const worldX = localX + camX;
    const worldY = localY + camY;
    const col = Math.floor(worldX / TILE_SIZE);
    const row = Math.floor(worldY / TILE_SIZE);
    if (col < 0 || col >= scCols || row < 0 || row >= scRows) return null;
    return { col, row, worldX, worldY };
  }

  function findPath(startCol, startRow, goalCol, goalRow) {
    if (startCol === goalCol && startRow === goalRow) return [];
    if (!isPlayerWalkable(goalCol, goalRow)) return null;
    const path = findCampusPath(getScene(), { col: startCol, row: startRow }, [{ col: goalCol, row: goalRow }], isPlayerWalkable);
    return path ? path.map((step) => step.dir) : null;
  }

  function findPathToAdjacent(targetCol, targetRow) {
    const p = state.player;
    const candidates = [
      { col: targetCol, row: targetRow - 1 },
      { col: targetCol, row: targetRow + 1 },
      { col: targetCol - 1, row: targetRow },
      { col: targetCol + 1, row: targetRow },
    ];
    let bestPath = null;
    for (const c of candidates) {
      if (!isPlayerWalkable(c.col, c.row)) continue;
      const path = findPath(p.col, p.row, c.col, c.row);
      if (path && (!bestPath || path.length < bestPath.length)) {
        bestPath = path;
      }
    }
    return bestPath;
  }

  function handleInteract() {
    const p = state.player;
    let fc = p.col;
    let fr = p.row;
    if (p.dir === "up") fr -= 1;
    if (p.dir === "down") fr += 1;
    if (p.dir === "left") fc -= 1;
    if (p.dir === "right") fc += 1;

    const nearGate = getNearGate();
    if (nearGate && isLiftGate(nearGate)) {
      openLiftModal(nearGate.shaft || null);
      return;
    }
    const nearStop = getNearCloudStop();
    if (nearStop) {
      spinCloudStop(nearStop);
      return;
    }
    const sc = getScene();
    const nearLm = (sc.gcpLandmarks || []).find(
      (lm) => Math.abs(lm.col - p.col) + Math.abs(lm.row - p.row) <= 1
    );
    if (nearLm) {
      inspectLandmark(nearLm, { openTour: Boolean(nearLm.tour3dUrl && isSafeHttpUrl(nearLm.tour3dUrl)) });
      return;
    }
    const nearEgg = getActiveLoreEggs(sc).find(
      (egg) => Math.abs(egg.col - p.col) + Math.abs(egg.row - p.row) <= 1
    );
    if (nearEgg) {
      collectLoreEgg(nearEgg);
      return;
    }
    const nearPickup = getActiveItemPickups(sc).find(
      (it) => Math.abs(it.col - p.col) + Math.abs(it.row - p.row) <= 1
    );
    if (nearPickup) {
      collectItemPickup(nearPickup);
      return;
    }
    const adjQuizProp = getAdjacentQuizProp(sc);
    if (adjQuizProp) {
      openGcpQuizModal(adjQuizProp);
      return;
    }
    const nearStation = (sc.minigameStations || []).find(
      (st) => Math.abs(st.col - p.col) + Math.abs(st.row - p.row) <= 1
    );
    if (nearStation) {
      miniGames.openMiniGame(nearStation.minigameId, nearStation);
      return;
    }
    const npc = getActiveNpcs().find((n) => n.col === fc && n.row === fr) || getAdjacentNpc();
    if (npc) {
      openNpcChat(npc);
      return;
    }
    const nearEnt = getNearMapEntity();
    if (nearEnt) {
      startEncounter(nearEnt.mon, {
        encounterToken: nearEnt.encounterToken || nearEnt.mon.encounter_token || null,
        encounterSource: "overworld_sprite",
      });
      return;
    }
    const curRoom = getRoomAt(p.col, p.row, sc);
    if (curRoom && curRoom.tour3dUrl && isSafeHttpUrl(curRoom.tour3dUrl)) {
      inspectRoomTour(curRoom, { openTour: true });
      return;
    }
  }

  function teleportToZone(zoneName, sceneId = null) {
    const sid = (sceneId && SCENES[sceneId] ? sceneId : null) || SCENE_ORDER.find((id) => SCENES[id].name === zoneName);
    if (!sid) return;
    switchScene(sid);
  }

  function canAutoHunt() {
    return Boolean(state.account && (isLocalAuthActive() || state.idToken)) &&
      !isExamModeActive() && !isActiveMissionPending();
  }

  function updateHuntUi(message) {
    document.getElementById("hunt-status").textContent = message || (huntEnabled ? "Click a monster on the map, radar or in CloudDex." : "");
  }

  function huntBlockers() {
    return state.ignoreInterruptions ? [] : [...getActiveNpcs(), ...state.mapEntities];
  }

  function planHunt(targets) {
    const sc = getScene();
    return findHuntRoute(sc, state.player, targets, huntBlockers(), (col, row) => isWalkableInScene(sc, col, row));
  }

  async function startAutoHunt(mon, onMap = false) {
    if (!huntEnabled || !mon?.task_id || mon.caught) return;
    if (mapBlocked) return updateHuntUi("Waiting for the shared campus before hunting.");
    if (!canAutoHunt() || isAnyModalOpen() || state.encounterLocked) return;
    clearMovementKeys();
    clearClickMove();
    campusChat?.minimize();
    if (state.chattingNpc) closeNpcChat();
    state.buddyTrail = null;
    updateTrailAction();
    const hunt = { controller: new AbortController(), target: null, steps: [] };
    autoHunt = hunt;
    updateHuntUi("Locating your selected monster…");
    try {
      const onFloor = onMap || getHabitatSceneForMon(mon) === getSceneHabitatGroup();
      const sid = onFloor ? state.currentScene : getHabitatSceneForMon(mon);
      const { spawns = [] } = await requestSceneSpawns(sid, hunt.controller.signal, mon.task_id);
      if (hunt !== autoHunt) return;
      const preferred = spawns.find(m => m.task_id === mon.task_id && !m.caught && m.encounter_token);
      if (!preferred) return clearClickMove("That monster isn't available here yet. Choose another target.");
      ++spawnRevision;
      if (sid !== state.currentScene) {
        switchScene(sid, null, null, [preferred, ...spawns.filter((m) => m !== preferred)]);
      } else {
        state.sceneSpawns = spawns;
        if (!state.mapEntities.some(e => e.mon.task_id === mon.task_id)) spawnMapEntities(preferred);
        updateNearbyRadar();
      }
      const route = planHunt(state.mapEntities.filter(e => e.mon.task_id === mon.task_id && !e.mon.caught));
      if (!route) return clearClickMove("No clear route. Try Ignore interruptions or hunt again from another floor.");
      Object.assign(hunt, route, { token: preferred.encounter_token });
      updateHuntUi(`Tracking ${getMonDisplayName(route.target.mon)} · ${state.currentZone}`);
    } catch {
      if (autoHunt === hunt) clearClickMove("The detector is unavailable. Select your monster to try again.");
    }
  }

  function faceToward(actor, targetCol, targetRow) {
    if (!actor) return;
    const dc = targetCol - actor.col;
    const dr = targetRow - actor.row;
    if (Math.abs(dc) > Math.abs(dr)) {
      actor.dir = dc > 0 ? "right" : "left";
    } else if (dr !== 0) {
      actor.dir = dr > 0 ? "down" : "up";
    }
  }

  function startAutoArcade(station) {
    if (!station) return;
    const sid = station.sceneId && SCENES[station.sceneId] ? station.sceneId : state.currentScene;
    const targetSc = SCENES[sid];
    if (!targetSc) return;
    clearMovementKeys();
    clearClickMove();
    campusChat?.minimize();
    if (state.chattingNpc) closeNpcChat();
    state.buddyTrail = null;
    updateTrailAction();

    if (sid !== state.currentScene) {
      switchScene(sid);
    }
    const resolvedStation =
      (Number.isInteger(station.col) && Number.isInteger(station.row) ? station : null) ||
      (targetSc.minigameStations || []).find((s) => s.id === station.id || s.minigameId === station.minigameId) ||
      null;
    if (!resolvedStation || !Number.isInteger(resolvedStation.col) || !Number.isInteger(resolvedStation.row)) {
      showDialogue(
        "🕹️ CLOUD ARCADE",
        `Arrived at ${station.roomCode || targetSc.name} — walk up to ${station.label || "the Arcade Cabinet"} and press [Space] or click it to play!`,
        "./assets/gcp-icons/gcp-cloud.svg"
      );
      return;
    }
    const route = planHunt([resolvedStation]);
    if (!route) {
      clearClickMove("No clear route to Arcade Cabinet. Try Ignore interruptions.");
      showDialogue(
        "🕹️ CLOUD ARCADE",
        "No clear route to the Arcade Cabinet — try checking Ignore interruptions!",
        "./assets/gcp-icons/gcp-cloud.svg"
      );
      return;
    }
    if (route.steps.length === 0) {
      faceToward(state.player, resolvedStation.col, resolvedStation.row);
      miniGames.openMiniGame(resolvedStation.minigameId, resolvedStation);
      return;
    }
    const roomLabel = resolvedStation.roomCode || resolvedStation.roomName || targetSc.floorCode || targetSc.name;
    const cabinetLabel = resolvedStation.label || "Arcade Cabinet";
    autoHunt = {
      kind: "arcade",
      controller: new AbortController(),
      target: { ...resolvedStation, sceneId: sid },
      steps: route.steps,
    };
    updateHuntUi(`🏃 Running to ${roomLabel} · ${cabinetLabel}…`);
    showDialogue(
      "🕹️ CLOUD ARCADE",
      `🏃 Running to ${roomLabel} (${cabinetLabel})…`,
      "./assets/gcp-icons/gcp-cloud.svg"
    );
  }

  function startAutoConcept(conceptOrId) {
    const targetInfo = getConceptCampusTarget(conceptOrId, SCENES);
    if (!targetInfo) return;
    clearMovementKeys();
    clearClickMove();
    campusChat?.minimize();
    if (state.chattingNpc) closeNpcChat();
    state.buddyTrail = null;
    updateTrailAction();

    const sid = targetInfo.sceneId;
    if (sid && SCENES[sid] && sid !== state.currentScene) {
      switchScene(sid);
    }
    const route = planHunt([targetInfo]);
    if (!route) {
      clearClickMove("No clear route to concept capsule. Try Ignore interruptions.");
      showDialogue(
        "📘 GCP CONCEPTS",
        "No clear route to this GCP Concept capsule — try checking Ignore interruptions!",
        `./assets/gcp-icons/${targetInfo.concept.svc || "gcp-cloud"}.svg`
      );
      return;
    }
    if (route.steps.length === 0) {
      faceToward(state.player, targetInfo.col, targetInfo.row);
      openConceptSpeakModal(targetInfo.concept, targetInfo.pickup || null);
      return;
    }
    autoHunt = {
      kind: "concept",
      controller: new AbortController(),
      target: targetInfo,
      steps: route.steps,
    };
    updateHuntUi(`🏃 Running to ${targetInfo.goLabel} · ${targetInfo.concept.conceptTitle}…`);
    showDialogue(
      "📘 GCP CONCEPTS",
      `🏃 Running to ${targetInfo.goLabel} (${targetInfo.concept.conceptTitle})…`,
      `./assets/gcp-icons/${targetInfo.concept.svc || "gcp-cloud"}.svg`
    );
  }

  function startAutoLoreEgg(egg) {
    if (!egg || !egg.sceneId || !SCENES[egg.sceneId]) return;
    clearMovementKeys();
    clearClickMove();
    campusChat?.minimize();
    if (state.chattingNpc) closeNpcChat();
    state.buddyTrail = null;
    updateTrailAction();

    if (egg.sceneId !== state.currentScene) {
      switchScene(egg.sceneId);
    }
    const route = planHunt([egg]);
    if (!route) {
      clearClickMove("No clear route to Campus Lore scroll. Try Ignore interruptions.");
      showDialogue(
        "🥚 CAMPUS LORE",
        "No clear route to this Campus Lore scroll — try checking Ignore interruptions!",
        "./assets/gcp-icons/gcp-cloud.svg"
      );
      return;
    }
    if (route.steps.length === 0) {
      faceToward(state.player, egg.col, egg.row);
      if (!state.collectedLoreEggs[egg.id]) {
        collectLoreEgg(egg);
      } else {
        playSfx("spin");
        const titlePart = egg.titleZh ? `${egg.title} · ${egg.titleZh}` : egg.title;
        showDialogue(`🥚 ${titlePart}`, `${egg.summary} ☁️ ${egg.gcpTieIn || ""}`, "./assets/gcp-icons/gcp-cloud.svg");
      }
      return;
    }
    autoHunt = {
      kind: "lore_egg",
      controller: new AbortController(),
      target: { ...egg, egg },
      steps: route.steps,
    };
    const sc = SCENES[egg.sceneId];
    const floorShort = HABITAT_SHORT_FLOOR[egg.sceneId] || (sc && sc.floorCode) || egg.sceneId;
    updateHuntUi(`🏃 Running to ${floorShort} · ${egg.titleZh || egg.title}…`);
    showDialogue(
      "🥚 CAMPUS LORE",
      `🏃 Running to ${floorShort} (${egg.titleZh || egg.title})…`,
      "./assets/gcp-icons/gcp-cloud.svg"
    );
  }

  function startAutoOralKiosk(target) {
    if (!target || !target.sceneId || !SCENES[target.sceneId] || !target.prop) return;
    clearMovementKeys();
    clearClickMove();
    campusChat?.minimize();
    if (state.chattingNpc) closeNpcChat();
    state.buddyTrail = null;
    updateTrailAction();

    if (target.sceneId !== state.currentScene) {
      switchScene(target.sceneId);
    }
    const route = planHunt([target]);
    if (!route) {
      clearClickMove("No clear route to Oral Defense Kiosk. Try Ignore interruptions.");
      showDialogue(
        "🎤 ORAL DEFENSE",
        "No clear route to this Oral Defense Kiosk — try checking Ignore interruptions!",
        `./assets/gcp-icons/${target.svc || "gcp-cloud"}.svg`
      );
      return;
    }
    if (route.steps.length === 0) {
      faceToward(state.player, target.col, target.row);
      openGcpQuizModal(target.prop);
      return;
    }
    autoHunt = {
      kind: "oral_kiosk",
      controller: new AbortController(),
      target,
      steps: route.steps,
    };
    updateHuntUi(`🏃 Running to ${target.goLabel} · ${target.title}…`);
    showDialogue(
      "🎤 ORAL DEFENSE",
      `🏃 Running to ${target.goLabel} (${target.title})…`,
      `./assets/gcp-icons/${target.svc || "gcp-cloud"}.svg`
    );
  }

  function advanceAutoHunt() {
    const hunt = autoHunt;
    const { target } = hunt;
    const distance = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
    if (hunt.kind === "arcade" || hunt.kind === "concept" || hunt.kind === "lore_egg" || hunt.kind === "oral_kiosk") {
      if (distance(state.player, target) <= 1) {
        faceToward(state.player, target.col, target.row);
        clearClickMove();
        if (hunt.kind === "arcade") {
          miniGames.openMiniGame(target.minigameId, target);
        } else if (hunt.kind === "oral_kiosk" && target.prop) {
          openGcpQuizModal(target.prop);
        } else if (hunt.kind === "concept") {
          if (target.concept) {
            openConceptSpeakModal(target.concept, target.pickup || null);
          }
        } else if (hunt.kind === "lore_egg" && target.egg) {
          if (!state.collectedLoreEggs[target.egg.id]) {
            collectLoreEgg(target.egg);
          } else {
            playSfx("spin");
            const titlePart = target.egg.titleZh ? `${target.egg.title} · ${target.egg.titleZh}` : target.egg.title;
            showDialogue(`🥚 ${titlePart}`, `${target.egg.summary} ☁️ ${target.egg.gcpTieIn || ""}`, "./assets/gcp-icons/gcp-cloud.svg");
          }
        }
        return;
      }
      const next = hunt.steps[0];
      if (!next || distance(state.player, next) !== 1 || distance(target, hunt.steps.at(-1)) > 1 ||
          huntBlockers().some((a) => distance(a, next) === 0 || (a.moving && a.targetCol === next.col && a.targetRow === next.row))) {
        const route = planHunt([target]);
        if (!route) return clearClickMove("The route is blocked. Try Ignore interruptions or choose another target.");
        hunt.steps = route.steps;
      }
      tryStep(hunt.steps.shift().dir);
      if (!state.player.moving && autoHunt === hunt) clearClickMove("The route changed. Select your target to try again.");
      return;
    }
    if (!state.mapEntities.includes(target) || target.mon.caught || !canAutoHunt()) {
      return clearClickMove("Target no longer available. Select another monster.");
    }
    if (distance(state.player, target) <= 1) {
      faceToward(state.player, target.col, target.row);
      clearClickMove();
      startEncounter(target.mon, { encounterToken: hunt.token, encounterSource: "overworld_sprite" });
      return;
    }
    const next = hunt.steps[0];
    if (!next || distance(state.player, next) !== 1 || distance(target, hunt.steps.at(-1)) > 1 ||
        huntBlockers().some((a) => distance(a, next) === 0 || (a.moving && a.targetCol === next.col && a.targetRow === next.row))) {
      const route = planHunt([target]);
      if (!route) return clearClickMove("The route is blocked. Try Ignore interruptions or choose another monster.");
      hunt.steps = route.steps;
    }
    tryStep(hunt.steps.shift().dir);
    if (!state.player.moving && autoHunt === hunt) clearClickMove("The route changed. Select your monster to try again.");
  }

  function updateNearbyRadar() {
    const listEl = document.getElementById("radar-list");
    if (!listEl) return;
    const sc = getScene();
    const floorHabitat = getSceneHabitatGroup(sc);
    const curShortFloor = HABITAT_SHORT_FLOOR[floorHabitat] || floorHabitat;
    const nativeUncaughtCount = state.dex.filter(
      (m) => m && !m.caught && m.task_id && getHabitatSceneForMon(m) === floorHabitat
    ).length;

    let floorHintHtml = "";
    if (state.dex.length > 0 && nativeUncaughtCount === 0) {
      const otherFloors = HABITAT_SCENE_ORDER
        .filter((sid) => sid !== floorHabitat)
        .map((sid) => ({
          sid,
          shortLabel: HABITAT_SHORT_FLOOR[sid] || sid,
          zoneName: (SCENES[sid] && SCENES[sid].name) || sid,
          count: state.dex.filter((m) => m && !m.caught && m.task_id && getHabitatSceneForMon(m) === sid).length,
        }))
        .filter((f) => f.count > 0);
      if (otherFloors.length > 0) {
        const chipsHtml = otherFloors
          .slice(0, 4)
          .map(
            (f) => `<button class="radar-floor-chip" data-radar-floor="${escapeHtml(f.sid)}" title="Hunt ${f.count} uncaught CloudMon on ${escapeHtml(f.zoneName)}" type="button">${escapeHtml(f.shortLabel)} (${f.count}) →</button>`
          )
          .join("");
        floorHintHtml = `
          <div class="radar-floor-clear">
            <div class="radar-floor-clear-title">✓ All ${escapeHtml(curShortFloor)} CloudMon caught! Hunt next:</div>
            <div class="radar-floor-chips">${chipsHtml}</div>
          </div>`;
      } else {
        floorHintHtml = `
          <div class="radar-floor-clear">
            <div class="radar-floor-clear-title">🏆 All campus CloudMon caught! Hunt Lore Eggs ★</div>
          </div>`;
      }
    }

    const uncaught = state.mapEntities.filter((e) => !e.mon.caught);
    const pool = uncaught.length > 0 ? uncaught : state.mapEntities;
    const sorted = pool
      .map((ent) => {
        const dist = Math.round(
          Math.hypot(ent.col - state.player.col, ent.row - state.player.row) * 10
        );
        return { ent, dist };
      })
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3);

    if (sorted.length === 0 && !floorHintHtml) {
      listEl.innerHTML = `<div style="font-size:11px; color:#94a3b8;">Scanning region...</div>`;
      return;
    }

    const itemsHtml = sorted
      .map(({ ent, dist }) => {
        const spriteId = getSpriteIdForMon(ent.mon);
        const primarySvc = getMonPrimaryService(ent.mon);
        const svcInfo = getServiceInfo(primarySvc);
        const svcIcon = getServiceIconPath(primarySvc);
        const locClue = getEntityLocationClue(ent, sc);
        const setupSec = Number(ent.mon.setup_seconds_estimate || 15);
        const cleanupSec = Number(ent.mon.cleanup_seconds_estimate || 15);
        const maxWait = Math.max(setupSec, cleanupSec);
        const etaCls = maxWait >= 120 ? " is-slow" : maxWait >= 60 ? " is-warn" : "";
        const etaIcon = maxWait >= 120 ? "🐢" : "⏱";
        const etaTitle = `Estimated setup ~${formatEtaSeconds(setupSec)} / cleanup ~${formatEtaSeconds(cleanupSec)}`;
        const etaText = `${etaIcon} ~${formatEtaSeconds(setupSec)}`;
        const visitorTag = ent.isWanderingVisitor ? "✨ " : "";
        return `
        <button class="radar-item" data-radar-id="${escapeHtml(ent.mon.task_id)}" title="${escapeHtml(ent.mon.name)} · ${escapeHtml(locClue)} · ${escapeHtml(etaTitle)}" type="button">
          <span class="radar-item-left">
            <img class="radar-mon-icon" src="./assets/monsters/${spriteId}.png" alt="" />
            <img class="radar-svc-icon" src="${escapeHtml(svcIcon)}" alt="" />
            <span class="radar-item-text">
              <span>${visitorTag}${ent.isBoss ? "👑 " : ""}${escapeHtml(getMonDisplayName(ent.mon))} Lv.${getMonLevel(ent.mon)}</span>
              <span class="radar-item-sub">${escapeHtml(locClue)} · ${escapeHtml(svcInfo.label)} · <span class="radar-eta${etaCls}">${etaText}</span></span>
            </span>
          </span>
          <span class="radar-dist">${dist}m</span>
        </button>`;
      })
      .join("");

    listEl.innerHTML = floorHintHtml + itemsHtml;

    listEl.querySelectorAll("[data-radar-floor]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.dataset.radarFloor;
        if (sid && SCENES[sid]) {
          switchScene(sid);
          showDialogue(
            "CAMPUS RADAR",
            `Heading to ${SCENES[sid].name} to hunt native ${HABITAT_SHORT_FLOOR[sid] || sid} CloudMon!`
          );
        }
      });
    });

    listEl.querySelectorAll("[data-radar-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = state.mapEntities.find((e) => e.mon.task_id === btn.dataset.radarId);
        if (!target) return;
        if (huntEnabled && !target.mon.caught) return startAutoHunt(target.mon, true);
        clearClickMove();
        const p = state.player;
        const dist = Math.round(Math.hypot(target.col - p.col, target.row - p.row) * 10);
        const locClue = getEntityLocationClue(target, sc);
        if (Math.abs(p.col - target.col) + Math.abs(p.row - target.row) <= 1) {
          clearClickMove();
          startEncounter(target.mon, {
            encounterToken: target.encounterToken || target.mon.encounter_token || null,
            encounterSource: "overworld_sprite",
          });
          return;
        }
        const path =
          (isPlayerWalkable(target.col, target.row) && findPath(p.col, p.row, target.col, target.row)) ||
          findPathToAdjacent(target.col, target.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: target.col, row: target.row };
          state.clickInteract = { type: "mon", ref: target };
        }
        showDialogue(
          "RADAR TRACK",
          `Tracking ${getMonDisplayName(target.mon)} (${locClue} · ${dist}m) — walking closer...`,
          getServiceIconPath(getMonPrimaryService(target.mon))
        );
      });
    });
  }

  let roomStepFinished = false;

  // Canvas Rendering (2.5D top-down style)
  function updateLoop() {
    state.tick++;

    // Auto-release stuck movement keys if window lost focus or keyup was genuinely missed
    if (state.keys.size > 0) {
      if (!document.hasFocus()) {
        clearMovementKeys();
      } else {
        const now = performance.now();
        for (const [dir, info] of state.keys.entries()) {
          if ((!info.repeated && now - info.downAt > 2500) || (info.repeated && now - info.lastSeenAt > 1200)) {
            state.keys.delete(dir);
          }
        }
      }
    }

    // Handle held movement keys
    if (!mapBlocked && !state.player.moving && !isAnyModalOpen()) {
      if (state.keys.has("up")) tryStep("up");
      else if (state.keys.has("down")) tryStep("down");
      else if (state.keys.has("left")) tryStep("left");
      else if (state.keys.has("right")) tryStep("right");
      else if (autoHunt?.target) advanceAutoHunt();
      else if (state.clickPath.length > 0) {
        const nextDir = state.clickPath.shift();
        tryStep(nextDir);
        if (!state.player.moving) {
          clearClickMove();
        }
      }
    }

    // Tile boundaries briefly clear "moving" even when walking continuously. Only stop after
    // held keys/click-path have had the chance to start the next step.
    if (roomStepFinished) {
      roomStepFinished = false;
      if (!state.player.moving) campusRoom.move();
    }

    // Smooth interpolation (Espresso Turbo: 16px/frame [3 frames/tile]; Running Shoes: 12px/frame; Walk: 6px/frame)
    if (state.player.moving) {
      const turbo = isEspressoTurboActive();
      const running = turbo || !!autoHunt?.target || isPlayerRunning();
      const tx = state.player.targetCol * TILE_SIZE;
      const ty = state.player.targetRow * TILE_SIZE;
      const speed = turbo ? 16 : running ? 12 : 6;
      const dx = tx - state.player.x;
      const dy = ty - state.player.y;
      if (running) {
        if (state.tick % 2 === 0) {
          state.player.stepFrame = (state.player.stepFrame + 1) % 4;
        }
        if (state.tick % (turbo ? 2 : 3) === 0) {
          spawnRunDustPuff();
        }
      }
      if (Math.abs(dx) <= speed && Math.abs(dy) <= speed) {
        state.buddyFrom = { col: state.player.col, row: state.player.row };
        state.player.x = tx;
        state.player.y = ty;
        state.player.col = state.player.targetCol;
        state.player.row = state.player.targetRow;
        state.player.moving = false;
        roomStepFinished = campusRoom?.phase === "online";
        closeNpcChatIfTooFar();
        stepSfxCounter++;
        if (stepSfxCounter % 2 === 0) {
          const tile = scGridChar(state.player.row, state.player.col);
          const surface = tile === "t" ? "grass" : tile === "K" ? "bridge" : "stone";
          playSfx("step", { running, surface });
        }
        updateNearbyRadar();

        const gate = getNearGate();
        if (gate) {
          if (isLiftGate(gate)) {
            if (dismissedLiftGate !== gate) {
              clearMovementKeys();
              clearClickMove();
              openLiftModal(gate.shaft || null);
            }
          } else {
            dismissedLiftGate = null;
            const prevSceneId = state.currentScene;
            const isEscGate = gate.gateType === "escalator" || /天梯|escalator/i.test(gate.label || "");
            switchScene(gate.targetScene, gate.targetCol, gate.targetRow);
            if (isEscGate) {
              if (prevSceneId === "cloudstarter" && gate.targetScene === "route1") {
                state.escalatorChainStage = 1;
              } else if (prevSceneId === "route1" && gate.targetScene === "forest" && state.escalatorChainStage === 1) {
                state.escalatorChainStage = 0;
                const firstChamp = !state.escalatorChamp;
                if (firstChamp) {
                  state.escalatorChamp = true;
                  state.bonusXp += 50;
                  try {
                    localStorage.setItem("gcp_rpg_escalator_champ", "true");
                    localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
                  } catch {
                    // ignore
                  }
                  updateHud();
                }
                playSfx("spin");
                spawnGcpConfetti(state.player.x + TILE_SIZE / 2, state.player.y + TILE_SIZE / 2, 34);
                showDialogue(
                  "🚀 SKY ESCALATOR CHAMPION!",
                  firstChamp
                    ? "Zero-downtime ride from G/F → 1/F → 7/F without looking down! +50 Bonus XP — true Cloud Run autoscaling!"
                    : "Zero-downtime Sky Escalator run complete! G/F → 1/F → 7/F without a single hiccup!",
                  "./assets/gcp-icons/run.svg"
                );
              } else {
                state.escalatorChainStage = 0;
              }
            } else {
              state.escalatorChainStage = 0;
            }
          }
        } else {
          dismissedLiftGate = null;
          // Auto-collect hidden Campus Lore Easter Egg when stepping onto its tile
          const steppedEgg = getActiveLoreEggs().find(
            (egg) => egg.col === state.player.col && egg.row === state.player.row
          );
          if (steppedEgg) {
            collectLoreEgg(steppedEgg);
          }
          // Auto-collect campus item pickup when stepping directly onto its tile
          const steppedPickup = getActiveItemPickups().find(
            (it) => it.col === state.player.col && it.row === state.player.row
          );
          if (steppedPickup) {
            collectItemPickup(steppedPickup);
          }
          if (state.buddyTrail) advanceBuddyTrail();
          const activeTarget = state.clickInteract;
          const steppedEnt = state.mapEntities.find(
            (ent) => ent.col === state.player.col && ent.row === state.player.row
          );
          const isIntendedSteppedEnt =
            steppedEnt && !autoHunt &&
            (!activeTarget ||
              (activeTarget.type === "mon" &&
                activeTarget.ref &&
                activeTarget.ref.mon &&
                steppedEnt.mon.task_id === activeTarget.ref.mon.task_id));
          if (isIntendedSteppedEnt) {
            clearClickMove();
            startEncounter(steppedEnt.mon, {
              encounterToken: steppedEnt.encounterToken || steppedEnt.mon.encounter_token || null,
              encounterSource: "overworld_sprite",
            });
          } else if (state.clickPath.length === 0 && state.clickTarget) {
            const pending = state.clickInteract;
            clearClickMove();
            if (pending) {
              if (pending.type === "npc") {
                if (
                  pending.ref &&
                  Math.abs(state.player.col - pending.ref.col) + Math.abs(state.player.row - pending.ref.row) <= 2
                ) {
                  openNpcChat(pending.ref);
                }
              }
              else if (pending.type === "quiz") openGcpQuizModal(pending.ref);
              else if (pending.type === "minigame") {
                if (pending.ref) miniGames.openMiniGame(pending.ref.minigameId, pending.ref);
              }
              else if (pending.type === "stop") spinCloudStop(pending.ref);
              else if (pending.type === "mon") {
                startEncounter(pending.ref.mon, {
                  encounterToken: pending.ref.encounterToken || pending.ref.mon.encounter_token || null,
                  encounterSource: "overworld_sprite",
                });
              }
              else if (pending.type === "landmark") {
                inspectLandmark(pending.ref, { openTour: Boolean(pending.ref && pending.ref.tour3dUrl && isSafeHttpUrl(pending.ref.tour3dUrl)) });
              }
              else if (pending.type === "pickup") {
                collectItemPickup(pending.ref);
              }
              else if (pending.type === "lore_egg") {
                collectLoreEgg(pending.ref);
              }
            }
          }
          // If the player stepped into a special Easter-egg room (B002 Espresso Turbo, C112 Basketball, LW998 Tennis, BBQ, LW332) or 3D tour room
          const curSc = getScene();
          const enteredRoom = getRoomAt(state.player.col, state.player.row, curSc);
          if (enteredRoom) {
            const codeUp = String(enteredRoom.code || "").toUpperCase();
            if (curSc.id === "cloudstarter" && codeUp === "B002" && Date.now() - state.lastEspressoAutoAt > 20000) {
              state.lastEspressoAutoAt = Date.now();
              triggerEspressoTurbo("Fresh double-shot from B002 Pacific Coffee!");
            } else if (curSc.id === "route1" && codeUp === "C112") {
              triggerFacilityFunEgg("basketball", curSc, enteredRoom);
            } else if (curSc.id === "sanctuary" && codeUp === "LW998") {
              triggerFacilityFunEgg("tennis", curSc, enteredRoom);
            } else if (curSc.id === "sanctuary" && codeUp === "BBQ") {
              triggerFacilityFunEgg("bbq", curSc, enteredRoom);
            } else if (curSc.id === "harbor" && codeUp === "LW332") {
              triggerFacilityFunEgg("lw332", curSc, enteredRoom);
            }
            if (enteredRoom.tour3dUrl && isSafeHttpUrl(enteredRoom.tour3dUrl)) {
              if (!activeDialogueTour3d || activeDialogueTour3d.url !== enteredRoom.tour3dUrl) {
                inspectRoomTour(enteredRoom, { openTour: false });
              }
            }
          }
        }
      } else {
        state.player.x += Math.sign(dx) * speed;
        state.player.y += Math.sign(dy) * speed;
      }
    }

    updateDustPuffs();
    updateFunEffects();
    updateNpcs();
    updateMapEntities();
    drawWorld();
    drawMinimap();
    updateInteractPrompt();
    requestAnimationFrame(updateLoop);
  }

  const CAMPUS_TOWER_STYLES = {
    A: { fill: "#fef3c7", tileLine: "#fde68a", border: "#d97706", badge: "#b45309", tag: "TOWER A" },
    B: { fill: "#dbeafe", tileLine: "#bfdbfe", border: "#2563eb", badge: "#1d4ed8", tag: "TOWER B" },
    C: { fill: "#dcfce7", tileLine: "#bbf7d0", border: "#16a34a", badge: "#15803d", tag: "TOWER C" },
    D: { fill: "#ffedd5", tileLine: "#fed7aa", border: "#ea580c", badge: "#c2410c", tag: "TOWER D" },
    L: { fill: "#f1f5f9", tileLine: "#e2e8f0", border: "#475569", badge: "#334155", tag: "IVE (LWL)" },
  };

  const CAMPUS_TILE_NAMES = [
    "wall_hkdi", "diagrid_sky", "floor_corridor", "floor_studio",
    "floor_plaza", "floor_lawn", "floor_bridge", "floor_lab",
  ];
  for (const tileName of CAMPUS_TILE_NAMES) {
    getImg(`./assets/campus-tiles/${tileName}.png`);
  }

  function drawCampusTileImg(tileName, dx, dy, c, r, full = false) {
    const img = getImg(`./assets/campus-tiles/${tileName}.png`);
    if (!img) return false;
    const S = TILE_SIZE;
    if (full || img.naturalWidth <= S || img.naturalHeight <= S) {
      ctx.drawImage(img, dx, dy, S, S);
    } else {
      const halfW = Math.floor(img.naturalWidth / 2);
      const halfH = Math.floor(img.naturalHeight / 2);
      const sx = ((c % 2) + 2) % 2 * halfW;
      const sy = ((r % 2) + 2) % 2 * halfH;
      ctx.drawImage(img, sx, sy, halfW, halfH, dx, dy, S, S);
    }
    return true;
  }

  const UPPER_FLOOR_DEPTH_VEIL = {
    route1: 0.34,
    floor_2f: 0.44,
    forest: 0.56,
    ridge: 0.60,
    sanctuary: 0.64,
  };

  function isUnifiedUpperFloor(sc) {
    if (!sc || sc.id === "cloudstarter" || !SCENES.cloudstarter) return false;
    return (
      getSceneCols(sc) === getSceneCols(SCENES.cloudstarter) &&
      getSceneRows(sc) === getSceneRows(SCENES.cloudstarter)
    );
  }

  function drawCampusTile(ch, c, r, sc) {
    const dx = c * TILE_SIZE;
    const dy = r * TILE_SIZE;
    const S = TILE_SIZE;

    if (ch === "#") {
      // Open-air void / courtyard drop-off (ZERO noisy blue-and-white XXXXX net!)
      // On unified upper floors (1/F, 2/F, 7/F, 8/F, 9/F), render the REAL G/F (cloudstarter)
      // courtyard, lawns, boulevard & building roofs directly underneath with altitude depth dimming!
      const gfScene = SCENES.cloudstarter;
      const showRealGf = isUnifiedUpperFloor(sc);
      const gfCh = showRealGf && gfScene.grid[r] ? gfScene.grid[r][c] : null;

      if (showRealGf && gfCh && gfCh !== "#") {
        if (gfCh === "=") {
          ctx.fillStyle = "#526074";
          ctx.fillRect(dx, dy, S, S);
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(dx + 2, dy + 2, S - 4, S - 6);
          ctx.fillStyle = "#334155";
          ctx.fillRect(dx, dy + S - 4, S, 4);
        } else if (gfCh === "t") {
          if (!drawCampusTileImg("floor_lawn", dx, dy, c, r)) {
            ctx.fillStyle = (c + r) % 2 === 0 ? "#4ade80" : "#34d399";
            ctx.fillRect(dx, dy, S, S);
          }
        } else if (gfCh === ".") {
          if (!drawCampusTileImg("floor_plaza", dx, dy, c, r)) {
            ctx.fillStyle = (c + r) % 2 === 0 ? "#cbd5e1" : "#c1cede";
            ctx.fillRect(dx, dy, S, S);
          }
        } else if (gfCh === ":" || gfCh === "G" || gfCh === "E" || gfCh === "P") {
          if (!drawCampusTileImg("floor_corridor", dx, dy, c, r)) {
            ctx.fillStyle = (c + r) % 2 === 0 ? "#e2e8f0" : "#dbe3ed";
            ctx.fillRect(dx, dy, S, S);
          }
        } else if (CAMPUS_TOWER_STYLES[gfCh]) {
          // Muted rooftop / skylight deck of the G/F room directly below
          const st = CAMPUS_TOWER_STYLES[gfCh];
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(dx, dy, S, S);
          ctx.save();
          ctx.fillStyle = st.fill;
          ctx.globalAlpha = 0.24;
          ctx.fillRect(dx, dy, S, S);
          ctx.restore();
          ctx.strokeStyle = "rgba(51, 65, 85, 0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(dx + 0.5, dy + 0.5, S - 1, S - 1);
        } else {
          ctx.fillStyle = "#cbd5e1";
          ctx.fillRect(dx, dy, S, S);
        }
        // Cool altitude atmospheric depth veil so upper walkable slab pops cleanly above G/F
        const veil = UPPER_FLOOR_DEPTH_VEIL[sc.id] ?? 0.48;
        ctx.fillStyle = `rgba(15, 23, 42, ${veil.toFixed(2)})`;
        ctx.fillRect(dx, dy, S, S);
      } else {
        // Calm recessed architectural slate courtyard backdrop for outer margins & independent towers
        ctx.fillStyle = (c + r) % 2 === 0 ? "#2e3b4e" : "#293547";
        ctx.fillRect(dx, dy, S, S);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.07)";
        ctx.lineWidth = 1;
        ctx.strokeRect(dx + 0.5, dy + 0.5, S - 1, S - 1);
      }

      // Crisp 2.5D architectural drop shadows cast from the elevated upper floor slab onto the courtyard below
      const isSlab = (rr, cc) => Boolean(sc.grid[rr] && sc.grid[rr][cc] && sc.grid[rr][cc] !== "#");
      const upSlab = isSlab(r - 1, c);
      const dnSlab = isSlab(r + 1, c);
      const ltSlab = isSlab(r, c - 1);
      const rtSlab = isSlab(r, c + 1);

      if (upSlab) {
        const g = ctx.createLinearGradient(dx, dy, dx, dy + 18);
        g.addColorStop(0, "rgba(2, 6, 23, 0.62)");
        g.addColorStop(1, "rgba(2, 6, 23, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(dx, dy, S, 18);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dx, dy, S, 3);
      }
      if (ltSlab) {
        const g = ctx.createLinearGradient(dx, dy, dx + 13, dy);
        g.addColorStop(0, "rgba(2, 6, 23, 0.46)");
        g.addColorStop(1, "rgba(2, 6, 23, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(dx, dy, 13, S);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dx, dy, 2.5, S);
      }
      if (rtSlab) {
        const g = ctx.createLinearGradient(dx + S, dy, dx + S - 9, dy);
        g.addColorStop(0, "rgba(2, 6, 23, 0.30)");
        g.addColorStop(1, "rgba(2, 6, 23, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(dx + S - 9, dy, 9, S);
      }
      if (dnSlab) {
        const g = ctx.createLinearGradient(dx, dy + S, dx, dy + S - 8);
        g.addColorStop(0, "rgba(2, 6, 23, 0.28)");
        g.addColorStop(1, "rgba(2, 6, 23, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(dx, dy + S - 8, S, 8);
      }
      return;
    }

    if (ch === "=") {
      // Unmistakable 2.5D HKDI Coldefy architectural wall with crisp cornice, base trim & doorway jambs
      const isSolidWall = (rr, cc) => {
        const t = sc.grid[rr] && sc.grid[rr][cc];
        return t === "=" || t === "#";
      };
      const upWall = isSolidWall(r - 1, c);
      const dnWall = isSolidWall(r + 1, c);
      const ltWall = isSolidWall(r, c - 1);
      const rtWall = isSolidWall(r, c + 1);

      if (!drawCampusTileImg("wall_hkdi", dx, dy, c, r, true)) {
        ctx.fillStyle = "#64748b";
        ctx.fillRect(dx, dy, S, S);
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(dx + 2, dy + 2, S - 4, S - 10);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(dx + 2, dy + S - 8, S - 4, 6);
      }
      // Subtle cool-slate contrast tint so white walls pop sharply against bright terrazzo/plaza floors
      ctx.fillStyle = "rgba(15, 23, 42, 0.12)";
      ctx.fillRect(dx, dy, S, S);
      // Crisp top architectural parapet bevel & dark cornice outline on exposed wall edges
      if (!upWall) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dx, dy, S, 3);
        ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
        ctx.fillRect(dx, dy + 3, S, 2);
      }
      if (!dnWall) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(dx, dy + S - 3, S, 3);
      }
      if (!ltWall) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dx, dy, 3, S);
        // Architectural doorway jamb trim when wall terminates horizontally into an open doorway
        if (rtWall && !upWall && !dnWall) {
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(dx, dy + 4, 2, S - 8);
        }
      }
      if (!rtWall) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dx + S - 3, dy, 3, S);
        if (ltWall && !upWall && !dnWall) {
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(dx + S - 2, dy + 4, 2, S - 8);
        }
      }
      // Vertical doorway jamb trim when a N-S wall terminates into a doorway
      if (!dnWall && upWall && !ltWall && !rtWall) {
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(dx + 4, dy + S - 2, S - 8, 2);
      }
      if (!upWall && dnWall && !ltWall && !rtWall) {
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(dx + 4, dy, S - 8, 2);
      }
      return;
    }

    if (CAMPUS_TOWER_STYLES[ch]) {
      const st = CAMPUS_TOWER_STYLES[ch];
      const baseTile = ch === "L" ? "floor_lab" : "floor_studio";
      if (drawCampusTileImg(baseTile, dx, dy, c, r)) {
        ctx.save();
        ctx.fillStyle = st.fill;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(dx, dy, S, S);
        ctx.restore();
        return;
      }
      ctx.fillStyle = st.fill;
      ctx.fillRect(dx, dy, S, S);
      ctx.strokeStyle = st.tileLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 0.5, dy + 0.5, S - 1, S - 1);
      return;
    }

    if (ch === ":" || ch === "G" || ch === "P") {
      // Polished terrazzo Design Boulevard / interior corridor (also base floor under solid prop tiles "P")
      if (drawCampusTileImg("floor_corridor", dx, dy, c, r)) {
        return;
      }
      ctx.fillStyle = (c + r) % 2 === 0 ? "#e2e8f0" : "#dbe3ed";
      ctx.fillRect(dx, dy, S, S);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 0.5, dy + 0.5, S - 1, S - 1);
      return;
    }

    if (ch === ".") {
      // Open-air granite campus plaza / rooftop deck
      if (drawCampusTileImg("floor_plaza", dx, dy, c, r)) {
        return;
      }
      ctx.fillStyle = (c + r) % 2 === 0 ? "#cbd5e1" : "#c4d0df";
      ctx.fillRect(dx, dy, S, S);
      ctx.strokeStyle = "rgba(100, 116, 139, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 0.5, dy + 0.5, S - 1, S - 1);
      return;
    }

    if (ch === "K") {
      // Photo-authentic Gunmetal-Grey Anodized Aluminum Skybridge (HKDI ↔ IVE LWL 天橋)
      // with segmented aluminum side fascias, crisp vertical silver steel bar railings (||||||),
      // warm-white recessed LED edge accents, and subtle animated GCP conduit pulses
      const isVoid = (rr, cc) => (sc.grid[rr] ? sc.grid[rr][cc] === "#" : true);
      const upVoid = isVoid(r - 1, c);
      const dnVoid = isVoid(r + 1, c);
      const ltVoid = isVoid(r, c - 1);
      const rtVoid = isVoid(r, c + 1);

      // Smooth architectural slate-grey skybridge deck with subtle transverse aluminum expansion joints
      ctx.fillStyle = (c + r) % 2 === 0 ? "#cbd5e1" : "#c4cdd9";
      ctx.fillRect(dx, dy, S, S);
      // Transverse aluminum deck panel seam
      ctx.fillStyle = "rgba(51, 65, 85, 0.28)";
      ctx.fillRect(dx, dy, 1.2, S);
      ctx.fillStyle = "rgba(248, 250, 252, 0.35)";
      ctx.fillRect(dx + 1.2, dy, 1, S);

      // Subtle embedded GCP Cloud Interconnect / VPC Peering conduit track + glowing packets
      ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
      ctx.fillRect(dx, dy + Math.floor(S * 0.28), S, 2);
      ctx.fillRect(dx, dy + Math.floor(S * 0.70), S, 2);
      if (!prefersReducedMotion()) {
        const phase = ((c * 0.45 + state.tick * 0.045) % 1 + 1) % 1;
        const px = dx + phase * S;
        const laneY = dy + ((r % 2 === 0) ? Math.floor(S * 0.28) + 1 : Math.floor(S * 0.70) + 1);
        const colors = ["#38bdf8", "#34d399", "#60a5fa"];
        ctx.save();
        ctx.fillStyle = colors[(c + r) % colors.length];
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(px, laneY, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.28;
        ctx.fillRect(px - 9, laneY - 1, 9, 2);
        ctx.restore();
      }

      // Helper for Photo 1 vertical silver steel bar railings (||||||) + gunmetal fascia curb
      const drawHorizontalRailing = (ry, isSouthEdge) => {
        // Gunmetal-grey anodized aluminum curb fascia
        ctx.fillStyle = "#475569";
        ctx.fillRect(dx, ry, S, 8);
        ctx.fillStyle = "#64748b";
        ctx.fillRect(dx, isSouthEdge ? ry + 1 : ry + 4, S, 3);
        // Segmented aluminum vertical panel seam
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dx, ry, 1.5, 8);
        // Crisp vertical silver steel balusters (||||||)
        ctx.fillStyle = "#e2e8f0";
        for (let bx = 3; bx < S - 2; bx += 5) {
          ctx.fillRect(dx + bx, ry + 1, 1.6, 6);
        }
        // Top metallic silver steel handrail + bottom shadow bar
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(dx, isSouthEdge ? ry + 6.2 : ry, S, 1.8);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(dx, isSouthEdge ? ry : ry + 7, S, 1.2);
        // Warm-white recessed LED accent dot every 2 tiles
        if (c % 2 === 0) {
          ctx.save();
          ctx.fillStyle = "#fef3c7";
          ctx.shadowColor = "rgba(253, 224, 71, 0.75)";
          ctx.shadowBlur = 5;
          ctx.beginPath();
          ctx.arc(dx + S * 0.5, isSouthEdge ? ry + 3.5 : ry + 4.5, 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      };

      const drawVerticalRailing = (rx, isEastEdge) => {
        ctx.fillStyle = "#475569";
        ctx.fillRect(rx, dy, 7, S);
        ctx.fillStyle = "#e2e8f0";
        for (let by = 3; by < S - 2; by += 5) {
          ctx.fillRect(rx + 1, dy + by, 5, 1.5);
        }
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(isEastEdge ? rx + 5.2 : rx, dy, 1.8, S);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(isEastEdge ? rx : rx + 6, dy, 1, S);
      };

      if (upVoid) drawHorizontalRailing(dy, false);
      if (dnVoid) drawHorizontalRailing(dy + S - 8, true);
      if (ltVoid) drawVerticalRailing(dx, false);
      if (rtVoid) drawVerticalRailing(dx + S - 7, true);
      return;
    }

    if (ch === "E") {
      // Clean seamless terrazzo corridor floor under freestanding transparent Sky Escalator sprite (zero diagonal paver zigzag or stripes!)
      if (drawCampusTileImg("floor_corridor", dx, dy, c, r)) {
        return;
      }
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(dx, dy, S, S);
      return;
    }

    if (ch === "W") {
      // D114 Indoor Swimming Pool with lane ropes & shimmer
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(dx, dy, S, S);
      const shimmer = Math.sin(state.tick * 0.08 + c * 0.7 + r * 0.9) * 0.12 + 0.18;
      ctx.fillStyle = `rgba(125, 211, 252, ${shimmer.toFixed(2)})`;
      ctx.fillRect(dx + 4, dy + 6, S - 8, 6);
      ctx.fillRect(dx + 10, dy + 28, S - 16, 5);
      // Floating red/white swim lane line on alternating rows
      if (r % 2 === 1) {
        ctx.strokeStyle = c % 2 === 0 ? "#ef4444" : "#f8fafc";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(dx, dy + S / 2);
        ctx.lineTo(dx + S, dy + S / 2);
        ctx.stroke();
      }
      return;
    }

    if (ch === "Q" || ch === "N") {
      // Sports Court: C112 Basketball (hardwood) or LW998 Rooftop Tennis (tournament blue-green, solid net "N") — perimeter lines derived dynamically from neighbors!
      const isTennis = sc.courtType === "tennis" || ch === "N";
      const isCourtTile = (rr, cc) => {
        const t = sc.grid[rr] && sc.grid[rr][cc];
        return t === "Q" || t === "N";
      };
      ctx.fillStyle = isTennis ? "#0f766e" : "#c2783c";
      ctx.fillRect(dx, dy, S, S);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 2;
      if (!isCourtTile(r, c - 1)) {
        ctx.beginPath();
        ctx.moveTo(dx + 4, dy);
        ctx.lineTo(dx + 4, dy + S);
        ctx.stroke();
      }
      if (!isCourtTile(r, c + 1)) {
        ctx.beginPath();
        ctx.moveTo(dx + S - 4, dy);
        ctx.lineTo(dx + S - 4, dy + S);
        ctx.stroke();
      }
      if (!isCourtTile(r - 1, c)) {
        ctx.beginPath();
        ctx.moveTo(dx, dy + 4);
        ctx.lineTo(dx + S, dy + 4);
        ctx.stroke();
      }
      if (!isCourtTile(r + 1, c)) {
        ctx.beginPath();
        ctx.moveTo(dx, dy + S - 4);
        ctx.lineTo(dx + S, dy + S - 4);
        ctx.stroke();
      }
      if (isTennis && ch === "N") {
        // Center service/net line under the solid tennis net
        ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
        ctx.fillRect(dx, dy + S / 2 - 1.5, S, 3);
      } else if (!isTennis && c === 35) {
        ctx.beginPath();
        ctx.moveTo(dx + S - 1, dy);
        ctx.lineTo(dx + S - 1, dy + S);
        ctx.stroke();
      }
      return;
    }

    if (ch === "t") {
      // Encounter Zone: landscaped green campus lawn (outdoor) / glowing anti-static tech-lab floor (indoor)
      const isOutdoor = sc.id === "cloudstarter" || sc.id === "sanctuary";
      if (drawCampusTileImg(isOutdoor ? "floor_lawn" : "floor_lab", dx, dy, c, r)) {
        if (!isOutdoor) {
          ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
          ctx.fillRect(dx, dy, S, S);
        }
        ctx.strokeStyle = isOutdoor ? "rgba(21, 128, 61, 0.28)" : "rgba(56, 189, 248, 0.32)";
        ctx.lineWidth = 1;
        ctx.strokeRect(dx + 0.5, dy + 0.5, S - 1, S - 1);
        return;
      }
      ctx.fillStyle = isOutdoor ? "#4ade80" : "#bae6fd";
      ctx.fillRect(dx, dy, S, S);
      ctx.fillStyle = isOutdoor ? "#22c55e" : "#7dd3fc";
      ctx.fillRect(dx + 6, dy + 8, 12, 8);
      ctx.fillRect(dx + 26, dy + 26, 14, 9);
      ctx.strokeStyle = isOutdoor ? "rgba(21, 128, 61, 0.25)" : "rgba(2, 132, 199, 0.28)";
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 0.5, dy + 0.5, S - 1, S - 1);
      return;
    }

    // Fallback
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(dx, dy, S, S);
  }

  const CAMPUS_PROP_NAMES = [
    "pc_desk", "audio_console", "server_rack", "fm200",
    "drafting_table", "fashion_table", "workbench", "whiteboard",
    "bookshelf", "study_table", "office_desk", "sofa",
    "cafe_table", "vending", "pedestal", "plant",
    "treadmill", "cinema_seats", "bbq_grill", "conference_table",
    "escalator", "elevator_doors", "reception_desk", "gym_weights",
    "mtr_exit_a2", "hkdi_sculpture", "optical_display", "jewellery_bench",
    "photo_studio", "corridor_bench", "plaza_tree", "ceramic_kiln",
    "lw332_blue_pod", "lw332_banner", "lw332_cloud_logo",
    "court_hoop", "pool_props", "tennis_net",
    "b004_stage_console", "c822_videowall",
    "tower_letter_a", "tower_letter_b", "tower_letter_c", "tower_letter_d",
    "hkdi_black_monolith", "hkdi_footbridge_arch", "hkdi_digital_wall",
    "hkdi_campus_board", "hkdi_green_umbrella", "hkdi_hedge_tree",
    "pool_lifeguard_fence", "hkdi_podium_stairs",
    "water_dispenser", "recycle_bin", "study_pod",
    "info_kiosk", "student_easel", "item_capsule",
    "gcp_tpu_rack", "gcp_arch_board", "gcp_console_kiosk",
    "gcp_bridge_pylon", "gcp_sre_monitor", "gcp_rollup_banner",
  ];
  for (const propName of CAMPUS_PROP_NAMES) {
    getImg(`./assets/campus-sprites/${propName}.png`);
  }

  function drawCampusProp(name, cx, cy, maxW, maxH, withShadow = true, flipX = false) {
    const img = getImg(`./assets/campus-sprites/${name}.png`);
    if (!img) return;
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    const dw = Math.max(12, Math.round(img.naturalWidth * scale));
    const dh = Math.max(12, Math.round(img.naturalHeight * scale));
    const dx = Math.round(cx - dw / 2);
    const dy = Math.round(cy - dh / 2);
    if (withShadow) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.beginPath();
      ctx.ellipse(cx, dy + dh - 3, dw * 0.42, Math.max(4, dh * 0.1), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (flipX) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(img, dx, dy, dw, dh);
    }
  }

  function drawCampusRooms(sc) {
    const { byRoom } = computeSceneRoomFurniture(sc, TILE_SIZE);
    const rooms = sc.rooms || [];
    for (let rmIdx = 0; rmIdx < rooms.length; rmIdx++) {
      const rm = rooms[rmIdx];
      const roomKey = `${rm.code || "RM"}#${rmIdx}`;
      const roomItems = byRoom.get(roomKey) || [];
      const st = CAMPUS_TOWER_STYLES[rm.tower] || CAMPUS_TOWER_STYLES.L;
      const rx = rm.col * TILE_SIZE;
      const ry = rm.row * TILE_SIZE;
      const rw = rm.wCols * TILE_SIZE;
      const rh = rm.hRows * TILE_SIZE;
      const compact = rw < 190 || rh < 120;
      const headerH = compact ? 20 : 26;
      const isWaterOrCourt = rm.style === "pool_deck" || rm.style === "court";
      const roomCodeUpper = String(rm.code || "").toUpperCase();
      const isLW332 = roomCodeUpper === "LW332";
      const isB004 = roomCodeUpper === "B004";
      const isB002 = roomCodeUpper === "B002";
      const isC822 = roomCodeUpper === "C822";

      ctx.save();
      if (!isWaterOrCourt) {
        // Textured architectural room flooring (warm studio timber / anti-static lab tile / polished terrazzo)
        const roomTileName =
          rm.style === "lab" || rm.style === "server" || rm.style === "workshop"
            ? "floor_lab"
            : isB002
              ? "floor_studio"
              : rm.style === "gallery" || rm.style === "cafe"
                ? "floor_corridor"
                : "floor_studio";
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx + 2, ry + 2, rw - 4, rh - 4);
        ctx.clip();
        let drewAnyTile = false;
        for (let rr = rm.row; rr < rm.row + rm.hRows; rr++) {
          for (let cc = rm.col; cc < rm.col + rm.wCols; cc++) {
            const tileCh = sc.grid[rr] ? sc.grid[rr][cc] : null;
            if (tileCh === "=") continue;
            if (drawCampusTileImg(roomTileName, cc * TILE_SIZE, rr * TILE_SIZE, cc, rr)) {
              drewAnyTile = true;
            }
          }
        }
        if (!drewAnyTile) {
          ctx.fillStyle = st.fill;
          ctx.globalAlpha = 0.86;
          ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
          ctx.globalAlpha = 1;
        } else {
          // Subtle tower color wash so Tower A/B/C/D/IVE identity stays crystal clear over textured tiles
          ctx.fillStyle = isLW332 ? "#0f3bff" : isB004 ? "#0f172a" : isB002 ? "#78350f" : isC822 ? "#1e293b" : st.fill;
          ctx.globalAlpha = isLW332 ? 0.24 : isB004 ? 0.68 : isB002 ? 0.16 : isC822 ? 0.36 : 0.24;
          ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
          ctx.globalAlpha = 1;
        }
        // Highlight indoor studyZone encounter tiles ("t") with a soft glowing border
        for (let rr = rm.row; rr < rm.row + rm.hRows; rr++) {
          for (let cc = rm.col; cc < rm.col + rm.wCols; cc++) {
            if (sc.grid[rr] && sc.grid[rr][cc] === "t") {
              ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
              ctx.fillRect(cc * TILE_SIZE, rr * TILE_SIZE, TILE_SIZE, TILE_SIZE);
              ctx.strokeStyle = "rgba(56, 189, 248, 0.32)";
              ctx.lineWidth = 1;
              ctx.strokeRect(cc * TILE_SIZE + 0.5, rr * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
            }
          }
        }
        ctx.restore();
      }

      const pillH = compact ? 18 : 22;
      const ix = rx + (compact ? 6 : 10);
      const iy = ry + (compact ? pillH + 4 : headerH + 8);
      const iw = rw - (compact ? 12 : 20);
      const ih = rh - (compact ? pillH + 8 : headerH + 16);
      const labelBlob = `${rm.code || ""} ${rm.title || ""}`.toLowerCase();

      // Bespoke non-blocking room architectural accents (walls, floor bands, court markings) + 1-to-1 room-furniture sprites
      ctx.save();
      ctx.beginPath();
      if (isWaterOrCourt) {
        ctx.rect(rx + 4, ry + headerH + 3, rw - 8, Math.max(10, rh - headerH - 7));
      } else {
        ctx.rect(rx + 4, ry + (compact ? 4 : headerH + 2), rw - 8, Math.max(12, rh - (compact ? 8 : headerH + 6)));
      }
      ctx.clip();

      if (!isWaterOrCourt && iw >= 36 && ih >= 22) {
        if (rm.style === "server") {
          ctx.fillStyle = "rgba(14, 165, 233, 0.11)";
          ctx.fillRect(ix + 4, iy + ih * 0.4, iw - 8, Math.max(18, ih * 0.24));
        } else if (rm.style === "cafe" && (isB002 || /pacific coffee|太平洋咖啡/.test(labelBlob)) && ih >= 150) {
          ctx.fillStyle = "rgba(185, 28, 28, 0.85)";
          ctx.fillRect(ix + 6, iy + 2, Math.min(180, iw * 0.42), 5);
        } else if (rm.style === "workshop") {
          ctx.fillStyle = "rgba(250, 204, 21, 0.65)";
          ctx.fillRect(ix, iy, 22, 4);
          ctx.fillRect(ix + iw - 22, iy, 22, 4);
        } else if (rm.style === "lab" && isLW332) {
          const wallBandH = Math.min(78, Math.max(56, ih * 0.35));
          const wallGrad = ctx.createLinearGradient(rx + 4, ry + headerH + 2, rx + rw - 4, ry + headerH + wallBandH);
          wallGrad.addColorStop(0, "#0a2266");
          wallGrad.addColorStop(0.5, "#0f3bff");
          wallGrad.addColorStop(1, "#0b2265");
          ctx.fillStyle = wallGrad;
          ctx.fillRect(rx + 4, ry + headerH + 2, rw - 8, wallBandH);
          ctx.fillStyle = "#00b8e6";
          ctx.fillRect(rx + 4, ry + headerH + wallBandH, rw - 8, 3);
        } else if (rm.style === "lab" && isC822) {
          const wallBandH = Math.min(118, Math.max(82, ih * 0.48));
          ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
          ctx.fillRect(rx + 4, ry + headerH + 2, rw - 8, wallBandH * 0.42);
        } else if (isB004) {
          ctx.strokeStyle = "rgba(245, 158, 11, 0.78)";
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(ix + 6, iy + 6, iw - 12, ih - 12);
          ctx.setLineDash([]);
          const stageGlow = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih * 0.45);
          stageGlow.addColorStop(0, "rgba(245, 158, 11, 0.24)");
          stageGlow.addColorStop(0.5, "rgba(56, 189, 248, 0.16)");
          stageGlow.addColorStop(1, "rgba(168, 85, 247, 0.18)");
          ctx.fillStyle = stageGlow;
          ctx.fillRect(ix + 6, iy + 6, iw - 12, Math.min(64, ih * 0.32));
        }
      } else if (roomCodeUpper === "C112") {
        // Center court circle overlay on hardwood basketball floor
        const courtCx = (rm.col + rm.wCols / 2) * TILE_SIZE;
        const courtCy = (rm.row + rm.hRows / 2 + 0.5) * TILE_SIZE;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(courtCx, courtCy, 34, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Render every room furniture sprite directly from room-furniture.js (100% 1-to-1 aligned with solid hitboxes!)
      for (const item of roomItems) {
        if (item.spotlight) {
          const r = item.spotlight.radius || 36;
          const a = item.spotlight.alpha ?? 0.45;
          const grad = ctx.createRadialGradient(item.cx, item.cy + 8, Math.max(4, r * 0.12), item.cx, item.cy + 8, r);
          grad.addColorStop(0, `rgba(254, 240, 138, ${a})`);
          grad.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(item.cx, item.cy + 8, r, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCampusProp(item.name, item.cx, item.cy, item.maxW, item.maxH, item.withShadow !== false, Boolean(item.flipX));
      }
      ctx.restore();

      // Sleek compact HKDI architectural doorplate pill anchored in top-left interior corner (NEVER spans across doorways!)
      const isLw8ProjectingSign = Boolean(
        sc.terraceMeta &&
        sc.terraceMeta.corridorSignStyle === "lw8_dark_slate" &&
        Array.isArray(sc.terraceMeta.projectingSigns) &&
        sc.terraceMeta.projectingSigns.includes(rm.code)
      );
      const bIcon = !compact && rm.gcpIcon ? getImg(`./assets/gcp-icons/${rm.gcpIcon}.svg`) : null;
      const hasRoom3dTour = Boolean(rm.tour3dUrl && isSafeHttpUrl(rm.tour3dUrl));
      const pillX = rx + 6;
      const pillY = ry + 5;

      if (isLw8ProjectingSign) {
        // Photo 4 authentic LW 8/F dark-slate projecting corridor room sign: [ LW | 884 ]
        const numPart = String(rm.code || "").replace(/^LW/i, "");
        const signW = Math.min(Math.max(70, rw - 14), 84);
        const signH = 26;
        ctx.save();
        ctx.shadowColor = "rgba(2, 6, 23, 0.45)";
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2;
        ctx.fillStyle = "#263241";
        ctx.fillRect(pillX, pillY, signW, signH);
        ctx.restore();
        // Metallic wall mounting bracket edge + subtle top bevel
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(pillX, pillY, 2.5, signH);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = 1;
        ctx.strokeRect(pillX + 0.5, pillY + 0.5, signW - 1, signH - 1);
        // Tiny "LW" upper-left + crisp vertical divider + bold white 3-digit room number lower-right
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "600 8.5px Inter, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("LW", pillX + 6, pillY + 10);
        ctx.fillStyle = "rgba(148, 163, 184, 0.42)";
        ctx.fillRect(pillX + 24, pillY + 3, 1, signH - 6);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 13px Inter, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(numPart, pillX + signW - 6, pillY + 21);
        // Optional subtle subtitle pill right next to the sign if room is wide enough
        if (rm.title && rw >= signW + 74) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
          const subX = pillX + signW + 5;
          const subW = Math.min(rw - signW - 18, 118);
          ctx.beginPath();
          ctx.roundRect(subX, pillY + 4, subW, 18, 4);
          ctx.fill();
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "600 9.5px Inter, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(rm.title, subX + 6, pillY + 16, subW - 10);
        }
        ctx.restore();
        continue;
      }

      const headerText = compact && !rm.title ? rm.code : rm.title ? `${rm.code} · ${rm.title}` : rm.code;
      ctx.font = compact ? "bold 10px Inter, sans-serif" : "bold 11.5px Inter, sans-serif";
      const textW = Math.ceil(ctx.measureText(headerText).width);
      const iconW = bIcon ? 18 : 0;
      const tourW = hasRoom3dTour && rw >= 110 ? (compact ? 38 : 46) : 0;
      const maxPillW = Math.max(44, rw - 12);
      const pillW = Math.min(textW + iconW + tourW + 20, maxPillW);

      // Soft drop shadow + frosted matte-dark charcoal pill
      ctx.save();
      ctx.shadowColor = "rgba(2, 6, 23, 0.36)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 5);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = isLW332 ? "rgba(56, 189, 248, 0.55)" : "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 5);
      ctx.stroke();

      // Thin 3px left tower-color accent bar
      ctx.fillStyle = isLW332 ? "#00b8e6" : isB002 ? "#dc2626" : st.border;
      ctx.beginPath();
      ctx.roundRect(pillX + 1, pillY + 2, 3, pillH - 4, 2);
      ctx.fill();

      if (bIcon && pillW >= 68) {
        ctx.drawImage(bIcon, pillX + 8, pillY + (pillH - 14) / 2, 14, 14);
      }
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "left";
      const textStartX = pillX + (bIcon && pillW >= 68 ? 26 : 9);
      const availTextW = Math.max(20, pillW - (textStartX - pillX) - (tourW ? tourW + 6 : 6));
      ctx.fillText(headerText, textStartX, pillY + (compact ? 12.5 : 15), availTextW);

      if (tourW > 0) {
        const bx = pillX + pillW - tourW - 3;
        const by = pillY + 3;
        const bh = pillH - 6;
        ctx.fillStyle = "rgba(14, 165, 233, 0.96)";
        ctx.beginPath();
        ctx.roundRect(bx, by, tourW, bh, 4);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = compact ? "bold 8.5px Inter, sans-serif" : "bold 9.5px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🔭 3D", bx + tourW / 2, by + bh - (compact ? 2.5 : 3.5));
      }
      ctx.restore();
    }

    // Exterior & Concourse HKDI / IVE (LWL) Signature Landmark Props
    drawCampusExteriorProps(sc);

    // Top building name banners (HKDI West Building vs IVE Lee Wai Lee East Building)
    for (const hdr of sc.buildingHeaders || []) {
      const hx = hdr.col * TILE_SIZE;
      const hw = hdr.wCols * TILE_SIZE;
      const hy = 6;
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(hx, hy, hw, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e0f2fe";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(hdr.text, hx + hw / 2, hy + 17, hw - 16);
      ctx.restore();
    }

    // Link-bridge / open-air gap callout badges between the 2 buildings (enriched with GCP conduit protocol!)
    const floorDom = FLOOR_GCP_DOMAINS[sc.id] || null;
    for (const bl of sc.bridgeLabels || []) {
      const bx = (bl.col + 0.5) * TILE_SIZE;
      const by = (bl.row + 0.5) * TILE_SIZE - 34;
      const lines = String(bl.text || "").split("\n");
      if (floorDom && floorDom.bridgeProtocol && !lines.some((l) => l.includes(floorDom.bridgeProtocol))) {
        lines.push(`⚡ ${floorDom.bridgeProtocol}`);
      }
      ctx.save();
      ctx.font = "bold 10px Inter, sans-serif";
      const maxW = Math.max(...lines.map((ln) => ctx.measureText(ln).width)) + 16;
      const bh = lines.length * 14 + 8;
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx - maxW / 2, by - bh / 2, maxW, bh, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7dd3fc";
      ctx.textAlign = "center";
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, bx, by - bh / 2 + 14 + idx * 14);
      });
      ctx.restore();
    }
  }

  function drawCampusExteriorProps(sc) {
    for (const p of sc.props || []) {
      if (!p || !p.name) continue;
      const cx = (p.col + 0.5) * TILE_SIZE;
      const cy = (p.row + 0.5) * TILE_SIZE;
      drawCampusProp(
        p.name,
        cx,
        cy,
        p.maxW || 64,
        p.maxH || 72,
        p.withShadow !== false,
        Boolean(p.flipX)
      );
      if (QUIZ_PROP_NAMES.has(p.name)) {
        const qz = getQuizForProp(sc.id, p.col, p.row);
        const solved = Boolean(qz && state.solvedQuizzes[qz.id]);
        ctx.save();
        const bx = cx + 14;
        const by = cy - Math.min(28, (p.maxH || 72) * 0.36);
        ctx.fillStyle = solved ? "rgba(16, 185, 129, 0.94)" : "rgba(14, 165, 233, 0.94)";
        ctx.beginPath();
        ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(solved ? "✓" : "?", bx, by + 3.5);
        ctx.restore();
      }
    }

    // Glowing Walk-Up Cloud Arcade Mini-Game Stations (sc.minigameStations[])
    const pulse = prefersReducedMotion() ? 0.5 : (Math.sin(state.tick * 0.08) + 1) * 0.5;
    const arcadeImg = getImg("./assets/props/arcade_cabinet.png");
    for (const st of sc.minigameStations || []) {
      if (!st || !Number.isInteger(st.col) || !Number.isInteger(st.row)) continue;
      const cx = (st.col + 0.5) * TILE_SIZE;
      const cy = (st.row + 0.5) * TILE_SIZE;
      ctx.save();
      // Subtle animated neon cyan/amber glow ring on floor around cabinet
      const glowR = 23 + pulse * 4;
      const g = ctx.createRadialGradient(cx, cy + 6, 4, cx, cy + 6, glowR);
      g.addColorStop(0, `rgba(56, 189, 248, ${(0.34 + pulse * 0.22).toFixed(2)})`);
      g.addColorStop(0.65, `rgba(250, 204, 21, ${(0.16 + pulse * 0.14).toFixed(2)})`);
      g.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 8, glowR, glowR * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Render crisp arcade_cabinet.png prop (with clean procedural arcade fallback if still loading)
      if (arcadeImg) {
        const dw = 50;
        const dh = 54;
        ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
        ctx.beginPath();
        ctx.ellipse(cx, cy + 20, 20, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(arcadeImg, Math.round(cx - dw / 2), Math.round(cy - dh / 2 - 4), dw, dh);
      } else {
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.roundRect(cx - 16, cy - 22, 32, 42, 5);
        ctx.fill();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#22d3ee";
        ctx.fillRect(cx - 11, cy - 15, 22, 14);
      }

      // Crisp floating arcade pill above cabinet
      const tag = `🕹️ ${st.label || "Arcade"}`;
      ctx.font = "bold 9.5px Inter, sans-serif";
      const tw = Math.min(168, Math.ceil(ctx.measureText(tag).width) + 12);
      const py = cy - 38;
      ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, py, tw, 17, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.textAlign = "center";
      ctx.fillText(tag, cx, py + 11.5, tw - 8);
      ctx.restore();
    }
  }

  // Photo-Authentic HKDI ↔ IVE (Lee Wai Lee) Canyon, Stacked Skybridges, Diagrid,
  // LW 7/F Open-Air Student Terrace & LW 8/F Double-Height Open Void Renderer
  function drawCampusCanyonAndSkybridges(sc) {
    const S = TILE_SIZE;
    const cl = sc.canyonLandmarks || null;
    const sbs = Array.isArray(sc.skybridges) ? sc.skybridges : [];
    const voids = Array.isArray(sc.doubleHeightVoids) ? sc.doubleHeightVoids : [];
    const tm = sc.terraceMeta || null;

    // 1. Stacked Lower-Bridge Canyon Depth Parallax (visible in "#" void below 2/F, 7/F, 8/F, 9/F)
    for (const sb of sbs) {
      for (const below of sb.stackedBelow || []) {
        const depth = Math.max(1, below.depth || 1);
        const inset = depth * 3;
        const bx = below.x0 * S + inset;
        const bw = Math.max(24, (below.x1 - below.x0 + 1) * S - inset * 2);
        const by = below.y0 * S + Math.min(8, depth * 2);
        const bh = Math.max(22, (below.y1 - below.y0 + 1) * S - Math.min(14, depth * 4));
        const alpha = Math.max(0.24, 0.56 - depth * 0.10);

        ctx.save();
        // Deep canyon drop shadow under lower bridge silhouette
        ctx.fillStyle = `rgba(2, 6, 23, ${(alpha * 0.65).toFixed(2)})`;
        ctx.fillRect(bx - 2, by + bh, bw + 4, 14 + depth * 3);

        // Gunmetal-grey lower bridge deck & segmented fascia silhouette
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#334155";
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = "#64748b";
        ctx.fillRect(bx, by + 3, bw, bh - 11);
        // Segmented aluminum side fascia along south face
        ctx.fillStyle = "#475569";
        ctx.fillRect(bx, by + bh - 8, bw, 8);
        ctx.fillStyle = "#1e293b";
        const segW = Math.max(18, Math.floor(bw / 6));
        for (let sx = bx + segW; sx < bx + bw - 4; sx += segW) {
          ctx.fillRect(sx, by, 1.5, bh);
        }
        // Faint vertical silver railings along north & south rim
        ctx.fillStyle = "#cbd5e1";
        for (let rx = bx + 4; rx < bx + bw - 4; rx += 7) {
          ctx.fillRect(rx, by, 1.2, 4);
          ctx.fillRect(rx, by + bh - 10, 1.2, 4);
        }
        // Subtle warm recessed LED downlights underneath
        ctx.fillStyle = "#fef3c7";
        for (let lx = bx + 18; lx < bx + bw - 14; lx += Math.max(28, Math.floor(bw / 4))) {
          ctx.beginPath();
          ctx.arc(lx, by + bh - 4, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        // Crisp recessed floor tag
        ctx.globalAlpha = Math.min(0.82, alpha + 0.2);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "bold 9px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${below.floorCode} BRIDGE BELOW`, bx + bw / 2, by + bh / 2 + 2);
        ctx.restore();
      }
    }

    // 2. Active Skybridge Box-Girder Side Elevation Fascia, Warm LEDs & Deep Canyon Drop-Shadow
    for (const sb of sbs) {
      const bx = (sb.canyonX0 ?? sb.x0) * S;
      const bw = ((sb.canyonX1 ?? sb.x1) - (sb.canyonX0 ?? sb.x0) + 1) * S;
      const southEdgeY = (sb.y1 + 1) * S;
      const fasciaH = 16;

      ctx.save();
      // Deep canyon shadow cast downward from box girder
      const shad = ctx.createLinearGradient(0, southEdgeY + fasciaH, 0, southEdgeY + fasciaH + 28);
      shad.addColorStop(0, "rgba(2, 6, 23, 0.52)");
      shad.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = shad;
      ctx.fillRect(bx - 4, southEdgeY + fasciaH, bw + 8, 28);

      // Gunmetal-grey anodized aluminum box girder side fascia (Photo 1)
      const fGrad = ctx.createLinearGradient(0, southEdgeY, 0, southEdgeY + fasciaH);
      fGrad.addColorStop(0, "#64748b");
      fGrad.addColorStop(0.55, "#475569");
      fGrad.addColorStop(1, "#334155");
      ctx.fillStyle = fGrad;
      ctx.fillRect(bx, southEdgeY, bw, fasciaH);

      // Segmented aluminum panel joints
      const panels = Math.max(4, sb.panelCount || 6);
      const panelW = bw / panels;
      ctx.fillStyle = "#1e293b";
      for (let i = 1; i < panels; i++) {
        ctx.fillRect(bx + Math.round(i * panelW), southEdgeY, 1.5, fasciaH);
      }
      ctx.fillStyle = "rgba(226, 232, 240, 0.28)";
      ctx.fillRect(bx, southEdgeY, bw, 1.5);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(bx, southEdgeY + fasciaH - 2, bw, 2);

      // Warm-white recessed LED underside downlights (Photo 1)
      if (sb.ledLights !== false) {
        const ledCount = Math.max(3, Math.min(6, Math.floor(panels / 2) + 1));
        for (let i = 0; i < ledCount; i++) {
          const lx = bx + ((i + 0.5) / ledCount) * bw;
          const ly = southEdgeY + fasciaH - 4.5;
          const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 10);
          glow.addColorStop(0, "rgba(254, 243, 199, 0.95)");
          glow.addColorStop(0.45, "rgba(253, 224, 71, 0.35)");
          glow.addColorStop(1, "rgba(253, 224, 71, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(lx, ly, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fffbeb";
          ctx.beginPath();
          ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Structural dark-steel abutment brackets anchoring into HKDI (west) & IVE (east)
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(bx - 5, sb.y0 * S, 6, (sb.y1 - sb.y0 + 1) * S + fasciaH);
      ctx.fillRect(bx + bw - 1, sb.y0 * S, 6, (sb.y1 - sb.y0 + 1) * S + fasciaH);
      ctx.restore();
    }

    // 3. G/F Canyon Overhead Skybridge Shadows (Photo 1 looking up from G/F courtyard!)
    if (cl && Array.isArray(cl.overheadBridges)) {
      for (const ob of cl.overheadBridges) {
        const ox = ob.x0 * S;
        const oy = ob.y0 * S;
        const ow = (ob.x1 - ob.x0 + 1) * S;
        const oh = (ob.y1 - ob.y0 + 1) * S;
        const a = ob.shadowAlpha || 0.22;
        ctx.save();
        ctx.fillStyle = `rgba(15, 23, 42, ${a.toFixed(2)})`;
        ctx.fillRect(ox, oy, ow, oh);
        // Subtle parallel aluminum fascia shadow rim lines
        ctx.strokeStyle = `rgba(148, 163, 184, ${(a + 0.14).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(ox + 1, oy + 1, ow - 2, oh - 2);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
        ctx.font = "bold 9.5px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`▲ ${ob.floorCode} SKYBRIDGE OVERHEAD`, ox + ow / 2, oy + oh / 2 + 3);
        ctx.restore();
      }
    }

    // 4. HKDI & IVE Canyon Facade Architectural Signatures (Photo 1)
    if (cl) {
      // 4a. HKDI C002 Experience Centre Rainbow Vertical Glass Strip (G/F Photo 1 bottom-right!)
      if (cl.experienceCentreGlass) {
        const ec = cl.experienceCentreGlass;
        const ex = ec.x * S + S - 12;
        const ey = ec.y0 * S;
        const eh = (ec.y1 - ec.y0 + 1) * S;
        const rainbow = ["#ec4899", "#f43f5e", "#f97316", "#facc15", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6"];
        const panelH = 18;
        ctx.save();
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(ex - 2, ey, 14, eh);
        let idx = 0;
        for (let y = ey + 1; y < ey + eh - 2; y += panelH) {
          const ph = Math.min(panelH - 2, ey + eh - 1 - y);
          ctx.fillStyle = rainbow[idx % rainbow.length];
          ctx.globalAlpha = 0.88;
          ctx.fillRect(ex, y, 10, ph);
          ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
          ctx.fillRect(ex + 1, y, 3, ph);
          idx++;
        }
        ctx.restore();
      }

      // 4c. IVE (Lee Wai Lee) Silver Horizontal Louver Facade (Photo 1 east/left canyon edge)
      if (cl.iveSilverLouvers) {
        const lv = cl.iveSilverLouvers;
        const lx = lv.x * S;
        const ly = lv.y0 * S;
        const lh = (lv.y1 - lv.y0 + 1) * S;
        ctx.save();
        ctx.fillStyle = "rgba(30, 41, 59, 0.55)";
        ctx.fillRect(lx, ly, 10, lh);
        ctx.fillStyle = "#cbd5e1";
        for (let y = ly + 2; y < ly + lh - 2; y += 6) {
          ctx.fillRect(lx + 1, y, 8, 2.2);
        }
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(lx, ly, 1.5, lh);
        ctx.restore();
      }

      // 4d. IVE Signature Vivid Yellow Architectural Accent Pillar / Wall Strip (Photo 1!)
      for (const yp of cl.iveYellowPillar || []) {
        const px = yp.x * S;
        const py = yp.y0 * S;
        const ph = (yp.y1 - yp.y0 + 1) * S;
        ctx.save();
        ctx.fillStyle = "#facc15";
        ctx.fillRect(px, py, 10, ph);
        ctx.fillStyle = "#ca8a04";
        ctx.fillRect(px + 7.5, py, 2.5, ph);
        ctx.fillStyle = "rgba(254, 249, 195, 0.65)";
        ctx.fillRect(px, py, 2, ph);
        ctx.restore();
      }
    }

    // 5. LW 7/F Open-Air Student Terrace (Photo 3: smooth grey terrace, vivid yellow south wall,
    //    row of 12 crisp white lockers, linear west floor drain, open west vertical steel railing!)
    if (tm && tm.id === "lw7-open-terrace") {
      const tx = tm.x0 * S;
      const ty = tm.y0 * S;
      const tw = (tm.x1 - tm.x0 + 1) * S;
      const th = (tm.y1 - tm.y0 + 1) * S;

      ctx.save();
      // Smooth medium-grey epoxy/concrete open-air terrace floor
      ctx.fillStyle = "#64748b";
      ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle = "rgba(241, 245, 249, 0.08)";
      for (let r = tm.y0; r <= tm.y1; r++) {
        for (let c = tm.x0; c <= tm.x1; c++) {
          if ((c + r) % 2 === 0) ctx.fillRect(c * S, r * S, S, S);
        }
      }
      // Subtle concrete expansion grid lines
      ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
      ctx.lineWidth = 1;
      for (let c = tm.x0 + 2; c <= tm.x1; c += 2) {
        ctx.beginPath();
        ctx.moveTo(c * S, ty);
        ctx.lineTo(c * S, ty + th);
        ctx.stroke();
      }
      // Sleek metallic linear floor drain along west edge (Photo 3!)
      ctx.fillStyle = "#334155";
      ctx.fillRect(tx + 8, ty + 4, 6, th - 8);
      ctx.fillStyle = "#94a3b8";
      for (let dy = ty + 6; dy < ty + th - 6; dy += 5) {
        ctx.fillRect(tx + 9, dy, 4, 2);
      }

      // Open west vertical silver steel railing overlooking HKDI diagrid canyon
      if (tm.westRailing) {
        const wr = tm.westRailing;
        const rx = (wr.col + 1) * S - 7;
        const ry = wr.y0 * S;
        const rh = (wr.y1 - wr.y0 + 1) * S;
        ctx.fillStyle = "#475569";
        ctx.fillRect(rx, ry, 7, rh);
        ctx.fillStyle = "#e2e8f0";
        for (let y = ry + 3; y < ry + rh - 3; y += 5) {
          ctx.fillRect(rx + 1, y, 5, 1.6);
        }
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(rx, ry, 2, rh);
      }

      // Vivid bright yellow south accent wall (Photo 3!)
      if (tm.yellowSouthWall) {
        const yw = tm.yellowSouthWall;
        const wx = yw.x0 * S;
        const wy = yw.row * S;
        const ww = (yw.x1 - yw.x0 + 1) * S;
        const yGrad = ctx.createLinearGradient(0, wy, 0, wy + S);
        yGrad.addColorStop(0, "#fde047");
        yGrad.addColorStop(0.55, "#facc15");
        yGrad.addColorStop(1, "#eab308");
        ctx.fillStyle = yGrad;
        ctx.fillRect(wx, wy, ww, S);
        ctx.fillStyle = "#ca8a04";
        ctx.fillRect(wx, wy + S - 4, ww, 4);
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.fillRect(wx, wy, ww, 3);
        if (yw.floorNumber) {
          ctx.fillStyle = "#0f172a";
          ctx.font = "bold 24px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(String(yw.floorNumber), wx + ww - 28, wy + 31);
        }
      }

      // Row of 12 crisp white student lockers lined flush along the vivid yellow south wall (Photo 3!)
      if (tm.whiteLockers) {
        const lk = tm.whiteLockers;
        const lx = lk.x0 * S;
        const lw = (lk.x1 - lk.x0 + 1) * S;
        const ly = lk.row * S;
        const lh = Math.max(24, Math.round(S * 0.62));
        const count = Math.max(6, lk.count || 12);
        const unitW = lw / count;

        // Soft floor shadow in front of lockers
        ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
        ctx.fillRect(lx - 2, ly - 5, lw + 4, 6);
        // Slanted top hood + white locker fronts
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(lx, ly, lw, 6);
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(lx, ly + 6, lw, lh - 6);
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.strokeRect(lx + 0.5, ly + 0.5, lw - 1, lh - 1);
        for (let i = 0; i < count; i++) {
          const ux = lx + i * unitW;
          if (i > 0) {
            ctx.fillStyle = "#94a3b8";
            ctx.fillRect(ux, ly, 1.2, lh);
          }
          // Locker air vent slits + tiny handle lock
          ctx.fillStyle = "#64748b";
          ctx.fillRect(ux + 5, ly + 10, Math.max(6, unitW - 12), 1.5);
          ctx.fillRect(ux + 5, ly + 13, Math.max(6, unitW - 12), 1.5);
          ctx.fillStyle = "#334155";
          ctx.fillRect(ux + unitW - 7, ly + 17, 2.5, 4);
        }
      }

      // Clean subtle terrace label plaque
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      ctx.roundRect(tx + 22, ty + 8, 224, 22, 5);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 10.5px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("☀ LW 7/F OPEN TERRACE · 雙層中空露天平台", tx + 30, ty + 22.5);
      ctx.restore();
    }

    // 6. LW 8/F Double-Height Open-Air Terrace Void looking DOWN onto LW 7/F Terrace Below (Photos 1, 2 & 3!)
    for (const v of voids) {
      const vx = v.x0 * S;
      const vy = v.y0 * S;
      const vw = (v.x1 - v.x0 + 1) * S;
      const vh = (v.y1 - v.y0 + 1) * S;

      ctx.save();
      // Clip recessed 7/F depth view strictly inside the carved open well
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();

      // Deeper-toned smooth grey 7/F open terrace floor 1 storey below
      ctx.fillStyle = "#475569";
      ctx.fillRect(vx, vy, vw, vh);
      ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
      for (let c = v.x0; c <= v.x1; c += 2) {
        ctx.fillRect(c * S, vy, S, vh);
      }
      // Subtle lower linear drain on west rim below
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(vx + 16, vy + 10, 4, vh - 20);

      // Perspective-recessed 7/F vivid yellow south wall + miniature white locker bank below (Photo 3!)
      const lp = v.lowerPreview || {};
      const lowWallY = (lp.yellowWallRow ? lp.yellowWallRow * S : vy + vh - 22);
      ctx.fillStyle = "#ca8a04";
      ctx.fillRect(vx + 10, lowWallY, vw - 16, vy + vh - lowWallY);
      ctx.fillStyle = "#eab308";
      ctx.fillRect(vx + 10, lowWallY, vw - 16, 6);

      const miniLockers = Math.max(6, lp.lockerCount || 10);
      const lkX0 = vx + 26;
      const lkW = vw - 46;
      const lkH = 14;
      const lkY = lowWallY - lkH + 2;
      ctx.fillStyle = "rgba(226, 232, 240, 0.82)";
      ctx.fillRect(lkX0, lkY, lkW, lkH);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      ctx.strokeRect(lkX0, lkY, lkW, lkH);
      for (let i = 1; i < miniLockers; i++) {
        const sx = lkX0 + (i / miniLockers) * lkW;
        ctx.beginPath();
        ctx.moveTo(sx, lkY);
        ctx.lineTo(sx, lkY + lkH);
        ctx.stroke();
      }

      // Miniature clusters of round white pedestal café tables + 4 tiny grey chairs 1 storey below (Photo 3!)
      for (const tb of lp.tables || []) {
        const tcx = tb.col * S;
        const tcy = tb.row * S;
        // Tiny chairs around each round table
        ctx.fillStyle = "rgba(203, 213, 225, 0.72)";
        for (const [ox, oy] of [[-13, -3], [13, -3], [-4, -12], [5, 11]]) {
          ctx.beginPath();
          ctx.arc(tcx + ox, tcy + oy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        // Soft drop shadow + crisp round white tabletop
        ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
        ctx.beginPath();
        ctx.arc(tcx + 2, tcy + 3, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.arc(tcx, tcy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // 4-sided recessed inner drop-wall depth vignette so it unmistakably drops DOWN 1 full storey!
      const topShadow = ctx.createLinearGradient(0, vy, 0, vy + 36);
      topShadow.addColorStop(0, "rgba(2, 6, 23, 0.68)");
      topShadow.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = topShadow;
      ctx.fillRect(vx, vy, vw, 36);

      const eastShadow = ctx.createLinearGradient(vx + vw, 0, vx + vw - 38, 0);
      eastShadow.addColorStop(0, "rgba(2, 6, 23, 0.64)");
      eastShadow.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = eastShadow;
      ctx.fillRect(vx + vw - 38, vy, 38, vh);

      const westShadow = ctx.createLinearGradient(vx, 0, vx + 26, 0);
      westShadow.addColorStop(0, "rgba(2, 6, 23, 0.45)");
      westShadow.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = westShadow;
      ctx.fillRect(vx, vy, 26, vh);

      // Clean architectural recessed caption badge
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      ctx.roundRect(vx + 22, vy + 14, 248, 22, 5);
      ctx.fill();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.48)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("⬇ OPEN VOID · LW 7/F TERRACE BELOW", vx + 30, vy + 28.5);
      ctx.restore();

      // Crisp dark-grey vertical metal balcony railings framing the void rim (Photo 2!)
      const sides = new Set(v.railingSides || ["north", "east"]);
      ctx.save();
      if (sides.has("north")) {
        ctx.fillStyle = "#334155";
        ctx.fillRect(vx, vy - 5, vw + 6, 9);
        ctx.fillStyle = "#cbd5e1";
        for (let rx = vx + 3; rx < vx + vw + 4; rx += 5) {
          ctx.fillRect(rx, vy - 4, 1.6, 7);
        }
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(vx, vy - 5, vw + 6, 2.2);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(vx, vy + 2.5, vw + 6, 1.5);
      }
      if (sides.has("east")) {
        ctx.fillStyle = "#334155";
        ctx.fillRect(vx + vw - 3, vy, 9, vh + 4);
        ctx.fillStyle = "#cbd5e1";
        for (let ry = vy + 3; ry < vy + vh + 2; ry += 5) {
          ctx.fillRect(vx + vw - 2, ry, 7, 1.6);
        }
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(vx + vw + 4, vy, 2.2, vh + 4);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(vx + vw - 3, vy, 1.5, vh + 4);
      }

      // Iconic LW 8/F Vivid Yellow Feature Wall with Clean Black "8" (Photo 1!)
      if (v.yellowSouthWall) {
        const yw = v.yellowSouthWall;
        const wx = yw.x0 * S;
        const wy = yw.row * S;
        const ww = (yw.x1 - yw.x0 + 1) * S;
        const yGrad = ctx.createLinearGradient(0, wy, 0, wy + S);
        yGrad.addColorStop(0, "#fde047");
        yGrad.addColorStop(0.55, "#facc15");
        yGrad.addColorStop(1, "#eab308");
        ctx.fillStyle = yGrad;
        ctx.fillRect(wx, wy, ww, S);
        ctx.fillStyle = "#ca8a04";
        ctx.fillRect(wx, wy + S - 4, ww, 4);
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.fillRect(wx, wy, ww, 3);
        // Subtle recessed ceiling spotlight glows along the yellow wall
        for (let lx = wx + 56; lx < wx + ww - 24; lx += 120) {
          const spot = ctx.createRadialGradient(lx, wy + 8, 2, lx, wy + 8, 24);
          spot.addColorStop(0, "rgba(255, 255, 255, 0.42)");
          spot.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = spot;
          ctx.fillRect(lx - 24, wy, 48, S);
        }
        // Clean bold black "8" floor numeral right where Photo 1 shows it!
        if (yw.floorNumber) {
          const nx = (yw.numberCol || (yw.x1 - 1.5)) * S;
          ctx.fillStyle = "#0f172a";
          ctx.font = "bold 26px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(String(yw.floorNumber), nx, wy + 33);
        }
      }
      ctx.restore();
    }
  }

  // Photo 1 Authentic LW 7/F ↔ 8/F ↔ 9/F Outdoor Grey Steel Staircase with Vertical Railings & Caution Cone
  function drawOutdoorSteelStairs(gx, gy, gw, gh, isGoingUp) {
    ctx.save();
    // Recessed stair well base
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.roundRect(gx + 2, gy + 2, gw - 4, gh - 4, 4);
    ctx.fill();

    // Crisp horizontal grey steel step treads with bright anti-slip nosing
    const steps = Math.max(5, Math.floor((gh - 10) / 11));
    const stepH = (gh - 10) / steps;
    for (let i = 0; i < steps; i++) {
      const sy = gy + 5 + i * stepH;
      ctx.fillStyle = i % 2 === 0 ? "#94a3b8" : "#64748b";
      ctx.fillRect(gx + 7, sy, gw - 14, Math.max(4, stepH - 2));
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(gx + 7, sy, gw - 14, 1.8);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(gx + 7, sy + stepH - 2.2, gw - 14, 1.4);
    }

    // Left & right vertical silver steel bar railings (Photo 1!)
    for (const rx of [gx + 3, gx + gw - 7]) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(rx, gy + 2, 4, gh - 4);
      ctx.fillStyle = "#e2e8f0";
      for (let by = gy + 5; by < gy + gh - 5; by += 6) {
        ctx.fillRect(rx + 0.8, by, 2.4, 2);
      }
    }

    // Cute tiny yellow wet-floor A-frame sign detail right at stair base (Photo 1!)
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.moveTo(gx + gw - 11, gy + gh - 14);
    ctx.lineTo(gx + gw - 6, gy + gh - 5);
    ctx.lineTo(gx + gw - 16, gy + gh - 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(gx + gw - 11.7, gy + gh - 11, 1.4, 4);

    // Clear directional arrow pill
    const cx = gx + gw / 2;
    const cy = gy + gh / 2;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(isGoingUp ? "▲" : "▼", cx, cy + 4);
    ctx.restore();
  }

  // Depth-recessed preview of real G/F courtyard trees & sculptures visible through open-air "#" voids on upper floors
  const GF_BELOW_PROP_NAMES = new Set(["plaza_tree", "hkdi_sculpture", "mtr_exit_a2", "corridor_bench"]);

  function drawGfCourtyardDetailsBelow(sc, startCol, endCol, startRow, endRow) {
    if (!isUnifiedUpperFloor(sc)) return;
    const gfScene = SCENES.cloudstarter;
    if (!gfScene || !Array.isArray(gfScene.props)) return;
    const voids = Array.isArray(sc.doubleHeightVoids) ? sc.doubleHeightVoids : [];
    const alpha = sc.id === "route1" ? 0.62 : sc.id === "floor_2f" ? 0.48 : 0.34;
    const scale = sc.id === "route1" ? 0.84 : sc.id === "floor_2f" ? 0.76 : 0.66;

    ctx.save();
    ctx.globalAlpha = alpha;
    for (const p of gfScene.props) {
      if (!p || !GF_BELOW_PROP_NAMES.has(p.name)) continue;
      if (p.col < startCol - 1 || p.col > endCol + 1 || p.row < startRow - 1 || p.row > endRow + 1) continue;
      if (!sc.grid[p.row] || sc.grid[p.row][p.col] !== "#") continue;
      // Skip LW 8/F's carved double-height void (which looks down at LW 7/F terrace instead of G/F)
      if (voids.some((v) => p.col >= v.x0 && p.col <= v.x1 && p.row >= v.y0 && p.row <= v.y1)) continue;
      const cx = (p.col + 0.5) * TILE_SIZE;
      const cy = (p.row + 0.5) * TILE_SIZE;
      drawCampusProp(
        p.name,
        cx,
        cy,
        Math.round((p.maxW || 64) * scale),
        Math.round((p.maxH || 72) * scale),
        true,
        Boolean(p.flipX)
      );
    }
    ctx.restore();
  }

  function drawWorld() {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const sc = getScene();
    const scCols = getSceneCols(sc);
    const scRows = getSceneRows(sc);
    const worldW = scCols * TILE_SIZE;
    const worldH = scRows * TILE_SIZE;
    const camX = Math.max(0, Math.min(Math.max(0, worldW - W), state.player.x - W / 2 + TILE_SIZE / 2));
    const camY = Math.max(0, Math.min(Math.max(0, worldH - H), state.player.y - H / 2 + TILE_SIZE / 2));

    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));
    ctx.imageSmoothingEnabled = false;

    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const endCol = Math.min(scCols - 1, Math.ceil((camX + W) / TILE_SIZE) + 1);
    const startRow = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
    const endRow = Math.min(scRows - 1, Math.ceil((camY + H) / TILE_SIZE) + 2);

    // 1. Authentic HKDI & IVE (Lee Wai Lee) architectural floorplan tiles
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const ch = sc.grid[r][c];
        drawCampusTile(ch, c, r, sc);
        // Cast crisp 2.5D drop-shadow onto walkable floor tiles directly south of an architectural "=" wall
        if (ch !== "=" && ch !== "#" && r > 0 && sc.grid[r - 1][c] === "=") {
          const sx = c * TILE_SIZE;
          const sy = r * TILE_SIZE;
          const grad = ctx.createLinearGradient(sx, sy, sx, sy + 10);
          grad.addColorStop(0, "rgba(15, 23, 42, 0.28)");
          grad.addColorStop(1, "rgba(15, 23, 42, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(sx, sy, TILE_SIZE, 10);
        }
        // Crisp brushed-steel safety parapet trim along open-air floor slab edges overlooking "#" void
        if (ch !== "#" && ch !== "=" && ch !== "K") {
          const sx = c * TILE_SIZE;
          const sy = r * TILE_SIZE;
          if (r > 0 && sc.grid[r - 1][c] === "#") {
            ctx.fillStyle = "#475569";
            ctx.fillRect(sx, sy, TILE_SIZE, 4);
            ctx.fillStyle = "#e2e8f0";
            ctx.fillRect(sx, sy, TILE_SIZE, 1.5);
          }
          if (r < scRows - 1 && sc.grid[r + 1][c] === "#") {
            ctx.fillStyle = "#475569";
            ctx.fillRect(sx, sy + TILE_SIZE - 4, TILE_SIZE, 4);
            ctx.fillStyle = "#cbd5e1";
            ctx.fillRect(sx, sy + TILE_SIZE - 2, TILE_SIZE, 1.5);
          }
          if (c > 0 && sc.grid[r][c - 1] === "#") {
            ctx.fillStyle = "#475569";
            ctx.fillRect(sx, sy, 4, TILE_SIZE);
            ctx.fillStyle = "#e2e8f0";
            ctx.fillRect(sx, sy, 1.5, TILE_SIZE);
          }
          if (c < scCols - 1 && sc.grid[r][c + 1] === "#") {
            ctx.fillStyle = "#475569";
            ctx.fillRect(sx + TILE_SIZE - 4, sy, 4, TILE_SIZE);
            ctx.fillStyle = "#cbd5e1";
            ctx.fillRect(sx + TILE_SIZE - 2, sy, 1.5, TILE_SIZE);
          }
        }
      }
    }

    // 1.25 Real G/F courtyard trees & sculptures visible through open-air "#" voids on unified upper floors
    drawGfCourtyardDetailsBelow(sc, startCol, endCol, startRow, endRow);

    // 1.5 Real-Photo HKDI ↔ IVE Stacked Skybridges, Canyon Facades, LW 7/F Open Terrace & LW 8/F Double-Height Void
    drawCampusCanyonAndSkybridges(sc);

    // 2. Architectural Room Zones & Bilingual Plaques (walkable interiors!)
    drawCampusRooms(sc);

    // 3. Floor Transfer Portals (Freestanding Transparent Sky Escalator 天梯 & Single Directional Wall-Recessed Elevators 電梯)
    const drawSingleElevator = (gx, gy, gw, gh, facing = "south") => {
      const dir = facing === "north" || facing === "east" || facing === "west" ? facing : "south";
      const elevImg = getImg("./assets/campus-sprites/elevator_doors.png");
      const boxW = Math.min(Math.max(gw - 6, 74), 96);
      const boxH = Math.min(Math.max(gh - 6, 74), 88);
      const bx = Math.round(gx + (gw - boxW) / 2);
      const by = Math.round(gy + (gh - boxH) / 2 - 2);

      ctx.save();
      if (dir === "south") {
        // Recessed into north wall, doors opening SOUTH (▼)
        ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
        ctx.fillRect(bx + 2, by + boxH - 1, boxW - 4, 5);
        // Clean architectural white frame
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
        // Brushed-steel single elevator doors
        const carW = boxW - 20;
        const carH = boxH - 12;
        const carX = bx + 6;
        const carY = by + 9;
        ctx.fillStyle = "#334155";
        ctx.fillRect(carX - 1, carY - 1, carW + 2, carH + 2);
        if (elevImg) {
          ctx.drawImage(elevImg, carX, carY, carW, carH);
        } else {
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(carX, carY, carW, carH);
          ctx.fillStyle = "#475569";
          ctx.fillRect(carX + carW / 2 - 0.5, carY, 1, carH);
        }
        // Top floor LED indicator above doors
        const ledW = Math.min(26, carW - 12);
        const ledX = Math.round(carX + (carW - ledW) / 2);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(ledX, by + 2, ledW, 5);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(ledX + 3, by + 3.5, Math.max(6, ledW / 2 - 4), 2);
        ctx.fillStyle = "#fb923c";
        ctx.fillRect(ledX + ledW - 8, by + 3.5, 5, 2);
        // Right jamb call-button plate & red fire alarm dot
        const jambX = bx + boxW - 9;
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.arc(jambX + 2, by + 18, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(jambX - 1, by + Math.floor(boxH * 0.52), 6, 12);
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(jambX - 1, by + Math.floor(boxH * 0.52), 6, 12);
        ctx.fillStyle = "#0ea5e9";
        ctx.fillRect(jambX + 1, by + Math.floor(boxH * 0.52) + 2.5, 2, 2);
        ctx.fillStyle = "#f97316";
        ctx.fillRect(jambX + 1, by + Math.floor(boxH * 0.52) + 7.5, 2, 2);
        // Subtle south-opening threshold chevron (▼)
        ctx.fillStyle = "rgba(56, 189, 248, 0.9)";
        ctx.beginPath();
        ctx.moveTo(carX + carW / 2 - 5, by + boxH - 1);
        ctx.lineTo(carX + carW / 2 + 5, by + boxH - 1);
        ctx.lineTo(carX + carW / 2, by + boxH + 4);
        ctx.closePath();
        ctx.fill();
      } else if (dir === "north") {
        // Recessed into south wall, doors opening NORTH (▲)
        const carX = bx + 6;
        const carW = boxW - 18;
        // Glowing north threshold mat & ▲ opening chevron
        ctx.fillStyle = "rgba(56, 189, 248, 0.24)";
        ctx.fillRect(carX, by - 4, carW, 9);
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.moveTo(carX + carW / 2 - 5, by + 2);
        ctx.lineTo(carX + carW / 2 + 5, by + 2);
        ctx.lineTo(carX + carW / 2, by - 4);
        ctx.closePath();
        ctx.fill();
        // Top-down stainless elevator housing flush to south wall
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(bx, by + 4, boxW, boxH - 4);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 0.5, by + 4.5, boxW - 1, boxH - 5);
        // North-facing brushed-steel door leaf edge & lintel
        ctx.fillStyle = "#334155";
        ctx.fillRect(carX, by + 4, carW, 12);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(carX + 2, by + 6, carW / 2 - 3, 8);
        ctx.fillRect(carX + carW / 2 + 1, by + 6, carW / 2 - 3, 8);
        // Architectural brushed-metal shaft roof panel + LED strip
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(bx + 4, by + 20, boxW - 8, boxH - 24);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 4.5, by + 20.5, boxW - 9, boxH - 25);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(bx + Math.floor(boxW / 2) - 12, by + 26, 24, 5);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(bx + Math.floor(boxW / 2) - 9, by + 27.5, 10, 2);
        // Call-button panel on right side near north opening
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(bx + boxW - 9, by + 8, 5, 10);
        ctx.fillStyle = "#0ea5e9";
        ctx.fillRect(bx + boxW - 7.5, by + 10, 2, 2);
      } else {
        // Facing EAST (▶, recessed into west wall) or WEST (◀, recessed into east wall)
        const isEast = dir === "east";
        const doorSideX = isEast ? bx + boxW - 14 : bx + 2;
        const bodyX = isEast ? bx : bx + 12;
        const bodyW = boxW - 12;
        // Glowing directional floor threshold mat outside the opening
        const matX = isEast ? bx + boxW - 1 : bx - 8;
        ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
        ctx.fillRect(matX, by + 10, 9, boxH - 20);
        // Crisp directional opening chevron (▶ or ◀)
        const midY = by + boxH / 2;
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        if (isEast) {
          ctx.moveTo(bx + boxW + 1, midY - 6);
          ctx.lineTo(bx + boxW + 1, midY + 6);
          ctx.lineTo(bx + boxW + 7, midY);
        } else {
          ctx.moveTo(bx - 1, midY - 6);
          ctx.lineTo(bx - 1, midY + 6);
          ctx.lineTo(bx - 7, midY);
        }
        ctx.closePath();
        ctx.fill();
        // Clean white/slate elevator housing recessed flush into its backing wall
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
        // Recessed stainless roof/frame panel
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(bodyX + 3, by + 4, bodyW - 6, boxH - 8);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.strokeRect(bodyX + 3.5, by + 4.5, bodyW - 7, boxH - 9);
        // Vertical brushed-steel double sliding elevator doors along east/west opening edge
        ctx.fillStyle = "#334155";
        ctx.fillRect(doorSideX, by + 8, 12, boxH - 16);
        ctx.fillStyle = "#94a3b8";
        const leafH = Math.floor((boxH - 22) / 2);
        ctx.fillRect(doorSideX + 2, by + 10, 8, leafH);
        ctx.fillRect(doorSideX + 2, by + 12 + leafH, 8, leafH);
        // Top LED indicator & call-button plate on outer jamb
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(bodyX + Math.floor(bodyW / 2) - 10, by + 9, 20, 5);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(bodyX + Math.floor(bodyW / 2) - 7, by + 10.5, 8, 2);
        ctx.fillStyle = "#fb923c";
        ctx.fillRect(bodyX + Math.floor(bodyW / 2) + 3, by + 10.5, 4, 2);
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.arc(doorSideX + 6, by + boxH - 5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Render each distinct Sky Escalator segment as its own freestanding transparent escalator sprite
    // (only merge escalator gates if they are tightly adjacent < 5 cols apart; 1/F Stage 1 col 11 & Stage 2 col 18 draw as 2 distinct stages!)
    const escGates = (sc.gates || [])
      .filter((g) => /天梯|escalator/i.test(g.label || ""))
      .sort((a, b) => a.col - b.col);
    const escClusters = [];
    for (const eg of escGates) {
      const prev = escClusters[escClusters.length - 1];
      if (prev && Math.abs(eg.col - prev[prev.length - 1].col) < 5) {
        prev.push(eg);
      } else {
        escClusters.push([eg]);
      }
    }
    for (const cluster of escClusters) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const eg of cluster) {
        minX = Math.min(minX, eg.col * TILE_SIZE);
        maxX = Math.max(maxX, (eg.col + eg.w) * TILE_SIZE);
        minY = Math.min(minY, eg.row * TILE_SIZE);
        maxY = Math.max(maxY, (eg.row + eg.h) * TILE_SIZE);
      }
      const escCx = (minX + maxX) / 2;
      const escCy = (minY + maxY) / 2 - 4;
      const isMultiStage = escClusters.length > 1;
      drawCampusProp(
        "escalator",
        escCx,
        escCy,
        cluster.length > 1 ? 216 : isMultiStage ? 156 : 192,
        cluster.length > 1 ? 196 : isMultiStage ? 148 : 180,
        true
      );
    }

    const drawBridgePortal = (gx, gy, gw, gh, goEast) => {
      const anim = state.reducedMotion ? 0 : (state.tick * 0.08) % (Math.PI * 2);
      const glow = 0.20 + (Math.sin(anim) + 1) * 0.10;
      ctx.save();
      // Subtle gunmetal aluminum & GCP conduit portal shimmer (harmonizing with Photo 1 skybridges!)
      const grad = ctx.createLinearGradient(gx, gy, gx + gw, gy);
      grad.addColorStop(0, goEast ? `rgba(71, 85, 105, ${glow * 0.55})` : `rgba(56, 189, 248, ${glow})`);
      grad.addColorStop(1, goEast ? `rgba(56, 189, 248, ${glow})` : `rgba(71, 85, 105, ${glow * 0.55})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(gx + 2, gy + 2, gw - 4, gh - 4, 6);
      ctx.fill();
      // Gunmetal aluminum & vertical silver handrail framing along top & bottom
      ctx.fillStyle = "#475569";
      ctx.fillRect(gx + 4, gy + 2, gw - 8, 4);
      ctx.fillRect(gx + 4, gy + gh - 6, gw - 8, 4);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(gx + 4, gy + 2.5, gw - 8, 1.4);
      ctx.fillRect(gx + 4, gy + gh - 3.5, gw - 8, 1.4);
      // Warm-white / silver directional chevrons pointing across the Link-Bridge
      const cy = gy + gh / 2;
      const dir = goEast ? 1 : -1;
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = -1; i <= 1; i++) {
        const cx = gx + gw / 2 + i * 16;
        ctx.beginPath();
        ctx.moveTo(cx - dir * 6, cy - 8);
        ctx.lineTo(cx + dir * 4, cy);
        ctx.lineTo(cx - dir * 6, cy + 8);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawCourtyardPortal = (gx, gy, gw, gh, goEast) => {
      ctx.save();
      // Open-air outdoor campus plaza crosswalk threshold (NO bridge & NO elevator doors!)
      ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
      ctx.beginPath();
      ctx.roundRect(gx + 3, gy + 3, gw - 6, gh - 6, 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.72)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(gx + 4, gy + 4, gw - 8, gh - 8);
      ctx.setLineDash([]);
      // Subtle outdoor wayfinding monolith tucked cleanly at top edge + crisp directional arrow
      drawCampusProp("hkdi_black_monolith", gx + (goEast ? gw - 16 : 16), gy + 10, 38, 54, true);
      const cy = gy + gh / 2 + 4;
      const cx = gx + gw / 2;
      const dir = goEast ? 1 : -1;
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx - dir * 14, cy);
      ctx.lineTo(cx + dir * 12, cy);
      ctx.moveTo(cx + dir * 4, cy - 8);
      ctx.lineTo(cx + dir * 12, cy);
      ctx.lineTo(cx + dir * 4, cy + 8);
      ctx.stroke();
      ctx.restore();
    };

    for (const gate of sc.gates || []) {
      const gx = gate.col * TILE_SIZE;
      const gy = gate.row * TILE_SIZE;
      const gw = gate.w * TILE_SIZE;
      const gh = gate.h * TILE_SIZE;
      const gType = gate.gateType || "";
      const isEsc = gType === "escalator" || /天梯|escalator/i.test(gate.label || "");
      const isBridge = !isEsc && (gType === "bridge" || /天橋|bridge/i.test(gate.label || ""));
      const isCourtyard = !isEsc && !isBridge && (gType === "courtyard" || /廣場|courtyard/i.test(gate.label || ""));
      const isStairs = !isEsc && !isBridge && !isCourtyard && (gType === "stairs" || /stair|樓梯/i.test(gate.label || ""));
      const isLift = !isEsc && !isBridge && !isCourtyard && !isStairs && (gType === "lift" || /lift|電梯|升降機/i.test(gate.label || ""));

      if (isLift) {
        drawSingleElevator(gx, gy, gw, gh, gate.facing || "south");
      } else if (isBridge) {
        drawBridgePortal(gx, gy, gw, gh, gate.col > scCols / 2);
      } else if (isCourtyard) {
        drawCourtyardPortal(gx, gy, gw, gh, gate.col > scCols / 2);
      } else if (isStairs) {
        const iveSplitCol = sc.building === "BOTH" ? (sc.iveSplitCol || Math.floor(scCols * 0.68)) : 0;
        const isArchSteelStairs =
          Boolean(gate.lwStair) ||
          Boolean(gate.indoorStair) ||
          sc.building === "IVE" ||
          (sc.building === "BOTH" && gate.col >= iveSplitCol) ||
          sc.id === "forest" ||
          sc.id === "ridge" ||
          sc.id === "sanctuary" ||
          /LW|IVE|C座/i.test(gate.label || "");
        if (isArchSteelStairs) {
          const isGoingUp = !/▼|down/i.test(gate.label || "") && /▲|up/i.test(gate.label || "");
          drawOutdoorSteelStairs(gx, gy, gw, gh, isGoingUp);
        } else {
          drawCampusProp(
            "hkdi_podium_stairs",
            gx + gw / 2,
            gy + gh / 2 - 4,
            Math.min(gw + 12, 128),
            Math.min(gh + 14, 114),
            true
          );
        }
      }

      const lx = gx + gw / 2;
      const ly = gy + gh + 8;
      const targetMeta = SCENE_GCP_META[gate.targetScene];
      const gIcon = targetMeta ? getImg(targetMeta.icon) : null;
      ctx.font = "bold 10px Inter, sans-serif";
      const labelW = ctx.measureText(gate.label).width;
      const bannerW = Math.max(108, labelW + (gIcon ? 24 : 14));
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath();
      ctx.roundRect(lx - bannerW / 2, ly - 9, bannerW, 17, 5);
      ctx.fill();
      if (gIcon) {
        ctx.drawImage(gIcon, lx - bannerW / 2 + 5, ly - 7, 13, 13);
      }
      ctx.textAlign = "center";
      ctx.fillStyle = "#7dd3fc";
      ctx.fillText(gate.label, lx + (gIcon ? 6 : 0), ly + 3);
    }

    // 4. CloudStops & Roaming Wild CloudMon / Bosses
    drawMapEntities();

    // 5. NPCs (primary NPC always labeled; campus extra NPCs show clean floating name badge within 4 tiles)
    for (const npc of getActiveNpcs()) {
      const distToPlayer = Math.hypot(npc.col - state.player.col, npc.row - state.player.row);
      const showBadge = npc.isPrimary || distToPlayer <= 4.2;
      drawCharacter(
        npc.x,
        npc.y,
        npc.sprite,
        npc.dir,
        npc.moving ? npc.stepFrame : 0,
        showBadge ? npc.name : ""
      );
    }

    // 5b. Running Shoes / Espresso Turbo footstep dust puffs
    if (state.dustPuffs.length > 0 && !prefersReducedMotion()) {
      ctx.save();
      for (const puff of state.dustPuffs) {
        const alpha = Math.max(0, 1 - puff.age / puff.maxAge) * (puff.golden ? 0.78 : 0.55);
        ctx.fillStyle = puff.golden
          ? `rgba(253, 224, 71, ${alpha.toFixed(3)})`
          : `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5c. Interactive Campus Sports / BBQ / LW332 Mini-Animations
    if (state.sceneFunAnims.length > 0 && !prefersReducedMotion()) {
      ctx.save();
      for (const anim of state.sceneFunAnims) {
        if (anim.sceneId !== sc.id) continue;
        const t = Math.min(1, anim.age / anim.maxAge);
        if (anim.type === "basketball") {
          const bx = anim.startX + (anim.endX - anim.startX) * t;
          const by = anim.startY + (anim.endY - anim.startY) * t - Math.sin(t * Math.PI) * 96;
          ctx.fillStyle = "#f97316";
          ctx.beginPath();
          ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#7c2d12";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          if (t > 0.8) {
            const rt = (t - 0.8) / 0.2;
            ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - rt).toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(anim.endX, anim.endY, 10 + rt * 22, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (anim.type === "tennis") {
          const phase = (t * 4) % 2;
          const seg = phase <= 1 ? phase : 2 - phase;
          const ty = anim.topY + (anim.botY - anim.topY) * seg;
          const tx = anim.cx + Math.sin(t * Math.PI * 4) * 34;
          ctx.fillStyle = "rgba(163, 230, 53, 0.3)";
          ctx.beginPath();
          ctx.arc(tx, ty + (phase <= 1 ? -8 : 8), 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#bef264";
          ctx.beginPath();
          ctx.arc(tx, ty, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#365314";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else if (anim.type === "bbq") {
          for (const g of anim.grills || []) {
            for (let k = 0; k < 4; k++) {
              const pt = ((anim.age * 0.05 + k * 0.25) % 1);
              const sx = g.x + Math.sin(anim.age * 0.14 + k * 2) * 8;
              const sy = g.y - 6 - pt * 36;
              ctx.fillStyle = k % 2 === 0
                ? `rgba(251, 146, 60, ${((1 - pt) * 0.85).toFixed(2)})`
                : `rgba(226, 232, 240, ${((1 - pt) * 0.55).toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(sx, sy, 3 + pt * 5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (anim.type === "lw332") {
          const r = 18 + t * anim.maxR;
          ctx.strokeStyle = `rgba(56, 189, 248, ${((1 - t) * 0.85).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(anim.cx, anim.cy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(125, 211, 252, ${((1 - t) * 0.55).toFixed(2)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(anim.cx, anim.cy, r * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (state.fieldBuddy) drawFieldBuddy();
    if (state.buddyTrail) drawBuddyTrail();

    if (campusRoom?.peers.size) campusRoom.draw(sc.id, drawClassmate);

    // 6. Player (4x4 character sprite sheet + optional Konami Cloud Architect Crown & aura!)
    if (state.konamiCrown) {
      const pcx = state.player.x + TILE_SIZE / 2;
      const pcy = state.player.y + TILE_SIZE - 6;
      const auraColors = ["#4285F4", "#EA4335", "#FBBC05", "#34A853"];
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const a0 = (i * Math.PI) / 2 + (prefersReducedMotion() ? 0 : state.tick * 0.05);
        ctx.strokeStyle = auraColors[i];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pcx, pcy, 19, a0, a0 + Math.PI / 2 - 0.15);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawCharacter(
      state.player.x,
      state.player.y,
      trainerMapSprite(state.trainerAvatar),
      state.player.dir,
      state.player.moving ? state.player.stepFrame : 0,
      state.trainerName || "YOU", true
    );
    if (state.konamiCrown) {
      const pcx = state.player.x + TILE_SIZE / 2;
      const bob = prefersReducedMotion() ? 0 : Math.sin(state.tick * 0.14) * 1.8;
      ctx.save();
      ctx.font = "15px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("👑", pcx, state.player.y - 20 + bob);
      ctx.restore();
    }

    // 6b. 4-Color Google Cloud Confetti burst particles
    if (state.confettiParticles.length > 0 && !prefersReducedMotion()) {
      ctx.save();
      for (const cp of state.confettiParticles) {
        const alpha = Math.max(0, 1 - cp.age / cp.maxAge);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = cp.color;
        ctx.fillRect(cp.x - cp.size / 2, cp.y - cp.size / 2, cp.size, cp.size);
      }
      ctx.restore();
    }

    // 7. Click-to-move target marker ring
    const mapTarget = autoHunt?.target || state.clickTarget;
    if (mapTarget) {
      const pulse = prefersReducedMotion() ? 0.5 : (Math.sin(state.tick * 0.16) + 1) / 2;
      const tx = (mapTarget.col + 0.5) * TILE_SIZE;
      const ty = (mapTarget.row + 0.5) * TILE_SIZE;
      ctx.save();
      ctx.strokeStyle = `rgba(14, 165, 233, ${0.55 + pulse * 0.4})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(tx, ty, 10 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(14, 165, 233, ${0.18 + pulse * 0.16})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 6 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawBuddyTrail() {
    const trail = state.buddyTrail;
    let prev = state.player;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";
    for (let i = 0; i < Math.min(trail.length, state.scout.range); i++) {
      const step = trail[i];
      const dx = step.col - prev.col;
      const dy = step.row - prev.row;
      ctx.save();
      ctx.translate((step.col + 0.5) * TILE_SIZE, (step.row + 0.5) * TILE_SIZE);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.beginPath();
      if (i === trail.length - 1) {
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
      } else {
        ctx.moveTo(-4, -6);
        ctx.lineTo(3, 0);
        ctx.lineTo(-4, 6);
      }
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#422006";
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#fde047";
      ctx.stroke();
      ctx.restore();
      prev = step;
    }
    ctx.restore();
  }

  function drawFieldBuddy() {
    const buddy = state.fieldBuddy;
    const img = getImg(`./assets/monsters/${buddy.id}.png`);
    if (!img) return;
    // Retrace the last tile, including around corners, without adding a collision body.
    const p = state.player;
    const from = state.buddyFrom;
    const x = p.col * TILE_SIZE;
    const y = p.row * TILE_SIZE;
    const lag = 1 - (Math.abs(p.x - x) + Math.abs(p.y - y)) / TILE_SIZE;
    const cx = Math.round(x + TILE_SIZE / 2 + (from ? (from.col - p.col) * TILE_SIZE : 34) * lag);
    const cy = Math.round(y + TILE_SIZE / 2 + (from ? (from.row - p.row) * TILE_SIZE : 0) * lag);
    const cheering = state.tick < state.cheerUntil;
    const bob = prefersReducedMotion() ? 0 : cheering ? -Math.abs(Math.sin(state.tick * 0.2)) * 9
      : Math.sin(state.tick * (p.moving ? 0.4 : 0.08)) * 2;
    ctx.save();
    ctx.fillStyle = "rgba(15,23,42,0.65)";
    ctx.strokeStyle = buddy.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.drawImage(img, cx - 19, Math.round(cy - 20 + bob), 38, 38);
    ctx.fillStyle = "#fb7185";
    ctx.strokeStyle = "#43151f";
    ctx.font = `bold ${cheering ? 19 : 12}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.strokeText("♥", cx, cy - 20 + bob);
    ctx.fillText("♥", cx, cy - 20 + bob);
    ctx.restore();
  }

  function drawMinimap() {
    const mm = document.getElementById("minimap-canvas");
    if (!mm) return;
    if (!minimapTerrainCanvas) buildMinimapTerrainCache();
    if (!minimapTerrainCanvas) return;
    const mctx = mm.getContext("2d");
    mctx.clearRect(0, 0, mm.width, mm.height);
    mctx.drawImage(minimapTerrainCanvas, 0, 0);

    const sc = getScene();
    const sx = mm.width / getSceneCols(sc);
    const sy = mm.height / getSceneRows(sc);

    // CloudStops
    mctx.fillStyle = "#38bdf8";
    for (const s of getActiveCloudStops()) {
      mctx.fillRect(Math.round(s.col * sx) - 1, Math.round(s.row * sy) - 1, 3, 3);
    }

    // Cloud Arcade Mini-Game Stations
    mctx.fillStyle = "#c084fc";
    for (const st of sc.minigameStations || []) {
      mctx.fillRect(Math.round(st.col * sx) - 1, Math.round(st.row * sy) - 1, 4, 4);
    }

    // GCP Landmarks
    mctx.fillStyle = "#fbbc05";
    for (const lm of (getScene().gcpLandmarks || [])) {
      mctx.fillRect(Math.round(lm.col * sx) - 1, Math.round(lm.row * sy) - 1, 3, 3);
    }

    // Collectible Campus Item Pickups (bright gold sparkles on minimap)
    const sparkleOn = Math.floor(state.tick / 18) % 2 === 0;
    mctx.fillStyle = sparkleOn ? "#fde047" : "#f59e0b";
    for (const it of getActiveItemPickups(sc)) {
      mctx.fillRect(Math.round(it.col * sx) - 1, Math.round(it.row * sy) - 1, 2, 2);
    }

    // Hidden Campus Lore Easter Eggs (tiny amber star dot on minimap)
    mctx.fillStyle = sparkleOn ? "#fef08a" : "#fb923c";
    for (const egg of getActiveLoreEggs(sc)) {
      mctx.fillRect(Math.round(egg.col * sx) - 1, Math.round(egg.row * sy) - 1, 3, 3);
    }

    // Wild & Boss dots
    for (const ent of state.mapEntities) {
      mctx.fillStyle = ent.mon.caught ? "#4ade80" : ent.isBoss ? "#fbbf24" : "#f43f5e";
      mctx.fillRect(Math.round(ent.col * sx), Math.round(ent.row * sy), 2, 2);
      if (ent === autoHunt?.target) {
        mctx.strokeStyle = "#0c4a6e";
        mctx.lineWidth = 3;
        mctx.beginPath();
        mctx.arc(Math.round(ent.col * sx) + 1, Math.round(ent.row * sy) + 1, 5, 0, Math.PI * 2);
        mctx.stroke();
        mctx.strokeStyle = "#7dd3fc";
        mctx.lineWidth = 1.5;
        mctx.stroke();
      }
    }

    // Player pulsing dot
    const px = Math.round(state.player.col * sx);
    const py = Math.round(state.player.row * sy);
    mctx.fillStyle = "#ffffff";
    mctx.beginPath();
    mctx.arc(px, py, 3.2, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = "#ef4444";
    mctx.lineWidth = 1.5;
    mctx.stroke();
  }

  function drawMapEntities() {
    const pulse = (Math.sin(state.tick * 0.08) + 1) * 0.5;
    const gcpCloudImg = getImg("./assets/gcp-icons/gcp-cloud.svg");

    // CloudStops -> Google Cloud Beacons
    for (const stop of getActiveCloudStops()) {
      const cx = stop.col * TILE_SIZE + TILE_SIZE / 2;
      const cy = stop.row * TILE_SIZE + TILE_SIZE / 2;
      const ready = Date.now() >= (state.stopCooldowns[stop.id] || 0);
      const r = 19 + pulse * 4;

      if (ready) {
        const ringColors = ["#4285F4", "#EA4335", "#FBBC05", "#34A853"];
        for (let i = 0; i < 4; i++) {
          ctx.strokeStyle = ringColors[i];
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(cx, cy, r, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = ready ? "rgba(15, 23, 42, 0.78)" : "rgba(100, 116, 139, 0.25)";
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();

      if (gcpCloudImg) {
        ctx.drawImage(gcpCloudImg, cx - 12, cy - 12, 24, 24);
      } else {
        ctx.fillStyle = ready ? "#4285f4" : "#64748b";
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Interactive Holographic Google Cloud Service Landmarks / Pylons
    const activeSc = getScene();
    const reduced = prefersReducedMotion();
    for (const lm of (activeSc.gcpLandmarks || [])) {
      const lx = lm.col * TILE_SIZE + TILE_SIZE / 2;
      const ly = lm.row * TILE_SIZE + TILE_SIZE / 2;
      const card = getLandmarkGcpCard(lm, activeSc.id);
      const svcKey = card ? card.svc : lm.svc;
      const svcInfo = getServiceInfo(svcKey);
      const lmImg = getImg(`./assets/gcp-icons/${svcKey || "gcp-cloud"}.svg`);
      const holoBob = reduced ? 0 : Math.sin(state.tick * 0.1 + lm.col) * 2.4;

      ctx.save();
      // Holographic cyan pulsing outer ring
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.35 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx, ly + 4, 16 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath();
      ctx.arc(lx, ly + holoBob, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = svcInfo.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      if (lmImg) {
        ctx.drawImage(lmImg, lx - 10, ly - 10 + holoBob, 20, 20);
      }

      if (lm.tour3dUrl && isSafeHttpUrl(lm.tour3dUrl)) {
        const badgeText = "🔭 3D TOUR";
        ctx.font = "bold 8.5px Inter, sans-serif";
        const bw = ctx.measureText(badgeText).width + 10;
        ctx.fillStyle = "rgba(2, 132, 199, 0.96)";
        ctx.beginPath();
        ctx.roundRect(lx - bw / 2, ly - 27, bw, 13, 6);
        ctx.fill();
        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(badgeText, lx, ly - 17.5);
      }

      const lbl = lm.label.toUpperCase();
      ctx.font = "bold 8.5px Inter, sans-serif";
      const tw = ctx.measureText(lbl).width + 10;
      ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
      ctx.beginPath();
      ctx.roundRect(lx - tw / 2, ly + 13, tw, 13, 4);
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.textAlign = "center";
      ctx.fillText(lbl, lx, ly + 22);
      ctx.restore();
    }

    // Collectible Campus Supply Capsules (itemPickups) with floating GCP Concept service badge!
    const capsuleImg = getImg("./assets/campus-sprites/item_capsule.png");
    for (const item of getActiveItemPickups()) {
      const ix = item.col * TILE_SIZE + TILE_SIZE / 2;
      const iy = item.row * TILE_SIZE + TILE_SIZE / 2;
      const bob = reduced ? 0 : Math.sin(state.tick * 0.12 + item.col * 0.7 + item.row) * 3.2;
      const concept = getPickupGcpConcept(item, activeSc.id);
      const conceptImg = concept && concept.svc ? getImg(`./assets/gcp-icons/${concept.svc}.svg`) : null;

      ctx.save();
      // Soft ground shadow
      ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
      ctx.beginPath();
      ctx.ellipse(ix, iy + 13, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing cyan & gold aura ring
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.45 + pulse * 0.4).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ix, iy + 4, 14 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.55 + pulse * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ix, iy + 4, 10 + pulse * 2, 0, Math.PI * 2);
      ctx.stroke();

      if (capsuleImg) {
        const scRatio = Math.min(34 / capsuleImg.naturalWidth, 34 / capsuleImg.naturalHeight);
        const dw = Math.max(18, Math.round(capsuleImg.naturalWidth * scRatio));
        const dh = Math.max(18, Math.round(capsuleImg.naturalHeight * scRatio));
        ctx.drawImage(capsuleImg, Math.round(ix - dw / 2), Math.round(iy - dh / 2 - 2 + bob), dw, dh);
      } else {
        ctx.fillStyle = "#0ea5e9";
        ctx.beginPath();
        ctx.arc(ix, iy - 1 + bob, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(ix, iy - 1 + bob, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (conceptImg) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.beginPath();
        ctx.arc(ix, iy - 22 + bob, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.drawImage(conceptImg, ix - 7, iy - 29 + bob, 14, 14);
      }
      ctx.restore();
    }

    // Hidden Campus Lore Easter Eggs (sparkling golden star/scroll markers)
    for (const egg of getActiveLoreEggs(activeSc)) {
      const ex = egg.col * TILE_SIZE + TILE_SIZE / 2;
      const ey = egg.row * TILE_SIZE + TILE_SIZE / 2;
      const bob = reduced ? 0 : Math.sin(state.tick * 0.1 + egg.col + egg.row) * 2.6;

      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
      ctx.beginPath();
      ctx.ellipse(ex, ey + 13, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.5 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey + 3, 13 + pulse * 3.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(30, 27, 75, 0.9)";
      ctx.beginPath();
      ctx.arc(ex, ey + bob, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("★", ex, ey + 4.2 + bob);

      ctx.font = "bold 8px Inter, sans-serif";
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.beginPath();
      ctx.roundRect(ex - 16, ey + 13, 32, 11, 4);
      ctx.fill();
      ctx.fillStyle = "#fde68a";
      ctx.fillText("LORE", ex, ey + 21);
      ctx.restore();
    }

    // Visible Wild CloudMon & Raid Bosses (real downloaded monster sprites, walking around home area)
    for (const ent of state.mapEntities) {
      const cx = ent.x + TILE_SIZE / 2;
      const cy = ent.y + TILE_SIZE / 2;

      // Pulsing radar ring
      ctx.strokeStyle = ent.isBoss
        ? `rgba(245, 158, 11, ${0.45 + pulse * 0.5})`
        : `rgba(56, 189, 248, ${0.3 + pulse * 0.45})`;
      ctx.lineWidth = ent.isBoss ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy + 5, 18 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();

      // Soft ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const walkBob = ent.moving ? (ent.stepFrame % 2 === 1 ? -3 : 0) : 0;
      const bob = Math.sin(state.tick * 0.1 + ent.homeCol) * 2.5 + walkBob;
      const spriteId = getSpriteIdForMon(ent.mon);
      const monImg = getImg(`./assets/monsters/${spriteId}.png`);

      if (monImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(monImg, cx - 26, cy - 28 + bob, 52, 52);
        ctx.restore();
      }

      // Level / BOSS pill + floating GCP Service Icon badge
      const lv = ent.level || getMonLevel(ent.mon);
      const tag = ent.isBoss ? `👑 Lv.${lv}` : `Lv.${lv}`;
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(15,23,42,0.88)";
      ctx.fillRect(cx - 26, cy - 35, 52, 13);
      ctx.fillStyle = ent.mon.caught ? "#4ade80" : ent.isBoss ? "#fbbf24" : "#f8fafc";
      ctx.fillText(tag, cx, cy - 25);

      const primarySvc = getMonPrimaryService(ent.mon);
      const svcInfo = getServiceInfo(primarySvc);
      const svcImg = getImg(getServiceIconPath(primarySvc));
      const bx = cx + 31;
      const by = cy - 28;
      ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = svcInfo.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      if (svcImg) {
        ctx.drawImage(svcImg, bx - 8, by - 8, 16, 16);
      }
    }
  }

  function drawClassmate(col, row, dir, moving, avatar, name, inLab) {
    const overlap = Math.abs(col - state.player.col) < 0.5 && Math.abs(row - state.player.row) < 0.5;
    const x = col * TILE_SIZE + (overlap ? 14 : 0), y = row * TILE_SIZE - (overlap ? 9 : 0);
    drawCharacter(x, y, trainerMapSprite(avatar), dir, moving && !inLab ? Math.floor(state.tick / 8) % 4 : 0, name || "CLASSMATE");
    if (inLab) {
      const cx = x + TILE_SIZE / 2;
      ctx.font = "bold 11px Inter, sans-serif";
      ctx.textAlign = "center";
      const width = Math.ceil(ctx.measureText("In a lab").width) + 10;
      ctx.fillStyle = "#164e63";
      ctx.fillRect(cx - width / 2, y - 31, width, 14);
      ctx.fillStyle = "#fff";
      ctx.fillText("In a lab", cx, y - 20);
    }
  }

  function drawCharacter(x, y, spritePath, dir, stepFrame, label, isPlayer = false) {
    const cx = x + TILE_SIZE / 2;

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.ellipse(cx, y + TILE_SIZE - 5, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const charImg = spritePath instanceof HTMLCanvasElement ? spritePath : getImg(spritePath || "./assets/overworld/characters/player.png");
    if (charImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const fw = charImg.width / 4;
      const fh = charImg.height / 4;
      const rowMap = { down: 0, left: 1, right: 2, up: 3 };
      const row = rowMap[dir] ?? 0;
      const col = stepFrame % 4;
      ctx.drawImage(charImg, col * fw, row * fh, fw, fh, cx - 22, y - 8, 44, 52);
      ctx.restore();
    }

    if (label) {
      ctx.font = "bold 10px Inter, sans-serif";
      ctx.textAlign = "center";
      const pw = Math.max(46, Math.ceil(ctx.measureText(label).width) + 12);
      ctx.fillStyle = "rgba(15,23,42,0.88)";
      ctx.fillRect(cx - pw / 2, y - 16, pw, 13);
      ctx.fillStyle = isPlayer ? "#38bdf8" : "#fde047";
      ctx.fillText(label, cx, y - 6);
    }
  }

  function keyToDir(e) {
    const k = (e.key || "").toLowerCase();
    if (e.code === "ArrowUp" || e.code === "KeyW" || k === "arrowup" || k === "w") return "up";
    if (e.code === "ArrowDown" || e.code === "KeyS" || k === "arrowdown" || k === "s") return "down";
    if (e.code === "ArrowLeft" || e.code === "KeyA" || k === "arrowleft" || k === "a") return "left";
    if (e.code === "ArrowRight" || e.code === "KeyD" || k === "arrowright" || k === "d") return "right";
    return null;
  }

  // Event Wiring
  function bindEvents() {
    for (const id of ["modal-signin", "modal-connect"]) {
      document.getElementById(id).addEventListener("keydown", (event) => {
        if (event.key !== "Tab") return;
        const controls = [...event.currentTarget.querySelectorAll("button:enabled, input:enabled, a[href], summary, [tabindex='0']")]
          .filter(el => el.checkVisibility());
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey ? event.target === first : event.target === last) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      });
    }
    const quietControls = document.querySelectorAll(".hunt-quiet");
    const syncQuiet = () => {
      document.querySelectorAll(".hunt-quiet").forEach((input) => {
        input.checked = state.ignoreInterruptions;
      });
      campusChat?.setQuiet(state.ignoreInterruptions);
      if (autoHunt) autoHunt.steps = [];
    };
    syncQuiet();
    for (const input of quietControls) input.addEventListener("change", () => {
      state.ignoreInterruptions = input.checked;
      try { localStorage.setItem("gcp_rpg_ignore_interruptions", String(input.checked)); } catch { /* device storage unavailable */ }
      if (input.checked && state.chattingNpc) closeNpcChat();
      syncQuiet();
    });
    const conceptHuntCb = document.getElementById("btn-concepts-hunt");
    if (conceptHuntCb) {
      conceptHuntCb.checked = conceptHuntEnabled;
      conceptHuntCb.addEventListener("change", () => {
        conceptHuntEnabled = conceptHuntCb.checked;
        if (!conceptHuntEnabled && (autoHunt?.kind === "concept" || autoHunt?.kind === "lore_egg")) {
          clearClickMove();
        }
        renderDexConceptsPanel();
      });
    }
    const hunts = document.querySelectorAll(".hunt-toggle input");
    for (const checkbox of hunts) checkbox.addEventListener("change", () => {
      huntEnabled = checkbox.checked;
      for (const input of hunts) input.checked = huntEnabled;
      if (!huntEnabled) clearClickMove();
      updateHuntUi();
      renderDexGrid();
    });
    document.getElementById("campus-gate-action").addEventListener("click", () => {
      if (!trainerPicker.hasSaved()) trainerPicker.open();
      else if (campusRoom?.replaced) { soloMode = false; campusRoom.join(); paintCampusEntrance(); }
      else { soloMode = true; syncCampusRoomHud(); }
    });
    document.getElementById("btn-campus-mode")?.addEventListener("click", () => {
      soloMode = !soloMode;
      if (!soloMode && campusRoom?.replaced) campusRoom.join();
      syncCampusRoomHud();
    });
    document.getElementById("campus-chat-dialog").addEventListener("focusin", () => {
      clearMovementKeys();
      clearClickMove();
    });
    canvas.addEventListener("click", (e) => {
      const chatInp = document.getElementById("input-npc-chat");
      if (chatInp && document.activeElement === chatInp) chatInp.blur();
      canvas.focus({ preventScroll: true });
      if (mapBlocked || state.encounterLocked || isAnyModalOpen()) return;
      const tile = canvasEventToTile(e);
      if (!tile) return;
      if (autoHunt) clearClickMove();

      const { col, row } = tile;
      const p = state.player;

      // Follow the highlighted route, not a shortcut through a gate or a nearby encounter.
      if (state.buddyTrail) {
        const index = state.buddyTrail.findIndex((step) => step.col === col && step.row === row);
        if (index >= 0 && index < state.scout.range) {
          const first = state.buddyTrail[0];
          if (p.moving && (p.targetCol !== first.col || p.targetRow !== first.row)) return;
          state.clickPath = state.buddyTrail.slice(p.moving ? 1 : 0, index + 1).map((step) => step.dir);
          state.clickTarget = { col, row };
          state.clickInteract = { type: "trail" };
          return;
        }
      }

      // 1. Wild CloudMon / Boss within 1 tile of clicked tile
      let clickedMon = null;
      let bestDist = Infinity;
      for (const ent of state.mapEntities) {
        const d = Math.max(Math.abs(ent.col - col), Math.abs(ent.row - row));
        if (d <= 1 && d < bestDist) {
          bestDist = d;
          clickedMon = ent;
        }
      }
      if (clickedMon) {
        if (huntEnabled && !clickedMon.mon.caught) return startAutoHunt(clickedMon.mon, true);
        const playerDist = Math.abs(p.col - clickedMon.col) + Math.abs(p.row - clickedMon.row);
        if (playerDist <= 1) {
          clearClickMove();
          startEncounter(clickedMon.mon, {
            encounterToken: clickedMon.encounterToken || clickedMon.mon.encounter_token || null,
            encounterSource: "overworld_sprite",
          });
          return;
        }
        const path =
          (isPlayerWalkable(clickedMon.col, clickedMon.row) && findPath(p.col, p.row, clickedMon.col, clickedMon.row)) ||
          findPathToAdjacent(clickedMon.col, clickedMon.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedMon.col, row: clickedMon.row };
          state.clickInteract = { type: "mon", ref: clickedMon };
        }
        return;
      }

      // 2. NPC hit test using generous live pixel radius (handles roaming NPCs reliably!)
      let clickedNpc = null;
      let bestNpcDist = Infinity;
      for (const n of getActiveNpcs()) {
        const pxDist = Math.hypot(tile.worldX - (n.x + TILE_SIZE / 2), tile.worldY - (n.y + TILE_SIZE / 2));
        if (((!state.ignoreInterruptions && pxDist <= TILE_SIZE * 0.85) || (n.col === col && n.row === row)) && pxDist < bestNpcDist) {
          bestNpcDist = pxDist;
          clickedNpc = n;
        }
      }
      if (clickedNpc) {
        if (Math.abs(p.col - clickedNpc.col) + Math.abs(p.row - clickedNpc.row) <= 1) {
          clearClickMove();
          openNpcChat(clickedNpc);
          return;
        }
        const path = findPathToAdjacent(clickedNpc.col, clickedNpc.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedNpc.col, row: clickedNpc.row };
          state.clickInteract = { type: "npc", ref: clickedNpc };
        }
        return;
      }

      // 2b. Interactive GCP Scenario Quiz Kiosk prop on clicked tile
      const clickedQuizProp = (getScene().props || []).find(
        (pr) => pr && QUIZ_PROP_NAMES.has(pr.name) && pr.col === col && pr.row === row
      );
      if (clickedQuizProp) {
        if (Math.abs(p.col - clickedQuizProp.col) + Math.abs(p.row - clickedQuizProp.row) <= 2) {
          clearClickMove();
          openGcpQuizModal(clickedQuizProp);
          return;
        }
        const path = findPathToAdjacent(clickedQuizProp.col, clickedQuizProp.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedQuizProp.col, row: clickedQuizProp.row };
          state.clickInteract = { type: "quiz", ref: clickedQuizProp };
        }
        return;
      }

      // 3. CloudStop on clicked tile
      const clickedStop = getActiveCloudStops().find((s) => s.col === col && s.row === row);
      if (clickedStop) {
        if (Math.abs(p.col - clickedStop.col) + Math.abs(p.row - clickedStop.row) <= 1) {
          clearClickMove();
          spinCloudStop(clickedStop);
          return;
        }
        const path = findPathToAdjacent(clickedStop.col, clickedStop.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedStop.col, row: clickedStop.row };
          state.clickInteract = { type: "stop", ref: clickedStop };
        }
        return;
      }

      // 3a0. Hidden Campus Lore Easter Egg on clicked tile
      const clickedLoreEgg = getActiveLoreEggs().find((egg) => egg.col === col && egg.row === row);
      if (clickedLoreEgg) {
        if (Math.abs(p.col - clickedLoreEgg.col) + Math.abs(p.row - clickedLoreEgg.row) <= 1) {
          clearClickMove();
          collectLoreEgg(clickedLoreEgg);
          return;
        }
        const path =
          findPath(p.col, p.row, clickedLoreEgg.col, clickedLoreEgg.row) ||
          findPathToAdjacent(clickedLoreEgg.col, clickedLoreEgg.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedLoreEgg.col, row: clickedLoreEgg.row };
          state.clickInteract = { type: "lore_egg", ref: clickedLoreEgg };
        }
        return;
      }

      // 3a. Collectible Campus Item Pickup on clicked tile
      const clickedPickup = getActiveItemPickups().find((it) => it.col === col && it.row === row);
      if (clickedPickup) {
        if (Math.abs(p.col - clickedPickup.col) + Math.abs(p.row - clickedPickup.row) <= 1) {
          clearClickMove();
          collectItemPickup(clickedPickup);
          return;
        }
        const path =
          findPath(p.col, p.row, clickedPickup.col, clickedPickup.row) ||
          findPathToAdjacent(clickedPickup.col, clickedPickup.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedPickup.col, row: clickedPickup.row };
          state.clickInteract = { type: "pickup", ref: clickedPickup };
        }
        return;
      }

      // 3b. GCP Landmark on clicked tile
      const clickedLandmark = (getScene().gcpLandmarks || []).find((lm) => lm.col === col && lm.row === row);
      if (clickedLandmark) {
        if (Math.abs(p.col - clickedLandmark.col) + Math.abs(p.row - clickedLandmark.row) <= 1) {
          clearClickMove();
          inspectLandmark(clickedLandmark, { openTour: Boolean(clickedLandmark.tour3dUrl && isSafeHttpUrl(clickedLandmark.tour3dUrl)) });
          return;
        }
        const path = findPathToAdjacent(clickedLandmark.col, clickedLandmark.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedLandmark.col, row: clickedLandmark.row };
          state.clickInteract = { type: "landmark", ref: clickedLandmark };
        }
        return;
      }

      // 3b2. Walk-up Cloud Arcade Mini-Game Station on clicked tile
      const clickedStation = (getScene().minigameStations || []).find(
        (st) => Math.abs(st.col - col) <= 0 && Math.abs(st.row - row) <= 0
      );
      if (clickedStation) {
        if (Math.abs(p.col - clickedStation.col) + Math.abs(p.row - clickedStation.row) <= 1) {
          clearClickMove();
          miniGames.openMiniGame(clickedStation.minigameId, clickedStation);
          return;
        }
        const path =
          findPathToAdjacent(clickedStation.col, clickedStation.row) ||
          findPath(p.col, p.row, clickedStation.col, clickedStation.row);
        if (path && path.length > 0) {
          state.clickPath = path;
          state.clickTarget = { col: clickedStation.col, row: clickedStation.row };
          state.clickInteract = { type: "minigame", ref: clickedStation };
        }
        return;
      }

      // 3c. Clicking a special Easter-egg sports/BBQ/LW332/B002 room OR a room header with 3D Real Lab Tour
      const clickedRoom = getRoomAt(col, row, getScene());
      if (clickedRoom && clickedRoom.tour3dUrl && isSafeHttpUrl(clickedRoom.tour3dUrl) && row === clickedRoom.row) {
        clearClickMove();
        inspectRoomTour(clickedRoom, { openTour: true });
        return;
      }
      if (clickedRoom) {
        const cUp = String(clickedRoom.code || "").toUpperCase();
        const curSc = getScene();
        if (curSc.id === "route1" && cUp === "C112") triggerFacilityFunEgg("basketball", curSc, clickedRoom);
        else if (curSc.id === "sanctuary" && cUp === "LW998") triggerFacilityFunEgg("tennis", curSc, clickedRoom);
        else if (curSc.id === "sanctuary" && cUp === "BBQ") triggerFacilityFunEgg("bbq", curSc, clickedRoom);
        else if (curSc.id === "harbor" && cUp === "LW332") triggerFacilityFunEgg("lw332", curSc, clickedRoom);
      }

      // 4. Walkable tile or Gate
      const path = findPath(p.col, p.row, col, row);
      if (path && path.length > 0) {
        state.clickPath = path;
        state.clickTarget = { col, row };
        state.clickInteract = null;
      } else {
        clearClickMove();
      }
    });

    const unlockAudioOnGesture = () => {
      ensureAudioReady().then((ctxA) => {
        if (
          ctxA &&
          ctxA.state === "running" &&
          state.soundMode === "all" &&
          soundEngine.isWindowFocused() &&
          !soundEngine.isBgmRunning()
        ) {
          syncBgm();
        }
      });
    };
    window.addEventListener("pointerdown", unlockAudioOnGesture, { capture: true, passive: true });
    window.addEventListener("keydown", unlockAudioOnGesture, { capture: true, passive: true });

    const syncAudioFocus = () => {
      if (!soundEngine.isWindowFocused()) {
        clearMovementKeys();
        soundEngine.suspendForFocusLoss();
      } else {
        soundEngine.resumeOnFocus();
        syncBgm();
      }
    };
    const focusGameCanvas = () => {
      if (mapBlocked || isAnyModalOpen()) return;
      const ae = document.activeElement;
      if (ae && ae !== canvas && ae !== document.body && typeof ae.blur === "function") {
        ae.blur();
      }
      if (canvas && typeof canvas.focus === "function") {
        canvas.focus({ preventScroll: true });
      }
    };

    window.addEventListener("blur", syncAudioFocus);
    window.addEventListener("focus", syncAudioFocus);
    document.addEventListener("visibilitychange", syncAudioFocus);
    window.addEventListener("contextmenu", clearMovementKeys);
    window.addEventListener("compositionstart", () => {
      const ae = document.activeElement;
      const tag = ae ? ae.tagName : "";
      if (isAnyModalOpen() || tag === "INPUT" || tag === "TEXTAREA" || (ae && ae.isContentEditable)) {
        clearMovementKeys();
      }
    });
    window.addEventListener("pointerdown", clearMovementKeys);

    const KONAMI_SEQ = [
      "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
      "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight",
      "KeyB", "KeyA",
    ];
    let konamiIdx = 0;

    window.addEventListener("keydown", (e) => {
      if (trainerPicker.isOpen() || e.target.closest?.("#campus-chat-dialog")) return;
      if (e.code === "Escape") {
        if (!document.getElementById("modal-champion").classList.contains("hidden")) {
          closeModal("modal-champion");
          return;
        }
        campusChat?.minimize();
        clearMovementKeys();
        clearClickMove();
        closeNpcChat();
        closeModal("modal-connect");
        closeModal("modal-buddy");
        closeModal("modal-battle");
        closeModal("modal-dex");
        closeModal("modal-lift");
        closeModal("modal-tour3d");
        closeModal("modal-gcp-quiz");
        closeModal("modal-concept-speak");
        miniGames.closeArcade();
        focusGameCanvas();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        if (!state.shiftHeld) {
          state.shiftHeld = true;
          updateRunToggleUi();
        }
        return;
      }

      const activeEl = document.activeElement;
      const activeTag = activeEl ? activeEl.tagName : "";
      if ((activeTag === "INPUT" && !activeEl.matches(".hunt-quiet")) || activeTag === "TEXTAREA" || (activeEl && activeEl.isContentEditable)) {
        return;
      }

      if (!document.getElementById("modal-battle").classList.contains("hidden")) {
        return;
      }

      if (mapBlocked || isAnyModalOpen()) return;

      // Classic Konami Code secret Easter egg listener (non-blocking, outside inputs/modals)
      if (!e.repeat && e.code) {
        if (e.code === KONAMI_SEQ[konamiIdx]) {
          konamiIdx += 1;
          if (konamiIdx === KONAMI_SEQ.length) {
            konamiIdx = 0;
            triggerKonamiEasterEgg();
          }
        } else {
          konamiIdx = e.code === KONAMI_SEQ[0] ? 1 : 0;
        }
      }

      // Running Shoes Auto-Run toggle (physical KeyR, IME-safe, ignore inside inputs/selects/modals)
      if (e.code === "KeyR" && activeTag !== "SELECT") {
        if (!e.repeat) {
          e.preventDefault();
          if (activeTag === "BUTTON") focusGameCanvas();
          toggleAutoRun(true);
        }
        return;
      }

      // Check physical movement keys (e.code KeyW/A/S/D & Arrow keys) BEFORE e.isComposing so Chinese IME never blocks WASD walking!
      const dir = keyToDir(e);
      if (dir) {
        if (activeTag === "SELECT" || activeTag === "BUTTON") {
          focusGameCanvas();
        }
        e.preventDefault();
        clearClickMove();
        const isRepeat = Boolean(e.repeat);
        pressMovementKey(dir, isRepeat);
        if (!isRepeat) tryStep(dir);
        return;
      }

      if (e.isComposing || activeTag === "SELECT") {
        return;
      }

      if (e.code === "KeyF" && state.fieldBuddy) {
        e.preventDefault();
        if (!e.repeat) toggleBuddyTrail();
        return;
      }
      if (activeEl?.closest("#buddy-scout, #campus-room-hud, #hud-trainer-pill, .hunt-controls") && (e.code === "Space" || e.code === "Enter")) return;

      if (e.code === "Space" || e.code === "Enter" || e.code === "KeyE" || e.key === " ") {
        e.preventDefault();
        if (autoHunt) clearClickMove();
        handleInteract();
      } else if (e.code === "KeyM" || (e.key || "").toLowerCase() === "m") {
        renderDexGrid();
        playSfx("dex");
        openModal("modal-dex");
      }
    }, { capture: true });

    window.addEventListener("keyup", (e) => {
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        if (state.shiftHeld) {
          state.shiftHeld = false;
          updateRunToggleUi();
        }
        return;
      }
      const dir = keyToDir(e);
      if (dir) {
        releaseMovementKey(dir);
        return;
      }
      if (e.key === "Process" || e.key === "Unidentified") {
        clearMovementKeys();
      }
    }, { capture: true });

    document.getElementById("btn-field-buddy").addEventListener("click", () => openBuddyPicker());
    document.getElementById("btn-scout").addEventListener("click", () => {
      toggleBuddyTrail();
      focusGameCanvas();
    });
    const btnRunToggle = document.getElementById("btn-run-toggle");
    if (btnRunToggle) {
      btnRunToggle.addEventListener("click", () => {
        toggleAutoRun(true);
        focusGameCanvas();
      });
    }
    updateRunToggleUi();

    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });

    const btnDialogueTour3d = document.getElementById("btn-dialogue-tour3d");
    if (btnDialogueTour3d) {
      btnDialogueTour3d.addEventListener("click", () => {
        if (activeDialogueTour3d) {
          openTour3dModal(activeDialogueTour3d);
        }
      });
    }
    const btnTourEn = document.getElementById("btn-tour3d-lang-en");
    const btnTourTc = document.getElementById("btn-tour3d-lang-tc");
    if (btnTourEn && btnTourTc) {
      btnTourEn.addEventListener("click", () => {
        if (!activeModalTour3d) return;
        btnTourEn.classList.add("active");
        btnTourTc.classList.remove("active");
        applyTour3dUrlToModal(activeModalTour3d.url, activeModalTour3d);
      });
      btnTourTc.addEventListener("click", () => {
        if (!activeModalTour3d || !activeModalTour3d.urlTc) return;
        btnTourTc.classList.add("active");
        btnTourEn.classList.remove("active");
        applyTour3dUrlToModal(activeModalTour3d.urlTc, activeModalTour3d);
      });
    }

    document.querySelectorAll(".zone-chip[data-zone]").forEach((chip) => {
      chip.addEventListener("click", () => {
        teleportToZone(chip.dataset.zone, chip.dataset.scene || null);
        focusGameCanvas();
      });
    });

    const btnOpenLift = document.getElementById("btn-open-lift");
    if (btnOpenLift) {
      btnOpenLift.addEventListener("click", () => openLiftModal(null));
    }
    const btnCloseLift = document.getElementById("btn-close-lift");
    if (btnCloseLift) {
      btnCloseLift.addEventListener("click", () => closeModal("modal-lift"));
    }

    const btnBuddySkip = document.getElementById("btn-buddy-skip");
    if (btnBuddySkip) {
      btnBuddySkip.addEventListener("click", () => {
        playSfx("click");
        const monName = state.activeMon ? getMonDisplayName(state.activeMon) : "CloudMon";
        closeModal("modal-buddy");
        showDialogue("ESCAPED", `Skipped ${monName} — keep exploring the campus!`);
      });
    }

    btnConnectGcp.addEventListener("click", () => {
      updateConnectUi();
      openModal("modal-connect");
    });

    document.getElementById("btn-quest-action").addEventListener("click", () => {
      if (!state.account) {
        updateConnectUi();
        openModal("modal-connect");
      } else if (isActiveMissionPending()) {
        openModal("modal-battle");
        if (state.activeSession && state.activeSession.session_id) {
          startSessionStatusPolling(state.activeSession.session_id);
        }
      }
    });

    const btnOpenArcade = document.getElementById("btn-open-arcade");
    if (btnOpenArcade) {
      btnOpenArcade.addEventListener("click", () => {
        playSfx("click");
        miniGames.openArcadeHub();
      });
    }
    const btnArcadeBack = document.getElementById("btn-arcade-back");
    if (btnArcadeBack) {
      btnArcadeBack.addEventListener("click", () => {
        playSfx("click");
        miniGames.openArcadeHub();
      });
    }
    const btnCloseArcade = document.getElementById("btn-close-arcade");
    if (btnCloseArcade) {
      btnCloseArcade.addEventListener("click", () => {
        playSfx("click");
        miniGames.closeArcade();
      });
    }

    document.getElementById("btn-open-dex").addEventListener("click", () => {
      refreshDexAndMarks();
      playSfx("dex");
      openModal("modal-dex");
    });

    // Connect GCP Form
    document.getElementById("btn-connect-next").addEventListener("click", () => {
      closeModal("modal-connect");
      if (isActiveMissionPending()) document.getElementById("btn-quest-action").click();
      else { renderDexGrid(); openModal("modal-dex"); }
    });
    document.getElementById("form-connect-gcp").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (document.getElementById("btn-save-gcp").disabled) return;
      const form = e.currentTarget;
      const project_id = state.connectProject;
      if (!project_id) return;
      const binding = { project_id };
      if (state.account?.project_id === project_id && state.account.region) binding.region = state.account.region;
      const devUserField = document.getElementById("field-dev-user");
      if (devUserField) devUserField.classList.toggle("hidden", !isLocalAuthActive());
      if (isLocalAuthActive()) {
        const devUser = document.getElementById("input-dev-user").value.trim();
        const changed = state.devUser !== devUser;
        if (changed) authSession.change();
        state.devUser = devUser;
        if (changed) {
          resetTrainerProfile();
          void refreshAuthProfile();
        }
        if (devUser) sessionStorage.setItem("gcp_rpg_dev_user", devUser);
        else sessionStorage.removeItem("gcp_rpg_dev_user");
      }

      const banner = document.getElementById("gcp-status-banner");
      form.setAttribute("aria-busy", "true");
      renderConnectAction();
      if (banner) {
        banner.className = "status-banner status-warn";
        banner.textContent = `Testing live IAM access on ${project_id} with the Grader Service Account...`;
      }

      try {
        const res = await apiFetch("/api/gcpaccount", {
          method: "POST",
          body: JSON.stringify(binding),
        });
        state.account = res.account;
        state.connectProject = "";
        state.accountStatusLoaded = true;
        updateConnectUi();
        showConnectNext(true);
        document.getElementById("btn-connect-next").focus();
        await refreshDexAndMarks();
      } catch (err) {
        if (banner) {
          banner.className = "status-banner status-error";
          banner.textContent = `Verification failed: ${err.message}`;
        }
      } finally {
        form.removeAttribute("aria-busy");
        renderConnectAction();
      }
    });

    document.getElementById("btn-copy-tf").addEventListener("click", async () => {
      const text = document.getElementById("tf-snippet").textContent;
      const btn = document.getElementById("btn-copy-tf");
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied!";
      } catch {
        document.getElementById("tf-snippet").closest("details").open = true;
        document.getElementById("setup-message").textContent = "Clipboard unavailable. Select and copy the setup script below.";
      }
      setTimeout(() => {
        btn.textContent = "Copy setup script";
      }, 1500);
    });

    const soundBtn = document.getElementById("btn-sound-toggle");
    const renderSoundBtn = () => {
      if (!soundBtn) return;
      const uiLang = getUiLanguage();
      if (state.soundMode === "all") {
        soundBtn.textContent = tUi("hud.audio_all", uiLang);
        soundBtn.title = tUi("hud.audio_title_all", uiLang);
      } else if (state.soundMode === "sfx") {
        soundBtn.textContent = tUi("hud.audio_sfx", uiLang);
        soundBtn.title = tUi("hud.audio_title_sfx", uiLang);
      } else {
        soundBtn.textContent = tUi("hud.audio_mute", uiLang);
        soundBtn.title = tUi("hud.audio_title_mute", uiLang);
      }
    };

    // ── 3-Language Game UI Switcher (EN / 粵語 / 國語) ─────────────────────
    applyUiLanguage(document, getUiLanguage());
    const langSwitcher = document.getElementById("ui-lang-switcher");
    if (langSwitcher) {
      langSwitcher.querySelectorAll("[data-ui-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextLang = btn.dataset.uiLang || "en-US";
          playSfx("click");
          setUiLanguage(nextLang, { windowRef: window, documentRef: document });
        });
      });
    }
    window.addEventListener(UI_LANG_EVENT, () => {
      updateRunToggleUi();
      renderSoundBtn();
      renderCampusGate();
      const dexModal = document.getElementById("modal-dex");
      if (dexModal && !dexModal.classList.contains("hidden")) {
        renderDexConceptsPanel();
        renderDexOralPanel();
      }
    });
    if (soundBtn) {
      renderSoundBtn();
      soundBtn.addEventListener("click", () => {
        const order = ["all", "sfx", "mute"];
        const nextIdx = (order.indexOf(state.soundMode) + 1) % order.length;
        state.soundMode = order[nextIdx];
        localStorage.setItem("gcp_rpg_sound", state.soundMode);
        renderSoundBtn();
        if (state.soundMode === "all") {
          ensureAudioReady().then(() => {
            playSfx("spin");
            syncBgm();
          });
        } else if (state.soundMode === "sfx") {
          stopBgm();
          ensureAudioReady().then(() => playSfx("click"));
        } else {
          soundEngine.stopAll();
        }
      });
    }

    const handleGemmaPillClick = () => {
      const st = localAi.getStatus();
      const pct = Math.round(Math.max(0, Math.min(1, Number(st?.progress) || 0)) * 100);
      const why = String(st?.reason || "").trim();
      closeNpcChat();
      if (st.status === "ready") {
        showDialogue("GEMMA 4 ON-DEVICE", "✨ Gemma 4 E2B Ready! Walk up to or click any campus NPC to chat.", "./assets/gcp-icons/gemma.svg", null, "gemma4");
      } else if (st.status === "error" || st.status === "idle") {
        showDialogue("GEMMA 4 ON-DEVICE", `Starting Gemma 4 E2B on-device load${why ? ` (prev: ${why})` : ""}...`, "./assets/gcp-icons/gemma.svg");
        localAi.startBackgroundLoad().catch(() => {});
      } else if (st.status === "loading" || st.status === "checking") {
        showDialogue("GEMMA 4 ON-DEVICE", `⏳ Loading Gemma 4 E2B (${pct}%) — ${why || "warming up"}. Walk up to any NPC to chat — replies upgrade to live Gemma 4 automatically when ready.`, "./assets/gcp-icons/gemma.svg");
      } else {
        showDialogue("GEMMA 4 ON-DEVICE", `Gemma 4 E2B requires WebGPU (${why || "unavailable in this browser"}). Campus Dialogue is active for all 96 NPCs.`, "./assets/gcp-icons/gemma.svg");
      }
      focusGameCanvas();
    };
    const retryGemmaLoad = () => {
      const st = localAi.getStatus();
      if (st.status === "error" || st.status === "idle") {
        localAi.startBackgroundLoad().catch(() => {});
      }
    };
    const hudGemmaPillEl = document.getElementById("hud-gemma-pill");
    if (hudGemmaPillEl) hudGemmaPillEl.addEventListener("click", handleGemmaPillClick);
    const webAiStatusEl = document.getElementById("webai-status");
    if (webAiStatusEl) webAiStatusEl.addEventListener("click", retryGemmaLoad);

    const btnDexTabMon = document.getElementById("btn-dex-tab-mon");
    const btnDexTabConcepts = document.getElementById("btn-dex-tab-concepts");
    const btnDexTabOral = document.getElementById("btn-dex-tab-oral");
    if (btnDexTabMon) btnDexTabMon.addEventListener("click", () => setDexViewMode("mon"));
    if (btnDexTabConcepts) btnDexTabConcepts.addEventListener("click", () => setDexViewMode("concepts"));
    if (btnDexTabOral) btnDexTabOral.addEventListener("click", () => setDexViewMode("oral"));
    const btnRunOral = document.getElementById("btn-run-oral");
    if (btnRunOral) {
      btnRunOral.addEventListener("click", () => {
        const target = getOralKioskTargets(SCENES).find((t) => t.quizId === state.selectedOralQuizId);
        if (!target) return;
        playSfx("click");
        closeModal("modal-dex");
        startAutoOralKiosk(target);
      });
    }

    document.getElementById("btn-close-npc-chat").addEventListener("click", closeNpcChat);
    document.getElementById("form-npc-chat").addEventListener("submit", async (e) => {
      e.preventDefault();
      const inp = document.getElementById("input-npc-chat");
      await submitNpcChatMessage(inp ? inp.value : "");
    });

    // Battle Modal Controls
    document.querySelectorAll(".brief-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        if (state.activeTab !== tab.dataset.tab) playSfx("flip");
        state.activeTab = tab.dataset.tab;
        renderBriefTab();
      });
    });

    document.getElementById("btn-start-setup").addEventListener("click", handleStartSetup);
    document.getElementById("btn-throw-ball").addEventListener("click", handleThrowDeployToken);
    document.getElementById("btn-skip-mission").addEventListener("click", handleSkipMission);
    document.getElementById("btn-lab-marks").addEventListener("click", () => {
      closeModal("modal-battle");
      document.getElementById("btn-open-dex").click();
    });
    const btnSwitchBuddy = document.getElementById("btn-switch-buddy");
    if (btnSwitchBuddy) btnSwitchBuddy.addEventListener("click", openBuddyPicker);

    // Lightweight forensic behavior telemetry (sent only on Activate Deploy Token; zero extra Firestore writes)
    const briefContentEl = document.getElementById("brief-content");
    if (briefContentEl) {
      briefContentEl.addEventListener("copy", () => {
        if (!state.activeMon || !state.battleTelemetry) return;
        const sel = window.getSelection ? String(window.getSelection() || "") : "";
        state.battleTelemetry.briefCopyCount += 1;
        state.battleTelemetry.briefCopyChars += sel.length;
      });
    }
    const consoleLinksEl = document.getElementById("battle-console-links");
    if (consoleLinksEl) {
      consoleLinksEl.addEventListener("click", (e) => {
        if (!state.activeMon || !state.battleTelemetry) return;
        const link = e.target && e.target.closest ? e.target.closest("a.gcp-console-link") : null;
        if (link) state.battleTelemetry.consoleLinkClicks += 1;
      });
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && autoHunt) clearClickMove("Hunt stopped while you were away.");
      const modal = document.getElementById("modal-battle");
      const battleOpen = Boolean(modal && !modal.classList.contains("hidden") && state.activeMon);
      if (!state.battleTelemetry) return;
      if (document.hidden && battleOpen) {
        state.battleTelemetry.tabSwitches += 1;
        if (state.battleTelemetry.hiddenSinceMs == null) {
          state.battleTelemetry.hiddenSinceMs = Date.now();
        }
      } else if (!document.hidden) {
        flushBattleHiddenTime();
      }
    });

    // Sign Out & Sign In / Opt-In Sign-Up (Firebase Auth / Identity Platform)
    document.getElementById("btn-sign-out").addEventListener("click", signOutTrainer);

    const tabAuthSignin = document.getElementById("tab-auth-signin");
    const tabAuthSignup = document.getElementById("tab-auth-signup");
    if (tabAuthSignin) {
      tabAuthSignin.addEventListener("click", () => {
        state.authFormMode = "signin";
        updateSignInModeUi();
      });
    }
    if (tabAuthSignup) {
      tabAuthSignup.addEventListener("click", () => {
        if (state.authConfig && state.authConfig.allow_self_signup === true) {
          state.authFormMode = "signup";
          updateSignInModeUi();
        }
      });
    }

    document.getElementById("form-signin").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("input-signin-email").value.trim();
      const password = document.getElementById("input-signin-password").value;
      const confirmEl = document.getElementById("input-signin-confirm");
      const confirmPassword = confirmEl ? confirmEl.value : "";
      const isSignup = Boolean(
        state.authConfig &&
        state.authConfig.allow_self_signup === true &&
        state.authFormMode === "signup"
      );
      const banner = document.getElementById("signin-status-banner");
      const btn = document.getElementById("btn-signin-submit");
      btn.disabled = true;
      banner.className = "status-banner status-info";
      banner.textContent = isSignup ? "Creating account..." : "Signing in...";
      try {
        if (isSignup) {
          validateSignupPassword(password, confirmPassword);
          await signUpWithPassword(email, password);
        } else {
          await signInWithPassword(email, password);
        }
        document.getElementById("input-signin-password").value = "";
        if (confirmEl) confirmEl.value = "";
        closeModal("modal-signin");
        await bootstrapAuthenticatedSession({ showWelcome: true });
      } catch (err) {
        banner.className = "status-banner status-error";
        if (!isSignup && ["INVALID_LOGIN_CREDENTIALS", "EMAIL_NOT_FOUND", "INVALID_PASSWORD"].includes(err.message)) {
          banner.textContent = "That trainer email and password did not match. Try again or contact your instructor.";
        } else {
          banner.textContent = `${isSignup ? "Sign-up" : "Sign-in"} failed: ${err.message}`;
        }
      } finally {
        btn.disabled = false;
      }
    });

    // Dex Filters & Reset
    document.getElementById("dex-filter-realm").addEventListener("change", renderDexGrid);
    const svcFilterEl = document.getElementById("dex-filter-service");
    if (svcFilterEl) svcFilterEl.addEventListener("change", renderDexGrid);
    document.getElementById("dex-filter-status").addEventListener("change", renderDexGrid);
    const searchFilterEl = document.getElementById("dex-filter-search");
    if (searchFilterEl) searchFilterEl.addEventListener("input", renderDexGrid);
    document.getElementById("btn-reset-marks").addEventListener("click", async () => {
      const confirmVal = document.getElementById("input-reset-confirm").value.trim();
      if (confirmVal !== "RESET") {
        alert("Please type RESET in the confirmation box first.");
        return;
      }
      try {
        await apiFetch("/api/reset", {
          method: "POST",
          body: JSON.stringify({ game: state.gameId, confirm: "RESET" }),
        });
        document.getElementById("input-reset-confirm").value = "";
        await refreshDexAndMarks();
        showDialogue("SYSTEM", "Progress reset for this game.");
      } catch (err) {
        alert(`Reset failed: ${err.message}`);
      }
    });
  }

  const STORY_SLIDES = [
    {
      art: "🌪️☁️",
      heading: "Team Drift Scrambled Cloudlands!",
      text: "Disaster has struck! Team Drift injected configuration drift across all 6 Google Cloud regions — from Pub/Sub Forest to Mt. Monitoring Summit.",
    },
    {
      art: "🐾🔵",
      heading: "Pick a Partner and Hit the Trail!",
      text: "Choose a partner from the top-left card. Press F and follow the gold arrows to a hidden GCP flashcard. Bonus XP from exploring, quizzes and the Arcade lets your partner scout farther!",
    },
    {
      art: "🏅🚀",
      heading: "Solve Real GCP Missions & Earn 6 Badges!",
      text: "Meet a wild CloudMon, pick your partner and prepare the lab. Build or fix the resource in Google Cloud Console, then use your partner’s move to check your work. Pass to catch a new partner!",
    },
  ];

  function renderStorySlide() {
    const slide = STORY_SLIDES[state.storySlide] || STORY_SLIDES[0];
    document.getElementById("story-slide-label").textContent = `Prologue — Slide ${state.storySlide + 1} of ${STORY_SLIDES.length}`;
    const artEl = document.getElementById("story-art");
    artEl.innerHTML = "";
    const emojiDiv = document.createElement("div");
    emojiDiv.textContent = slide.art;
    artEl.appendChild(emojiDiv);
    const strip = document.createElement("div");
    strip.className = "story-gcp-strip";
    ["gcp-cloud", "run", "iam", "storage", "gke", "monitoring", "gemma"].forEach((ic) => {
      const img = document.createElement("img");
      img.src = `./assets/gcp-icons/${ic}.svg`;
      img.alt = ic;
      strip.appendChild(img);
    });
    artEl.appendChild(strip);
    document.getElementById("story-heading").textContent = slide.heading;
    document.getElementById("story-text").textContent = slide.text;
    document.getElementById("btn-story-next").textContent =
      state.storySlide >= STORY_SLIDES.length - 1 ? "Begin Adventure!" : "Next →";
  }

  function openStoryModal() {
    state.storySlide = 0;
    renderStorySlide();
    openModal("modal-story");
  }

  async function restoreActiveMissionIfAny() {
    try {
      const res = await apiFetch("/api/mission/active");
      if (res && res.cooldown_remaining_sec > 0) {
        setCooldownSeconds(res.cooldown_remaining_sec);
      }
      if (!res || !res.active || !res.session) return false;
      const sess = res.session;
      if (sess.game && sess.game !== state.gameId) await switchGame(sess.game);
      if (sess.game && sess.game !== state.gameId) return false;
      const mon =
        res.mon ||
        state.dex.find((m) => m.task_id === sess.task_id) ||
        state.sceneSpawns.find((m) => m.task_id === sess.task_id);
      if (!mon) return false;
      state.activeMon = mon;
      state.activeSession = sess;
      syncCombatFromSession(sess);
      updateQuestCard();
      await startEncounter(mon, {
        encounterSource: sess.encounter_source || "overworld_sprite",
        resumeSession: sess,
      });
      return true;
    } catch (err) {
      console.warn("Active mission restore skipped:", err);
      return false;
    }
  }

  function getActiveGameLabel() {
    const g = state.availableGames.find((x) => x.game === state.gameId);
    if (g && g.title) return g.title;
    const m = /^game(\d+)$/i.exec(state.gameId || "");
    return m ? `Game ${m[1].padStart(2, "0")}` : state.gameId;
  }

  function renderGameSelector() {
    const sel = document.getElementById("hud-game-select");
    if (!sel) return;
    if (state.availableGames.length > 0) {
      sel.innerHTML = state.availableGames
        .map(
          (g) =>
            `<option value="${escapeHtml(g.game)}">${escapeHtml(g.title)} (${g.task_count || 0})</option>`
        )
        .join("");
    }
    sel.value = state.gameId;
  }

  async function refreshAvailableGames() {
    try {
      const data = await apiFetch("/api/games");
      const list = Array.isArray(data && data.games) ? data.games : [];
      if (list.length > 0) {
        state.availableGames = list;
        const validIds = list.map((g) => g.game);
        if (!validIds.includes(state.gameId)) {
          selectGameWorld(validIds.includes(data.default_game) ? data.default_game : list[0].game);
        }
      }
      renderGameSelector();
    } catch (err) {
      console.warn("Games list fetch skipped:", err);
    }
  }

  function selectGameWorld(newGameId) {
    clearClickMove();
    campusRoom?.follow(false);
    if (state.buddyPickerForEncounter) closeModal("modal-buddy");
    if (!document.getElementById("modal-battle").classList.contains("hidden")) closeModal("modal-battle");
    clearTimeout(state.replacementTimer);
    state.replacementTimer = null;
    state.activeMon = state.activeEncounterToken = state.activeSession = state.activeBrief = null;
    state.gameId = newGameId;
    syncCampusRoomHud();
    localStorage.setItem("gcp_rpg_game", newGameId);
    state.dex = [];
    state.sceneSpawns = [];
    state.dexProgression = null;
    state.marksByTask = {};
    state.mapEntities = [];
    updateNearbyRadar();
    updateHud();
    renderDexGrid();
  }

  async function switchGame(newGameId) {
    if (!newGameId || newGameId === state.gameId) return;
    if (state.startingLab || isActiveMissionPending()) {
      showDialogue("ACTIVE LAB", "Finish or Give Up your active GCP lab before switching games!");
      renderGameSelector();
      return;
    }
    selectGameWorld(newGameId);
    renderGameSelector();
    await Promise.all([refreshDexAndMarks(), fetchSceneSpawns(state.currentScene)]);
    if (state.gameId !== newGameId) return;
    updateHud();
    renderDexGrid();
    showDialogue("GAME SWITCHED", `Loaded ${getActiveGameLabel()} (${state.dex.length} CloudMon).`);
  }

  async function refreshAuthProfile() {
    const before = nameVersion;
    try {
      const me = await apiFetch("/api/auth/me", { cache: "no-store" });
      if (before === nameVersion) applyTrainerName(me.trainer_name);
      if (knownTrainer(me.trainer_avatar)) {
        state.trainerAvatar = me.trainer_avatar;
        trainerPicker.setProfile(me.trainer_avatar);
      } else if (me.trainer_avatar === null && !trainerPicker.hasSaved()) {
        trainerPicker.setProfile(null);
      }
      const adminBtn = document.getElementById("btn-admin-console");
      if (adminBtn) {
        adminBtn.classList.toggle("hidden", !(me && me.is_admin === true));
      }
    } catch {
      const adminBtn = document.getElementById("btn-admin-console");
      if (adminBtn) adminBtn.classList.add("hidden");
    }
  }

  async function bootstrapAuthenticatedSession({ showWelcome = false } = {}) {
    await refreshAvailableGames();
    await Promise.all([
      refreshAuthProfile(),
      refreshAccountStatus(),
      refreshDexAndMarks(),
      fetchSceneSpawns(state.currentScene),
    ]);
    // Always trigger idempotent on-device Gemma 4 E2B warm-up on fresh sign-in, reload, or resumed session
    setTimeout(() => {
      localAi.startBackgroundLoad().catch(() => {});
    }, 800);
    if (showWelcome) {
      showDialogue("TRAINER AUTH", `Signed in as ${formatTrainerHandle(state.trainerEmail)}. Good luck!`);
    }
    // Resume an existing lab before handling a setup link in a new tab.
    if ((!state.accountStatusLoaded || state.account) && await restoreActiveMissionIfAny()) return;
    if (openProjectReturn()) return;
    if (state.accountStatusLoaded && !state.account) {
      renderConnectSnippets();
      openModal("modal-connect");
      return;
    }
    if (isExamModeActive()) {
      renderDexGrid();
      openModal("modal-dex");
    } else if (!showWelcome && !localStorage.getItem("gcp_rpg_story_seen")) {
      openStoryModal();
    }
  }

  function hideLoadingScreen() {
    const el = document.getElementById("app-loading-screen");
    if (!el) return;
    el.classList.add("is-fade-out");
    setTimeout(() => el.classList.add("hidden"), 380);
  }

  function setLoadingStatus(text) {
    const el = document.getElementById("loading-status-text");
    if (el) el.textContent = text;
  }

  // Boot
  async function init() {
    const bootScene = getScene();
    const bootPos = resolveWalkableTile(bootScene, bootScene?.spawn?.col, bootScene?.spawn?.row);
    placePlayer(bootPos);
    buildOverworldMap();
    bindEvents();
    window.addEventListener("hashchange", openProjectReturn);
    updateHud();
    updateWebAiBadge(localAi.getStatus());
    requestAnimationFrame(updateLoop);
    document.getElementById("btn-story").addEventListener("click", openStoryModal);
    document.getElementById("btn-story-skip").addEventListener("click", () => {
      localStorage.setItem("gcp_rpg_story_seen", "true");
      closeModal("modal-story");
    });
    document.getElementById("btn-story-next").addEventListener("click", () => {
      if (state.storySlide < STORY_SLIDES.length - 1) {
        state.storySlide += 1;
        playSfx("flip");
        renderStorySlide();
      } else {
        localStorage.setItem("gcp_rpg_story_seen", "true");
        closeModal("modal-story");
      }
    });
    const btnOpenChamp = document.getElementById("btn-open-champion");
    if (btnOpenChamp) btnOpenChamp.addEventListener("click", openChampionModal);
    const btnPrintChamp = document.getElementById("btn-print-champion");
    if (btnPrintChamp) btnPrintChamp.addEventListener("click", () => window.print());
    const btnCloseChamp = document.getElementById("btn-close-champion");
    if (btnCloseChamp) btnCloseChamp.addEventListener("click", () => closeModal("modal-champion"));
    const gameSelect = document.getElementById("hud-game-select");
    if (gameSelect) {
      gameSelect.addEventListener("change", (e) => {
        switchGame(String(e.target.value || "").trim());
        gameSelect.blur();
        if (canvas && typeof canvas.focus === "function") {
          canvas.focus({ preventScroll: true });
        }
      });
    }
    setLoadingStatus("Connecting to HKIIT Cloud Guardians...");
    // Kick off on-device Gemma 4 E2B background warm-up unconditionally (never skipped on fresh sign-in!)
    setTimeout(() => {
      localAi.startBackgroundLoad().catch(() => {});
    }, 900);
    await fetchAuthConfig();
    if (state.authConfigError) {
      const banner = document.getElementById("signin-status-banner");
      if (banner) {
        banner.className = "status-banner status-error";
        banner.textContent = "Unable to load authentication config. Please reload or contact your instructor.";
      }
      openModal("modal-signin");
      hideLoadingScreen();
      return;
    }
    if (!isLocalAuthActive() && !state.idToken) {
      if (projectFromReturnHash(location.hash)) {
        document.getElementById("signin-status-banner").textContent = "Sign in with the trainer account you used for setup to finish connecting your lab.";
      }
      openModal("modal-signin");
      hideLoadingScreen();
      return;
    }

    setLoadingStatus("Loading CloudDex & region map...");
    await bootstrapAuthenticatedSession({ showWelcome: false });
    hideLoadingScreen();
    setTimeout(() => {
      localAi.startBackgroundLoad().catch(() => {});
    }, 1500);
  }

  init();
})();
