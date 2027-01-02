export const TRAINERS = [
  { id: "cyan", name: "Cyan Cap", look: "sky-blue cap and cyan jacket", colors: ["cyan", "blue", "aqua", "藍", "青"] },
  { id: "amber", name: "Amber Spark", look: "swept hair and a golden jacket", colors: ["amber", "gold", "golden", "yellow", "orange", "黃", "金", "橙"] },
  { id: "rose", name: "Rose Bloom", look: "rounded dark hair and a pink outfit", colors: ["rose", "pink", "粉紅", "粉色"] },
  { id: "emerald", name: "Emerald Scout", look: "spiky hair and a green jacket", colors: ["emerald", "teal", "green", "綠"] },
  { id: "indigo", name: "Indigo Ace", look: "violet cap and an indigo jacket", colors: ["indigo", "purple", "violet", "靛", "紫"] },
  { id: "coral", name: "Coral Dash", look: "swept brown hair and a red jacket", colors: ["coral", "red", "scarlet", "珊瑚", "紅"] },
];

const byId = new Map(TRAINERS.map((trainer) => [trainer.id, trainer]));
const palettes = {
  cyan: ["1c549c", "2cccf0"], amber: ["f5ac1c", "384c6c"], rose: ["b42c64", "44384c"],
  emerald: ["0e946c", "304854"], indigo: ["8c94fa", "6068ec"], coral: ["f45c68", "5c4054"],
};
export const TONES = ["Original", "Golden", "Brown", "Deep brown", "Warm tan", "Olive"];
export const PATTERNS = ["Solid", "Stripes", "Checks", "Dots", "Diagonal", "Pinstripes", "Varsity trim", "Chevron", "Tech grid"];
export const HAIRSTYLES = ["Cap", "Swept hair", "Bob", "Spikes", "Twin buns", "Ponytail", "Mohawk", "Knit beanie", "Long waves", "Curly afro", "Beret", "Bucket hat"];
export const ACCESSORIES = ["None", "Headset", "Glasses", "Visor", "Scarf", "Daypack", "Bow", "ID lanyard", "Cat headphones", "Messenger bag", "Crown"];
export const STARTERS = [
  { name: "HKIIT Student", aliases: ["hkiit", "hkiit student", "ive", "ive student", "vtc", "vtc student", "lee wai lee", "lwl"], base: "cyan", jacket: "168586", head: "243b60", hair: "7", pattern: "8", gear: "7" },
  { name: "Design Student", aliases: ["design", "design student", "designer", "hkdi", "hkdi student", "fashion", "fashion student", "creative student"], base: "rose", jacket: "d85b75", head: "803969", hair: "10", pattern: "7", gear: "9" },
  { name: "IT Student", aliases: ["it student", "cs", "cs student", "computer science", "computing", "software student", "coding student"], base: "indigo", jacket: "28466a", head: "337bc4", hair: "8", pattern: "6", gear: "7" },
  { name: "IT Support", aliases: ["it", "tech support", "help desk", "sysadmin"], jacket: "28466a", pattern: "2", gear: "1" },
  { name: "Cloud Engineer", aliases: ["cloud", "cloud architect", "cloud student", "sre", "devops", "platform engineer"], base: "cyan", jacket: "439bc2", head: "1c549c", hair: "0", pattern: "6", gear: "5" },
  { name: "Data Scientist", aliases: ["data", "data analyst", "scientist", "ai", "ai student", "ml", "machine learning"], base: "amber", jacket: "e0ddd4", head: "384c6c", hair: "9", pattern: "8", gear: "2" },
  { name: "Network Technician", aliases: ["network", "network engineer", "network tech", "cyber", "cybersecurity", "security"], base: "amber", jacket: "f2a141", head: "20232a", hair: "3", pattern: "4", gear: "3" },
  { name: "Creative Coder", aliases: ["coder", "developer", "programmer", "software engineer", "game dev", "hacker"], base: "indigo", jacket: "9659bf", head: "6068ec", hair: "5", pattern: "5", gear: "8" },
  { name: "Field Explorer", aliases: ["explorer", "scout", "adventurer", "hiker", "ranger", "skater"], base: "emerald", jacket: "698957", head: "304854", hair: "11", pattern: "0", gear: "9" },
  { name: "Studio Artist", aliases: ["artist", "illustrator", "painter"], jacket: "d85b75", pattern: "3", gear: "6" },
  { name: "Arcade Ace", aliases: ["gamer", "retro gamer", "esports", "arcade", "streamer", "champion"], base: "coral", jacket: "31b9aa", head: "f45c68", hair: "3", pattern: "7", gear: "8" },
];
const defaultHair = { cyan: "0", amber: "1", rose: "2", emerald: "3", indigo: "0", coral: "1" };
const recipe = /^([a-z]+)\.([0-9a-f]{6})\.([0-9a-f]{6})\.([0-5])\.([0-8])\.(?:([0-9]|1[01]))(?:\.([1-9]|10))?$/;
const storageKey = "gcp_rpg_trainer_avatar";
export function trainerDesign(id) {
  if (byId.has(id)) {
    const [jacket, head] = palettes[id];
    return { base: id, jacket, head, tone: "0", pattern: "0", hair: defaultHair[id], gear: "0" };
  }
  const m = typeof id === "string" && id.length <= 31 && recipe.exec(id);
  return m && m[0] === id && byId.has(m[1])
    ? { base: m[1], jacket: m[2], head: m[3], tone: m[4], pattern: m[5], hair: m[6], gear: m[7] || "0" } : null;
}
export const knownTrainer = (id) => Boolean(trainerDesign(id));
export function designId({ base, jacket, head, tone, pattern, hair, gear }) {
  const id = `${base}.${jacket}.${head}.${tone}.${pattern}.${hair}${gear === "0" ? "" : "." + gear}`;
  if (!trainerDesign(id)) return null;
  return gear === "0" && tone === "0" && pattern === "0" && hair === defaultHair[base] && jacket === palettes[base][0] && head === palettes[base][1] ? base : id;
}
export function describeTrainer(id) {
  if (byId.has(id)) return byId.get(id);
  const d = trainerDesign(id);
  return d && { id, name: "Custom trainer", look: `${byId.get(d.base).name} base · ${PATTERNS[d.pattern]} outfit #${d.jacket} · ${HAIRSTYLES[d.hair]} #${d.head} · ${TONES[d.tone]} skin tone${d.gear === "0" ? "" : " · " + ACCESSORIES[d.gear]}` };
}
export function matchTrainerStarter(description, current) {
  const theme = description.trim().toLowerCase().replace(/^(?:an? |the )/, "").replace(/[.!?]+$/, "")
    .replace(/ (?:look|style|outfit|trainer)$/, "");
  const starter = STARTERS.find(s => s.name.toLowerCase() === theme || s.aliases.includes(theme));
  const draft = trainerDesign(current);
  return starter && draft ? { id: designId({ ...draft, ...starter }), source: "starter", name: starter.name } : null;
}
export const trainerSprite = (base) => `./assets/overworld/characters/student_${byId.has(base) ? base : "cyan"}.png`;

export function initialTrainerPreview() {
  // Older clients stored both random defaults and chosen looks here. Neither is a confirmed account choice.
  try {
    const saved = localStorage.getItem(storageKey);
    if (knownTrainer(saved)) return saved;
  } catch { /* Storage may be unavailable. */ }
  return TRAINERS[Math.floor(Math.random() * TRAINERS.length)].id;
}

export function matchTrainerColor(description) {
  const words = description.toLowerCase().match(/[a-z]+/g) || [];
  return TRAINERS.find(({ colors }) => colors.some((c) =>
    /^[a-z]+$/.test(c) ? words.includes(c) : description.includes(c)))?.id ?? null;
}
