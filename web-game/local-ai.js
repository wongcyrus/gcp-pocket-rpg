import { TRAINERS, knownTrainer, matchTrainerColor } from "./trainer-avatars.js";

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
  loadEngine = null,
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
        err.workerCtorFailed = true;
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
            entry.resolve(msg.text);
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
        if (!settled) {
          settled = true;
          terminateSafely();
          rejectInit(new Error(errMsg));
        } else {
          rejectAllPending(errMsg);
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

  async function loadInThreadEngine(reportProgress) {
    reportProgress?.(0.05, "Loading LiteRT-LM runtime...");
    const mod = await import(/* @vite-ignore */ `${LITERT_CDN_BASE}/+esm`);
    const Engine = mod?.Engine;
    const loadLiteRtLm = mod?.loadLiteRtLm;
    const SamplerType = mod?.SamplerType;
    if (typeof Engine?.create !== "function" || typeof loadLiteRtLm !== "function") {
      throw new Error("LiteRT-LM CDN module missing Engine/loadLiteRtLm");
    }
    reportProgress?.(0.15, "Initializing WASM...");
    await loadLiteRtLm(`${LITERT_CDN_BASE}/wasm/`);
    const OPFS_FILE_NAME = "gemma4-3a08e8d94e23b814ae5414469c370c503813949acb8ceaa17e4ebf8a35af35b5.litertlm";
    const totalMb = Math.round(GEMMA4_MODEL.bytes / (1024 * 1024));
    let modelInput = null;

    // 1. Check OPFS cache first
    let opfsHandle = null;
    try {
      const storage = navigator?.storage;
      if (storage?.getDirectory) {
        const dir = await storage.getDirectory();
        opfsHandle = await dir.getFileHandle(OPFS_FILE_NAME, { create: true });
        const existing = await opfsHandle.getFile();
        if (existing.size === GEMMA4_MODEL.bytes) {
          reportProgress?.(0.92, "Loading cached Gemma 4 E2B...");
          modelInput = existing.stream();
        } else {
          const est = await storage.estimate?.();
          if (est && Number.isFinite(est.quota) && Number.isFinite(est.usage)) {
            if (est.quota - est.usage < GEMMA4_MODEL.bytes) {
              throw new Error("Insufficient browser storage for Gemma 4");
            }
          }
        }
      }
    } catch (quotaErr) {
      if (/Insufficient browser storage/i.test(String(quotaErr?.message || ""))) throw quotaErr;
      opfsHandle = null;
    }

    // 2. Download full file to OPFS first
    if (!modelInput) {
      reportProgress?.(0.35, `Downloading 0/${totalMb} MB...`);
      const resp = await fetch(GEMMA4_MODEL_URL);
      if (!resp.ok || !resp.body) {
        throw new Error(`Model download failed (${resp.status})`);
      }
      if (opfsHandle && typeof TransformStream === "function") {
        let received = 0;
        let lastPct = -1;
        const writer = await opfsHandle.createWritable();
        try {
          await resp.body
            .pipeThrough(new TransformStream({
              transform(chunk, controller) {
                received += chunk.byteLength || 0;
                const ratio = Math.min(1, received / GEMMA4_MODEL.bytes);
                const pct = Math.round(ratio * 100);
                if (pct !== lastPct) {
                  lastPct = pct;
                  const mb = Math.round(received / (1024 * 1024));
                  reportProgress?.(0.35 + ratio * 0.57, `Downloading ${mb}/${totalMb} MB`);
                }
                controller.enqueue(chunk);
              },
            }))
            .pipeTo(writer);
          const cachedFile = await opfsHandle.getFile();
          if (cachedFile.size !== GEMMA4_MODEL.bytes) {
            throw new Error(`Incomplete download (${cachedFile.size}/${GEMMA4_MODEL.bytes})`);
          }
          await navigator?.storage?.persist?.().catch?.(() => false);
          modelInput = cachedFile.stream();
        } catch (pipeErr) {
          await writer.abort?.().catch?.(() => {});
          throw pipeErr;
        }
      } else {
        throw new Error("OPFS storage unavailable for Gemma 4 cache");
      }
    }

    // 3. Initialize LiteRT-LM WebGPU Engine
    reportProgress?.(0.95, "Initializing WebGPU engine...");
    const rawEngine = await Engine.create({
      model: modelInput,
      mainExecutorSettings: { maxNumTokens: 2048 },
    });
    reportProgress?.(1, "Gemma 4 WebAI Ready");
    return {
      async generate(prompt, opts = {}) {
        const temp = Number(opts.temperature);
        const useTopP = Number.isFinite(temp) && temp > 0 && SamplerType?.TOP_P != null;
        const samplerParams = useTopP
          ? {
              type: SamplerType.TOP_P,
              k: 40,
              p: 0.92,
              temperature: temp,
              seed: Math.floor(Math.random() * 0x7fffffff),
            }
          : SamplerType?.GREEDY != null
            ? { type: SamplerType.GREEDY }
            : undefined;
        const conv = await rawEngine.createConversation({
          preface: {
            messages: [{ role: "system", content: opts.systemPrompt || "Be concise." }],
            extra_context: { enable_thinking: false },
          },
          sessionConfig: {
            maxOutputTokens: Math.max(16, Math.min(256, Number(opts.maxTokens) || 140)),
            samplerParams,
          },
        });
        let text = "";
        try {
          if (typeof conv.sendMessageStreaming === "function") {
            for await (const chunk of conv.sendMessageStreaming(prompt)) {
              const part = typeof chunk === "string"
                ? chunk
                : typeof chunk?.content === "string"
                  ? chunk.content
                  : Array.isArray(chunk?.content)
                    ? chunk.content.filter((p) => typeof p?.text === "string").map((p) => p.text).join("")
                    : typeof chunk?.text === "string"
                      ? chunk.text
                      : "";
              if (!part) continue;
              text += part;
            }
          } else if (typeof conv.sendMessage === "function") {
            const res = await conv.sendMessage(prompt);
            text = typeof res === "string"
              ? res
              : typeof res?.content === "string"
                ? res.content
                : Array.isArray(res?.content)
                  ? res.content.filter((p) => typeof p?.text === "string").map((p) => p.text).join("")
                  : (res?.text || "");
          }
        } finally {
          try { await conv?.delete?.(); } catch {}
        }
        if (!text.trim()) throw new Error("Gemma 4 returned an empty response");
        return text;
      },
      async dispose() {
        await rawEngine.close?.();
        await rawEngine.dispose?.();
      },
    };
  }

  async function defaultLoadEngine(reportProgress) {
    if (typeof WorkerCtor === "function") {
      try {
        return await loadWorkerEngine(reportProgress);
      } catch (err) {
        if (!err?.workerCtorFailed) {
          throw err;
        }
      }
    }
    return loadInThreadEngine(reportProgress);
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
      if (!loadEngine && typeof navigator?.gpu?.requestAdapter === "function") {
        try {
          const adapter = await navigator.gpu.requestAdapter();
          if (!adapter) {
            emit("unavailable", 0, "No WebGPU adapter");
            return false;
          }
        } catch {
          emit("unavailable", 0, "WebGPU adapter failed");
          return false;
        }
      }
      emit("loading", 0.02, "Loading Gemma 4 E2B...");
      try {
        const loader = typeof loadEngine === "function" ? loadEngine : defaultLoadEngine;
        const loaded = await loader((p, label) => {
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
          const missing = Boolean(err?.unavailable) || (!loadEngine && /cannot find|failed to resolve|only urls with a scheme|unsupported.*scheme|module|litert-lm/i.test(msg));
          emit(missing ? "unavailable" : "error", 0, msg || "Model load failed");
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

  async function suggestTrainer(description, current) {
    const prompt = String(description || "").trim().slice(0, 160);
    if (prompt && !disposed && status === "ready" && engine) {
      const systemPrompt = [
        "You are the campus trainer stylist. Pick the closest available look for the player's request.",
        ...TRAINERS.map(({ id, look }) => `${id}: ${look}`),
        `The current preview is ${knownTrainer(current) ? current : "cyan"}. Use it for follow-up requests.`,
        "Return only the chosen lowercase ID, without formatting or explanation.",
      ].join("\n");
      try {
        const generation = engine.generate(prompt, { systemPrompt, temperature: 0, maxTokens: 16 });
        const raw = await withTimeout(generation, Math.min(timeoutMs, 8000), () => generation?.cancel?.());
        const id = cleanReplyText(typeof raw === "string" ? raw : raw?.text).toLowerCase();
        if (knownTrainer(id)) return { id, source: "gemma4" };
      } catch { /* Do not log the player's description or model reply. */ }
    }
    return { id: matchTrainerColor(prompt), source: "fallback" };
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
    getStatus,
    dispose,
  };
}
