export const TRAINERS = [
  { id: "cyan", name: "Cyan Cap", look: "sky-blue cap and cyan jacket", colors: ["cyan", "blue", "aqua", "藍", "青"] },
  { id: "amber", name: "Amber Spark", look: "swept hair and a golden jacket", colors: ["amber", "gold", "golden", "yellow", "orange", "黃", "金", "橙"] },
  { id: "rose", name: "Rose Bloom", look: "rounded dark hair and a pink outfit", colors: ["rose", "pink", "粉紅", "粉色"] },
  { id: "emerald", name: "Emerald Scout", look: "spiky hair and a green jacket", colors: ["emerald", "teal", "green", "綠"] },
  { id: "indigo", name: "Indigo Ace", look: "violet cap and an indigo jacket", colors: ["indigo", "purple", "violet", "靛", "紫"] },
  { id: "coral", name: "Coral Dash", look: "swept brown hair and a red jacket", colors: ["coral", "red", "scarlet", "珊瑚", "紅"] },
];

const byId = new Map(TRAINERS.map((trainer) => [trainer.id, trainer]));
const storageKey = "gcp_rpg_trainer_avatar";
export const knownTrainer = (id) => byId.has(id);
export const trainerSprite = (id) =>
  `./assets/overworld/characters/student_${knownTrainer(id) ? id : "cyan"}.png`;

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
