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
  },
  pattern: {
    plain: "Solid", striped: "Stripes", stripy: "Stripes",
    checked: "Checks", checkered: "Checks", plaid: "Checks",
    dotted: "Dots", polka: "Dots", "polka dots": "Dots", pinstripe: "Pinstripes",
  },
  gear: {
    nothing: "None", "no accessory": "None", headphones: "Headset", earphones: "Headset",
    spectacles: "Glasses", shades: "Glasses", sunglasses: "Glasses",
    backpack: "Daypack", bag: "Daypack", pack: "Daypack", ribbon: "Bow",
  },
};
const colorWords = new RegExp(`#(?:[a-f0-9]{6}|[a-f0-9]{3})\\b|\\b(?:${Object.keys(colors).join("|")}|golden)\\b`, "gi");
const headWords = /\b(?:hair|cap|hat|beanie|ponytail|bob|buns|mohawk|spikes)\b/i;
const gearOff = /\b(?:no|without|remove|lose|drop|take off)\s+(?:(?:the|my|that|those|any)\s+)?(?:accessor(?:y|ies)|gear|headset|glasses|visor|scarf|daypack|backpack|bow)\b/i;
const skinWords = /\b(?:skin|complexion)\b|膚色|肤色/i;
const themeLooks = [
  { words: /\b(?:astronaut|space|galaxy|star\w*|cosmic|moon|night)\b/i, jacket: "545495", gear: "3", pattern: "3" },
  { words: /\b(?:ocean|sea|sailor|water|marine|surf\w*)\b/i, jacket: "287d99", gear: "4", pattern: "1" },
  { words: /\b(?:forest|garden\w*|plant|nature|botan\w*|woodland)\b/i, jacket: "58835b", gear: "5", pattern: "2" },
  { words: /\b(?:neon|cyber\w*|robot\w*|futur\w*)\b/i, jacket: "2caeb7", gear: "3", pattern: "4" },
  { words: /\b(?:winter|snow\w*|ice|mountain)\b/i, jacket: "7db4d2", gear: "4", pattern: "5" },
];
const openPalettes = [
  { jacket: "545495", head: "2cccf0", hair: "5", pattern: "3", gear: "3" },
  { jacket: "287d99", head: "f5ac1c", hair: "1", pattern: "1", gear: "4" },
  { jacket: "58835b", head: "805239", hair: "7", pattern: "2", gear: "5" },
  { jacket: "2caeb7", head: "803969", hair: "3", pattern: "4", gear: "3" },
  { jacket: "7db4d2", head: "243b60", hair: "2", pattern: "5", gear: "4" },
  { jacket: "d85b75", head: "44384c", hair: "4", pattern: "3", gear: "6" },
  { jacket: "f2a141", head: "304854", hair: "6", pattern: "4", gear: "1" },
  { jacket: "9659bf", head: "bac5cf", hair: "2", pattern: "5", gear: "2" },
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
  if (/\bbeanie\b/.test(text)) edit.hair = "7";
  if (/\bbuns\b/.test(text)) edit.hair = "4";
  if (/\bspiky\b/.test(text)) edit.hair = "3";
  if (/\bswept\b/.test(text)) edit.hair = "1";
  if (/\b(?:backpack|bag)\b/.test(text)) edit.gear = "5";
  if (/\b(?:headphones|earphones)\b/.test(text)) edit.gear = "1";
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
