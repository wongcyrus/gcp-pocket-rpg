// Original Cloud Guardian partner fighters with back sprites
// and cloud-themed signature moves mapped to CSS/SVG battle VFX.

export const BUDDY_FIGHTERS = [
  // Classic Starters & Favorites (Always unlocked)
  {
    id: 25,
    name: "Voltspark",
    type: "Electric",
    color: "#facc15",
    glow: "rgba(250, 204, 21, 0.85)",
    moveName: "Surge Bolt",
    basicMove: "Quick Ping",
    vfx: "bolt",
    unlockCaught: 0,
  },
  {
    id: 1,
    name: "Verdanode",
    type: "Grass",
    color: "#4ade80",
    glow: "rgba(74, 222, 128, 0.8)",
    moveName: "Root Lash",
    basicMove: "Node Bump",
    vfx: "slash",
    unlockCaught: 0,
  },
  {
    id: 4,
    name: "Pyrobit",
    type: "Fire",
    color: "#fb923c",
    glow: "rgba(251, 146, 60, 0.85)",
    moveName: "Thermal Flare",
    basicMove: "Spark Packet",
    vfx: "beam",
    unlockCaught: 0,
  },
  {
    id: 7,
    name: "Aquapacket",
    type: "Water",
    color: "#38bdf8",
    glow: "rgba(56, 189, 248, 0.85)",
    moveName: "Stream Surge",
    basicMove: "Data Splash",
    vfx: "wave",
    unlockCaught: 0,
  },
  {
    id: 133,
    name: "Adaptnode",
    type: "Normal",
    color: "#fde68a",
    glow: "rgba(253, 230, 138, 0.85)",
    moveName: "Star Burst",
    basicMove: "Sync Dash",
    vfx: "stars",
    unlockCaught: 0,
  },
  {
    id: 252,
    name: "Sproutlink",
    type: "Grass",
    color: "#22c55e",
    glow: "rgba(34, 197, 94, 0.85)",
    moveName: "Leaf Edge",
    basicMove: "Branch Tap",
    vfx: "slash",
    unlockCaught: 0,
  },
  {
    id: 255,
    name: "Emberping",
    type: "Fire",
    color: "#f97316",
    glow: "rgba(249, 115, 22, 0.85)",
    moveName: "Heatwave Beam",
    basicMove: "Spark Packet",
    vfx: "beam",
    unlockCaught: 0,
  },
  {
    id: 258,
    name: "Ripplecache",
    type: "Water",
    color: "#0ea5e9",
    glow: "rgba(14, 165, 233, 0.85)",
    moveName: "Cache Wave",
    basicMove: "Sync Dash",
    vfx: "wave",
    unlockCaught: 0,
  },

  // Evolved Starters (Unlock at 2 caught CloudMon)
  {
    id: 3,
    name: "Canopycore",
    type: "Grass",
    color: "#16a34a",
    glow: "rgba(22, 163, 74, 0.85)",
    moveName: "Solar Array",
    basicMove: "Root Slash",
    vfx: "slash",
    unlockCaught: 2,
  },
  {
    id: 6,
    name: "Ignisvault",
    type: "Fire",
    color: "#ef4444",
    glow: "rgba(239, 68, 68, 0.85)",
    moveName: "Core Overdrive",
    basicMove: "Wing Sweep",
    vfx: "beam",
    unlockCaught: 2,
  },
  {
    id: 9,
    name: "Hydrocluster",
    type: "Water",
    color: "#2563eb",
    glow: "rgba(37, 99, 235, 0.85)",
    moveName: "Torrent Cannon",
    basicMove: "Clamp",
    vfx: "wave",
    unlockCaught: 2,
  },

  // Elite Fighters (Unlock at 4 caught CloudMon)
  {
    id: 94,
    name: "Shadowproxy",
    type: "Ghost",
    color: "#a855f7",
    glow: "rgba(168, 85, 247, 0.85)",
    moveName: "Cipher Orb",
    basicMove: "Phase Strike",
    vfx: "orb",
    unlockCaught: 4,
  },
  {
    id: 282,
    name: "Auralattice",
    type: "Psychic",
    color: "#f472b6",
    glow: "rgba(244, 114, 182, 0.85)",
    moveName: "Neural Pulse",
    basicMove: "Mind Ping",
    vfx: "orb",
    unlockCaught: 4,
  },
  {
    id: 149,
    name: "Skykernel",
    type: "Dragon",
    color: "#fbbf24",
    glow: "rgba(251, 191, 36, 0.9)",
    moveName: "Hyper Ray",
    basicMove: "Aero Sweep",
    vfx: "beam",
    unlockCaught: 4,
  },

  // Legendaries (Unlock at 6 caught CloudMon)
  {
    id: 150,
    name: "Psymatrix",
    type: "Psychic",
    color: "#c084fc",
    glow: "rgba(192, 132, 252, 0.9)",
    moveName: "Quantum Pulse",
    basicMove: "Star Burst",
    vfx: "orb",
    unlockCaught: 6,
  },
  {
    id: 384,
    name: "Stratowyrm",
    type: "Dragon",
    color: "#34d399",
    glow: "rgba(52, 211, 153, 0.9)",
    moveName: "Orbital Beam",
    basicMove: "Gale Spiral",
    vfx: "beam",
    unlockCaught: 6,
  },
];

// Shared across partners. The first G/F orientation pickup unlocks the second rank.
const SCOUT_THRESHOLDS = [0, 20, 80, 200, 500];

export function getScoutProgress(bonusXp) {
  const xp = Number.isFinite(bonusXp) ? Math.max(0, bonusXp) : 0;
  const level = SCOUT_THRESHOLDS.filter((threshold) => xp >= threshold).length;
  const base = SCOUT_THRESHOLDS[level - 1];
  const next = SCOUT_THRESHOLDS[level] ?? null;
  return { xp, level, range: level + 2, next, fraction: next ? (xp - base) / (next - base) : 1 };
}

export function getBuddyById(id) {
  const num = Number(id || 25);
  return BUDDY_FIGHTERS.find((b) => b.id === num) || BUDDY_FIGHTERS[0];
}

export function buildBuddyFromCaughtMon(mon, svcInfo = null) {
  const pid = Number((mon && (mon.pokemon_id || mon.dex_index)) || 25);
  const existing = BUDDY_FIGHTERS.find((b) => b.id === pid);
  if (existing) return existing;
  const color = (svcInfo && svcInfo.color) || "#38bdf8";
  const domain = (svcInfo && svcInfo.domain) || "Cloud";
  const vfxByDomain = {
    Compute: "beam",
    Storage: "wave",
    Networking: "wave",
    Security: "slash",
    Data: "orb",
    Messaging: "stars",
    "AI/ML": "orb",
    Serverless: "bolt",
    Observability: "stars",
  };
  return {
    id: pid,
    name: String((mon && mon.pokemon_name) || `#${pid}`),
    type: domain,
    color,
    glow: `${color}cc`,
    moveName: (svcInfo && svcInfo.buddyMove) || "Cloud Strike",
    basicMove: "Sync Dash",
    vfx: vfxByDomain[domain] || "orb",
    unlockCaught: 0,
    fromCatch: true,
    taskName: (mon && mon.name) || "",
  };
}

export function getBuddyBackSprite(id) {
  const num = Number(id || 25);
  return `./assets/monsters/back-${num}.png`;
}

const BUDDY_FIXED_INTROS = {
  25: (wild, svc) => `Voltspark: "Volt! I'll shock ${wild}'s ${svc} drift with Surge Bolt!"`,
  1: (wild, svc) => `Verdanode: "Root-ready! My Root Lash is locked on ${wild}!"`,
  3: (wild, svc) => `Canopycore: "Stand back — Solar Array will clear ${wild}'s ${svc}!"`,
  4: (wild, svc) => `Pyrobit: "Spark up! Let's fix ${wild}'s ${svc} config with Thermal Flare!"`,
  6: (wild, svc) => `Ignisvault: "Core Overdrive online — time to tame ${wild}!"`,
  7: (wild, svc) => `Aquapacket: "Stream Surge will rinse away ${wild}'s ${svc} bug!"`,
  9: (wild, svc) => `Hydrocluster: "Cannons locked on ${wild} — firing Torrent Cannon!"`,
  133: (wild, svc) => `Adaptnode: "Fast sync! Star Burst will hit ${wild}'s ${svc} mark!"`,
  252: (wild, svc) => `Sproutlink: "Leaf Edge is sharp and ready for ${wild}!"`,
  255: (wild, svc) => `Emberping: "Fired up to take on ${wild}'s ${svc} challenge!"`,
  258: (wild, svc) => `Ripplecache: "Ready to wash out ${wild}'s ${svc} drift!"`,
  94: (wild, svc) => `Shadowproxy: "Cipher Orb sees right through ${wild}'s ${svc}!"`,
  282: (wild, svc) => `Auralattice: "I sense ${wild}'s ${svc} flaw. Neural Pulse is ready!"`,
  149: (wild, svc) => `Skykernel: "Ready for takeoff! Hyper Ray is aimed at ${wild}!"`,
  150: (wild, svc) => `Psymatrix: "Impressive opponent. Let's analyze ${wild}'s ${svc} with Quantum Pulse."`,
  384: (wild, svc) => `Stratowyrm: "Sky-high focus! Orbital Beam will purge ${wild}'s ${svc}!"`,
};

export function getBuddyIntroLine(buddy, wildMonName = "Cloud Guardian", svcLabel = "GCP") {
  const fn = buddy && BUDDY_FIXED_INTROS[Number(buddy.id)];
  if (fn) return fn(wildMonName, svcLabel);
  const name = (buddy && buddy.name) || "Partner";
  const move = (buddy && buddy.moveName) || "Cloud Strike";
  return `${name}: "I'm ready to battle ${wildMonName}! Fix its ${svcLabel} setup and I'll unleash ${move}!"`;
}

export function getBallSpriteForDifficulty(difficulty) {
  const d = String(difficulty || "beginner").toLowerCase();
  if (d === "advanced") return "./assets/items/token-enterprise.png";
  if (d === "intermediate") return "./assets/items/token-pro.png";
  return "./assets/items/token-standard.png";
}
