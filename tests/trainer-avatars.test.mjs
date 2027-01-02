import test from "node:test";
import assert from "node:assert/strict";
import {
  STARTERS,
  describeTrainer,
  designId,
  knownTrainer,
  matchTrainerStarter,
  trainerDesign,
} from "../web-game/trainer-avatars.js";
import {
  APPLY_TRAINER_LOOK_TOOL,
  describeEdit,
  localStylistDraft,
  matchRole,
  readStylistEdit,
} from "../web-game/trainer-stylist.js";

test("campus personas HKIIT student, design student, IT student, and cloud engineer produce distinct designs", () => {
  const prompts = [
    "HKIIT student",
    "design student",
    "IT student",
    "cloud engineer",
    "a mint striped jacket with a plum cap",
  ];
  let current = "cyan";
  const ids = new Set();
  const descriptions = new Set();

  for (const prompt of prompts) {
    const res = localStylistDraft(prompt, current);
    assert.ok(knownTrainer(res.id), `Expected valid trainer ID for "${prompt}", got ${res.id}`);
    assert.notEqual(res.id, current, `"${prompt}" must change the preview from ${current}`);
    const desc = describeTrainer(res.id);
    assert.ok(desc?.look, `Expected readable description for ${res.id}`);
    ids.add(res.id);
    descriptions.add(desc.look);
    current = res.id;
  }

  assert.equal(ids.size, prompts.length, "Every prompt must produce a unique trainer design ID");
  assert.equal(descriptions.size, prompts.length, "Every prompt must produce a unique trainer description");

  assert.equal(matchRole("HKIIT student")?.name, "HKIIT Student");
  assert.equal(matchRole("IVE student")?.name, "HKIIT Student");
  assert.equal(matchRole("design student")?.name, "Design Student");
  assert.equal(matchRole("HKDI student")?.name, "Design Student");
  assert.equal(matchRole("IT student")?.name, "IT Student");
  assert.equal(matchRole("IT look")?.name, "IT Support");
});

test("readStylistEdit supports native apply_trainer_look tool calls and common trait/color synonyms", () => {
  assert.equal(APPLY_TRAINER_LOOK_TOOL.function.name, "apply_trainer_look");
  assert.ok(APPLY_TRAINER_LOOK_TOOL.function.parameters.properties.preset.enum.includes("HKIIT Student"));
  assert.ok(APPLY_TRAINER_LOOK_TOOL.function.parameters.properties.preset.enum.includes("Design Student"));

  const toolResponse = {
    text: "Ready for your HKDI studio crit!",
    toolCalls: [
      {
        name: "apply_trainer_look",
        arguments: {
          preset: "Design Student",
          jacket: "coral",
          pattern: "polka dots",
          hair: "buns",
          gear: "ribbon",
        },
      },
    ],
  };
  const parsed = readStylistEdit(toolResponse, "cyan", "design student with coral polka dots");
  assert.ok(parsed);
  assert.equal(parsed.source, "gemma4");
  assert.equal(parsed.reply, "Ready for your HKDI studio crit!");
  const design = trainerDesign(parsed.id);
  assert.equal(design.base, "rose");
  assert.equal(design.jacket, "f47871");
  assert.equal(design.pattern, "3");
  assert.equal(design.hair, "4");
  assert.equal(design.gear, "6");

  // Synonyms in flat JSON
  const synonymEdit = readStylistEdit(
    '{"jacket":"cobalt","head":"charcoal","hair":"beanie","pattern":"checkered","gear":"backpack","reply":"Campus ready!"}',
    "cyan",
    "cobalt checkered jacket with a charcoal beanie and backpack"
  );
  assert.deepEqual(synonymEdit, {
    id: "cyan.1c549c.304854.0.2.7.5",
    source: "gemma4",
    reply: "Campus ready!",
  });
});

test("multi-turn stylist conversation edits iteratively and supports undo", () => {
  const history = [];
  let draft = "cyan";

  // Turn 1: HKIIT student
  const turn1 = localStylistDraft("HKIIT student", draft, history);
  history.push({ request: "HKIIT student", before: draft, id: turn1.id, reply: turn1.reply });
  draft = turn1.id;
  assert.equal(trainerDesign(draft).jacket, "168586");
  assert.equal(trainerDesign(draft).hair, "7");
  assert.equal(trainerDesign(draft).gear, "5");

  // Turn 2: give me a mint striped jacket
  const turn2 = localStylistDraft("give me a mint striped jacket", draft, history);
  history.push({ request: "give me a mint striped jacket", before: draft, id: turn2.id, reply: turn2.reply });
  draft = turn2.id;
  assert.equal(trainerDesign(draft).jacket, "70dbb1");
  assert.equal(trainerDesign(draft).pattern, "1");
  assert.equal(trainerDesign(draft).hair, "7", "Turn 2 must preserve Knit beanie from Turn 1");
  assert.equal(trainerDesign(draft).gear, "5", "Turn 2 must preserve Daypack from Turn 1");

  // Turn 3: switch to glasses and darker hair
  const beforeTurn3 = draft;
  const turn3 = localStylistDraft("switch to glasses and darker hair", draft, history);
  history.push({ request: "switch to glasses and darker hair", before: draft, id: turn3.id, reply: turn3.reply });
  draft = turn3.id;
  assert.equal(trainerDesign(draft).jacket, "70dbb1", "Turn 3 must preserve mint jacket from Turn 2");
  assert.equal(trainerDesign(draft).gear, "2", "Turn 3 must switch accessory to Glasses");
  assert.notEqual(trainerDesign(draft).head, trainerDesign(beforeTurn3).head, "Turn 3 must darken hair/cap color");

  // Turn 4: undo
  const turn4 = localStylistDraft("undo", draft, history);
  assert.equal(turn4.id, beforeTurn3, "Undo must restore the exact look before Turn 3");
  assert.ok(describeEdit("cyan", turn3.id).startsWith("Preview:"));
});

test("STARTERS all produce valid trainer designs via matchTrainerStarter", () => {
  for (const starter of STARTERS) {
    const matched = matchTrainerStarter(starter.name, "cyan");
    assert.ok(matched, `Starter ${starter.name} should match`);
    assert.ok(knownTrainer(matched.id), `Starter ${starter.name} produced invalid id ${matched.id}`);
    assert.equal(designId(trainerDesign(matched.id)), matched.id);
  }
});
