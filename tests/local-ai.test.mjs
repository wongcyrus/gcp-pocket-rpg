import test from "node:test";
import assert from "node:assert/strict";
import { createLocalAiManager } from "../web-game/local-ai.js";
import { trainerDesign } from "../web-game/trainer-avatars.js";
import { localStylistDraft } from "../web-game/trainer-stylist.js";

function createTestAi({ loadEngine, ...options }) {
  class ModelWorker {
    requests = new Map();
    reply(data) { this.onmessage({ data }); }
    async postMessage({ type, id, prompt, opts }) {
      if (type === "init") {
        this.model = await loadEngine((progress, label) => this.reply({ type: "progress", progress, label }));
        this.reply({ type: "ready" });
      } else if (type === "generate") {
        try {
          const result = this.model.generate(prompt, opts);
          this.requests.set(id, result);
          this.reply({ type: "result", id, text: await result });
        } catch (err) {
          this.reply({ type: "error", id, message: err.message });
        } finally { this.requests.delete(id); }
      } else if (type === "cancel") {
        this.requests.get(id)?.cancel?.();
        this.requests.delete(id);
      }
    }
  }
  return createLocalAiManager({ ...options, WorkerCtor: ModelWorker });
}

test("trainer stylist uses on-device inference only when ready and never accepts arbitrary output", async () => {
  let result = 'Try this outfit:\n```json\n{"jacket":"#ABC","hair":"Ponytail","pattern":"Diagonal","gear":"Visor"}\n```\nKeep editing!', attempts = 0;
  const current = "amber.179fe2.426040.3.1.2";
  const ai = createTestAi({ navigator: { gpu: { requestAdapter() {} } }, loadEngine: async () => ({
    generate(prompt, { systemPrompt }) {
      attempts++;
      assert.match(systemPrompt, /"head":"426040"/);
      assert.match(systemPrompt, /"tone":"Deep brown"/);
      assert.ok(prompt.startsWith("New request:") && prompt.length < 300);
      return Promise.resolve(result);
    },
  }) });
  assert.equal((await ai.suggestTrainer("blue cap", current)).id, "amber.179fe2.337bc4.3.1.0");
  assert.equal(attempts, 0);
  await ai.startBackgroundLoad();
  assert.deepEqual(await ai.suggestTrainer("a deeper shade than this".repeat(12), current),
    { id: "amber.aabbcc.426040.3.4.5.3", source: "gemma4", reply: "" });
  for (result of ['{"jacket":"123456","head":"not-a-color"}', '{"tone":"unknown"}', '{"base":"rose","extra":"x"}',
    '[{"gear":"Glasses"}]', '{"gear":"Headset"} or {"gear":"Glasses"}', "rose"]) {
    const fallback = await ai.suggestTrainer("surprise me", current);
    assert.equal(fallback.source, "local");
    assert.notEqual(fallback.id, current);
    assert.equal(trainerDesign(fallback.id).tone, "3");
  }
  assert.equal(attempts, 13, "each malformed response gets one repair attempt");
  ai.dispose();
});

test("IT look prefers a usable model design, otherwise previews a clearly attributed role starter", async () => {
  const current = "coral.123abc.6f4321.3.3.4.6";
  let raw = "A smart outfit would look good.";
  const ai = createTestAi({ navigator: { gpu: { requestAdapter() {} } }, loadEngine: async () => ({
    generate: async () => raw,
  }) });
  const starter = localStylistDraft("IT look", current);
  assert.equal(starter.id, "coral.28466a.6f4321.3.2.4.1");
  assert.deepEqual(await ai.suggestTrainer("IT look", current), starter);
  await ai.startBackgroundLoad();
  assert.deepEqual(await ai.suggestTrainer("an IT look!", current), starter);
  raw = '{"gear":"Bow"}'; // No change to this draft; still give the requested theme a preview.
  assert.deepEqual(await ai.suggestTrainer("IT look", current), starter);
  raw = '{"jacket":"navy","tone":"Golden","gear":"Glasses"}';
  assert.deepEqual(await ai.suggestTrainer("IT look", current),
    { id: "coral.243b60.6f4321.3.3.4.2", source: "gemma4", reply: "" });
  raw = "{}";
  const lighter = trainerDesign((await ai.suggestTrainer("make it brighter", current)).id);
  assert.notEqual(lighter.jacket, "123abc");
  assert.deepEqual({ ...lighter, jacket: "123abc" }, trainerDesign(current));
  ai.dispose();
});

test("follow-ups use the edited preview and bounded chat history; device failure still applies the requested traits", async () => {
  const promptLog = [];
  let raw = "oops";
  const ai = createTestAi({ navigator: { gpu: { requestAdapter() {} } }, loadEngine: async () => ({
    generate(prompt, opts) {
      promptLog.push([prompt, opts.systemPrompt]);
      if (raw === null) throw Error("device lost");
      if (prompt.includes("one valid edit only")) return '{"gear":"Visor","reply":"A visor for orbit!"}';
      return raw;
    },
  }) });
  await ai.startBackgroundLoad();
  const current = "rose.123abc.6f4321.2.1.5.4";
  const history = ["sentinel-oldest", "space cadet", "mint sleeves", "keep the scarf"].map(request => ({ request, before: "rose", id: current, reply: "Here is a look." }));
  const result = await ai.suggestTrainer("now add a visor", current, history);
  assert.deepEqual(result, { id: "rose.123abc.6f4321.2.1.5.3", reply: "A visor for orbit!", source: "gemma4" });
  assert.match(promptLog[0][0], /space cadet.*keep the scarf/s);
  assert.doesNotMatch(promptLog[0][0], /sentinel-oldest/);
  assert.match(promptLog[0][1], /"jacket":"123abc"/);
  raw = null;
  const next = await ai.suggestTrainer("remove the visor and add a plum cap", result.id, history);
  assert.deepEqual(trainerDesign(next.id), { ...trainerDesign(result.id), gear: "0", hair: "0", head: "803969" });
  assert.equal(next.source, "local");
  assert.equal(await ai.suggestTrainer("  ", current), null);
  ai.dispose();
});

test("a timed-out Gemma request still creates a valid character and the next turn edits that same character", async () => {
  let cancelCount = 0, hang = true;
  const ai = createTestAi({ timeoutMs: 15, navigator: { gpu: { requestAdapter() {} } }, loadEngine: async () => ({
    generate() {
      return hang ? Object.assign(new Promise(() => {}), { cancel: () => cancelCount++ }) :
        Promise.resolve('{"hair":"Twin buns","reply":"How about twin buns?"}');
    },
  }) });
  await ai.startBackgroundLoad();
  const keepNodeAwake = setTimeout(() => {}, 500);
  try {
    const first = await ai.suggestTrainer("a midnight space explorer with a navy jacket", "rose");
    assert.equal(cancelCount, 1);
    assert.equal(first.source, "local");
    assert.equal(trainerDesign(first.id).jacket, "243b60");
    hang = false;
    const second = await ai.suggestTrainer("keep the outfit, change the hairstyle", first.id);
    assert.equal(second.source, "gemma4");
    assert.deepEqual(trainerDesign(second.id), { ...trainerDesign(first.id), hair: "4" });
  } finally { clearTimeout(keepNodeAwake); ai.dispose(); }
});

test("replyAsNpc grounds Gemma 4 systemPrompt with npcRole, npcBio, and campusLocation", async () => {
  const seenCalls = [];
  const statuses = [];
  const fakeNav = { gpu: { requestAdapter: async () => ({}) } };

  const ai = createTestAi({
    navigator: fakeNav,
    onStatus: (st) => statuses.push({ ...st }),
    loadEngine: async (reportProgress) => {
      reportProgress(0.5, "Downloading model...");
      return {
        async generate(prompt, opts) {
          seenCalls.push({ prompt, opts });
          return "<think>plan reply</think> Welcome to B002 Pacific Coffee! Grab an espresso before tackling Cloud Run.";
        },
        async dispose() {},
      };
    },
  });

  const ok = await ai.startBackgroundLoad();
  assert.equal(ok, true);
  assert.equal(ai.getStatus().status, "ready");
  assert.ok(statuses.some((s) => s.status === "checking"));
  assert.ok(statuses.some((s) => s.status === "loading" && s.progress === 0.5));
  assert.equal(statuses[statuses.length - 1].status, "ready");

  const res = await ai.replyAsNpc({
    npcName: "BARISTA AMY",
    npcRole: "Pacific Coffee Barista at HKDI & IVE (Lee Wai Lee)",
    npcBio: "Fresh espresso at B002 Pacific Coffee before your next HKDI studio sprint!",
    campusLocation: "B002 Pacific Coffee · G/F Plaza (HKDI Wing)",
    floorLoreHint: "French studio Coldefy designed HKDI as a floating white sheet of paper atop 4 towers.",
    zone: "G/F Plaza · 地下廣場",
    caughtCount: 4,
    totalTasks: 26,
    activeTask: "cloudrun-01",
    history: [{ role: "player", text: "Hi Amy!" }],
    message: "What is near here and any Cloud Run tip?",
    fallbackReply: "Fallback line",
  });

  assert.equal(res.source, "gemma4");
  assert.equal(
    res.text,
    "Welcome to B002 Pacific Coffee! Grab an espresso before tackling Cloud Run."
  );
  assert.equal(seenCalls.length, 1);
  const sys = seenCalls[0].opts.systemPrompt;
  assert.match(sys, /BARISTA AMY/);
  assert.match(sys, /Pacific Coffee Barista at HKDI & IVE \(Lee Wai Lee\)/);
  assert.match(sys, /B002 Pacific Coffee · G\/F Plaza \(HKDI Wing\)/);
  assert.match(sys, /Fresh espresso at B002 Pacific Coffee/);
  assert.match(sys, /floating white sheet of paper/i);
  assert.match(sys, /Never discuss politics, protests, or real-world tragedies/i);
  assert.match(sys, /HKDI & IVE \(Lee Wai Lee\) \/ HKIIT/);
  assert.match(sys, /Cantonese|Traditional Chinese/i);
  assert.match(seenCalls[0].prompt, /What is near here and any Cloud Run tip\?/);

  ai.dispose();
});

test("replyAsNpc returns clean fallback when unloaded or WebGPU is unavailable", async () => {
  const ai = createLocalAiManager({
    navigator: {}, // No navigator.gpu
  });

  const beforeLoad = await ai.replyAsNpc({
    npcName: "LRC LIBRARIAN",
    npcRole: "LRC Librarian at HKDI & IVE (Lee Wai Lee)",
    npcBio: "Welcome to D724 Learning Resources Centre!",
    campusLocation: "D724 LRC · 7/F Tabletop (HKDI Wing)",
    message: "Where is LW777?",
    fallbackReply: "LRC LIBRARIAN: Cross the 7/F Link-Bridge east to reach LW777!",
  });
  assert.deepEqual(beforeLoad, {
    text: "LRC LIBRARIAN: Cross the 7/F Link-Bridge east to reach LW777!",
    source: "fallback",
  });

  const ok = await ai.startBackgroundLoad();
  assert.equal(ok, false);
  assert.equal(ai.getStatus().status, "unavailable");

  const afterUnavailable = await ai.replyAsNpc({
    npcName: "LRC LIBRARIAN",
    message: "Any BigQuery tips?",
    fallbackReply: "LRC LIBRARIAN: Check partition expiration in BigQuery Studio.",
  });
  assert.deepEqual(afterUnavailable, {
    text: "LRC LIBRARIAN: Check partition expiration in BigQuery Studio.",
    source: "fallback",
  });
});

test("replyAsNpc falls back cleanly when engine throws or returns empty text", async () => {
  let mode = "throw";
  const ai = createTestAi({
    navigator: { gpu: { requestAdapter: async () => ({}) } },
    loadEngine: async () => ({
      async generate() {
        if (mode === "throw") throw new Error("WebGPU device lost");
        return "<think>only thinking</think>   ";
      },
      async dispose() {},
    }),
  });

  await ai.startBackgroundLoad();
  assert.equal(ai.getStatus().status, "ready");

  const resThrow = await ai.replyAsNpc({
    npcName: "CLOUD LAB MENTOR",
    npcRole: "HKIIT Cloud Lab Mentor",
    npcBio: "Welcome to LW332 Cloud Innovation Centre!",
    campusLocation: "LW332 Cloud Innovation Centre · 3/F IVE",
    message: "Hello!",
    fallbackReply: "CLOUD LAB MENTOR: Welcome to LW332!",
  });
  assert.deepEqual(resThrow, {
    text: "CLOUD LAB MENTOR: Welcome to LW332!",
    source: "fallback",
  });

  mode = "empty";
  const resEmpty = await ai.replyAsNpc({
    npcName: "CLOUD LAB MENTOR",
    message: "Hello again!",
    fallbackReply: "CLOUD LAB MENTOR: Try the 3D tour in LW332!",
  });
  assert.deepEqual(resEmpty, {
    text: "CLOUD LAB MENTOR: Try the 3D tour in LW332!",
    source: "fallback",
  });

  ai.dispose();
});

test("greetAsNpc uses positive temperature, varies greeting angles across calls, and falls back when offline", async () => {
  const calls = [];
  const ai = createTestAi({
    navigator: { gpu: { requestAdapter: async () => ({}) } },
    loadEngine: async () => ({
      async generate(prompt, opts) {
        calls.push({ prompt, opts });
        return `Fresh hello #${calls.length}! Ready to explore 8/F HKIIT?`;
      },
      async dispose() {},
    }),
  });

  // Offline before load -> fallback cleanly
  const offlineRes = await ai.greetAsNpc({
    npcName: "LEADER SORA",
    npcRole: "8/F HKIIT Gym Leader",
    campusLocation: "8/F Tabletop (HKDI Wing)",
    fallbackGreeting: "Static fallback hello!",
  });
  assert.deepEqual(offlineRes, {
    text: "Static fallback hello!",
    source: "fallback",
  });

  await ai.startBackgroundLoad();
  const g1 = await ai.greetAsNpc({
    npcName: "LEADER SORA",
    npcRole: "8/F HKIIT Gym Leader",
    npcBio: "At 8/F Server & HKIIT, Cloud Run awaits!",
    campusLocation: "8/F Tabletop (HKDI Wing)",
    floorLoreHint: "Towers A/B/C/D stand isolated on 3/F-6/F like physical GCP zones.",
    zone: "8/F Tabletop",
    caughtCount: 5,
    totalTasks: 26,
    fallbackGreeting: "Static fallback hello!",
  });
  const g2 = await ai.greetAsNpc({
    npcName: "LEADER SORA",
    npcRole: "8/F HKIIT Gym Leader",
    npcBio: "At 8/F Server & HKIIT, Cloud Run awaits!",
    campusLocation: "8/F Tabletop (HKDI Wing)",
    floorLoreHint: "Towers A/B/C/D stand isolated on 3/F-6/F like physical GCP zones.",
    zone: "8/F Tabletop",
    caughtCount: 5,
    totalTasks: 26,
    fallbackGreeting: "Static fallback hello!",
  });

  assert.equal(g1.source, "gemma4");
  assert.equal(g2.source, "gemma4");
  assert.notEqual(g1.text, g2.text);
  assert.equal(calls.length, 2);
  assert.ok(calls[0].opts.temperature > 0.5, "greetAsNpc must pass positive temperature > 0.5");
  assert.ok(calls[1].opts.temperature > 0.5, "greetAsNpc must pass positive temperature > 0.5");
  assert.notEqual(calls[0].prompt, calls[1].prompt, "consecutive greetAsNpc calls must vary angle & seed");
  assert.match(calls[0].opts.systemPrompt, /LEADER SORA/);
  assert.match(calls[0].opts.systemPrompt, /8\/F Tabletop/);
  assert.match(calls[0].opts.systemPrompt, /physical GCP zones/i);
  assert.match(calls[0].opts.systemPrompt, /Never discuss politics, protests, or real-world tragedies/i);

  ai.dispose();
});

test("missing or blocked workers never start the page runtime and the stylist still creates and edits a trainer", async () => {
  for (const WorkerCtor of [null, class { constructor() { throw Error("blocked by browser"); } }]) {
    const statuses = [];
    let pageAdapterRequests = 0;
    const ai = createLocalAiManager({
      WorkerCtor, navigator: { gpu: { requestAdapter() { pageAdapterRequests++; } } },
      onStatus: s => statuses.push(s),
    });
    try {
      assert.equal(await ai.startBackgroundLoad(), false);
      assert.deepEqual(ai.getStatus(), { status: "unavailable", progress: 0,
        reason: WorkerCtor ? "Worker construct failed: blocked by browser" : "Web Worker unavailable" });
      assert.equal(pageAdapterRequests, 0);
      assert.ok(!statuses.some(s => /LiteRT|WASM|download/i.test(s.reason)));
      const look = await ai.suggestTrainer("navy jacket", "rose");
      assert.equal(look.source, "local");
      assert.equal(trainerDesign(look.id).jacket, "243b60");
      const edit = await ai.suggestTrainer("add glasses", look.id);
      assert.deepEqual(trainerDesign(edit.id), { ...trainerDesign(look.id), gear: "2" });
    } finally { ai.dispose(); }
  }
});

test("a worker crash during a style edit falls back immediately and the next turn uses a fresh worker", async () => {
  let launches = 0, terminated = 0;
  class Worker {
    constructor() { this.first = ++launches === 1; }
    postMessage({ type, id }) {
      if (type === "init") queueMicrotask(() => this.onmessage({ data: { type: "ready" } }));
      if (type === "generate") queueMicrotask(() => this.first ? this.onerror({ message: "worker lost" }) :
        this.onmessage({ data: { type: "result", id, text: '{"gear":"Glasses"}' } }));
    }
    terminate() { terminated++; }
  }
  const ai = createLocalAiManager({ WorkerCtor: Worker, navigator: { gpu: { requestAdapter() {} } }, timeoutMs: 0 });
  try {
    await ai.startBackgroundLoad();
    const first = await ai.suggestTrainer("navy jacket", "rose");
    assert.equal(first.source, "local");
    assert.equal(trainerDesign(first.id).jacket, "243b60");
    assert.equal(ai.getStatus().status, "error");
    assert.equal(terminated, 1);
    assert.ok(await ai.startBackgroundLoad());
    const next = await ai.suggestTrainer("add glasses", first.id);
    assert.equal(next.source, "gemma4");
    assert.deepEqual(trainerDesign(next.id), { ...trainerDesign(first.id), gear: "2" });
  } finally { ai.dispose(); }
});

test("worker-backed local AI runs init, progress, off-thread generate, cancel on timeout, and dispose", async () => {
  const workerInstances = [];

  class MockWorker {
    constructor(url, opts) {
      this.url = String(url);
      this.opts = opts;
      this.posted = [];
      this.terminated = false;
      this.onmessage = null;
      this.onerror = null;
      this.hangNextGenerate = false;
      workerInstances.push(this);
    }
    postMessage(msg) {
      this.posted.push(msg);
      if (msg.type === "init") {
        queueMicrotask(() => {
          this.onmessage?.({ data: { type: "progress", progress: 0.42, label: "Downloading 400/1915 MB" } });
          this.onmessage?.({ data: { type: "ready" } });
        });
      } else if (msg.type === "generate" && !this.hangNextGenerate) {
        queueMicrotask(() => {
          this.onmessage?.({
            data: { type: "result", id: msg.id, text: "<think>offthread</think> Worker Gemma 4 reply!" },
          });
        });
      }
    }
    terminate() {
      this.terminated = true;
    }
  }

  const statuses = [];
  const ai = createLocalAiManager({
    navigator: { gpu: { requestAdapter: async () => ({}) } },
    WorkerCtor: MockWorker,
    timeoutMs: 35,
    onStatus: (st) => statuses.push({ ...st }),
  });

  const ok = await ai.startBackgroundLoad();
  assert.equal(ok, true);
  assert.equal(workerInstances.length, 1);
  const w = workerInstances[0];
  assert.match(w.url, /local-ai-worker\.js$/);
  assert.equal(w.opts, undefined, "Classic Worker must omit { type: 'module' } so @litertjs/wasm-utils importScripts() works");
  assert.ok(statuses.some((s) => s.status === "loading" && s.progress === 0.42));
  assert.equal(ai.getStatus().status, "ready");

  const reply = await ai.replyAsNpc({
    npcName: "PROF. CLOUD",
    message: "Explain Cloud Run",
    fallbackReply: "Fallback",
  });
  assert.deepEqual(reply, { text: "Worker Gemma 4 reply!", source: "gemma4" });

  // Timeout triggers { type: "cancel", id } and returns fallback cleanly
  w.hangNextGenerate = true;
  const timedOut = await ai.greetAsNpc({
    npcName: "PROF. CLOUD",
    fallbackGreeting: "Fallback greeting",
  });
  assert.deepEqual(timedOut, { text: "Fallback greeting", source: "fallback" });
  assert.ok(w.posted.some((m) => m.type === "cancel" && typeof m.id === "number"));

  // Dispose posts dispose and terminates worker
  ai.dispose();
  assert.ok(w.posted.some((m) => m.type === "dispose"));
  assert.equal(w.terminated, true);
});

test("suggestTrainer supports stateful multi-turn apply_trainer_look tool calls and prevents identical outputs across personas", async () => {
  const seenOpts = [];
  let mode = "tool";
  const ai = createTestAi({
    navigator: { gpu: { requestAdapter() {} } },
    loadEngine: async () => ({
      async generate(prompt, opts) {
        seenOpts.push({ prompt, opts });
        if (mode === "repetitive") {
          // Simulate a greedy 2B model repeating the exact same Amber look for every prompt
          return '{"jacket":"f5ac1c","head":"384c6c","hair":"Swept hair","reply":"Here is your look!"}';
        }
        const latest = prompt.split("\n").find((l) => l.startsWith("New request:")) || prompt;
        if (latest.includes("HKIIT student")) {
          return {
            text: "Welcome to HKIIT!",
            toolCalls: [
              {
                name: "apply_trainer_look",
                arguments: { preset: "HKIIT Student" },
              },
            ],
          };
        }
        if (latest.includes("mint striped jacket")) {
          return {
            text: "Mint stripes applied!",
            toolCalls: [
              {
                name: "apply_trainer_look",
                arguments: { jacket: "mint", pattern: "Stripes" },
              },
            ],
          };
        }
        if (latest.includes("add glasses")) {
          return {
            text: "Added glasses!",
            toolCalls: [
              {
                name: "apply_trainer_look",
                arguments: { gear: "Glasses" },
              },
            ],
          };
        }
        return '{"gear":"Visor"}';
      },
    }),
  });

  await ai.startBackgroundLoad();
  const history = [];
  let current = "cyan";

  // Turn 1: HKIIT student (starts fresh session: resetSession = true)
  const t1 = await ai.suggestTrainer("HKIIT student", current, history);
  assert.equal(t1.source, "gemma4");
  assert.equal(t1.reply, "Welcome to HKIIT!");
  assert.equal(seenOpts[0].opts.mode, "stylist");
  assert.equal(seenOpts[0].opts.resetSession, true);
  assert.equal(seenOpts[0].opts.tools?.[0]?.function?.name, "apply_trainer_look");
  history.push({ request: "HKIIT student", before: current, id: t1.id, reply: t1.reply });
  current = t1.id;

  // Turn 2: mint striped jacket (continues session: resetSession = false)
  const t2 = await ai.suggestTrainer("mint striped jacket", current, history);
  assert.equal(t2.source, "gemma4");
  assert.equal(seenOpts[1].opts.resetSession, false);
  assert.equal(trainerDesign(t2.id).jacket, "70dbb1");
  assert.equal(trainerDesign(t2.id).pattern, "1");
  assert.equal(trainerDesign(t2.id).hair, "7", "Preserves HKIIT beanie from Turn 1");
  history.push({ request: "mint striped jacket", before: current, id: t2.id, reply: t2.reply });
  current = t2.id;

  // Turn 3: add glasses
  const beforeT3 = current;
  const t3 = await ai.suggestTrainer("add glasses", current, history);
  assert.equal(t3.source, "gemma4");
  assert.equal(trainerDesign(t3.id).jacket, "70dbb1");
  assert.equal(trainerDesign(t3.id).gear, "2");
  history.push({ request: "add glasses", before: current, id: t3.id, reply: t3.reply });
  current = t3.id;

  // Turn 4: undo restores look before Turn 3 without needing another LLM call
  const callsBeforeUndo = seenOpts.length;
  const t4 = await ai.suggestTrainer("undo", current, history);
  assert.equal(t4.id, beforeT3);
  assert.equal(seenOpts.length, callsBeforeUndo);

  // Now simulate a greedy model returning the exact same JSON for HKIIT student, design student, and IT student
  mode = "repetitive";
  const personaHistory = [];
  let personaDraft = "cyan.f5ac1c.384c6c.0.0.1";
  const personaIds = new Set();
  for (const req of ["HKIIT student", "design student", "IT student"]) {
    const res = await ai.suggestTrainer(req, personaDraft, personaHistory);
    assert.notEqual(res.id, "cyan.f5ac1c.384c6c.0.0.1", `${req} must not stay stuck on the Amber/Cyan look`);
    personaIds.add(res.id);
    personaHistory.push({ request: req, before: personaDraft, id: res.id, reply: res.reply });
    personaDraft = res.id;
  }
  assert.equal(personaIds.size, 3, "HKIIT student, design student, and IT student must produce 3 distinct trainer looks");

  // Test suggestTrainerNames with Gemma 4 + exclusion of taken names
  const nameRes1 = await ai.suggestTrainerNames(personaDraft, ["Jade Otter", "Cobalt Circuit"], 5);
  assert.equal(nameRes1.names.length, 5);
  assert.ok(!nameRes1.names.includes("Jade Otter"));
  assert.ok(!nameRes1.names.includes("Cobalt Circuit"));

  ai.dispose();
});
