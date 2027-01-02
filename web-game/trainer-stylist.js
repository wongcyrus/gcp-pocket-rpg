import { ACCESSORIES, HAIRSTYLES, PATTERNS, STARTERS, TONES, TRAINERS, designId, trainerDesign } from "./trainer-avatars.js";

export const traitChoices = { hair: HAIRSTYLES, tone: TONES, pattern: PATTERNS, gear: ACCESSORIES };
const colors = {
  navy: "243b60", teal: "168586", mint: "70dbb1", plum: "803969", black: "20232a", white: "f3f4f6",
  gray: "737986", grey: "737986", blue: "337bc4", green: "27966a", red: "cf454c", pink: "dc709d",
  purple: "825bb1", orange: "e7893d", yellow: "e7c54c", brown: "805239", cyan: "29becf", gold: "f5ac1c",
  amber: "edab39", indigo: "6268b9", coral: "f47871", silver: "bac5cf", violet: "956fce", lavender: "b19bd9",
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

export function readStylistEdit(raw, current, request) {
  const text = String(raw || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  // Accept a single, flat edit, optionally surrounded by a sentence or a Markdown fence.
  const object = /^[^{}[\]]*(\{[^{}]*\})[^{}[\]]*$/.exec(text);
  if (!object) return null;
  let edit;
  try { edit = JSON.parse(object[1]); } catch { return null; }
  const draft = trainerDesign(current);
  let reply = "";
  for (const [key, value] of Object.entries(edit)) {
    if (typeof value !== "string") return null;
    const name = value.trim().toLowerCase();
    if (key === "reply") reply = value.replace(/\s+/g, " ").trim().slice(0, 160);
    else if (Object.hasOwn(traitChoices, key)) {
      const i = traitChoices[key].findIndex(label => label.toLowerCase() === name);
      if (i < 0) return null;
      if (key !== "tone" || skinWords.test(request)) draft[key] = String(i);
    } else if (key === "base" && TRAINERS.some(t => t.id === name)) draft.base = name;
    else if (key === "jacket" || key === "head") {
      const color = hexColor(name);
      if (typeof color !== "string") return null;
      draft[key] = color;
    } else return null;
  }
  const id = designId(draft);
  return id && id !== current ? { id, source: "gemma4", reply } : null;
}

function matchRole(text) {
  const words = ` ${text.replace(/[^a-z]+/g, " ")} `;
  return STARTERS.find(s => [s.name.toLowerCase(), ...s.aliases].some(alias =>
    alias === "it" ? /^(?:an? )?it[.!?]?$|\bit (?:look|style|outfit|trainer|student|support)\b/.test(text) :
      words.includes(` ${alias} `)));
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
  const edit = theme ? { jacket: theme.jacket, pattern: theme.pattern, gear: theme.gear } : {};
  for (const [key, options] of Object.entries(traitChoices)) {
    if (key === "tone" && !skinWords.test(text)) continue;
    const index = options.findLastIndex(label => new RegExp(`\\b${label.toLowerCase()}\\b`).test(text));
    if (index !== -1) edit[key] = String(index);
  }
  if (/\b(?:striped|stripy)\b/.test(text)) edit.pattern = "1";
  if (/\b(?:checked|checkered|plaid)\b/.test(text)) edit.pattern = "2";
  if (/\b(?:dotted|polka dots)\b/.test(text)) edit.pattern = "3";
  if (/\bbackpack\b/.test(text)) edit.gear = "5";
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
    const seed = Array.from(text).reduce((n, c) => n + c.codePointAt(0), 0);
    const palette = themeLooks[seed % themeLooks.length];
    Object.assign(edit, palette.jacket === draft.jacket ? themeLooks[(seed + 1) % themeLooks.length] : palette);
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
