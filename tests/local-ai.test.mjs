import test from "node:test";
import assert from "node:assert/strict";
import { createLocalAiManager } from "../web-game/local-ai.js";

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
