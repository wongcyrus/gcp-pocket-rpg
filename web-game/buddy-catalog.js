// Canon Pokémon partner fighters with local FireRed/LeafGreen back sprites
// and authentic signature moves mapped to CSS/SVG battle VFX.

export const BUDDY_FIGHTERS = [
  // Classic Starters & Favorites (Always unlocked)
  {
    id: 25,
    name: "Pikachu",
    type: "Electric",
    color: "#facc15",
    glow: "rgba(250, 204, 21, 0.85)",
    moveName: "Thunderbolt",
    basicMove: "Quick Attack",
    vfx: "bolt",
    unlockCaught: 0,
  },
  {
    id: 1,
    name: "Bulbasaur",
    type: "Grass",
    color: "#4ade80",
    glow: "rgba(74, 222, 128, 0.8)",
    moveName: "Vine Whip",
    basicMove: "Tackle",
    vfx: "slash",
    unlockCaught: 0,
  },
  {
    id: 4,
    name: "Charmander",
    type: "Fire",
    color: "#fb923c",
    glow: "rgba(251, 146, 60, 0.85)",
    moveName: "Flamethrower",
    basicMove: "Ember",
    vfx: "beam",
    unlockCaught: 0,
  },
  {
    id: 7,
    name: "Squirtle",
    type: "Water",
    color: "#38bdf8",
    glow: "rgba(56, 189, 248, 0.85)",
    moveName: "Hydro Pump",
    basicMove: "Water Gun",
    vfx: "wave",
    unlockCaught: 0,
  },
  {
    id: 133,
    name: "Eevee",
    type: "Normal",
    color: "#fde68a",
    glow: "rgba(253, 230, 138, 0.85)",
    moveName: "Swift",
    basicMove: "Tackle",
    vfx: "stars",
    unlockCaught: 0,
  },
  {
    id: 252,
    name: "Treecko",
    type: "Grass",
    color: "#22c55e",
    glow: "rgba(34, 197, 94, 0.85)",
    moveName: "Leaf Blade",
    basicMove: "Pound",
    vfx: "slash",
    unlockCaught: 0,
  },
  {
    id: 255,
    name: "Torchic",
    type: "Fire",
    color: "#f97316",
    glow: "rgba(249, 115, 22, 0.85)",
    moveName: "Flamethrower",
    basicMove: "Ember",
    vfx: "beam",
    unlockCaught: 0,
  },
  {
    id: 258,
    name: "Mudkip",
    type: "Water",
    color: "#0ea5e9",
    glow: "rgba(14, 165, 233, 0.85)",
    moveName: "Water Pulse",
    basicMove: "Tackle",
    vfx: "wave",
    unlockCaught: 0,
  },

  // Evolved Starters (Unlock at 2 caught CloudMon)
  {
    id: 3,
    name: "Venusaur",
    type: "Grass",
    color: "#16a34a",
    glow: "rgba(22, 163, 74, 0.85)",
    moveName: "Razor Leaf",
    basicMove: "Solar Beam",
    vfx: "slash",
    unlockCaught: 2,
  },
  {
    id: 6,
    name: "Charizard",
    type: "Fire",
    color: "#ef4444",
    glow: "rgba(239, 68, 68, 0.85)",
    moveName: "Flamethrower",
    basicMove: "Wing Attack",
    vfx: "beam",
    unlockCaught: 2,
  },
  {
    id: 9,
    name: "Blastoise",
    type: "Water",
    color: "#2563eb",
    glow: "rgba(37, 99, 235, 0.85)",
    moveName: "Hydro Pump",
    basicMove: "Bite",
    vfx: "wave",
    unlockCaught: 2,
  },

  // Elite Fighters (Unlock at 4 caught CloudMon)
  {
    id: 94,
    name: "Gengar",
    type: "Ghost",
    color: "#a855f7",
    glow: "rgba(168, 85, 247, 0.85)",
    moveName: "Shadow Ball",
    basicMove: "Lick",
    vfx: "orb",
    unlockCaught: 4,
  },
  {
    id: 282,
    name: "Gardevoir",
    type: "Psychic",
    color: "#f472b6",
    glow: "rgba(244, 114, 182, 0.85)",
    moveName: "Psychic",
    basicMove: "Confusion",
    vfx: "orb",
    unlockCaught: 4,
  },
  {
    id: 149,
    name: "Dragonite",
    type: "Dragon",
    color: "#fbbf24",
    glow: "rgba(251, 191, 36, 0.9)",
    moveName: "Hyper Beam",
    basicMove: "Wing Attack",
    vfx: "beam",
    unlockCaught: 4,
  },

  // Legendaries (Unlock at 6 caught CloudMon)
  {
    id: 150,
    name: "Mewtwo",
    type: "Psychic",
    color: "#c084fc",
    glow: "rgba(192, 132, 252, 0.9)",
    moveName: "Psychic",
    basicMove: "Swift",
    vfx: "orb",
    unlockCaught: 6,
  },
  {
    id: 384,
    name: "Rayquaza",
    type: "Dragon",
    color: "#34d399",
    glow: "rgba(52, 211, 153, 0.9)",
    moveName: "Hyper Beam",
    basicMove: "Twister",
    vfx: "beam",
    unlockCaught: 6,
  },
];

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
    basicMove: "Tackle",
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
  25: (wild, svc) => `Pikachu: "Pika-pi! I'll shock ${wild}'s ${svc} drift with Thunderbolt!"`,
  1: (wild, svc) => `Bulbasaur: "Bulba! My Vine Whip is tangled up and ready for ${wild}!"`,
  3: (wild, svc) => `Venusaur: "Venu-saur! Stand back — Razor Leaf will clear ${wild}'s ${svc}!"`,
  4: (wild, svc) => `Charmander: "Char! Let's light up ${wild}'s ${svc} config with Flamethrower!"`,
  6: (wild, svc) => `Charizard: "ROAR! My Flamethrower is roaring — time to tame ${wild}!"`,
  7: (wild, svc) => `Squirtle: "Squirtle-squirt! Hydro Pump will rinse away ${wild}'s ${svc} bug!"`,
  9: (wild, svc) => `Blastoise: "Blastoise! Cannons locked on ${wild} — firing Hydro Pump!"`,
  133: (wild, svc) => `Eevee: "Vee! I'm quick — Swift will hit ${wild}'s ${svc} mark!"`,
  252: (wild, svc) => `Treecko: "Treecko! Leaf Blade is sharp and ready for ${wild}!"`,
  255: (wild, svc) => `Torchic: "Torch! I'm fired up to take on ${wild}'s ${svc} challenge!"`,
  258: (wild, svc) => `Mudkip: "Mud-kip! Ready to wash out ${wild}'s ${svc} drift!"`,
  94: (wild, svc) => `Gengar: "Heh heh! Shadow Ball sees right through ${wild}'s ${svc}!"`,
  282: (wild, svc) => `Gardevoir: "I sense ${wild}'s ${svc} flaw. Psychic is ready!"`,
  149: (wild, svc) => `Dragonite: "Ready for takeoff! Hyper Beam is aimed at ${wild}!"`,
  150: (wild, svc) => `Mewtwo: "Impressive opponent. Let's analyze ${wild}'s ${svc} with Psychic."`,
  384: (wild, svc) => `Rayquaza: "Sky-high focus! Hyper Beam will purge ${wild}'s ${svc}!"`,
};

export function getBuddyIntroLine(buddy, wildMonName = "CloudMon", svcLabel = "GCP") {
  const fn = buddy && BUDDY_FIXED_INTROS[Number(buddy.id)];
  if (fn) return fn(wildMonName, svcLabel);
  const name = (buddy && buddy.name) || "Partner";
  const move = (buddy && buddy.moveName) || "Cloud Strike";
  return `${name}: "I'm ready to battle ${wildMonName}! Fix its ${svcLabel} setup and I'll unleash ${move}!"`;
}

export function getBallSpriteForDifficulty(difficulty) {
  const d = String(difficulty || "beginner").toLowerCase();
  if (d === "advanced") return "./assets/items/ultra-ball.png";
  if (d === "intermediate") return "./assets/items/great-ball.png";
  return "./assets/items/poke-ball.png";
}
