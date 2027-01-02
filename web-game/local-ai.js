import { TRAINERS, knownTrainer } from "./trainer-avatars.js";
import {
  APPLY_TRAINER_LOOK_TOOL,
  GCP_NOUNS,
  GCP_PREFIXES,
  STYLE_NOUNS,
  STYLE_PREFIXES,
  extractStyleNames,
  generateStyleNames,
  localStylistDraft,
  readStylistEdit,
  trainerFields,
  traitChoices,
} from "./trainer-stylist.js";

export const GEMMA4_MODEL = Object.freeze({
  id: "litert-community/gemma-4-E2B-it-litert-lm",
  revision: "cbb97a3e73fd566bd089ca762461458c78ed4761",
  file: "gemma-4-E2B-it-web.litertlm",
  bytes: 2008432640,
});

export const GEMMA4_MODEL_URL =
  `https://huggingface.co/${GEMMA4_MODEL.id}/resolve/${GEMMA4_MODEL.revision}/${GEMMA4_MODEL.file}`;

export function detectWebGpuSupport(nav = globalThis.navigator) {
  try {
    return Boolean(nav?.gpu && typeof nav.gpu.requestAdapter === "function");
  } catch {
    return false;
  }
}

function withTimeout(promise, timeoutMs, onTimeout = null) {
  if (!timeoutMs || timeoutMs <= 0) return promise;
  let timer = null;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      try {
        onTimeout?.();
      } catch {
        // ignore cancel hook errors
      }
      reject(new Error("timeout"));
    }, timeoutMs);
    timer.unref?.();
    Promise.resolve(promise).then(
      (val) => { clearTimeout(timer); resolve(val); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}

function cleanReplyText(raw) {
  return String(raw || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function createLocalAiManager({
  onStatus = null,
  navigator = globalThis.navigator,
  timeoutMs = 30000,
  WorkerCtor = globalThis.Worker,
} = {}) {
  let status = "idle"; // "idle" | "checking" | "loading" | "ready" | "unavailable" | "error"
  let progress = 0;
  let reason = "";
  let engine = null;
  let loadPromise = null;
  let disposed = false;

  function emit(nextStatus, nextProgress = progress, nextReason = reason) {
    status = nextStatus;
    progress = Math.max(0, Math.min(1, Number(nextProgress) || 0));
    reason = String(nextReason || "");
    try {
      onStatus?.(getStatus());
    } catch {
      // Never propagate status listener errors.
    }
  }

  function getStatus() {
    return { status, progress, reason };
  }

  const LITERT_CDN_BASE = "https://cdn.jsdelivr.net/npm/@litert-lm/core@0.15.0";

  function loadWorkerEngine(reportProgress) {
    return new Promise((resolveInit, rejectInit) => {
      let worker = null;
      try {
        // Use a Classic Worker (no { type: "module" }) because @litertjs/wasm-utils calls importScripts()
        // to load litertlm_wasm_internal.js, while Classic Workers still support dynamic await import().
        worker = new WorkerCtor(new URL("./local-ai-worker.js", import.meta.url));
      } catch (ctorErr) {
        const err = new Error(`Worker construct failed: ${ctorErr?.message || ctorErr}`);
        err.unavailable = true;
        rejectInit(err);
        return;
      }

      let settled = false;
      let reqSeq = 0;
      const pending = new Map();

      const rejectAllPending = (reasonMsg) => {
        for (const [, entry] of pending) {
          entry.reject(new Error(reasonMsg));
        }
        pending.clear();
      };

      const terminateSafely = () => {
        worker.onmessage = worker.onerror = null;
        try {
          worker.terminate?.();
        } catch {
          // ignore
        }
      };

      worker.onmessage = (event) => {
        const msg = event?.data || {};
        if (msg.type === "progress") {
          reportProgress?.(msg.progress, msg.label);
        } else if (msg.type === "ready" && !settled) {
          settled = true;
          resolveInit({
            generate(prompt, opts = {}) {
              const id = ++reqSeq;
              const p = new Promise((resolve, reject) => {
                pending.set(id, { resolve, reject });
                try {
                  worker.postMessage({ type: "generate", id, prompt, opts });
                } catch (postErr) {
                  pending.delete(id);
                  reject(postErr);
                }
              });
              p.cancel = () => {
                if (pending.has(id)) {
                  pending.delete(id);
                  try {
                    worker.postMessage({ type: "cancel", id });
                  } catch {
                    // ignore
                  }
                }
              };
              return p;
            },
            resetStylist() {
              try {
                worker.postMessage({ type: "stylist_reset" });
              } catch {
                // ignore
              }
            },
            async dispose() {
              rejectAllPending("Worker disposed");
              try {
                worker.postMessage({ type: "dispose" });
              } catch {
                // ignore
              }
              terminateSafely();
            },
          });
        } else if (msg.type === "init_error" && !settled) {
          settled = true;
          terminateSafely();
          const err = new Error(msg.message || "Worker Gemma 4 init failed");
          err.unavailable = Boolean(msg.unavailable);
          rejectInit(err);
        } else if (msg.type === "result") {
          const entry = pending.get(msg.id);
          if (entry) {
            pending.delete(msg.id);
            const toolCalls = Array.isArray(msg.toolCalls) ? msg.toolCalls : msg.text?.toolCalls;
            entry.resolve(
              Array.isArray(toolCalls) && toolCalls.length > 0
                ? { text: typeof msg.text === "string" ? msg.text : String(msg.text?.text || ""), toolCalls }
                : msg.text
            );
          }
        } else if (msg.type === "error") {
          const entry = pending.get(msg.id);
          if (entry) {
            pending.delete(msg.id);
            entry.reject(new Error(msg.message || "Worker generation error"));
          }
        }
      };

      worker.onerror = (event) => {
        const errMsg = String(event?.message || "Gemma 4 Worker crashed");
        terminateSafely();
        if (!settled) {
          settled = true;
          rejectInit(new Error(errMsg));
        } else {
          rejectAllPending(errMsg);
          engine = null;
          if (!disposed) emit("error", 0, errMsg);
        }
      };

      try {
        worker.postMessage({
          type: "init",
          litertCdnBase: LITERT_CDN_BASE,
          modelUrl: GEMMA4_MODEL_URL,
          modelBytes: GEMMA4_MODEL.bytes,
        });
      } catch (postErr) {
        settled = true;
        terminateSafely();
        rejectInit(postErr);
      }
    });
  }

  function startBackgroundLoad() {
    if (disposed) return Promise.resolve(false);
    if (status === "ready") return Promise.resolve(true);
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
      emit("checking", 0, "Checking WebGPU...");
      if (!detectWebGpuSupport(navigator)) {
        emit("unavailable", 0, "WebGPU not supported");
        return false;
      }
      if (typeof WorkerCtor !== "function") {
        emit("unavailable", 0, "Web Worker unavailable");
        return false;
      }
      emit("loading", 0.02, "Loading Gemma 4 E2B...");
      try {
        const loaded = await loadWorkerEngine((p, label) => {
          if (!disposed && status === "loading") {
            emit("loading", p, label || "Loading Gemma 4 E2B...");
          }
        });
        if (disposed) {
          await loaded?.dispose?.();
          return false;
        }
        if (!loaded || typeof loaded.generate !== "function") {
          emit("unavailable", 0, "Engine unavailable");
          return false;
        }
        engine = loaded;
        emit("ready", 1, "Gemma 4 WebAI Ready");
        return true;
      } catch (err) {
        if (!disposed) {
          const msg = String(err?.message || err || "");
          emit(err?.unavailable ? "unavailable" : "error", 0, msg || "Model load failed");
        }
        return false;
      } finally {
        loadPromise = null;
      }
    })();

    return loadPromise;
  }

  const GREETING_ANGLES = [
    "share a quick, insider tip about a nearby HKDI or IVE (LWL) room or facility",
    "tease a fun 1-sentence Google Cloud trivia or architecture concept from this floor",
    "react warmly to the trainer's CloudMon progress and encourage their next catch",
    "say a lively bilingual Hong Kong campus hello (natural English with a touch of Cantonese flair)",
    "comment on the nearby skybridge, plaza, or architectural view and connect it to cloud networking",
    "make friendly coffee, studio, or study-break banter fitting your campus role",
    "pose a playful quick SRE or Google Cloud mini-challenge question for the trainer to answer",
    "ask which Google Cloud service on this floor they want to explore or master next",
  ];
  let lastGreetAngleIdx = -1;
  let greetSeq = 0;

  async function greetAsNpc({
    npcName = "PROF. CLOUD",
    npcRole = "Google Cloud Mentor",
    npcBio = "",
    campusLocation = "",
    floorLoreHint = "",
    zone = "Cloudlands Town",
    caughtCount = 0,
    totalTasks = 26,
    fallbackGreeting = "",
  } = {}) {
    const safeFallback = String(fallbackGreeting || `Welcome to ${zone}! Ready to explore Google Cloud?`);
    if (disposed || status !== "ready" || !engine) {
      return { text: safeFallback, source: "fallback" };
    }
    let idx = Math.floor(Math.random() * GREETING_ANGLES.length);
    if (idx === lastGreetAngleIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (GREETING_ANGLES.length - 1))) % GREETING_ANGLES.length;
    }
    lastGreetAngleIdx = idx;
    greetSeq += 1;
    const angle = GREETING_ANGLES[idx];
    const seedTag = `${greetSeq}-${Math.floor(Math.random() * 100000)}`;
    const safeRole = String(npcRole || "Campus Guide").trim();
    const safeLocation = String(campusLocation || zone || "HKDI & IVE (Lee Wai Lee)").trim();
    const safeBio = String(npcBio || "").replace(/\s+/g, " ").trim().slice(0, 260);
    const safeLore = String(floorLoreHint || "").replace(/\s+/g, " ").trim().slice(0, 240);
    const systemPrompt = [
      `You are ${npcName} (${safeRole}) stationed at ${safeLocation} on the real HKDI & IVE (Lee Wai Lee) / HKIIT campus in Hong Kong inside "HKIIT Cloud Guardians".`,
      safeBio ? `Character vibe & background: "${safeBio}"` : "",
      safeLore ? `Fun lighthearted campus trivia for this floor: ${safeLore}` : "",
      "Write a FRESH, spontaneous 1-2 sentence opening greeting as the trainer walks up to you.",
      "Keep all campus trivia lighthearted, architectural, and educational. Never discuss politics, protests, or real-world tragedies/social incidents.",
      "Do NOT repeat your bio verbatim, do NOT prefix your own name, and use zero thinking tags or markdown.",
      `Trainer progress: ${caughtCount}/${totalTasks} CloudMon caught.`,
    ].filter(Boolean).join("\n");
    const prompt = `Fresh greeting angle (${seedTag}): ${angle}. Greet the trainer now in 1-2 lively sentences.`;
    try {
      const genPromise = engine.generate(prompt, { systemPrompt, maxTokens: 90, temperature: 0.88 });
      const raw = await withTimeout(genPromise, timeoutMs, () => genPromise?.cancel?.());
      const text = cleanReplyText(typeof raw === "string" ? raw : raw?.text);
      if (text) return { text, source: "gemma4" };
    } catch (err) {
      console.warn?.("[LocalAI] greetAsNpc failed, using fallback:", err?.message || err);
    }
    return { text: safeFallback, source: "fallback" };
  }

  async function replyAsNpc({
    npcName = "PROF. CLOUD",
    npcRole = "Google Cloud Mentor",
    npcBio = "",
    campusLocation = "",
    floorLoreHint = "",
    zone = "Cloudlands Town",
    caughtCount = 0,
    totalTasks = 26,
    activeTask = null,
    history = [],
    message = "",
    fallbackReply = "",
  } = {}) {
    const safeFallback = String(fallbackReply || "Keep exploring Google Cloud regions and catching CloudMon!");
    if (disposed || status !== "ready" || !engine) {
      return { text: safeFallback, source: "fallback" };
    }
    const safeRole = String(npcRole || "Campus Guide").trim();
    const safeLocation = String(campusLocation || zone || "HKDI & IVE (Lee Wai Lee)").trim();
    const safeBio = String(npcBio || "").replace(/\s+/g, " ").trim().slice(0, 260);
    const safeLore = String(floorLoreHint || "").replace(/\s+/g, " ").trim().slice(0, 240);
    const systemLines = [
      `You are ${npcName} (${safeRole}) stationed at ${safeLocation} on the real HKDI & IVE (Lee Wai Lee) / HKIIT campus in Tiu Keng Leng, Hong Kong, inside the educational RPG "HKIIT Cloud Guardians".`,
      safeBio ? `Character persona & opening quote: "${safeBio}"` : "",
      safeLore ? `Fun lighthearted campus trivia for this floor: ${safeLore}` : "",
      "Stay faithfully in character and match the player's language (Cantonese/Traditional Chinese or English).",
      "Chat naturally about HKDI / IVE (LWL) / HKIIT campus life, architecture, nearby rooms, facilities, and student tips. When asked about Google Cloud (GCP, Pub/Sub, VPC, BigQuery, Cloud Run, GKE, Cloud Monitoring, IAM, Terraform), give concise conceptual hints without giving away exact Terraform solution code.",
      "Keep all campus trivia lighthearted, architectural, and educational. Never discuss politics, protests, or real-world tragedies/social incidents.",
      "Reply in 1-3 short, vivid sentences with zero thinking tags and zero markdown.",
      `Trainer progress: ${caughtCount}/${totalTasks} CloudMon caught.${activeTask ? ` Active mission: ${activeTask}.` : ""}`,
    ].filter(Boolean);
    const recent = Array.isArray(history) ? history.slice(-6) : [];
    const promptLines = [];
    if (recent.length) {
      promptLines.push("Recent conversation:");
      for (const turn of recent) {
        if (!turn?.text) continue;
        const speaker = turn.role === "npc" ? npcName : "Trainer";
        promptLines.push(`${speaker}: ${String(turn.text).slice(0, 200)}`);
      }
    }
    promptLines.push(`Trainer: ${String(message || "Say hello and share a quick campus or GCP tip!").slice(0, 220)}`);
    const prompt = promptLines.join("\n");
    try {
      const genPromise = engine.generate(prompt, { systemPrompt: systemLines.join("\n"), maxTokens: 160, temperature: 0.65 });
      const raw = await withTimeout(genPromise, timeoutMs, () => genPromise?.cancel?.());
      const text = cleanReplyText(typeof raw === "string" ? raw : raw?.text);
      if (text) return { text, source: "gemma4" };
    } catch (err) {
      console.warn?.("[LocalAI] replyAsNpc failed, using fallback:", err?.message || err);
    }
    return { text: safeFallback, source: "fallback" };
  }

  async function narrateBattleEvent({
    event = "encounter",
    monName = "Wild CloudMon",
    taskTitle = "",
    services = [],
    trial = 0,
    maxTrials = 4,
    failureDetail = "",
    fallbackText = "",
  } = {}) {
    const safeFallback = String(fallbackText || `Wild ${monName} appeared! Inspect the GCP lab and activate a Deploy Token.`);
    if (disposed || status !== "ready" || !engine) {
      return { text: safeFallback, source: "fallback" };
    }
    const svcList = Array.isArray(services) && services.length ? services.join(", ") : "GCP";
    const systemPrompt = [
      "You are the battle narrator for HKIIT Cloud Guardians (retro cloud RPG meets Google Cloud).",
      "Write exactly 1 crisp, exciting sentence (max 24 words) with zero markdown or thinking tags.",
      "Never reveal exact fix commands or Terraform answers.",
    ].join(" ");
    const prompt = [
      `Event: ${event}`,
      `CloudMon: ${monName}`,
      taskTitle ? `Mission: ${String(taskTitle).slice(0, 100)}` : "",
      `GCP Services: ${svcList}`,
      trial ? `Trial: ${trial}/${maxTrials}` : "",
      failureDetail ? `Failure snippet: ${String(failureDetail).replace(/\s+/g, " ").slice(0, 160)}` : "",
    ].filter(Boolean).join("\n");

    try {
      const genPromise = engine.generate(prompt, { systemPrompt, maxTokens: 90, temperature: 0.6 });
      const raw = await withTimeout(genPromise, 6000, () => genPromise?.cancel?.());
      const text = cleanReplyText(typeof raw === "string" ? raw : raw?.text);
      if (text) return { text, source: "gemma4" };
    } catch (err) {
      console.warn?.("[LocalAI] narrateBattleEvent failed, using fallback:", err?.message || err);
    }
    return { text: safeFallback, source: "fallback" };
  }

  async function coachBattleTask({
    monName = "Wild CloudMon",
    taskTitle = "",
    services = [],
    challengeMd = "",
    instructionMd = "",
    guideUnlocked = false,
    failureDetail = "",
    question = "",
    projectId = "",
    region = "us-central1",
    fallbackText = "",
  } = {}) {
    const safeFallback = String(fallbackText || "Compare your Google Cloud Console settings against the Challenge Brief.");
    if (disposed || status !== "ready" || !engine) {
      return { text: safeFallback, source: "fallback" };
    }
    const svcList = Array.isArray(services) && services.length ? services.join(", ") : "GCP";
    // Extract the actionable pytest assertion/exception lines from the error log (never the pytest header!)
    const extractErrorLog = (raw) => {
      const text = String(raw || "").trim();
      if (!text) return "";
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trimEnd())
        .filter((l) => l.trim() && !/^[=_\-\s]{4,}$/.test(l));
      const eLines = lines
        .filter((l) => /^E\s{1,}/.test(l) || /^(FAILED|ERROR)\s+/.test(l))
        .map((l) => l.replace(/^E\s+/, "").trim());
      if (eLines.length > 0) {
        return eLines.slice(-8).join("\n").slice(0, 900);
      }
      return lines.slice(-12).join("\n").slice(-900);
    };
    const safeErrorLog = extractErrorLog(failureDetail);
    // Defense-in-depth: never include Detailed Guide unless explicitly unlocked by the server.
    const safeBrief = challengeMd ? String(challengeMd).replace(/\s+/g, " ").trim().slice(0, 900) : "";
    const safeGuide =
      guideUnlocked && instructionMd
        ? String(instructionMd).replace(/\s+/g, " ").trim().slice(0, 1000)
        : "";
    const systemPrompt = safeGuide
      ? [
          "You are a Google Cloud Console tutor inside HKIIT Cloud Guardians.",
          "The student has already unlocked the Detailed Guide for this task, so you may explain the GCP concepts, clarify any step from the Unlocked Detailed Guide, and decode pytest failure logs in plain English.",
          "STRICT RULE: Stay focused on Google Cloud Console guidance (no gcloud CLI commands or raw Terraform code).",
          "Keep your answer concise (2-4 short sentences, plain text, no markdown code blocks).",
        ].join(" ")
      : [
          "You are a non-spoiler Google Cloud Console concept & pytest error tutor inside HKIIT Cloud Guardians.",
          "Use the Challenge Brief and latest pytest error log context to explain relevant GCP concepts in plain English and clearly state what the error means.",
          "STRICT RULE: The Detailed Guide is LOCKED — NEVER suggest gcloud CLI commands, exact fix commands, step-by-step click spoilers, or Terraform code.",
          "Keep your answer concise (2-3 short sentences, plain text, no markdown code blocks).",
        ].join(" ");
    const prompt = [
      `CloudMon: ${monName} | Mission: ${String(taskTitle).slice(0, 120)}`,
      `GCP Services: ${svcList} | Project: ${projectId || "<unset>"} | Region: ${region || "us-central1"}`,
      safeBrief ? `Challenge Brief: ${safeBrief}` : "",
      safeGuide ? `Unlocked Detailed Guide: ${safeGuide}` : "",
      safeErrorLog ? `Latest pytest error log:\n${safeErrorLog}` : "",
      `Student question: ${String(question || "Explain the GCP concepts in this task.").slice(0, 220)}`,
    ].filter(Boolean).join("\n");

    try {
      const genPromise = engine.generate(prompt, { systemPrompt, maxTokens: 220, temperature: 0.45 });
      const raw = await withTimeout(genPromise, 15000, () => genPromise?.cancel?.());
      const text = cleanReplyText(typeof raw === "string" ? raw : raw?.text);
      if (text) return { text, source: "gemma4" };
    } catch (err) {
      console.warn?.("[LocalAI] coachBattleTask failed, using fallback:", err?.message || err);
    }
    return { text: safeFallback, source: "fallback" };
  }

  function resetStylistSession() {
    try {
      engine?.resetStylist?.();
    } catch {
      // ignore
    }
  }

  async function suggestTrainer(description, current, history = []) {
    const request = String(description || "").trim().slice(0, 160);
    if (!request) return null;
    if (!knownTrainer(current)) current = "cyan";
    const fallback = localStylistDraft(request, current, history);
    if (history.length > 0 && /^(?:undo|go back|previous look|undo (?:that|the last change))[.!]?$/i.test(request)) {
      return fallback;
    }
    if (!disposed && status === "ready" && engine) {
      const turns = history.slice(-3).map(({ request, reply, id }) => ({ request, reply, id }));
      const prompt = [...(turns.length ? [`Earlier turns: ${JSON.stringify(turns)}`] : []), `New request: ${request}`].join("\n");
      const currentFields = trainerFields(current);
      const draftFields = trainerFields(fallback.id);
      const hintEdit = {};
      for (const [k, v] of Object.entries(draftFields)) {
        if (v !== currentFields[k]) hintEdit[k] = v;
      }
      hintEdit.reply = fallback.reply || "Here is a fresh look for your trainer! What would you tweak next?";
      const systemPrompt = [
        "You are a friendly pixel trainer stylist. Design a wearable look for any theme. For follow-ups edit the current preview, including any manual changes. Keep unmentioned traits, especially skin tone.",
        `Current preview: ${JSON.stringify(currentFields)}`,
        "Call the apply_trainer_look tool (or reply with one flat JSON object) containing only changed fields and an optional short conversational reply in the player's language. Don't claim to save anything.",
        `base: ${TRAINERS.map(t => t.id).join(", ")}; jacket and head (hair/cap color): six-digit hex colors.`,
        ...Object.entries(traitChoices).map(([key, options]) => `${key}: ${options.join(", ")}.`),
        `For example: ${JSON.stringify(hintEdit)}`,
      ].join("\n");
      const deadline = Date.now() + timeoutMs;
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const remaining = deadline - Date.now();
          if (timeoutMs > 0 && remaining <= 0) break;
          const input = attempt
            ? `${prompt}\nGive one valid edit only, e.g. ${JSON.stringify({ jacket: draftFields.jacket, gear: draftFields.gear })}.`
            : prompt;
          const generation = engine.generate(input, {
            mode: "stylist",
            resetSession: history.length === 0 && attempt === 0,
            tools: [APPLY_TRAINER_LOOK_TOOL],
            systemPrompt,
            temperature: 0.45,
            maxTokens: 160,
          });
          const raw = await withTimeout(generation, remaining, () => generation?.cancel?.());
          const result = readStylistEdit(raw, current, request);
          if (result && !history.some(h => h.id === result.id && h.request.trim().toLowerCase() !== request.toLowerCase())) {
            return result;
          }
        }
      } catch { /* Use the built-in stylist, without logging the conversation. */ }
    }
    return fallback;
  }

  async function suggestTrainerNames(current = "cyan", exclude = [], countOrHistory = 5, maybeHistory = []) {
    const history = Array.isArray(countOrHistory) ? countOrHistory : (Array.isArray(maybeHistory) ? maybeHistory : []);
    const count = typeof countOrHistory === "number" ? countOrHistory : 5;
    const safeId = knownTrainer(current) ? current : "cyan";
    const fallback = generateStyleNames(safeId, exclude, count, history);
    if (!disposed && status === "ready" && engine) {
      const fields = trainerFields(safeId);
      const blocked = (Array.isArray(exclude) ? exclude : []).slice(-16).join(", ");
      const chatRequests = history
        .slice(-4)
        .map(h => typeof h === "string" ? h.trim() : String(h?.request || "").trim())
        .filter(Boolean);
      const systemPrompt = [
        "You are a Google Cloud (GCP) campus trainer nickname generator for HKIIT Cloud Guardians.",
        "Suggest 5 distinct GCP-flavored two-word nicknames (max 20 chars each) inspired by the player's stylist chat history and final trainer look.",
        `Each name MUST combine one Google Cloud service/concept prefix (${GCP_PREFIXES.join(", ")}) and one cloud engineering role/noun (${GCP_NOUNS.slice(0, 32).join(", ")}).`,
        "Reply with ONLY a comma-separated list of 5 two-word names, zero numbering or explanation.",
      ].join("\n");
      const prompt = [
        chatRequests.length ? `Stylist chat history: ${JSON.stringify(chatRequests)}` : "",
        `Final trainer style: ${JSON.stringify(fields)}`,
        blocked ? `Do not reuse: ${blocked}` : "",
        `Examples for this look: ${fallback.slice(0, 2).join(", ")}`,
      ].filter(Boolean).join("\n");
      try {
        const gen = engine.generate(prompt, { systemPrompt, temperature: 0.85, maxTokens: 80 });
        const raw = await withTimeout(gen, Math.min(timeoutMs, 6000), () => gen?.cancel?.());
        const names = extractStyleNames(raw, safeId, exclude, count, history);
        if (names.length > 0) return { names, source: "gemma4" };
      } catch {
        // Fall back to deterministic style-matched generator.
      }
    }
    return { names: fallback, source: "local" };
  }

  const FORBIDDEN_VOICE_CLAIM_RE =
    /\b(?:pronunciat\w*|mispronounc\w*|your\s+voice|voice\s+(?:is|was|quality|tone|clarity|inaccurate|accurate)|accent|intonation|enunciat\w*)\b|發音|讀音|咬字|聲線|語調|口音|发音|读音/giu;

  async function gradeOralExplanation({
    title = "",
    domain = "",
    question = "",
    hint = "",
    conceptPrompts = [],
    transcript = "",
    language = "en-US",
  } = {}) {
    const cleanTranscript = String(transcript || "").trim();
    if (!cleanTranscript || disposed || status !== "ready" || !engine) {
      return null;
    }
    const conceptsSpec = (Array.isArray(conceptPrompts) ? conceptPrompts : []).map((c) => ({
      id: String(c?.id || ""),
      prompt: String(c?.prompt || c?.label || ""),
      weight: Number(c?.weight || 50),
    }));
    if (!conceptsSpec.length) return null;

    const systemPrompt = [
      "You are an on-device Google Cloud (GCP) oral architecture examiner inside HKIIT Cloud Guardians.",
      "Grade the student's spoken transcript against the concept dimensions below.",
      "Accept English (en-US), Hong Kong Cantonese (zh-HK), Mandarin (zh-TW), and code-switching.",
      "NEVER comment on pronunciation, accent, or voice tone.",
      "For each concept ID, output verdict ('met', 'missing', or 'contradicted') and a short verbatim evidence substring copied literally from the student's transcript (or empty string if missing).",
      'Reply with ONLY one compact JSON object: {"concepts":[{"id":"...","verdict":"met","evidence":"..."}],"feedback":"..."}',
    ].join("\n");

    const prompt = JSON.stringify({
      title,
      domain,
      question,
      hint,
      language,
      concepts: conceptsSpec,
      transcript: cleanTranscript.slice(0, 1200),
    });

    try {
      const gen = engine.generate(prompt, { systemPrompt, temperature: 0, maxTokens: 200 });
      const raw = await withTimeout(gen, Math.min(timeoutMs, 10000), () => gen?.cancel?.());
      const rawStr = typeof raw === "string" ? raw : String(raw?.text || "");
      const start = rawStr.indexOf("{");
      const end = rawStr.lastIndexOf("}");
      if (start === -1 || end <= start) return null;
      const parsed = JSON.parse(rawStr.slice(start, end + 1));
      if (!Array.isArray(parsed?.concepts) || typeof parsed?.feedback !== "string") return null;

      const normTrans = cleanTranscript.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
      const byId = new Map(parsed.concepts.map((c) => [String(c?.id || ""), c]));
      const validatedConcepts = [];
      for (const spec of conceptsSpec) {
        const cand = byId.get(spec.id);
        if (!cand) return null;
        const verdict = String(cand.verdict || "missing").trim().toLowerCase();
        if (!["met", "missing", "contradicted"].includes(verdict)) return null;
        const evidence = String(cand.evidence || "").trim();
        if (verdict !== "missing") {
          const normEv = evidence.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
          if (!normEv || !normTrans.includes(normEv)) return null;
        }
        validatedConcepts.push({
          id: spec.id,
          verdict,
          evidence: verdict === "missing" ? "" : evidence,
        });
      }
      const safeFeedback = cleanReplyText(parsed.feedback).replace(FORBIDDEN_VOICE_CLAIM_RE, "explanation");
      if (!safeFeedback) return null;
      return {
        grader_mode: "gemma4-local",
        concepts: validatedConcepts,
        feedback: safeFeedback,
      };
    } catch {
      return null;
    }
  }

  function dispose() {
    disposed = true;
    const prev = engine;
    engine = null;
    try {
      prev?.dispose?.();
    } catch {
      // Ignore dispose errors.
    }
    emit("idle", 0, "");
  }

  return {
    startBackgroundLoad,
    greetAsNpc,
    replyAsNpc,
    narrateBattleEvent,
    coachBattleTask,
    suggestTrainer,
    suggestTrainerNames,
    gradeOralExplanation,
    resetStylistSession,
    getStatus,
    dispose,
  };
}
