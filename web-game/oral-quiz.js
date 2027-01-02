// ===========================================================================
// Voice-Only GCP Architecture Oral Defense Controller (`web-game/oral-quiz.js`)
//   - Question bank & rubrics live 100% server-side (`GET /api/oral-quiz`).
//   - Strictly VOICE-ONLY (`SpeechRecognition` / `webkitSpeechRecognition`):
//     typing, pasting, and dropping text into the transcript box are disabled
//     so students must speak the architecture explanation aloud!
//   - Hybrid Grading: On-Device Gemma 4 E2B WebGPU first ($0 server cost),
//     falling back to the scale-to-zero Server-Side Gemini Cloud Function
//     endpoint (`POST /api/oral-quiz/submit`) with strong rate limiting.
// ===========================================================================

export const ORAL_LANGUAGES = Object.freeze([
  Object.freeze({ id: "zh-HK", label: "🎤 粵語 (Cantonese)", speechLang: "zh-HK" }),
  Object.freeze({ id: "en-US", label: "🎤 English", speechLang: "en-US" }),
  Object.freeze({ id: "zh-TW", label: "🎤 普通話 (Mandarin)", speechLang: "zh-TW" }),
]);

export function getSpeechRecognitionCtor(win = globalThis) {
  return win?.SpeechRecognition || win?.webkitSpeechRecognition || null;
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
      return localStorage.getItem("gcp_rpg_oral_lang") || "zh-HK";
    } catch {
      return "zh-HK";
    }
  })();
  let recognition = null;
  let listening = false;
  let submitting = false;
  let speechSegments = [];
  let mounted = false;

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
    const aiSt = localAi?.getStatus?.();
    if (aiSt?.status === "ready") {
      return "✨ Hybrid Mode: Gemma 4 E2B On-Device Ready ($0 Cloud Cost)";
    }
    return "☁️ Hybrid Mode: Server Gemini Cloud Function Fallback (Rate-Limited)";
  }

  function renderActiveQuestionText() {
    const qEl = documentRef?.getElementById?.("gcp-quiz-question");
    if (!qEl || !activeQuizMeta) return;
    const localized =
      (activeQuizMeta.prompts && activeQuizMeta.prompts[selectedLang]) ||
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
        ? "🔴 Stop Speaking (Listening...)"
        : "🎤 Click to Speak Explanation Aloud";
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

  function renderConceptsChecklist(conceptPrompts = [], verdicts = null) {
    const listEl = documentRef?.getElementById?.("gcp-quiz-concepts");
    if (!listEl) return;
    const verdictById = new Map(
      (Array.isArray(verdicts) ? verdicts : []).map((v) => [String(v.id), v])
    );
    listEl.innerHTML = (Array.isArray(conceptPrompts) ? conceptPrompts : [])
      .map((c) => {
        const v = verdictById.get(String(c.id));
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
            <span>${icon} ${escapeHtml(c.prompt || c.label)}</span>
            <span class="badge badge-cp">${Number(c.weight || 50)} pts</span>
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
      expEl.textContent =
        localAi?.getStatus?.()?.status === "ready"
          ? "✨ Grading spoken explanation on-device with Gemma 4 E2B WebGPU..."
          : "☁️ Grading spoken explanation via Server Gemini Cloud Function...";
    }

    try {
      let gemmaAssessment = null;
      if (localAi?.getStatus?.()?.status === "ready" && typeof localAi.gradeOralExplanation === "function") {
        gemmaAssessment = await localAi.gradeOralExplanation({
          title: activeQuizMeta.title,
          domain: activeQuizMeta.domain,
          question: activeQuizMeta.question,
          hint: activeQuizMeta.hint,
          conceptPrompts: activeQuizMeta.concept_prompts || [],
          transcript: spokenTranscript,
          language: selectedLang,
        });
      }

      const res = await apiFetch("/api/oral-quiz/submit", {
        method: "POST",
        body: JSON.stringify({
          quiz_id: activeQuizMeta.id,
          slot_id: activeQuizMeta.slot_id || activeQuizMeta.id,
          transcript: spokenTranscript,
          language: selectedLang,
          input_mode: "voice",
          grader_mode: gemmaAssessment ? "gemma4-local" : "gemini-cloud-function",
          gemma_assessment: gemmaAssessment,
        }),
      });

      renderConceptsChecklist(activeQuizMeta.concept_prompts || [], res.concepts || []);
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
          res.grader_mode === "gemma4-local" ? "✨ Gemma 4 On-Device" : "☁️ Server Gemini Grader";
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
          selectedLang = btn.dataset.oralLang || "zh-HK";
          try {
            localStorage.setItem("gcp_rpg_oral_lang", selectedLang);
          } catch {
            // ignore
          }
          stopVoiceCapture();
          setSpokenTranscript("");
          renderActiveQuestionText();
          setVoiceStatus(`Switched voice language to ${selectedLang}. Click 🎤 to speak!`, "idle");
          syncVoiceUi();
        });
      });
    }
  }

  async function openQuizForProp(sc, prop) {
    if (!sc || !prop) return;
    ensureMountedDomListeners();
    stopVoiceCapture();
    setSpokenTranscript("");
    activeQuizMeta = null;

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
    setVoiceStatus(
      "🔒 Voice-Only Mode (No typing or copy-paste). Choose 粵語 / English / 普通話 and click 🎤 to speak!",
      "idle"
    );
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
      renderConceptsChecklist(quiz.concept_prompts || []);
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
