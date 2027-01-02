// ===========================================================================
// Dedicated classic Web Worker for On-Device Gemma 4 E2B (LiteRT-LM WebGPU)
// Runs WASM init, OPFS model caching/download, WebGPU Engine.create, and
// serialized token streaming off the main RPG UI thread.
// ===========================================================================

const DEFAULT_LITERT_CDN_BASE = "https://cdn.jsdelivr.net/npm/@litert-lm/core@0.15.0";
const DEFAULT_MODEL_URL =
  "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/cbb97a3e73fd566bd089ca762461458c78ed4761/gemma-4-E2B-it-web.litertlm";
const DEFAULT_MODEL_BYTES = 2008432640;
const OPFS_FILE_NAME = "gemma4-3a08e8d94e23b814ae5414469c370c503813949acb8ceaa17e4ebf8a35af35b5.litertlm";

let rawEngine = null;
let SamplerTypeRef = null;
let stylistConv = null;
let genQueue = Promise.resolve();
const cancelledIds = new Set();

async function resetStylistConv() {
  const prev = stylistConv;
  stylistConv = null;
  try {
    await prev?.delete?.();
  } catch {
    // ignore conversation cleanup errors
  }
}

function postProgress(progress, label) {
  self.postMessage({ type: "progress", progress, label });
}

function extractChunkText(chunk) {
  if (typeof chunk === "string") return chunk;
  if (typeof chunk?.content === "string") return chunk.content;
  if (Array.isArray(chunk?.content)) {
    return chunk.content
      .filter((p) => typeof p?.text === "string")
      .map((p) => p.text)
      .join("");
  }
  if (typeof chunk?.text === "string") return chunk.text;
  return "";
}

async function handleInit(msg) {
  const litertCdnBase = String(msg?.litertCdnBase || DEFAULT_LITERT_CDN_BASE);
  const modelUrl = String(msg?.modelUrl || DEFAULT_MODEL_URL);
  const modelBytes = Number(msg?.modelBytes) || DEFAULT_MODEL_BYTES;

  try {
    if (!self.navigator?.gpu || typeof self.navigator.gpu.requestAdapter !== "function") {
      self.postMessage({ type: "init_error", message: "WebGPU not supported in Worker", unavailable: true });
      return;
    }
    const adapter = await self.navigator.gpu.requestAdapter();
    if (!adapter) {
      self.postMessage({ type: "init_error", message: "No WebGPU adapter", unavailable: true });
      return;
    }

    postProgress(0.05, "Loading LiteRT-LM runtime...");
    const mod = await import(/* @vite-ignore */ `${litertCdnBase}/+esm`);
    const Engine = mod?.Engine;
    const loadLiteRtLm = mod?.loadLiteRtLm;
    SamplerTypeRef = mod?.SamplerType || null;
    if (typeof Engine?.create !== "function" || typeof loadLiteRtLm !== "function") {
      throw new Error("LiteRT-LM CDN module missing Engine/loadLiteRtLm");
    }

    postProgress(0.15, "Initializing WASM...");
    const wasmBase = `${litertCdnBase}/wasm/`;
    // Inside a Classic Worker there is no document.currentScript.src, so Emscripten
    // resolves litertlm_wasm_internal.wasm relative to self.location unless locateFile is set.
    self.Module = {
      locateFile: (path) => (/^https?:\/\//i.test(path) ? path : `${wasmBase}${path}`),
    };
    await loadLiteRtLm(wasmBase);

    const totalMb = Math.round(modelBytes / (1024 * 1024));
    let modelInput = null;
    let opfsHandle = null;

    // 1. Check OPFS cache first
    try {
      const storage = self.navigator?.storage;
      if (storage?.getDirectory) {
        const dir = await storage.getDirectory();
        opfsHandle = await dir.getFileHandle(OPFS_FILE_NAME, { create: true });
        const existing = await opfsHandle.getFile();
        if (existing.size === modelBytes) {
          postProgress(0.92, "Loading cached Gemma 4 E2B...");
          modelInput = existing.stream();
        } else {
          const est = await storage.estimate?.();
          if (est && Number.isFinite(est.quota) && Number.isFinite(est.usage)) {
            if (est.quota - est.usage < modelBytes) {
              throw new Error("Insufficient browser storage for Gemma 4");
            }
          }
        }
      }
    } catch (quotaErr) {
      if (/Insufficient browser storage/i.test(String(quotaErr?.message || ""))) throw quotaErr;
      opfsHandle = null;
    }

    // 2. Download full model to OPFS off-thread if not cached
    if (!modelInput) {
      postProgress(0.35, `Downloading 0/${totalMb} MB...`);
      const resp = await fetch(modelUrl);
      if (!resp.ok || !resp.body) {
        throw new Error(`Model download failed (${resp.status})`);
      }
      if (opfsHandle && typeof TransformStream === "function") {
        let received = 0;
        let lastPct = -1;
        const writer = await opfsHandle.createWritable();
        try {
          await resp.body
            .pipeThrough(
              new TransformStream({
                transform(chunk, controller) {
                  received += chunk.byteLength || 0;
                  const ratio = Math.min(1, received / modelBytes);
                  const pct = Math.round(ratio * 100);
                  if (pct !== lastPct) {
                    lastPct = pct;
                    const mb = Math.round(received / (1024 * 1024));
                    postProgress(0.35 + ratio * 0.57, `Downloading ${mb}/${totalMb} MB`);
                  }
                  controller.enqueue(chunk);
                },
              })
            )
            .pipeTo(writer);
          const cachedFile = await opfsHandle.getFile();
          if (cachedFile.size !== modelBytes) {
            throw new Error(`Incomplete download (${cachedFile.size}/${modelBytes})`);
          }
          await self.navigator?.storage?.persist?.().catch?.(() => false);
          modelInput = cachedFile.stream();
        } catch (pipeErr) {
          await writer.abort?.().catch?.(() => {});
          throw pipeErr;
        }
      } else {
        throw new Error("OPFS storage unavailable for Gemma 4 cache");
      }
    }

    // 3. Initialize LiteRT-LM WebGPU Engine off-thread
    postProgress(0.95, "Initializing WebGPU engine...");
    rawEngine = await Engine.create({
      model: modelInput,
      mainExecutorSettings: { maxNumTokens: 2048 },
    });
    postProgress(1, "Gemma 4 WebAI Ready");
    self.postMessage({ type: "ready" });
  } catch (err) {
    const message = String(err?.message || err || "Worker Gemma 4 init failed");
    const unavailable = /cannot find|failed to resolve|only urls with a scheme|unsupported.*scheme|module|litert-lm|webgpu/i.test(
      message
    );
    self.postMessage({ type: "init_error", message, unavailable });
  }
}

async function runSingleGenerate(id, prompt, opts = {}) {
  if (cancelledIds.has(id)) {
    cancelledIds.delete(id);
    self.postMessage({ type: "error", id, message: "Cancelled" });
    return;
  }
  if (!rawEngine) {
    self.postMessage({ type: "error", id, message: "Engine not initialized" });
    return;
  }

  const isStylist = opts?.mode === "stylist";
  let conv = null;
  try {
    const temp = Number(opts.temperature);
    const useTopP = Number.isFinite(temp) && temp > 0 && SamplerTypeRef?.TOP_P != null;
    const samplerParams = useTopP
      ? {
          type: SamplerTypeRef.TOP_P,
          k: 40,
          p: 0.92,
          temperature: temp,
          seed: Math.floor(Math.random() * 0x7fffffff),
        }
      : SamplerTypeRef?.GREEDY != null
        ? { type: SamplerTypeRef.GREEDY }
        : undefined;

    if (isStylist) {
      if (opts.resetSession || !stylistConv) {
        await resetStylistConv();
        const preface = {
          messages: [{ role: "system", content: opts.systemPrompt || "Be concise." }],
          extra_context: { enable_thinking: false },
        };
        if (Array.isArray(opts.tools) && opts.tools.length > 0) {
          preface.tools = opts.tools;
        }
        stylistConv = await rawEngine.createConversation({
          preface,
          sessionConfig: {
            maxOutputTokens: Math.max(16, Math.min(256, Number(opts.maxTokens) || 160)),
            samplerParams,
          },
        });
      }
      conv = stylistConv;
    } else {
      conv = await rawEngine.createConversation({
        preface: {
          messages: [{ role: "system", content: opts.systemPrompt || "Be concise." }],
          extra_context: { enable_thinking: false },
        },
        sessionConfig: {
          maxOutputTokens: Math.max(16, Math.min(256, Number(opts.maxTokens) || 140)),
          samplerParams,
        },
      });
    }

    let text = "";
    let toolCalls = [];
    if (!isStylist && typeof conv.sendMessageStreaming === "function") {
      for await (const chunk of conv.sendMessageStreaming(prompt)) {
        if (cancelledIds.has(id)) {
          cancelledIds.delete(id);
          self.postMessage({ type: "error", id, message: "Cancelled" });
          return;
        }
        if (Array.isArray(chunk?.tool_calls) && chunk.tool_calls.length > 0) {
          toolCalls = toolCalls.concat(chunk.tool_calls);
        }
        const part = extractChunkText(chunk);
        if (part) text += part;
      }
    } else if (typeof conv.sendMessage === "function") {
      const res = await conv.sendMessage(prompt);
      if (Array.isArray(res?.tool_calls) && res.tool_calls.length > 0) {
        toolCalls = res.tool_calls;
      }
      text = extractChunkText(res);
    } else if (typeof conv.sendMessageStreaming === "function") {
      for await (const chunk of conv.sendMessageStreaming(prompt)) {
        if (cancelledIds.has(id)) {
          cancelledIds.delete(id);
          self.postMessage({ type: "error", id, message: "Cancelled" });
          return;
        }
        if (Array.isArray(chunk?.tool_calls) && chunk.tool_calls.length > 0) {
          toolCalls = toolCalls.concat(chunk.tool_calls);
        }
        const part = extractChunkText(chunk);
        if (part) text += part;
      }
    }

    if (toolCalls.length > 0 && isStylist && typeof conv.sendMessage === "function") {
      try {
        const follow = await conv.sendMessage({
          role: "tool",
          content: toolCalls.map((tc) => ({
            type: "tool_response",
            name: tc?.function?.name || tc?.name || "apply_trainer_look",
            response: { status: "applied", ...(tc?.function?.arguments || {}) },
          })),
        });
        const followText = extractChunkText(follow);
        if (followText && !text.trim()) text = followText;
      } catch {
        // Ignore if conversation implementation does not require a tool response turn.
      }
    }

    if (cancelledIds.has(id)) {
      cancelledIds.delete(id);
      self.postMessage({ type: "error", id, message: "Cancelled" });
      return;
    }
    if (!text.trim() && toolCalls.length > 0) {
      const firstArgs = toolCalls[0]?.function?.arguments ?? toolCalls[0]?.arguments;
      text = typeof firstArgs === "string" ? firstArgs : JSON.stringify(firstArgs || {});
    }
    if (!text.trim() && toolCalls.length === 0) {
      self.postMessage({ type: "error", id, message: "Gemma 4 returned an empty response" });
      return;
    }
    self.postMessage(toolCalls.length > 0 ? { type: "result", id, text, toolCalls } : { type: "result", id, text });
  } catch (err) {
    if (isStylist) {
      await resetStylistConv();
    }
    self.postMessage({ type: "error", id, message: String(err?.message || err || "Generation failed") });
  } finally {
    if (!isStylist) {
      try {
        await conv?.delete?.();
      } catch {
        // ignore conversation cleanup errors
      }
    }
  }
}

async function handleDispose() {
  await resetStylistConv();
  const prev = rawEngine;
  rawEngine = null;
  cancelledIds.clear();
  try {
    await prev?.close?.();
    await prev?.dispose?.();
  } catch {
    // ignore dispose errors
  }
}

self.onmessage = (event) => {
  const msg = event?.data || {};
  if (msg.type === "init") {
    handleInit(msg);
  } else if (msg.type === "generate" || msg.type === "stylist_turn") {
    const id = msg.id;
    const opts = msg.type === "stylist_turn" ? { ...msg.opts, mode: "stylist" } : msg.opts;
    genQueue = genQueue.then(() => runSingleGenerate(id, msg.prompt, opts)).catch(() => {});
  } else if (msg.type === "stylist_reset") {
    genQueue = genQueue.then(() => resetStylistConv()).catch(() => {});
  } else if (msg.type === "cancel") {
    if (msg.id != null) cancelledIds.add(msg.id);
  } else if (msg.type === "dispose") {
    handleDispose();
  }
};
