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

export const STYLE_PREFIXES = [
  "Jade", "Azure", "Silver", "Coral", "Amber", "Lunar", "Solar", "Violet",
  "Cobalt", "Cyan", "Teal", "Mint", "Emerald", "Verdant", "Plum", "Rose",
  "Velvet", "Crimson", "Golden", "Topaz", "Indigo", "Nova", "Scarlet", "Olive",
  "Sky", "Aqua", "Turquoise", "Maroon", "Magenta", "Peach", "Slate", "Charcoal",
  "Cosmic", "Neon", "Pixel", "Retro", "Studio", "Arcade", "Summit", "Harbor",
  "Breeze", "Prism", "Quartz", "Zephyr", "Orbit",
];

export const STYLE_NOUNS = [
  "Otter", "Fox", "Heron", "Swift", "Panda", "Finch", "Robin", "Koala",
  "Circuit", "Vector", "Beacon", "Spark", "Canvas", "Router", "Scout", "Pulse",
  "Glider", "Falcon", "Lynx", "Comet", "Badger", "Crane", "Dolphin", "Eagle",
  "Ferret", "Gecko", "Hawk", "Ibis", "Jaguar", "Kestrel", "Lemur", "Marten",
  "Narwhal", "Ocelot", "Pelican", "Quail", "Raven", "Starling", "Toucan", "Viper",
  "Walrus", "Yak", "Zebra", "Cipher", "Matrix", "Nexus", "Packet", "Relay",
  "Vertex", "Vortex", "Widget",
];

const prefixByLower = new Map(STYLE_PREFIXES.map(p => [p.toLowerCase(), p]));
const nounByLower = new Map(STYLE_NOUNS.map(n => [n.toLowerCase(), n]));

export function isCuratedTrainerName(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 20 || !/^[A-Za-z]+(?:[ -][A-Za-z]+)$/.test(trimmed)) return false;
  const parts = trimmed.split(/[ -]+/);
  return parts.length === 2 && prefixByLower.get(parts[0].toLowerCase()) === parts[0] &&
    nounByLower.get(parts[1].toLowerCase()) === parts[1];
}

const BASE_PREFIX_POOLS = {
  cyan: ["Cyan", "Azure", "Sky", "Cobalt", "Aqua", "Teal", "Breeze", "Harbor"],
  amber: ["Amber", "Solar", "Golden", "Topaz", "Peach", "Summit", "Quartz", "Breeze"],
  rose: ["Rose", "Plum", "Velvet", "Coral", "Crimson", "Magenta", "Studio", "Prism"],
  emerald: ["Emerald", "Jade", "Mint", "Verdant", "Olive", "Teal", "Harbor", "Summit"],
  indigo: ["Indigo", "Lunar", "Violet", "Nova", "Cosmic", "Orbit", "Cobalt", "Slate"],
  coral: ["Coral", "Scarlet", "Crimson", "Arcade", "Neon", "Pixel", "Solar", "Zephyr"],
};

const GEAR_NOUN_POOLS = {
  "0": ["Spark", "Fox", "Otter", "Heron", "Swift", "Panda", "Falcon", "Comet"],
  "1": ["Circuit", "Pulse", "Relay", "Packet", "Router", "Falcon", "Fox", "Vertex"],
  "2": ["Vector", "Cipher", "Matrix", "Vertex", "Heron", "Raven", "Lynx", "Crane"],
  "3": ["Beacon", "Vortex", "Comet", "Glider", "Hawk", "Kestrel", "Swift", "Eagle"],
  "4": ["Scout", "Finch", "Robin", "Otter", "Crane", "Starling", "Badger", "Marten"],
  "5": ["Beacon", "Scout", "Nexus", "Router", "Otter", "Panda", "Falcon", "Dolphin"],
  "6": ["Canvas", "Spark", "Koala", "Finch", "Heron", "Toucan", "Dolphin", "Starling"],
  "7": ["Circuit", "Packet", "Nexus", "Router", "Beacon", "Otter", "Fox", "Falcon"],
  "8": ["Pulse", "Spark", "Comet", "Vortex", "Lynx", "Fox", "Koala", "Starling"],
  "9": ["Canvas", "Vector", "Scout", "Glider", "Heron", "Finch", "Robin", "Ocelot"],
  "10": ["Vertex", "Beacon", "Falcon", "Eagle", "Hawk", "Comet", "Starling", "Phoenix" in nounByLower ? "Phoenix" : "Kestrel"],
};

function colorPrefixForHex(hex) {
  const c = Object.keys(colors).find(k => colors[k] === hex);
  const map = {
    navy: "Cobalt", teal: "Teal", mint: "Mint", plum: "Plum", black: "Charcoal", white: "Quartz",
    gray: "Slate", grey: "Slate", blue: "Azure", green: "Emerald", red: "Crimson", pink: "Rose",
    purple: "Violet", orange: "Amber", yellow: "Golden", brown: "Topaz", cyan: "Cyan", gold: "Golden",
    amber: "Amber", indigo: "Indigo", coral: "Coral", silver: "Silver", violet: "Violet", lavender: "Violet",
    cobalt: "Cobalt", crimson: "Crimson", scarlet: "Scarlet", charcoal: "Charcoal", slate: "Slate",
    olive: "Olive", sky: "Sky", aqua: "Aqua", turquoise: "Turquoise", maroon: "Maroon",
    magenta: "Magenta", peach: "Peach", beige: "Quartz", cream: "Quartz", tan: "Topaz", khaki: "Olive",
  };
  return map[c] || null;
}

export function generateStyleNames(id, exclude = [], count = 5) {
  const d = trainerDesign(id) || trainerDesign("cyan");
  const excludeLower = new Set(
    (Array.isArray(exclude) ? exclude : []).map(n => String(n || "").trim().toLowerCase()).filter(Boolean)
  );
  const prefixes = [];
  const addPrefix = (p) => { if (p && prefixByLower.has(p.toLowerCase()) && !prefixes.includes(p)) prefixes.push(p); };
  addPrefix(colorPrefixForHex(d.jacket));
  addPrefix(colorPrefixForHex(d.head));
  for (const p of BASE_PREFIX_POOLS[d.base] || BASE_PREFIX_POOLS.cyan) addPrefix(p);
  if (d.pattern === "1" || d.pattern === "4") addPrefix("Prism");
  if (d.pattern === "2" || d.pattern === "5") addPrefix("Pixel");
  if (d.pattern === "3") addPrefix("Studio");
  for (const p of STYLE_PREFIXES) addPrefix(p);

  const nouns = [];
  const addNoun = (n) => { if (n && nounByLower.has(n.toLowerCase()) && !nouns.includes(n)) nouns.push(n); };
  for (const n of GEAR_NOUN_POOLS[d.gear] || GEAR_NOUN_POOLS["0"]) addNoun(n);
  for (const n of STYLE_NOUNS) addNoun(n);

  const styleKey = `${d.base}.${d.jacket}.${d.head}.${d.pattern}.${d.hair}.${d.gear}#${excludeLower.size}`;
  let seed = 2166136261;
  for (const ch of styleKey) seed = Math.imul(seed ^ ch.codePointAt(0), 16777619) >>> 0;

  const picked = [];
  const topPrefixes = prefixes.slice(0, 12);
  const topNouns = nouns.slice(0, 14);
  const totalTop = topPrefixes.length * topNouns.length;
  for (let i = 0; i < totalTop && picked.length < count; i++) {
    const idx = (seed + i * 17) % totalTop;
    const p = topPrefixes[idx % topPrefixes.length];
    const n = topNouns[Math.floor(idx / topPrefixes.length) % topNouns.length];
    const candidate = `${p} ${n}`;
    const lower = candidate.toLowerCase();
    if (!excludeLower.has(lower) && !picked.includes(candidate)) {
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
    if (!excludeLower.has(lower) && !picked.includes(candidate)) {
      picked.push(candidate);
      excludeLower.add(lower);
    }
  }
  return picked;
}

export function extractStyleNames(raw, id = "cyan", exclude = [], count = 5) {
  const excludeLower = new Set(
    (Array.isArray(exclude) ? exclude : []).map(n => String(n || "").trim().toLowerCase()).filter(Boolean)
  );
  const found = [];
  const text = String(typeof raw === "string" ? raw : raw?.text || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "");
  const pairRegex = /\b([A-Za-z]+)[ -]([A-Za-z]+)\b/g;
  let m;
  while ((m = pairRegex.exec(text)) !== null && found.length < count) {
    const p = prefixByLower.get(m[1].toLowerCase());
    const n = nounByLower.get(m[2].toLowerCase());
    if (p && n) {
      const candidate = `${p} ${n}`;
      const lower = candidate.toLowerCase();
      if (!excludeLower.has(lower) && !found.includes(candidate)) {
        found.push(candidate);
        excludeLower.add(lower);
      }
    }
  }
  if (found.length < count) {
    for (const extra of generateStyleNames(id, [...excludeLower], count - found.length)) {
      if (!found.includes(extra)) found.push(extra);
    }
  }
  return found.slice(0, count);
}
