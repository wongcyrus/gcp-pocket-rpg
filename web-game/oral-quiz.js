// ===========================================================================
// Voice-Only GCP Architecture Oral Defense Controller (`web-game/oral-quiz.js`)
//   - Question bank & rubrics live 100% server-side (`GET /api/oral-quiz`).
//   - Zero rubric leakage before submission & zero browser marking.
//   - Strictly VOICE-ONLY (`SpeechRecognition` / `webkitSpeechRecognition`):
//     typing, pasting, and dropping text into the transcript box are disabled
//     so students must speak the architecture explanation aloud!
//   - 100% Server-Authoritative 2-Stage Grading (`POST /api/oral-quiz/submit`):
//     Stage 1 Deterministic Fast-Pass + Stage 2 Scale-to-Zero Gemini CF.
// ===========================================================================

import {
  getUiLanguage,
  normalizeVoiceLanguage,
  ORAL_LANG_STORAGE_KEY,
  t,
  UI_LANG_EVENT,
} from "./ui-i18n.js";

export const ORAL_LANGUAGES = Object.freeze([
  Object.freeze({ id: "zh-HK", label: "🎤 粵語 (繁體)", speechLang: "zh-HK" }),
  Object.freeze({ id: "en-US", label: "🎤 English", speechLang: "en-US" }),
  Object.freeze({ id: "zh-CN", label: "🎤 普通话 (简体)", speechLang: "zh-CN" }),
]);

export function getSpeechRecognitionCtor(win = globalThis) {
  return win?.SpeechRecognition || win?.webkitSpeechRecognition || null;
}

function createLiveAudioRecorder(windowRef = globalThis) {
  let mediaRecorder = null;
  let mediaStream = null;
  let chunks = [];
  let stopPromise = null;
  let lastAudio = null;

  function pickMimeType(Ctor) {
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/ogg",
      "audio/mp4",
    ];
    if (typeof Ctor?.isTypeSupported !== "function") return "audio/webm";
    for (const cand of candidates) {
      try {
        if (Ctor.isTypeSupported(cand)) return cand;
      } catch {
        // ignore
      }
    }
    return "audio/webm";
  }

  function cleanupStream() {
    const st = mediaStream;
    mediaStream = null;
    if (st && typeof st.getTracks === "function") {
      for (const tr of st.getTracks()) {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      }
    }
  }

  function blobToBase64(blob) {
    return new Promise((resolve) => {
      try {
        const FileReaderCtor = windowRef?.FileReader || globalThis.FileReader;
        if (typeof FileReaderCtor === "function") {
          const reader = new FileReaderCtor();
          reader.onloadend = () => {
            const res = String(reader.result || "");
            const idx = res.indexOf(",");
            resolve(idx >= 0 ? res.slice(idx + 1) : res);
          };
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
          return;
        }
        if (typeof blob?.arrayBuffer === "function") {
          blob
            .arrayBuffer()
            .then((buf) => {
              const bytes = new Uint8Array(buf);
              let bin = "";
              for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
              const btoaFn = windowRef?.btoa || globalThis.btoa;
              resolve(typeof btoaFn === "function" ? btoaFn(bin) : null);
            })
            .catch(() => resolve(null));
          return;
        }
        resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function start() {
    const MediaRecorderCtor = windowRef?.MediaRecorder;
    const getUserMedia = windowRef?.navigator?.mediaDevices?.getUserMedia;
    if (typeof MediaRecorderCtor !== "function" || typeof getUserMedia !== "function") {
      return;
    }
    stop();
    chunks = [];
    lastAudio = null;
    stopPromise = null;
    Promise.resolve()
      .then(() => getUserMedia.call(windowRef.navigator.mediaDevices, { audio: true }))
      .then((stream) => {
        mediaStream = stream;
        const chosenMime = pickMimeType(MediaRecorderCtor);
        const rec = new MediaRecorderCtor(stream, chosenMime ? { mimeType: chosenMime } : undefined);
        mediaRecorder = rec;
        rec.ondataavailable = (ev) => {
          if (ev?.data && ev.data.size > 0) chunks.push(ev.data);
        };
        rec.start(250);
      })
      .catch(() => {
        cleanupStream();
      });
  }

  function stop() {
    const rec = mediaRecorder;
    mediaRecorder = null;
    if (!rec) {
      cleanupStream();
      return stopPromise || Promise.resolve(lastAudio);
    }
    stopPromise = new Promise((resolve) => {
      const finish = async () => {
        cleanupStream();
        try {
          const rawMime = String(rec.mimeType || "audio/webm");
          const baseMime = rawMime.split(";")[0].trim().toLowerCase() || "audio/webm";
          const BlobCtor = windowRef?.Blob || globalThis.Blob;
          if (typeof BlobCtor !== "function" || chunks.length === 0) {
            resolve(lastAudio);
            return;
          }
          const blob = new BlobCtor(chunks, { type: baseMime });
          if (blob.size < 2000 || blob.size > 2000000) {
            resolve(lastAudio);
            return;
          }
          const b64 = await blobToBase64(blob);
          if (b64) {
            lastAudio = { audio_b64: b64, audio_mime: baseMime };
          }
          resolve(lastAudio);
        } catch {
          resolve(lastAudio);
        }
      };
      rec.onstop = () => {
        void finish();
      };
      try {
        if (rec.state !== "inactive") rec.stop();
        else void finish();
      } catch {
        void finish();
      }
    });
    return stopPromise;
  }

  function clear() {
    stop();
    chunks = [];
    lastAudio = null;
    stopPromise = null;
  }

  async function getAudioPayload() {
    if (stopPromise) {
      try {
        await stopPromise;
      } catch {
        // ignore
      }
    }
    return lastAudio;
  }

  return { start, stop, clear, getAudioPayload };
}

export function isMeaningfulVoiceTranscript(value) {
  if (typeof value !== "string") return false;
  const norm = value.normalize("NFKC").trim();
  if (!norm || norm.length > 6000) return false;
  const cjk = norm.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) || [];
  if (cjk.length >= 6 && new Set(cjk).size >= 3) return true;
  const words = (norm.match(/[\p{L}\p{N}]+/gu) || []).filter(
    (w) => !/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/.test(w)
  );
  if (words.length >= 2 && words.join("").length >= 8) return true;
  if (cjk.length >= 2 && words.length >= 1 && cjk.length + words.join("").length >= 6) return true;
  return false;
}

export function blockManualTextEntry(el, onBlocked = null) {
  if (!el || typeof el.addEventListener !== "function") return;
  const prevent = (e) => {
    // Allow Tab / Escape / Arrow navigation keys for accessibility
    if (e.type === "keydown") {
      if (["Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        return;
      }
    }
    e.preventDefault?.();
    e.stopPropagation?.();
    onBlocked?.(e.type);
  };
  for (const evtName of ["keydown", "beforeinput", "input", "paste", "drop", "cut"]) {
    el.addEventListener(evtName, prevent);
  }
}

export function createOralQuizController({
  apiFetch,
  localAi,
  playSfx,
  openModal,
  state,
  updateHud,
  escapeHtml,
  documentRef = globalThis.document,
  windowRef = globalThis,
}) {
  let activeQuizMeta = null;
  let spokenTranscript = "";
  let selectedLang = (() => {
    try {
      const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
      return normalizeVoiceLanguage(storage?.getItem?.(ORAL_LANG_STORAGE_KEY) || "zh-HK");
    } catch {
      return "zh-HK";
    }
  })();
  let displayLang = (() => {
    try {
      const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
      return getUiLanguage(storage);
    } catch {
      return "en-US";
    }
  })();
  let recognition = null;
  let listening = false;
  let submitting = false;
  let speechSegments = [];
  let mounted = false;
  const audioRecorder = createLiveAudioRecorder(windowRef);

  function stopVoiceCapture() {
    listening = false;
    const rec = recognition;
    recognition = null;
    if (rec) {
      rec.onresult = rec.onerror = rec.onend = null;
      try {
        (rec.stop || rec.abort)?.call(rec);
      } catch {
        // ignore
      }
    }
    audioRecorder.stop();
    syncVoiceUi();
  }

  function setSpokenTranscript(text) {
    spokenTranscript = String(text || "").replace(/\s+/g, " ").trim();
    const transEl = documentRef?.getElementById?.("gcp-quiz-transcript");
    if (transEl) {
      if ("value" in transEl) transEl.value = spokenTranscript;
      else transEl.textContent = spokenTranscript;
    }
    syncVoiceUi();
  }

  function setVoiceStatus(msg, tone = "idle") {
    const statusEl = documentRef?.getElementById?.("gcp-quiz-voice-status");
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.dataset.tone = tone;
  }

  function getGraderModeBadgeText() {
    return (
      t("oral.grader_pill", displayLang) ||
      "🎤 Voice-Only Oral Defense · Pass ≥ 60/100"
    );
  }

  function renderActiveQuestionText() {
    const qEl = documentRef?.getElementById?.("gcp-quiz-question");
    if (!qEl || !activeQuizMeta) return;
    const prompts = activeQuizMeta.prompts || null;
    const localized =
      (prompts && prompts[displayLang]) ||
      (displayLang === "zh-CN" && prompts && prompts["zh-TW"]) ||
      activeQuizMeta.question ||
      "";
    qEl.textContent = localized;
  }

  function syncVoiceUi() {
    const micBtn = documentRef?.getElementById?.("btn-gcp-quiz-mic");
    const submitBtn = documentRef?.getElementById?.("btn-gcp-quiz-submit");
    const clearBtn = documentRef?.getElementById?.("btn-gcp-quiz-clear");
    const modePill = documentRef?.getElementById?.("gcp-quiz-grader-pill");
    const langPills = documentRef?.querySelectorAll?.("[data-oral-lang]") || [];

    if (modePill) {
      modePill.textContent = getGraderModeBadgeText();
    }
    langPills.forEach((btn) => {
      const active = btn.dataset.oralLang === selectedLang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.disabled = listening || submitting;
    });
    if (micBtn) {
      micBtn.disabled = submitting;
      micBtn.classList.toggle("is-listening", listening);
      micBtn.textContent = listening
        ? t("oral.mic_stop", displayLang)
        : t("oral.mic_start", displayLang);
    }
    const readyToSend = isMeaningfulVoiceTranscript(spokenTranscript);
    if (submitBtn) {
      submitBtn.disabled = listening || submitting || !readyToSend || !activeQuizMeta;
    }
    if (clearBtn) {
      clearBtn.disabled = listening || submitting || !spokenTranscript;
    }
  }

  function startVoiceCapture() {
    if (submitting) return;
    const SpeechCtor = getSpeechRecognitionCtor(windowRef);
    if (!SpeechCtor) {
      setVoiceStatus(
        "⚠️ Browser SpeechRecognition is unavailable. Please use Google Chrome or Microsoft Edge with a microphone.",
        "error"
      );
      return;
    }
    stopVoiceCapture();
    speechSegments = spokenTranscript ? [spokenTranscript] : [];
    listening = true;
    audioRecorder.start();
    setVoiceStatus(`🎙️ Listening (${selectedLang})... Speak your GCP architecture explanation aloud!`, "listening");
    syncVoiceUi();

    const startInstance = () => {
      if (!listening) return;
      let rec;
      try {
        rec = new SpeechCtor();
      } catch {
        stopVoiceCapture();
        setVoiceStatus("⚠️ Could not initialize microphone speech recognition.", "error");
        return;
      }
      recognition = rec;
      rec.lang = selectedLang;
      rec.continuous = true;
      rec.interimResults = true;
      let latestSessionText = "";

      rec.onresult = (event) => {
        if (recognition !== rec) return;
        const parts = [];
        for (let i = 0; i < event.results.length; i++) {
          const piece = String(event.results[i]?.[0]?.transcript || "").trim();
          if (piece) parts.push(piece);
        }
        latestSessionText = parts.join(" ").trim();
        const combined = [...speechSegments, latestSessionText].filter(Boolean).join(" ").trim();
        setSpokenTranscript(combined);
      };

      rec.onerror = (event) => {
        if (recognition !== rec) return;
        if (event?.error === "no-speech") return;
        stopVoiceCapture();
        const denied = event?.error === "not-allowed" || event?.error === "service-not-allowed";
        setVoiceStatus(
          denied
            ? "⚠️ Microphone permission denied. Allow microphone access in browser settings to speak your answer."
            : `⚠️ Speech recognition error (${event?.error || "audio"}). Click 🎤 to try speaking again.`,
          "error"
        );
      };

      rec.onend = () => {
        if (recognition !== rec) return;
        if (latestSessionText) {
          speechSegments.push(latestSessionText);
          latestSessionText = "";
        }
        recognition = null;
        if (listening) {
          setTimeout(() => {
            if (listening) startInstance();
          }, 180);
        } else {
          setVoiceStatus(
            isMeaningfulVoiceTranscript(spokenTranscript)
              ? "✓ Voice explanation captured! Click 'Submit Voice Explanation' below."
              : "🎤 Speak at least one complete sentence explaining the GCP service & architecture.",
            isMeaningfulVoiceTranscript(spokenTranscript) ? "ready" : "idle"
          );
          syncVoiceUi();
        }
      };

      try {
        rec.start();
      } catch {
        stopVoiceCapture();
        setVoiceStatus("⚠️ Microphone could not start. Check browser microphone permissions.", "error");
      }
    };

    startInstance();
  }

  function renderConceptsChecklist(verdicts = []) {
    const listEl = documentRef?.getElementById?.("gcp-quiz-concepts");
    const wrapEl = documentRef?.getElementById?.("gcp-quiz-concepts-wrap");
    const items = Array.isArray(verdicts) ? verdicts : [];
    if (wrapEl) {
      wrapEl.classList.toggle("hidden", items.length === 0);
    }
    if (!listEl) return;
    listEl.innerHTML = items
      .map((v) => {
        const st = v?.verdict || "pending";
        const icon = st === "met" ? "✅" : st === "contradicted" ? "❌" : "🎯";
        const cls =
          st === "met"
            ? "oral-concept-item is-met"
            : st === "contradicted"
              ? "oral-concept-item is-contradicted"
              : "oral-concept-item";
        const quoteHtml =
          v?.evidence
            ? `<div class="oral-concept-evidence">Quoted speech: “${escapeHtml(v.evidence)}”</div>`
            : "";
        return `<li class="${cls}">
          <div class="oral-concept-top">
            <span>${icon} ${escapeHtml(v.prompt || v.label || v.id)}</span>
            <span class="badge badge-cp">${Number(v.weight || 50)} pts</span>
          </div>
          ${quoteHtml}
        </li>`;
      })
      .join("");
  }

  async function submitSpokenExplanation() {
    if (submitting || listening || !activeQuizMeta) return;
    if (!isMeaningfulVoiceTranscript(spokenTranscript)) {
      setVoiceStatus("⚠️ Please click 🎤 and speak a complete explanation in your own words first.", "error");
      return;
    }
    submitting = true;
    syncVoiceUi();
    const expEl = documentRef?.getElementById?.("gcp-quiz-explanation");
    if (expEl) {
      expEl.classList.remove("hidden");
      expEl.textContent = "🔒 Grading spoken explanation on server...";
    }

    try {
      const audioPayload = await audioRecorder.getAudioPayload();
      const submitBody = {
        quiz_id: activeQuizMeta.id,
        slot_id: activeQuizMeta.slot_id || activeQuizMeta.id,
        transcript: spokenTranscript,
        language: selectedLang,
        input_mode: "voice",
        ...(audioPayload || {}),
      };
      const res = await apiFetch("/api/oral-quiz/submit", {
        method: "POST",
        body: JSON.stringify(submitBody),
      });

      renderConceptsChecklist(res.concepts || []);
      const solvedPill = documentRef?.getElementById?.("gcp-quiz-solved-pill");
      const rewardBadge = documentRef?.getElementById?.("gcp-quiz-reward-badge");

      if (res.passed) {
        playSfx?.("score");
        const slotKey = res.slot_id || activeQuizMeta.slot_id || activeQuizMeta.id;
        state.solvedQuizzes[activeQuizMeta.id] = true;
        state.solvedQuizzes[slotKey] = true;
        if (res.first_clear) {
          state.bonusXp += Number(res.xp_awarded || activeQuizMeta.xp_reward || 25);
          state.cloudBalls += Number(res.balls_awarded || activeQuizMeta.ball_reward || 2);
        }
        try {
          localStorage.setItem("gcp_rpg_solved_quizzes", JSON.stringify(state.solvedQuizzes));
          localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp));
          localStorage.setItem("gcp_rpg_cloud_balls", String(state.cloudBalls));
        } catch {
          // ignore storage errors
        }
        updateHud?.();
        if (solvedPill) {
          solvedPill.textContent = `✓ Passed (${res.score}/100)`;
          solvedPill.classList.remove("hidden");
        }
        if (rewardBadge) {
          rewardBadge.textContent = res.first_clear
            ? `🎉 +${res.xp_awarded} Bonus XP · +${res.balls_awarded} Deploy Tokens!`
            : `✓ Solved (Best: ${res.best_score || res.score}/100)`;
        }
        setVoiceStatus(`🎉 Oral Defense Passed (${res.score}/100)!`, "ready");
      } else {
        playSfx?.("error");
        setVoiceStatus(`Score: ${res.score}/100 (60 required). Check the missing rubric items and speak again!`, "error");
      }

      if (expEl) {
        const graderLabel =
          res.grader_mode === "gemini-cloud-function"
            ? "☁️ AI Oral Grader"
            : "⚡ Instant Rubric Check";
        const refBlock = res.reference_answer
          ? `\n📘 Reference Architecture: ${res.reference_answer}`
          : "";
        expEl.textContent = `[${graderLabel} · Score ${res.score}/100] ${res.feedback || ""}${refBlock}`;
        expEl.classList.remove("hidden");
      }
    } catch (err) {
      playSfx?.("error");
      const msg = String(err?.message || "Oral grading request failed.");
      setVoiceStatus(`⚠️ ${msg}`, "error");
      if (expEl) {
        expEl.textContent = `⚠️ ${msg}`;
        expEl.classList.remove("hidden");
      }
    } finally {
      submitting = false;
      syncVoiceUi();
    }
  }

  function ensureMountedDomListeners() {
    if (mounted || !documentRef) return;
    mounted = true;

    const transEl = documentRef.getElementById("gcp-quiz-transcript");
    if (transEl) {
      blockManualTextEntry(transEl, () => {
        setVoiceStatus(
          "🔒 Typing & Copy-Paste are disabled! Click 🎤 Speak Explanation Aloud to answer with your voice.",
          "error"
        );
      });
    }

    const micBtn = documentRef.getElementById("btn-gcp-quiz-mic");
    if (micBtn) {
      micBtn.addEventListener("click", () => {
        if (listening) stopVoiceCapture();
        else startVoiceCapture();
      });
    }

    const clearBtn = documentRef.getElementById("btn-gcp-quiz-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        stopVoiceCapture();
        audioRecorder.clear();
        setSpokenTranscript("");
        setVoiceStatus("Transcript cleared. Click 🎤 to speak your explanation aloud.", "idle");
      });
    }

    const submitBtn = documentRef.getElementById("btn-gcp-quiz-submit");
    if (submitBtn) {
      submitBtn.addEventListener("click", () => {
        void submitSpokenExplanation();
      });
    }

    const langWrap = documentRef.getElementById("gcp-quiz-lang-bar");
    if (langWrap) {
      langWrap.innerHTML = ORAL_LANGUAGES.map(
        (l) =>
          `<button type="button" class="btn btn-sm oral-lang-pill${l.id === selectedLang ? " active" : ""}" data-oral-lang="${l.id}" aria-pressed="${l.id === selectedLang}">${l.label}</button>`
      ).join("");
      langWrap.querySelectorAll("[data-oral-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (listening || submitting) return;
          // Strictly decoupled: Voice Input Language ONLY updates speech recognition & submission lang,
          // NEVER Display Language (`gcp_rpg_ui_lang`).
          selectedLang = normalizeVoiceLanguage(btn.dataset.oralLang || "zh-HK");
          try {
            const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
            storage?.setItem?.(ORAL_LANG_STORAGE_KEY, selectedLang);
          } catch {
            // ignore storage errors
          }
          stopVoiceCapture();
          setSpokenTranscript("");
          setVoiceStatus(t("oral.voice_status_idle", displayLang), "idle");
          syncVoiceUi();
        });
      });
    }

    if (typeof windowRef?.addEventListener === "function") {
      windowRef.addEventListener(UI_LANG_EVENT, (ev) => {
        const nextDisplayLang = ev?.detail?.lang;
        if (!nextDisplayLang || nextDisplayLang === displayLang) return;
        displayLang = nextDisplayLang;
        renderActiveQuestionText();
        syncVoiceUi();
      });
    }
  }

  async function openQuizForProp(sc, prop) {
    if (!sc || !prop) return;
    ensureMountedDomListeners();
    stopVoiceCapture();
    audioRecorder.clear();
    setSpokenTranscript("");
    activeQuizMeta = null;
    try {
      const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
      displayLang = getUiLanguage(storage);
    } catch {
      // keep current displayLang
    }

    const iconEl = documentRef?.getElementById?.("gcp-quiz-icon");
    const domEl = documentRef?.getElementById?.("gcp-quiz-domain");
    const titleEl = documentRef?.getElementById?.("gcp-quiz-title");
    const qEl = documentRef?.getElementById?.("gcp-quiz-question");
    const hintEl = documentRef?.getElementById?.("gcp-quiz-hint");
    const expEl = documentRef?.getElementById?.("gcp-quiz-explanation");
    const solvedPill = documentRef?.getElementById?.("gcp-quiz-solved-pill");
    const rewardBadge = documentRef?.getElementById?.("gcp-quiz-reward-badge");

    if (qEl) qEl.textContent = "Loading oral architecture challenge from server...";
    if (hintEl) hintEl.textContent = "";
    if (expEl) {
      expEl.textContent = "";
      expEl.classList.add("hidden");
    }
    renderConceptsChecklist([]);
    setVoiceStatus(t("oral.voice_status_idle", displayLang), "idle");
    syncVoiceUi();
    playSfx?.("click");
    openModal?.("modal-gcp-quiz");

    try {
      const qs = new URLSearchParams({
        scene_id: String(sc.id || "cloudstarter"),
        col: String(prop.col || 0),
        row: String(prop.row || 0),
      });
      const data = await apiFetch(`/api/oral-quiz?${qs.toString()}`);
      const quiz = data?.quiz;
      if (!quiz) throw new Error("Empty quiz response");
      activeQuizMeta = quiz;
      state.activeQuiz = quiz;
      const slotKey = quiz.slot_id || quiz.id;
      const alreadySolved = Boolean(data.solved || state.solvedQuizzes[slotKey] || state.solvedQuizzes[quiz.id]);
      if (alreadySolved) {
        state.solvedQuizzes[quiz.id] = true;
        state.solvedQuizzes[slotKey] = true;
      }

      if (iconEl) iconEl.src = `./assets/gcp-icons/${quiz.svc || "gcp-cloud"}.svg`;
      if (domEl) domEl.textContent = `${quiz.domain || "GCP Architecture"} · 🎤 Oral Defense Kiosk`;
      if (titleEl) titleEl.textContent = quiz.title || "GCP Oral Architecture Defense";
      renderActiveQuestionText();
      if (hintEl) hintEl.textContent = quiz.hint ? `💡 Architecture Hint: ${quiz.hint}` : "";
      if (rewardBadge) {
        rewardBadge.textContent = alreadySolved
          ? `✓ Solved${data.best_score ? ` (Best: ${data.best_score}/100)` : ""}`
          : `+${quiz.xp_reward || 25} Bonus XP · +${quiz.ball_reward || 2} Deploy Tokens`;
      }
      if (solvedPill) {
        solvedPill.textContent = data.best_score ? `✓ Passed (${data.best_score}/100)` : "✓ Solved";
        solvedPill.classList.toggle("hidden", !alreadySolved);
      }
      renderConceptsChecklist([]);
      if (alreadySolved && data.reference_answer && expEl) {
        expEl.textContent = `✓ Solved! Reference Architecture: ${data.reference_answer}`;
        expEl.classList.remove("hidden");
      }
      syncVoiceUi();
    } catch (err) {
      if (qEl) qEl.textContent = `Could not load oral quiz from server: ${err?.message || err}`;
    }
  }

  async function syncProgressFromServer() {
    try {
      const data = await apiFetch("/api/oral-quiz/progress");
      const serverEpoch = Number(data?.oral_bank_epoch || 1);
      let prevEpoch = 1;
      try {
        prevEpoch = Number(localStorage.getItem("gcp_rpg_oral_bank_epoch") || "1");
      } catch {
        prevEpoch = 1;
      }
      if (serverEpoch > prevEpoch) {
        state.solvedQuizzes = {};
        try {
          localStorage.setItem("gcp_rpg_oral_bank_epoch", String(serverEpoch));
        } catch {
          // ignore
        }
      }
      const solvedMap = data?.solved_quizzes || {};
      for (const [qid, rec] of Object.entries(solvedMap)) {
        if (rec?.passed) {
          state.solvedQuizzes[qid] = true;
          if (rec.slot_id) state.solvedQuizzes[rec.slot_id] = true;
          if (rec.quiz_id) state.solvedQuizzes[rec.quiz_id] = true;
        }
      }
      try {
        localStorage.setItem("gcp_rpg_oral_bank_epoch", String(serverEpoch));
        localStorage.setItem("gcp_rpg_solved_quizzes", JSON.stringify(state.solvedQuizzes));
      } catch {
        // ignore
      }
    } catch {
      // ignore offline or unauthenticated state
    }
  }

  return {
    openQuizForProp,
    stopVoiceCapture,
    syncProgressFromServer,
  };
}

export function createConceptSpeechController({
  apiFetch,
  playSfx,
  openModal,
  state,
  updateHud,
  onConceptSpoken,
  documentRef = globalThis.document,
  windowRef = globalThis,
}) {
  let activeConcept = null;
  let activePickup = null;
  let spokenTranscript = "";
  let selectedLang = (() => {
    try {
      const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
      return normalizeVoiceLanguage(storage?.getItem?.(ORAL_LANG_STORAGE_KEY) || "zh-HK");
    } catch {
      return "zh-HK";
    }
  })();
  let displayLang = (() => {
    try {
      const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
      return getUiLanguage(storage);
    } catch {
      return "en-US";
    }
  })();
  let recognition = null;
  let listening = false;
  let submitting = false;
  let speechSegments = [];
  let mounted = false;
  const conceptAudioRecorder = createLiveAudioRecorder(windowRef);

  function stopVoiceCapture() {
    listening = false;
    const rec = recognition;
    recognition = null;
    if (rec) {
      rec.onresult = rec.onerror = rec.onend = null;
      try {
        (rec.stop || rec.abort)?.call(rec);
      } catch {
        // ignore
      }
    }
    conceptAudioRecorder.stop();
    syncVoiceUi();
  }

  function setSpokenTranscript(text) {
    spokenTranscript = String(text || "").replace(/\s+/g, " ").trim();
    const transEl = documentRef?.getElementById?.("concept-speak-transcript");
    if (transEl) {
      if ("value" in transEl) transEl.value = spokenTranscript;
      else transEl.textContent = spokenTranscript;
    }
    syncVoiceUi();
  }

  function setVoiceStatus(msg, tone = "idle") {
    const statusEl = documentRef?.getElementById?.("concept-speak-voice-status");
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.dataset.tone = tone;
  }

  function getLocalizedConceptText(concept = activeConcept, lang = displayLang) {
    if (!concept) return "";
    return (
      (concept.summaries && concept.summaries[lang]) ||
      (lang === "zh-CN" && concept.summaries && concept.summaries["zh-TW"]) ||
      concept.concept ||
      concept.summary ||
      ""
    );
  }

  function renderActiveConceptText() {
    const textEl =
      documentRef?.getElementById?.("concept-speak-summary") ||
      documentRef?.getElementById?.("concept-speak-text");
    if (!textEl || !activeConcept) return;
    textEl.textContent = getLocalizedConceptText(activeConcept, displayLang);
  }

  function syncVoiceUi() {
    const micBtn = documentRef?.getElementById?.("btn-concept-speak-mic");
    const submitBtn = documentRef?.getElementById?.("btn-concept-speak-submit");
    const clearBtn = documentRef?.getElementById?.("btn-concept-speak-clear");
    const langPills = documentRef?.querySelectorAll?.("[data-concept-lang]") || [];

    langPills.forEach((btn) => {
      const active = btn.dataset.conceptLang === selectedLang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.disabled = listening || submitting;
    });
    if (micBtn) {
      micBtn.disabled = submitting;
      micBtn.classList.toggle("is-listening", listening);
      micBtn.textContent = listening
        ? t("concept.mic_stop", displayLang)
        : t("concept.mic_start", displayLang);
    }
    const readyToSend = isMeaningfulVoiceTranscript(spokenTranscript);
    if (submitBtn) {
      submitBtn.disabled = listening || submitting || !readyToSend || !activeConcept;
    }
    if (clearBtn) {
      clearBtn.disabled = listening || submitting || !spokenTranscript;
    }
  }

  function startVoiceCapture() {
    if (submitting) return;
    const SpeechCtor = getSpeechRecognitionCtor(windowRef);
    if (!SpeechCtor) {
      setVoiceStatus(
        "⚠️ Browser SpeechRecognition is unavailable. Please use Google Chrome or Microsoft Edge with a microphone.",
        "error"
      );
      return;
    }
    stopVoiceCapture();
    speechSegments = spokenTranscript ? [spokenTranscript] : [];
    listening = true;
    conceptAudioRecorder.start();
    setVoiceStatus(`🎙️ Listening (${selectedLang})... Read aloud or explain this GCP concept!`, "listening");
    syncVoiceUi();

    const startInstance = () => {
      if (!listening) return;
      let rec;
      try {
        rec = new SpeechCtor();
      } catch {
        stopVoiceCapture();
        setVoiceStatus("⚠️ Could not initialize microphone speech recognition.", "error");
        return;
      }
      recognition = rec;
      rec.lang = selectedLang;
      rec.continuous = true;
      rec.interimResults = true;
      let latestSessionText = "";

      rec.onresult = (event) => {
        if (recognition !== rec) return;
        const parts = [];
        for (let i = 0; i < event.results.length; i++) {
          const piece = String(event.results[i]?.[0]?.transcript || "").trim();
          if (piece) parts.push(piece);
        }
        latestSessionText = parts.join(" ").trim();
        const combined = [...speechSegments, latestSessionText].filter(Boolean).join(" ").trim();
        setSpokenTranscript(combined);
      };

      rec.onerror = (event) => {
        if (recognition !== rec) return;
        if (event?.error === "no-speech") return;
        stopVoiceCapture();
        const denied = event?.error === "not-allowed" || event?.error === "service-not-allowed";
        setVoiceStatus(
          denied
            ? "⚠️ Microphone permission denied. Allow microphone access in browser settings to speak."
            : `⚠️ Speech recognition error (${event?.error || "audio"}). Click 🎤 to try again.`,
          "error"
        );
      };

      rec.onend = () => {
        if (recognition !== rec) return;
        if (latestSessionText) {
          speechSegments.push(latestSessionText);
          latestSessionText = "";
        }
        recognition = null;
        if (listening) {
          setTimeout(() => {
            if (listening) startInstance();
          }, 180);
        } else {
          setVoiceStatus(
            isMeaningfulVoiceTranscript(spokenTranscript)
              ? "✓ Speech captured! Click 'Submit Spoken Concept (+1 Real Mark)' below."
              : "🎤 Read the concept aloud or explain it in 粵語 / English / 普通話.",
            isMeaningfulVoiceTranscript(spokenTranscript) ? "ready" : "idle"
          );
          syncVoiceUi();
        }
      };

      try {
        rec.start();
      } catch {
        stopVoiceCapture();
        setVoiceStatus("⚠️ Microphone could not start. Check browser microphone permissions.", "error");
      }
    };

    startInstance();
  }

  async function submitConceptSpeech() {
    if (submitting || listening || !activeConcept) return;
    if (!isMeaningfulVoiceTranscript(spokenTranscript)) {
      setVoiceStatus("⚠️ Please click 🎤 and read or explain this GCP concept aloud first.", "error");
      return;
    }
    submitting = true;
    syncVoiceUi();
    const fbEl = documentRef?.getElementById?.("concept-speak-feedback");
    if (fbEl) {
      fbEl.classList.remove("hidden");
      fbEl.textContent = "🔒 Verifying spoken GCP concept on server...";
    }

    try {
      const audioPayload = await conceptAudioRecorder.getAudioPayload();
      const conceptBody = {
        concept_id: activeConcept.id,
        svc: activeConcept.svc || "gcp",
        title: activeConcept.conceptTitle || activeConcept.title || activeConcept.id,
        concept_text: getLocalizedConceptText(activeConcept, displayLang),
        transcript: spokenTranscript,
        language: selectedLang,
        input_mode: "voice",
        ...(audioPayload || {}),
      };
      const res = await apiFetch("/api/concepts/speak", {
        method: "POST",
        body: JSON.stringify(conceptBody),
      });

      const statusPill = documentRef?.getElementById?.("concept-speak-status-pill");
      const rewardBadge = documentRef?.getElementById?.("concept-speak-reward-badge");

      if (res.passed) {
        playSfx?.("score");
        if (!state.spokenConcepts) state.spokenConcepts = {};
        state.spokenConcepts[activeConcept.id] = true;
        if (!state.collectedItems) state.collectedItems = {};
        state.collectedItems[activeConcept.id] = true;
        if (activePickup?.id) {
          state.collectedItems[activePickup.id] = true;
        }
        if (res.first_clear) {
          state.bonusXp = Number(state.bonusXp || 0) + Number(res.xp_awarded || 5);
        }
        try {
          localStorage.setItem("gcp_rpg_spoken_concepts", JSON.stringify(state.spokenConcepts));
          localStorage.setItem("gcp_rpg_collected_items", JSON.stringify(state.collectedItems));
          localStorage.setItem("gcp_rpg_bonus_xp", String(state.bonusXp || 0));
        } catch {
          // ignore storage errors
        }
        updateHud?.();
        onConceptSpoken?.(activeConcept, activePickup, res);
        if (statusPill) {
          statusPill.textContent = `✓ Spoken & Marked (${res.score}%)`;
          statusPill.classList.remove("hidden");
        }
        if (rewardBadge) {
          rewardBadge.textContent = res.first_clear
            ? "🎉 ✓ Spoken & Marked · +1 Real Mark · +5 Bonus XP!"
            : `✓ Spoken & Marked (Best: ${res.best_score || res.score}%)`;
        }
        setVoiceStatus("🎉 Concept Verified! +1 Real Mark & +5 Bonus XP awarded.", "ready");
      } else {
        playSfx?.("error");
        setVoiceStatus(
          `Coverage: ${res.score}%. Read more of the concept aloud or explain it clearly and try again!`,
          "error"
        );
      }

      if (fbEl) {
        const graderLabel =
          res.grader_mode === "gemini-decision-2"
            ? "✨ AI Voice Check"
            : "⚡ Instant Voice Check";
        fbEl.textContent = `[${graderLabel} · ${res.score}%] ${res.feedback || ""}`;
        fbEl.classList.remove("hidden");
      }
    } catch (err) {
      playSfx?.("error");
      const msg = String(err?.message || "Concept speech verification failed.");
      setVoiceStatus(`⚠️ ${msg}`, "error");
      if (fbEl) {
        fbEl.textContent = `⚠️ ${msg}`;
        fbEl.classList.remove("hidden");
      }
    } finally {
      submitting = false;
      syncVoiceUi();
    }
  }

  function ensureMountedDomListeners() {
    if (mounted || !documentRef) return;
    mounted = true;

    const transEl = documentRef.getElementById("concept-speak-transcript");
    if (transEl) {
      blockManualTextEntry(transEl, () => {
        setVoiceStatus(
          "🔒 Typing & Copy-Paste are disabled! Click 🎤 Read / Speak Aloud Once to Earn Mark.",
          "error"
        );
      });
    }

    const micBtn = documentRef.getElementById("btn-concept-speak-mic");
    if (micBtn) {
      micBtn.addEventListener("click", () => {
        if (listening) stopVoiceCapture();
        else startVoiceCapture();
      });
    }

    const clearBtn = documentRef.getElementById("btn-concept-speak-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        stopVoiceCapture();
        conceptAudioRecorder.clear();
        setSpokenTranscript("");
        setVoiceStatus("Transcript cleared. Click 🎤 to read or explain this concept aloud.", "idle");
      });
    }

    const submitBtn = documentRef.getElementById("btn-concept-speak-submit");
    if (submitBtn) {
      submitBtn.addEventListener("click", () => {
        void submitConceptSpeech();
      });
    }

    const langWrap = documentRef.getElementById("concept-speak-lang-bar");
    if (langWrap) {
      langWrap.innerHTML = ORAL_LANGUAGES.map(
        (l) =>
          `<button type="button" class="btn btn-sm oral-lang-pill${l.id === selectedLang ? " active" : ""}" data-concept-lang="${l.id}" aria-pressed="${l.id === selectedLang}">${l.label}</button>`
      ).join("");
      langWrap.querySelectorAll("[data-concept-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (listening || submitting) return;
          // Strictly decoupled: Voice Input Language ONLY updates speech recognition & submission lang,
          // NEVER Display Language (`gcp_rpg_ui_lang`).
          selectedLang = normalizeVoiceLanguage(btn.dataset.conceptLang || "zh-HK");
          try {
            const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
            storage?.setItem?.(ORAL_LANG_STORAGE_KEY, selectedLang);
          } catch {
            // ignore storage errors
          }
          stopVoiceCapture();
          setSpokenTranscript("");
          setVoiceStatus(t("concept.voice_status_idle", displayLang), "idle");
          syncVoiceUi();
        });
      });
    }

    if (typeof windowRef?.addEventListener === "function") {
      windowRef.addEventListener(UI_LANG_EVENT, (ev) => {
        const nextDisplayLang = ev?.detail?.lang;
        if (!nextDisplayLang || nextDisplayLang === displayLang) return;
        displayLang = nextDisplayLang;
        renderActiveConceptText();
        syncVoiceUi();
      });
    }
  }

  function openConceptModal(concept, pickup = null) {
    if (!concept || !concept.id) return;
    ensureMountedDomListeners();
    stopVoiceCapture();
    conceptAudioRecorder.clear();
    setSpokenTranscript("");
    activeConcept = concept;
    activePickup = pickup || null;
    try {
      const storage = windowRef?.localStorage || (typeof localStorage !== "undefined" ? localStorage : null);
      displayLang = getUiLanguage(storage);
    } catch {
      // keep current displayLang
    }

    const alreadySpoken = Boolean(state.spokenConcepts?.[concept.id]);
    const iconEl = documentRef?.getElementById?.("concept-speak-icon");
    const domEl = documentRef?.getElementById?.("concept-speak-domain");
    const titleEl = documentRef?.getElementById?.("concept-speak-title");
    const rewardBadge = documentRef?.getElementById?.("concept-speak-reward-badge");
    const statusPill = documentRef?.getElementById?.("concept-speak-status-pill");
    const fbEl = documentRef?.getElementById?.("concept-speak-feedback");

    if (iconEl) iconEl.src = `./assets/gcp-icons/${concept.svc || "gcp-cloud"}.svg`;
    if (domEl) domEl.textContent = `${concept.domain || "GCP Concept"} · 📘 Speak-Once Flashcard`;
    if (titleEl) titleEl.textContent = concept.conceptTitle || concept.title || concept.id;
    renderActiveConceptText();
    if (rewardBadge) {
      rewardBadge.textContent = alreadySpoken
        ? t("concept.reward_badge_done", displayLang)
        : t("concept.reward_badge", displayLang);
    }
    if (statusPill) {
      statusPill.textContent = t("concept.status_pill", displayLang);
      statusPill.classList.toggle("hidden", !alreadySpoken);
    }
    if (fbEl) {
      fbEl.textContent = alreadySpoken
        ? t("concept.already_spoken_fb", displayLang)
        : "";
      fbEl.classList.toggle("hidden", !alreadySpoken);
    }
    setVoiceStatus(
      alreadySpoken
        ? t("concept.voice_status_done", displayLang)
        : t("concept.voice_status_idle", displayLang),
      alreadySpoken ? "ready" : "idle"
    );
    syncVoiceUi();
    playSfx?.("click");
    openModal?.("modal-concept-speak");
  }

  async function syncProgressFromServer() {
    try {
      const data = await apiFetch("/api/concepts/progress");
      const spokenMap = data?.spoken_concepts || {};
      const nextSpoken = {};
      for (const [cid, rec] of Object.entries(spokenMap)) {
        if (rec?.passed) {
          nextSpoken[cid] = true;
          if (!state.collectedItems) state.collectedItems = {};
          state.collectedItems[cid] = true;
        }
      }
      state.spokenConcepts = nextSpoken;
      try {
        localStorage.setItem("gcp_rpg_spoken_concepts", JSON.stringify(state.spokenConcepts));
        localStorage.setItem("gcp_rpg_collected_items", JSON.stringify(state.collectedItems || {}));
      } catch {
        // ignore
      }
      updateHud?.();
    } catch {
      // ignore offline or unauthenticated state
    }
  }

  return {
    openConceptModal,
    stopVoiceCapture,
    syncProgressFromServer,
  };
}
