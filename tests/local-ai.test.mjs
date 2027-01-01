import test from "node:test";
import assert from "node:assert/strict";
import { createLocalAiManager } from "../web-game/local-ai.js";

test("trainer stylist uses on-device inference only when ready and never accepts arbitrary output", async () => {
  let result = "indigo", attempts = 0;
  const ai = createLocalAiManager({ navigator: { gpu: { requestAdapter() {} } }, loadEngine: async () => ({
    generate(prompt, { systemPrompt }) {
      attempts++;
      assert.match(systemPrompt, /current preview is amber/);
      assert.ok(prompt.length <= 160);
      return Promise.resolve(result);
    },
  }) });
  assert.deepEqual(await ai.suggestTrainer("blue cap", "amber"), { id: "cyan", source: "fallback" });
  assert.equal(attempts, 0);
  await ai.startBackgroundLoad();
  assert.deepEqual(await ai.suggestTrainer("a deeper shade than this".repeat(12), "amber"), { id: "indigo", source: "gemma4" });
  result = "student_rose.png";
  assert.deepEqual(await ai.suggestTrainer("綠色的外套", "amber"), { id: "emerald", source: "fallback" });
  assert.deepEqual(await ai.suggestTrainer("surprise me", "amber"), { id: null, source: "fallback" });
  assert.equal(attempts, 3);
  ai.dispose();
});

test("replyAsNpc grounds Gemma 4 systemPrompt with npcRole, npcBio, and campusLocation", async () => {
  const seenCalls = [];
  const statuses = [];
  const fakeNav = { gpu: { requestAdapter: async () => ({}) } };

  const ai = createLocalAiManager({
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
  const ai = createLocalAiManager({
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
  const ai = createLocalAiManager({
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
