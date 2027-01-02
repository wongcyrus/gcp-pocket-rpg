import { ACCESSORIES, HAIRSTYLES, PATTERNS, STARTERS, TONES, TRAINERS, designId, trainerDesign } from "./trainer-avatars.js";

export const traitChoices = { hair: HAIRSTYLES, tone: TONES, pattern: PATTERNS, gear: ACCESSORIES };

export const APPLY_TRAINER_LOOK_TOOL = Object.freeze({
  type: "function",
  function: {
    name: "apply_trainer_look",
    description: "Apply a campus preset and/or edit specific trainer appearance traits on the live preview.",
    parameters: {
      type: "object",
      properties: {
        preset: {
          type: "string",
          description: "Optional campus or role preset to start from.",
          enum: STARTERS.map(s => s.name),
        },
        base: { type: "string", enum: TRAINERS.map(t => t.id) },
        jacket: {
          type: "string",
          description: "Jacket color name (e.g. navy, mint, plum, cobalt, coral, teal, gold, crimson, black, white) or 6-digit hex.",
        },
        head: {
          type: "string",
          description: "Hair or cap color name or 6-digit hex.",
        },
        hair: { type: "string", enum: HAIRSTYLES },
        pattern: { type: "string", enum: PATTERNS },
        gear: { type: "string", enum: ACCESSORIES },
        tone: { type: "string", enum: TONES },
        reply: {
          type: "string",
          description: "Short conversational stylist reply in the player's language.",
        },
      },
    },
  },
});

const colors = {
  navy: "243b60", teal: "168586", mint: "70dbb1", plum: "803969", black: "20232a", white: "f3f4f6",
  gray: "737986", grey: "737986", blue: "337bc4", green: "27966a", red: "cf454c", pink: "dc709d",
  purple: "825bb1", orange: "e7893d", yellow: "e7c54c", brown: "805239", cyan: "29becf", gold: "f5ac1c",
  amber: "edab39", indigo: "6268b9", coral: "f47871", silver: "bac5cf", violet: "956fce", lavender: "b19bd9",
  cobalt: "1c549c", crimson: "b42c64", scarlet: "f45c68", charcoal: "304854", slate: "384c6c",
  olive: "698957", sky: "439bc2", aqua: "2cccf0", turquoise: "31b9aa", maroon: "6b2d3c",
  magenta: "c94a88", peach: "f2a141", beige: "e0ddd4", cream: "e0ddd4", tan: "c8a27a", khaki: "b5a270",
};
const traitAliases = {
  hair: {
    hat: "Cap", "baseball cap": "Cap", swept: "Swept hair", spiky: "Spikes",
    buns: "Twin buns", "double buns": "Twin buns", pony: "Ponytail",
    beanie: "Knit beanie", "knit hat": "Knit beanie",
    waves: "Long waves", wavy: "Long waves", "long hair": "Long waves",
    afro: "Curly afro", curly: "Curly afro", "curly hair": "Curly afro",
    beret: "Beret", "artist hat": "Beret",
    bucket: "Bucket hat", "sun hat": "Bucket hat",
  },
  pattern: {
    plain: "Solid", striped: "Stripes", stripy: "Stripes",
    checked: "Checks", checkered: "Checks", plaid: "Checks",
    dotted: "Dots", polka: "Dots", "polka dots": "Dots", pinstripe: "Pinstripes",
    varsity: "Varsity trim", trim: "Varsity trim",
    chevron: "Chevron", zigzag: "Chevron",
    grid: "Tech grid", circuit: "Tech grid", cyber: "Tech grid",
  },
  gear: {
    nothing: "None", "no accessory": "None", headphones: "Headset", earphones: "Headset",
    spectacles: "Glasses", shades: "Glasses", sunglasses: "Glasses",
    backpack: "Daypack", bag: "Daypack", pack: "Daypack", ribbon: "Bow",
    lanyard: "ID lanyard", badge: "ID lanyard", "id card": "ID lanyard", "student id": "ID lanyard",
    "cat ears": "Cat headphones", "cat headset": "Cat headphones",
    messenger: "Messenger bag", crossbody: "Messenger bag", satchel: "Messenger bag",
    crown: "Crown", tiara: "Crown", royal: "Crown",
  },
  tone: {
    tan: "Warm tan", warm: "Warm tan", olive: "Olive",
  },
};
const colorWords = new RegExp(`#(?:[a-f0-9]{6}|[a-f0-9]{3})\\b|\\b(?:${Object.keys(colors).join("|")}|golden)\\b`, "gi");
const headWords = /\b(?:hair|cap|hat|beanie|ponytail|bob|buns|mohawk|spikes|waves|afro|beret|bucket)\b/i;
const gearOff = /\b(?:no|without|remove|lose|drop|take off)\s+(?:(?:the|my|that|those|any)\s+)?(?:accessor(?:y|ies)|gear|headset|glasses|visor|scarf|daypack|backpack|bow|lanyard|badge|headphones|satchel|crown)\b/i;
const skinWords = /\b(?:skin|complexion)\b|膚色|肤色/i;
const themeLooks = [
  { words: /\b(?:astronaut|space|galaxy|star\w*|cosmic|moon|night)\b/i, jacket: "545495", gear: "3", pattern: "3" },
  { words: /\b(?:ocean|sea|sailor|water|marine|surf\w*)\b/i, jacket: "287d99", gear: "4", pattern: "1" },
  { words: /\b(?:forest|garden\w*|plant|nature|botan\w*|woodland)\b/i, jacket: "58835b", gear: "5", pattern: "2" },
  { words: /\b(?:neon|cyber\w*|robot\w*|futur\w*)\b/i, jacket: "2caeb7", gear: "3", pattern: "4" },
  { words: /\b(?:winter|snow\w*|ice|mountain)\b/i, jacket: "7db4d2", gear: "4", pattern: "5" },
];
const openPalettes = [
  { jacket: "545495", head: "2cccf0", hair: "8", pattern: "8", gear: "3" },
  { jacket: "287d99", head: "f5ac1c", hair: "11", pattern: "6", gear: "7" },
  { jacket: "58835b", head: "805239", hair: "7", pattern: "2", gear: "9" },
  { jacket: "2caeb7", head: "803969", hair: "3", pattern: "7", gear: "8" },
  { jacket: "7db4d2", head: "243b60", hair: "10", pattern: "5", gear: "4" },
  { jacket: "d85b75", head: "44384c", hair: "4", pattern: "3", gear: "6" },
  { jacket: "f2a141", head: "304854", hair: "9", pattern: "4", gear: "10" },
  { jacket: "9659bf", head: "bac5cf", hair: "2", pattern: "8", gear: "2" },
];

function hexColor(value) {
  const hex = value.replace(/^#/, "");
  if (/^[0-9a-f]{6}$/.test(hex)) return hex;
  if (/^[0-9a-f]{3}$/.test(hex)) return hex.replace(/./g, c => c + c);
  return colors[value === "golden" ? "gold" : value];
}

export function trainerFields(id) {
  const fields = trainerDesign(id);
  for (const [key, options] of Object.entries(traitChoices)) fields[key] = options[fields[key]];
  return fields;
}

export function matchRole(text) {
  const clean = String(text || "").toLowerCase();
  const words = ` ${clean.replace(/[^a-z0-9]+/g, " ")} `;
  return STARTERS.find(s => [s.name.toLowerCase(), ...s.aliases].some(alias =>
    alias === "it" ? /^(?:an? )?it[.!?]?$|\bit (?:look|style|outfit|trainer|support)\b/.test(clean) :
      words.includes(` ${alias} `)));
}

export function readStylistEdit(raw, current, request) {
  let edit = null;
  let assistantReply = "";
  const toolList = raw && typeof raw === "object"
    ? (Array.isArray(raw.toolCalls) ? raw.toolCalls : Array.isArray(raw.tool_calls) ? raw.tool_calls : null)
    : null;
  if (toolList && toolList.length > 0) {
    const call = toolList.find(tc => (tc?.function?.name || tc?.name) === "apply_trainer_look") || toolList[0];
    const rawArgs = call?.function?.arguments ?? call?.arguments;
    if (typeof rawArgs === "string") {
      try { edit = JSON.parse(rawArgs); } catch { return null; }
    } else if (rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs)) {
      edit = { ...rawArgs };
    }
    if (typeof raw.text === "string" || typeof raw.content === "string") {
      const cleaned = String(raw.text || raw.content || "")
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/```[\s\S]*?```/g, "")
        .trim();
      if (cleaned && !cleaned.startsWith("{")) assistantReply = cleaned;
    }
  } else {
    const text = String(typeof raw === "string" ? raw : raw?.text || raw?.content || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .trim();
    // Accept a single, flat edit, optionally surrounded by a sentence or a Markdown fence.
    const object = /^[^{}[\]]*(\{[^{}]*\})[^{}[\]]*$/.exec(text);
    if (!object) return null;
    try { edit = JSON.parse(object[1]); } catch { return null; }
  }
  if (!edit || typeof edit !== "object" || Array.isArray(edit)) return null;
  const draft = trainerDesign(current);
  if (!draft) return null;
  let reply = assistantReply.replace(/\s+/g, " ").trim().slice(0, 160);
  let matchedPreset = null;
  if (Object.hasOwn(edit, "preset")) {
    if (typeof edit.preset !== "string") return null;
    matchedPreset = matchRole(edit.preset.trim().toLowerCase());
    if (!matchedPreset) return null;
    if (matchedPreset.base) draft.base = matchedPreset.base;
    draft.jacket = matchedPreset.jacket;
    if (matchedPreset.head) draft.head = matchedPreset.head;
    if (matchedPreset.hair) draft.hair = matchedPreset.hair;
    draft.pattern = matchedPreset.pattern;
    draft.gear = matchedPreset.gear;
  }
  for (const [key, value] of Object.entries(edit)) {
    if (key === "preset") continue;
    if (typeof value !== "string") return null;
    const name = value.trim().toLowerCase();
    if (key === "reply") reply = value.replace(/\s+/g, " ").trim().slice(0, 160);
    else if (Object.hasOwn(traitChoices, key)) {
      const canonical = (traitAliases[key]?.[name] || name).toLowerCase();
      const i = traitChoices[key].findIndex(label => label.toLowerCase() === canonical);
      if (i < 0) return null;
      if (key !== "tone" || skinWords.test(request)) draft[key] = String(i);
    } else if (key === "base" && TRAINERS.some(t => t.id === name)) draft.base = name;
    else if (key === "jacket" || key === "head") {
      const color = hexColor(name);
      if (typeof color !== "string") return null;
      draft[key] = color;
    } else return null;
  }
  const reqRole = matchRole(String(request || "").toLowerCase());
  if (reqRole?.base && (!matchedPreset || matchedPreset.name !== reqRole.name)) {
    const roleLook = localStylistDraft(String(request || ""), current);
    if (roleLook.id && roleLook.id !== current) {
      return { id: roleLook.id, source: "gemma4", reply: reply || roleLook.reply };
    }
  }
  const id = designId(draft);
  return id && id !== current ? { id, source: "gemma4", reply } : null;
}

function shade(hex, lighter) {
  return hex.match(/../g).map(pair => {
    const n = parseInt(pair, 16);
    return Math.round(lighter ? n + (255 - n) * .28 : n * .72).toString(16).padStart(2, "0");
  }).join("");
}

export function localStylistDraft(request, current, history = []) {
  const text = request.trim().toLowerCase(), draft = trainerDesign(current);
  const last = history.at(-1);
  if (last && /^(?:undo|go back|previous look|undo (?:that|the last change))[.!]?$/i.test(text)) {
    return { id: last.before, source: "local", reply: "Back to the look before that suggestion." };
  }
  const role = matchRole(text);
  const theme = role || themeLooks.find(t => t.words.test(text));
  const edit = theme ? {
    ...(theme.base ? { base: theme.base } : {}),
    jacket: theme.jacket,
    ...(theme.head ? { head: theme.head } : {}),
    ...(theme.hair ? { hair: theme.hair } : {}),
    pattern: theme.pattern,
    gear: theme.gear,
  } : {};
  for (const [key, options] of Object.entries(traitChoices)) {
    if (key === "tone" && !skinWords.test(text)) continue;
    const index = options.findLastIndex(label => new RegExp(`\\b${label.toLowerCase()}\\b`).test(text));
    if (index !== -1) edit[key] = String(index);
  }
  if (/\b(?:striped|stripy)\b/.test(text)) edit.pattern = "1";
  if (/\b(?:checked|checkered|plaid)\b/.test(text)) edit.pattern = "2";
  if (/\b(?:dotted|polka(?:\s+dots)?)\b/.test(text)) edit.pattern = "3";
  if (/\bpinstripe[ds]?\b/.test(text)) edit.pattern = "5";
  if (/\bvarsity\b/.test(text)) edit.pattern = "6";
  if (/\b(?:chevron|zigzag)\b/.test(text)) edit.pattern = "7";
  if (/\b(?:tech\s+grid|grid|circuit)\b/.test(text)) edit.pattern = "8";
  if (/\bbeanie\b/.test(text)) edit.hair = "7";
  if (/\b(?:waves|wavy|long\s+hair)\b/.test(text)) edit.hair = "8";
  if (/\b(?:afro|curly)\b/.test(text)) edit.hair = "9";
  if (/\bberet\b/.test(text)) edit.hair = "10";
  if (/\bbucket\s+hat\b/.test(text)) edit.hair = "11";
  if (/\bbuns\b/.test(text)) edit.hair = "4";
  if (/\bspiky\b/.test(text)) edit.hair = "3";
  if (/\bswept\b/.test(text)) edit.hair = "1";
  if (/\b(?:backpack|bag)\b/.test(text)) edit.gear = "5";
  if (/\b(?:lanyard|badge|id\s+card|student\s+id)\b/.test(text)) edit.gear = "7";
  if (/\b(?:cat\s+ears|cat\s+headphones|cat\s+headset)\b/.test(text)) edit.gear = "8";
  if (/\b(?:messenger|crossbody|satchel)\b/.test(text)) edit.gear = "9";
  if (/\b(?:crown|tiara|royal)\b/.test(text)) edit.gear = "10";
  else if (/\b(?:headphones|earphones)\b/.test(text)) edit.gear = "1";
  if (/\b(?:sunglasses|shades|spectacles)\b/.test(text)) edit.gear = "2";
  if (gearOff.test(text)) edit.gear = "0";
  for (const part of text.split(/[,;]|\b(?:and|with|but|then)\b/)) {
    const target = headWords.test(part) ? "head" : "jacket";
    if (!skinWords.test(part) || /\b(?:jacket|outfit|hair|cap)\b/.test(part)) {
      const color = part.match(colorWords)?.at(-1);
      if (color) edit[target] = hexColor(color);
    }
    const light = /\b(brighter|lighter|darker|deeper)\b/.exec(part);
    if (light) {
      const relativeTarget = !headWords.test(part) && !/\b(?:jacket|outfit)\b/.test(part) &&
        last && headWords.test(last.request) ? "head" : target;
      edit[relativeTarget] = shade(edit[relativeTarget] || draft[relativeTarget], /^(brighter|lighter)$/.test(light[1]));
    }
  }
  if (!Object.keys(edit).length) {
    // An open-ended theme still gets a wearable starting point rather than an error.
    let seed = 0;
    for (const c of text) seed = (seed * 31 + c.codePointAt(0)) >>> 0;
    let pick = openPalettes[seed % openPalettes.length];
    if (designId({ ...draft, ...pick }) === current) {
      pick = openPalettes[(seed + 1) % openPalettes.length];
    }
    Object.assign(edit, pick);
  } else if (designId({ ...draft, ...edit }) === current) {
    edit.jacket = shade(draft.jacket, true);
  }
  return { id: designId({ ...draft, ...edit }), source: "local", reply: role ? `Here's my ${role.name} suggestion.` : "" };
}

export function describeEdit(before, after) {
  const old = trainerDesign(before), next = trainerFields(after);
  const colorName = hex => Object.keys(colors).find(key => colors[key] === hex) || `#${hex}`;
  const items = [];
  if (next.base !== old.base) items.push(`${next.base} outfit`);
  if (next.jacket !== old.jacket) items.push(`${colorName(next.jacket)} jacket`);
  if (next.head !== old.head) items.push(`${colorName(next.head)} hair/cap`);
  for (const [key, options] of Object.entries(traitChoices)) {
    if (next[key] !== options[old[key]]) items.push(key === "gear" && next.gear === "None" ? "no accessory" : next[key]);
  }
  return items.length ? `Preview: ${items.join(" · ")}.` : "Your preview already has that look.";
}

export const GCP_PREFIXES = [
  "Vertex", "Spanner", "BigQuery", "Alloy", "Apigee", "Anthos", "Gemma", "Kube", "Cloud",
  "Eventarc", "PubSub", "Dataflow", "Looker", "Armor", "Trace", "Subnet", "Zonal",
  "Region", "Bucket", "Pipeline", "Registry", "Serverless", "Terraform", "Autopilot",
  "Firestore", "Chronicle", "Run",
];

export const GCP_NOUNS = [
  "Architect", "Guardian", "Runner", "Deployer", "Scaler", "Router", "Balancer",
  "Cluster", "Node", "Pod", "Gateway", "Broker", "Vault", "Sentinel", "Tracer",
  "Workflow", "Replica", "Shard", "Trigger", "Vector", "Agent", "Builder",
  "Engineer", "Pioneer", "Navigator", "Ranger", "Scout", "Pilot", "Warden",
  "Keeper", "Circuit", "Beacon", "Spark", "Pulse", "Matrix", "Nexus", "Packet",
  "Relay", "Cipher", "Guide",
];

export const STYLE_PREFIXES = [
  ...GCP_PREFIXES,
  "Jade", "Azure", "Silver", "Coral", "Amber", "Lunar", "Solar", "Violet",
  "Cobalt", "Cyan", "Teal", "Mint", "Emerald", "Verdant", "Plum", "Rose",
  "Velvet", "Crimson", "Golden", "Topaz", "Indigo", "Nova", "Scarlet", "Olive",
  "Sky", "Aqua", "Turquoise", "Maroon", "Magenta", "Peach", "Slate", "Charcoal",
  "Cosmic", "Neon", "Pixel", "Retro", "Studio", "Arcade", "Summit", "Harbor",
  "Breeze", "Prism", "Quartz", "Zephyr", "Orbit",
];

export const STYLE_NOUNS = [
  ...GCP_NOUNS,
  "Canvas", "Glider", "Vertex", "Vortex", "Widget", "Creator",
  "Otter", "Fox", "Heron", "Swift", "Panda", "Finch", "Robin", "Koala",
  "Falcon", "Lynx", "Comet", "Badger", "Crane", "Dolphin", "Eagle",
  "Ferret", "Gecko", "Hawk", "Ibis", "Jaguar", "Kestrel", "Lemur", "Marten",
  "Narwhal", "Ocelot", "Pelican", "Quail", "Raven", "Starling", "Toucan", "Viper",
  "Walrus", "Yak", "Zebra", "Wren",
];

const prefixByLower = new Map(STYLE_PREFIXES.map(p => [p.toLowerCase(), p]));
const nounByLower = new Map(STYLE_NOUNS.map(n => [n.toLowerCase(), n]));
const gcpPrefixByLower = new Map(GCP_PREFIXES.map(p => [p.toLowerCase(), p]));
const gcpNounByLower = new Map(GCP_NOUNS.map(n => [n.toLowerCase(), n]));

export function isCuratedTrainerName(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 20 || !/^[A-Za-z]+(?:[ -][A-Za-z]+)$/.test(trimmed)) return false;
  const parts = trimmed.split(/[ -]+/);
  return parts.length === 2 && prefixByLower.has(parts[0].toLowerCase()) &&
    nounByLower.has(parts[1].toLowerCase()) && /^[A-Z]/.test(parts[0]) && /^[A-Z]/.test(parts[1]);
}

const BASE_PREFIX_POOLS = {
  cyan: ["Cloud", "Kube", "Vertex", "Gemma", "Terraform", "Autopilot", "Run", "Serverless"],
  amber: ["Spanner", "BigQuery", "Alloy", "Dataflow", "Looker", "Pipeline", "Registry", "Bucket"],
  rose: ["Vertex", "Gemma", "Eventarc", "Serverless", "Looker", "Apigee", "Cloud", "Firestore"],
  emerald: ["Zonal", "Region", "Bucket", "Autopilot", "Firestore", "Pipeline", "Terraform", "Kube"],
  indigo: ["Subnet", "Armor", "Apigee", "Trace", "PubSub", "Anthos", "Chronicle", "Registry"],
  coral: ["Eventarc", "Serverless", "Vertex", "Gemma", "Run", "PubSub", "Dataflow", "Cloud"],
};

const HAIR_PREFIX_POOLS = {
  "0": ["Kube", "Run", "Cloud", "Autopilot"],
  "1": ["Vertex", "Cloud", "Serverless", "Apigee"],
  "2": ["Gemma", "Looker", "Firestore", "Vertex"],
  "3": ["Armor", "Trace", "Chronicle", "Subnet"],
  "4": ["Eventarc", "PubSub", "Serverless", "Gemma"],
  "5": ["Run", "Autopilot", "Pipeline", "Kube"],
  "6": ["Armor", "Anthos", "Spanner", "Chronicle"],
  "7": ["Terraform", "Cloud", "Registry", "Kube"],
  "8": ["Dataflow", "Pipeline", "PubSub", "BigQuery"],
  "9": ["Spanner", "Alloy", "BigQuery", "Firestore"],
  "10": ["Vertex", "Gemma", "Looker", "Eventarc"],
  "11": ["Zonal", "Region", "Bucket", "Terraform"],
};

const PATTERN_PREFIX_POOLS = {
  "0": ["Cloud", "Run", "Serverless"],
  "1": ["Pipeline", "Dataflow", "PubSub"],
  "2": ["Terraform", "Registry", "Bucket"],
  "3": ["Vertex", "Gemma", "Looker"],
  "4": ["Pipeline", "Eventarc", "Run"],
  "5": ["Terraform", "Anthos", "Apigee"],
  "6": ["Cloud", "Autopilot", "Zonal"],
  "7": ["Eventarc", "PubSub", "Trace"],
  "8": ["Kube", "Subnet", "Armor"],
};

const GEAR_NOUN_POOLS = {
  "0": ["Architect", "Pioneer", "Builder", "Scout", "Pilot", "Guardian", "Runner", "Spark"],
  "1": ["Router", "Sentinel", "Gateway", "Broker", "Packet", "Tracer", "Circuit", "Pulse"],
  "2": ["Architect", "Engineer", "Vector", "Cipher", "Matrix", "Nexus", "Sentinel", "Scout"],
  "3": ["Tracer", "Sentinel", "Beacon", "Nexus", "Relay", "Pilot", "Ranger", "Warden"],
  "4": ["Scout", "Navigator", "Ranger", "Guide", "Pioneer", "Keeper", "Warden", "Deployer"],
  "5": ["Deployer", "Ranger", "Scout", "Navigator", "Keeper", "Node", "Cluster", "Router"],
  "6": ["Builder", "Architect", "Workflow", "Spark", "Agent", "Pulse", "Trigger", "Beacon"],
  "7": ["Architect", "Pilot", "Scaler", "Builder", "Agent", "Engineer", "Circuit", "Router"],
  "8": ["Agent", "Trigger", "Pulse", "Builder", "Spark", "Relay", "Runner", "Balancer"],
  "9": ["Builder", "Engineer", "Architect", "Workflow", "Vector", "Scout", "Navigator", "Relay"],
  "10": ["Guardian", "Architect", "Shard", "Vault", "Replica", "Pioneer", "Warden", "Cluster"],
};

const TONE_NOUN_POOLS = {
  "0": ["Architect", "Pioneer", "Agent"],
  "1": ["Navigator", "Builder", "Pilot"],
  "2": ["Engineer", "Guardian", "Scaler"],
  "3": ["Sentinel", "Tracer", "Router"],
  "4": ["Ranger", "Deployer", "Scout"],
  "5": ["Warden", "Keeper", "Vault"],
};

const COLOR_PREFIX_MAP = {
  navy: "Cloud", teal: "Kube", mint: "Autopilot", plum: "Vertex", black: "Chronicle", white: "Cloud",
  gray: "Subnet", grey: "Subnet", blue: "Cloud", green: "Zonal", red: "Armor", pink: "Gemma",
  purple: "Anthos", orange: "Spanner", yellow: "BigQuery", brown: "Terraform", cyan: "Kube", gold: "Spanner",
  amber: "BigQuery", indigo: "Apigee", coral: "Eventarc", silver: "Alloy", violet: "Vertex", lavender: "Gemma",
  cobalt: "Run", crimson: "Armor", scarlet: "Eventarc", charcoal: "Trace", slate: "Subnet",
  olive: "Region", sky: "Serverless", aqua: "Dataflow", turquoise: "PubSub", maroon: "Chronicle",
  magenta: "Gemma", peach: "Looker", beige: "Bucket", cream: "Firestore", tan: "Terraform", khaki: "Zonal",
};

function parseRgb(hex6) {
  const n = parseInt(hex6, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PALETTE_RGB = Object.entries(colors).map(([name, hex]) => ({
  name,
  hex,
  rgb: parseRgb(hex),
  prefix: COLOR_PREFIX_MAP[name] || "Cloud",
}));

export function colorPrefixForHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim().toLowerCase();
  const normalized = /^[0-9a-f]{3}$/.test(clean) ? clean.replace(/./g, c => c + c) : clean;
  if (!/^[0-9a-f]{6}$/.test(normalized)) return null;
  const exact = Object.keys(colors).find(k => colors[k] === normalized);
  if (exact && COLOR_PREFIX_MAP[exact]) return COLOR_PREFIX_MAP[exact];
  const [r, g, b] = parseRgb(normalized);
  let bestPrefix = "Cloud";
  let bestDist = Infinity;
  for (const entry of PALETTE_RGB) {
    const dr = r - entry.rgb[0];
    const dg = g - entry.rgb[1];
    const db = b - entry.rgb[2];
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestPrefix = entry.prefix;
    }
  }
  return bestPrefix;
}

const CHAT_THEME_HINTS = [
  { words: /\b(?:hkiit|ive|lwl|vtc|cloud|sre|devops|platform|gcp|kube|gke|terraform|run)\b/i, prefixes: ["Cloud", "Kube", "Terraform", "Vertex", "Gemma", "Autopilot", "Run", "Serverless"], nouns: ["Architect", "Pilot", "Scaler", "Pioneer", "Builder", "Agent", "Deployer", "Engineer"] },
  { words: /\b(?:design|hkdi|artist|fashion|studio|beret|creative|painter|illustrator)\b/i, prefixes: ["Vertex", "Gemma", "Eventarc", "Looker", "Firestore", "Apigee", "Cloud", "Serverless"], nouns: ["Architect", "Builder", "Workflow", "Spark", "Pulse", "Trigger", "Agent", "Vector"] },
  { words: /\b(?:cyber\w*|neon|coder|hacker|grid|circuit|tech|robot\w*|matrix|ai|data|ml|network|security|it)\b/i, prefixes: ["Subnet", "Armor", "Apigee", "Trace", "PubSub", "BigQuery", "Dataflow", "Spanner"], nouns: ["Router", "Sentinel", "Gateway", "Beacon", "Broker", "Ranger", "Shard", "Runner"] },
  { words: /\b(?:arcade|gamer|retro|esports|streamer|champion)\b/i, prefixes: ["Eventarc", "Serverless", "Run", "PubSub", "Dataflow", "Vertex", "Gemma", "Kube"], nouns: ["Trigger", "Pulse", "Scaler", "Runner", "Relay", "Spark", "Pilot", "Guardian"] },
  { words: /\b(?:space|astronaut|galaxy|cosmic|lunar|star\w*|moon|night|orbit)\b/i, prefixes: ["Vertex", "Anthos", "Chronicle", "Spanner", "BigQuery", "Alloy", "Trace", "Apigee"], nouns: ["Pioneer", "Navigator", "Cluster", "Node", "Beacon", "Relay", "Sentinel", "Vector"] },
  { words: /\b(?:ocean|sea|sailor|water|marine|harbor|surf\w*)\b/i, prefixes: ["Dataflow", "Pipeline", "PubSub", "Region", "Zonal", "Bucket", "Kube", "Cloud"], nouns: ["Runner", "Router", "Broker", "Balancer", "Relay", "Navigator", "Packet", "Scout"] },
  { words: /\b(?:forest|nature|garden\w*|plant|botan\w*|woodland|explorer|scout|hiker)\b/i, prefixes: ["Zonal", "Region", "Bucket", "Firestore", "Autopilot", "Terraform", "Pipeline", "Cloud"], nouns: ["Ranger", "Scout", "Keeper", "Node", "Guide", "Warden", "Pioneer", "Navigator"] },
];

export function generateStyleNames(id, exclude = [], countOrHistory = 5, maybeHistory = []) {
  const history = Array.isArray(countOrHistory) ? countOrHistory : (Array.isArray(maybeHistory) ? maybeHistory : []);
  const count = typeof countOrHistory === "number" ? countOrHistory : 5;
  const d = trainerDesign(id) || trainerDesign("cyan");
  const excludeLower = new Set(
    (Array.isArray(exclude) ? exclude : []).map(n => String(n || "").trim().toLowerCase()).filter(Boolean)
  );
  const chatText = history
    .map(h => typeof h === "string" ? h : `${h?.request || ""} ${h?.reply || ""}`)
    .join(" ")
    .trim();
  const chatLower = chatText.toLowerCase();

  const prefixes = [];
  const addPrefix = (p) => { if (p && gcpPrefixByLower.has(p.toLowerCase()) && !prefixes.includes(p)) prefixes.push(gcpPrefixByLower.get(p.toLowerCase())); };
  const nouns = [];
  const addNoun = (n) => { if (n && gcpNounByLower.has(n.toLowerCase()) && !nouns.includes(n)) nouns.push(gcpNounByLower.get(n.toLowerCase())); };

  if (chatLower) {
    for (const p of GCP_PREFIXES) {
      if (new RegExp(`\\b${p.toLowerCase()}\\b`).test(chatLower)) addPrefix(p);
    }
    for (const n of GCP_NOUNS) {
      if (new RegExp(`\\b${n.toLowerCase()}\\b`).test(chatLower)) addNoun(n);
    }
    const colorMatches = chatLower.match(colorWords) || [];
    for (const c of colorMatches) {
      const hex = hexColor(c.toLowerCase());
      if (hex) addPrefix(colorPrefixForHex(hex));
    }
    for (const hint of CHAT_THEME_HINTS) {
      if (hint.words.test(chatLower)) {
        for (const p of hint.prefixes) addPrefix(p);
        for (const n of hint.nouns) addNoun(n);
      }
    }
  }

  addPrefix(colorPrefixForHex(d.jacket));
  addPrefix(colorPrefixForHex(d.head));
  for (const p of HAIR_PREFIX_POOLS[d.hair] || HAIR_PREFIX_POOLS["0"]) addPrefix(p);
  for (const p of PATTERN_PREFIX_POOLS[d.pattern] || PATTERN_PREFIX_POOLS["0"]) addPrefix(p);
  for (const p of BASE_PREFIX_POOLS[d.base] || BASE_PREFIX_POOLS.cyan) addPrefix(p);
  for (const p of GCP_PREFIXES) addPrefix(p);

  for (const n of GEAR_NOUN_POOLS[d.gear] || GEAR_NOUN_POOLS["0"]) addNoun(n);
  for (const n of TONE_NOUN_POOLS[d.tone] || TONE_NOUN_POOLS["0"]) addNoun(n);
  for (const n of GCP_NOUNS) addNoun(n);

  const styleKey = `${d.base}.${d.jacket}.${d.head}.${d.tone}.${d.pattern}.${d.hair}.${d.gear}#${chatLower}#${excludeLower.size}`;
  let seed = 2166136261;
  for (const ch of styleKey) seed = Math.imul(seed ^ ch.codePointAt(0), 16777619) >>> 0;

  const picked = [];
  const topPrefixes = prefixes.slice(0, 10);
  const topNouns = nouns.slice(0, 12);
  const totalTop = topPrefixes.length * topNouns.length;
  for (let i = 0; i < totalTop && picked.length < count; i++) {
    const idx = (seed + i * 17) % totalTop;
    const p = topPrefixes[idx % topPrefixes.length];
    const n = topNouns[Math.floor(idx / topPrefixes.length) % topNouns.length];
    const candidate = `${p} ${n}`;
    const lower = candidate.toLowerCase();
    if (candidate.length <= 20 && !excludeLower.has(lower) && !picked.includes(candidate)) {
      picked.push(candidate);
      excludeLower.add(lower);
    }
  }
  const totalAll = prefixes.length * nouns.length;
  for (let i = 0; i < totalAll && picked.length < count; i++) {
    const idx = (seed + i * 31) % totalAll;
    const p = prefixes[idx % prefixes.length];
    const n = nouns[Math.floor(idx / prefixes.length) % nouns.length];
    const candidate = `${p} ${n}`;
    const lower = candidate.toLowerCase();
    if (candidate.length <= 20 && !excludeLower.has(lower) && !picked.includes(candidate)) {
      picked.push(candidate);
      excludeLower.add(lower);
    }
  }
  return picked;
}

export function extractStyleNames(raw, id = "cyan", exclude = [], countOrHistory = 5, maybeHistory = []) {
  const history = Array.isArray(countOrHistory) ? countOrHistory : (Array.isArray(maybeHistory) ? maybeHistory : []);
  const count = typeof countOrHistory === "number" ? countOrHistory : 5;
  const excludeLower = new Set(
    (Array.isArray(exclude) ? exclude : []).map(n => String(n || "").trim().toLowerCase()).filter(Boolean)
  );
  const found = [];
  const text = String(typeof raw === "string" ? raw : raw?.text || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "");
  const pairRegex = /\b([A-Za-z]+)[ -]([A-Za-z]+)\b/g;
  let m;
  while ((m = pairRegex.exec(text)) !== null && found.length < count) {
    const p = gcpPrefixByLower.get(m[1].toLowerCase());
    const n = gcpNounByLower.get(m[2].toLowerCase());
    if (p && n) {
      const candidate = `${p} ${n}`;
      const lower = candidate.toLowerCase();
      if (candidate.length <= 20 && !excludeLower.has(lower) && !found.includes(candidate)) {
        found.push(candidate);
        excludeLower.add(lower);
      }
    }
  }
  if (found.length < count) {
    for (const extra of generateStyleNames(id, [...excludeLower], count - found.length, history)) {
      if (!found.includes(extra)) found.push(extra);
    }
  }
  return found.slice(0, count);
}
