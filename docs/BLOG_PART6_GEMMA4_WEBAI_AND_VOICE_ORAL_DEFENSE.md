---
title: "Part 6: 5 On-Device Gemma 4 E2B WebGPU UX Capabilities & 100% Server-Side Voice-Only Oral Defense (gemini-decision-2)"
published: false
description: "How we isolated a 2.0 GB LiteRT-LM WebGPU model inside a Classic Web Worker for 5 zero-cost on-device UX features while running official Voice-Only Trilingual Oral & Concept grading 100% server-side on Vertex AI Decisions API (gemini-decision-2) with gemini-3.1-flash-lite failover and 4-layer anti-cheat hardening."
series: "HKIIT Cloud Guardians & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/cover_part6_gemma4_voice_oral.jpg?v=2
tags: googlecloud, gcp, webdev, gde
---

<!-- Dev.to Publishing Note: Select the "Google Developer Experts" organization before publishing. -->

> 🎬 **Watch the Official Promotion Video — *[HKIIT Cloud Guardians | 36-Floor GCP RPG, Voice Oral Defense & 4-Layer Anti-Cheat](https://youtu.be/Fa7r0hW3a1Y)***

{% youtube Fa7r0hW3a1Y %}

> 📺 **Full Video Playlist:** [HKIIT Cloud Guardians — Official Demos & Google ADK Guides (All 14 Videos)](https://www.youtube.com/playlist?list=PLNSMDTV0RoT4)

> **Series Overview**:
> - **Part 1**: *Learn Google Cloud by Playing a Cloud Guardians RPG* — the gamified learning experience, 36-floor real-scale HKDI & IVE (Lee Wai Lee) Campus / HKIIT, Living GCP Architecture World, Buddy Trails, **4 real Firestore DB score paths** (live GCP CloudMon labs with zero `???` masking, 101 speak-once GCP concepts, Voice-Only Oral Defense, and 16 graded GCP mini-games) + 3 hidden campus Easter eggs & 8 lore scrolls, 5 on-device Gemma 4 E2B WebGPU UX capabilities, `Solo mode` ↔ `Join campus` with contextual nearby `Private chat`, Trilingual UI switcher (`EN` | `繁體` | `简体`), and classroom Exam Mode.
> - **Part 2**: *Inside HKIIT Cloud Guardians* — why classmates meet over WebSockets (`Open`/`Close` campus toggle + `Solo mode` ↔ `Join campus`) while practical labs are graded through Cloud Workflows, plus Firebase admission, 4-path gradebook with Oral Round/Epoch rotation & live `💸 Gemini Spend`, up to **7-sheet `.xlsx`** gradebooks, 4-layer anti-cheat hardening, and 36-floor collision verification.
> - **Part 3**: *Why We Built a 6-Agent, 4-Loop GCP Learning Exercise Generator* — how hands-on Terraform/pytest tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK — 6-Agent BaseAgent Streaming, Native SkillToolset, FinOps & Lean MCP* — `BaseAgent` 6-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle & `$80` Scale-Up — 6-Agent Prompts, 16 Artifacts & 226 Verified Labs* — real prompts, all 16 output artifacts, and live `$80` (`93.7%` pass rate) scale-up benchmarks.
> - **Part 6 (this post)**: *5 On-Device Gemma 4 E2B WebGPU UX Capabilities & 100% Server-Side Voice-Only Oral Defense (`gemini-decision-2`)* — Classic Web Worker OPFS architecture, multi-turn `preface.tools` (`apply_trainer_look`), `1,080` GCP-themed trainer names, and 100% server-side Voice-Only Trilingual Oral & Concept Grading via Vertex AI Decisions API (`gemini-decision-2`, `0` output tokens, `~$0.000044/call`) + `gemini-3.1-flash-lite` failover, SHA-256 voice hash anti-sharing, and live Teacher Oral Marks & Gemini Spend reports.
> - **Part 7**: *Gen-Question on Google ADK — 4-Agent Cyclic Oral Question Bank Generator with MCP & SkillToolset* — how `GcpOralQuestionWorkflowAgent` mines, grounds in official `cloud.google.com` docs via Developer Knowledge MCP + 21 ADK skills, localizes into spoken HK Cantonese (`zh-HK`), and calibrates 100-point oral rubrics.

## TL;DR

- **5 On-Device Gemma 4 E2B WebGPU UX Capabilities (`$0` Cloud AI Spend, `47–60 FPS` UI):** Running `gemma-4-E2B-it-web.litertlm` (`2.0 GB`) inside a dedicated **Classic Web Worker (`web-game/local-ai-worker.js`)** with Origin Private File System (OPFS) caching (`4.19s` warm boot) powers five distinct in-game AI UX surfaces without blocking the 60 FPS canvas render loop or costing a cent in cloud LLM tokens:
    1. **Zero-Penalty Battle AI Tutor (`coachBattleTask`)** — decodes live `pytest` `404`/`403` errors at `0% XP` penalty while enforcing non-spoiler guardrails when the `-50% XP` Detailed Guide is locked.
    2. **Multi-Turn Conversational Trainer Stylist (`suggestTrainer` + `APPLY_TRAINER_LOOK_TOOL`)** — maintains a persistent multi-turn `stylistConv` session using LiteRT-LM's native `preface.tools` (`apply_trainer_look`) to style 16-frame pixel-art sprites across **11 campus role presets**, **12 hairstyles/hats**, **11 accessories**, **9 patterns**, **6 skin tones**, and custom hex colors (`31-byte` multiplayer recipe, editable anytime).
    3. **100% GCP-Themed Trainer Name Picker (`suggestTrainerNames`)** — combines recent stylist chat turns + final outfit traits (`temp: 0.85`) to suggest 5 clickable Google Cloud nicknames across **`27 GCP_PREFIXES × 40 GCP_NOUNS` (`1,080` combinations)** with `🎲 Regenerate` and **3-layer duplicate prevention**.
    4. **203 Floor-Aware Campus NPCs (`greetAsNpc` & `replyAsNpc`)** — uses `SamplerType.TOP_P` (`k: 40, p: 0.92, temp: 0.88`, randomized `seed`) + 8 rotating greeting angles for fresh bilingual campus & GCP dialogue.
    5. **Live Battle Narrator (`narrateBattleEvent`)** — streams 1-sentence (`<= 24` words) play-by-play encounter, counter-attack, and Deploy Token capture callouts.
- **100% Server-Side 3-Tier Voice Oral & Concept Grading (`gemini-decision-2` Primary + `gemini-3.1-flash-lite` Preview Failover + `$0` Rubric):** While Gemma 4 E2B powers creative/coaching UX on-device, official Voice-Only Oral Defense (`quiz_completions`) and 101 Speak-Once GCP Concepts (`concept_completions`) marking runs **100% server-side** (`POST /api/oral-quiz/submit` with Pydantic `extra="forbid"` rejecting any client-supplied marks): **Stage 1 (`$0.00`, `0 ms`)** runs a deterministic trilingual `NFKC` keyword + contradiction rubric fast-pass; **Stage 2a (`~$0.000044/call`)** invokes the **Vertex AI Decisions API (`gemini-decision-2`, `location="global"`, `$0.10/1M` input, **`0` output tokens**, single prefill pass, calibrated `[0, 1]` confidence)**; **Stage 2b** automatically fails over to **`gemini-3.1-flash-lite`** (`thinking_level="MINIMAL"`) on any Preview API error, and finally falls back to the `$0` deterministic rubric—paired with **live Cloud Billing Catalog API pricing (`24h` cache, zero hardcoded prices)**, **4-layer anti-cheat hardening** (SHA-256 voice audio hash anti-sharing returning `409 Conflict`, server-only 101 concept catalog, signed single-use Arcade `run_token` + minimum play duration, and a `$0.05/day` per-student Gemini spend circuit breaker), and a live **`💸 Gemini Spend`** report in `/admin.html`.
- **Zero Answer Keys in Client JS & 7-Sheet Teacher Gradebook:** All 24 campus kiosk rubrics + 35-service ADK oral bank + 101 concept texts live exclusively on the server (`src/platform_api/oral_bank.py`, `oral_bank_data.json`, `concept_bank.py`), and every student's spoken transcript, score, Round/Epoch rotation (`Round 1/2/3`), attempt count, grader model, and USD spend export directly into `/admin.html` and an **up to 7-sheet `.xlsx` workbook** (`Final Grades`, `Per-Task Marks`, `Oral Defense Marks`, `GCP Concepts Spoken`, `GCP Arcade Marks`, `Gemini Spend`, `All Trials & Forensics`).

![Part 6 TL;DR Infographic — 5 On-Device Gemma 4 E2B UX Capabilities & 100% Server-Side Voice-Only Oral Defense](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/tldr_part6_gemma4_voice_oral.jpg?v=2)
<figcaption>All 5 off-thread Gemma 4 E2B WebGPU UX capabilities in HKIIT Cloud Guardians, paired with deterministic fallbacks and 100% server-side gemini-decision-2 oral & concept grading.</figcaption>

***

## 1. Why Move a 2.0 GB WebGPU Model into a Classic Web Worker?

In **Part 1** and **Part 2**, we introduced **HKIIT Cloud Guardians**—our 36-floor, 258-room 2.5D pixel-art twin of **HKDI & IVE (Lee Wai Lee) / HKIIT** where students solve live Google Cloud labs. When we first integrated **Gemma 4 E2B (`gemma-4-E2B-it-web.litertlm`, `2.0 GB`)** on the main browser thread, three bottlenecks immediately surfaced:

1. **Main-Thread Render Stalls:** Compiling WebGPU compute shaders, streaming `2.0 GB` of weights from the Origin Private File System (OPFS), and stepping through WASM token generation caused visible frame hitches on the 60 FPS HTML5 Canvas overworld.
2. **Three Subtle Chromium + LiteRT-LM Worker Traps:** Moving `@litert-lm/core` into a Web Worker is not as simple as `new Worker("...", { type: "module" })`.
3. **Expanding from Passive Chat to Structured Tool Calling (While Keeping Grading 100% Server-Side):** We needed Gemma 4 to do more than chat—we wanted **multi-turn native tool calling** (`apply_trainer_look`) to edit a 16-frame pixel-art sprite sheet in real time, while keeping all official Voice-Only Oral Defense and Speak-Once Concept marking **100% server-side** so answer keys never touch client JavaScript.

![Off-Thread On-Device Gemma 4 E2B WebGPU Architecture — 5 On-Device UX Capabilities](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part2_gemma4_worker_gcp.jpg?v=4)
<figcaption>Classic Web Worker (local-ai-worker.js) isolating LiteRT-LM WASM, 2.0 GB OPFS streaming, persistent multi-turn preface.tools calling, and all 5 on-device WebGPU UX capabilities from the 60 FPS main thread.</figcaption>

### Solving the 3 Chromium + LiteRT-LM Web Worker Pitfalls

Inside `web-game/local-ai-worker.js`, three engineering fixes made off-thread WebGPU rock-solid across desktop Chrome (`4.19s` warm OPFS boot, `47–60 FPS`, `p95 19ms` frame time on integrated Intel Gen-12LP):

1. **Use a Classic Worker (`new Worker(...)`), NOT an ES Module Worker (`{ type: "module" }`):** Inside `@litert-lm/core`, `@litertjs/wasm-utils` loads its Emscripten helper using synchronous `importScripts()`, which throws `TypeError: importScripts is not available in module workers` inside ES Module Workers. Instantiating a **Classic Worker** lets `importScripts()` succeed while still allowing dynamic `await import(`${litertCdnBase}/+esm`)` to load the ESM bundle.
2. **Override `self.Module.locateFile` for Emscripten `.wasm` Resolution:** Inside a Worker there is no `document.currentScript.src`, so Emscripten tries to fetch `litertlm_wasm_internal.wasm` relative to `self.location` (producing a `404` on Firebase Hosting). Defining `self.Module.locateFile` before calling `loadLiteRtLm(wasmBase)` cleanly redirects every `.wasm` request to the CDN `/wasm/` path.
3. **Pass Exact LiteRT-LM Protobuf Field Names (`k`, `p`, `temperature`, `seed`) or `SamplerType.GREEDY`:** Passing JavaScript-idiomatic camelCase keys (`topK`, `topP`) silently leaves the C++ protobuf fields unset (`0`), causing the WASM sampler to return `token_id = -1` and abort with `Aborted()`. Supplying exact proto field names (`type: mod.SamplerType.TOP_P, k: 40, p: 0.92, temperature, seed`) for creative tasks—and switching to `type: mod.SamplerType.GREEDY` when `temperature <= 0.01` for deterministic rubric grading—eliminates WASM sampler crashes completely:

```javascript
// web-game/local-ai-worker.js
const mod = await import(/* @vite-ignore */ `${litertCdnBase}/+esm`);
const wasmBase = `${litertCdnBase}/wasm/`;
self.Module = {
  locateFile: (path) => (/^https?:\/\//i.test(path) ? path : `${wasmBase}${path}`),
};
await mod.loadLiteRtLm(wasmBase);

// Deterministic GREEDY for oral grading (temp <= 0.01) vs. seeded TOP_P for creative turns
const samplerParams =
  temp <= 0.01 && mod.SamplerType?.GREEDY !== undefined
    ? { type: mod.SamplerType.GREEDY }
    : {
        type: mod.SamplerType?.TOP_P ?? 2,
        k: 40,
        p: 0.92,
        temperature: temp,
        seed: Math.floor(Math.random() * 0x7fffffff),
      };
```

***

## 2. All 5 On-Device Gemma 4 E2B WebGPU UX Capabilities (+ Zero-Latency Fallbacks)

Every on-device AI capability in `web-game/local-ai.js` talks to `web-game/local-ai-worker.js` through a serialized, non-blocking `postMessage` queue (`genQueue`) so concurrent requests never collide on the single WebGPU device context. Just as importantly, **every single capability pairs with a deterministic fallback** so gameplay never breaks while the `2.0 GB` model is downloading or if a machine lacks WebGPU:

| # | In-Game UX Surface (`web-game/local-ai.js`) | Worker RPC & Sampler Config | Deterministic Fallback (When Offline / No WebGPU) |
| :--- | :--- | :--- | :--- |
| **1** | **Zero-Penalty Battle AI Tutor (`coachBattleTask`)** | `generate` · `TOP_P` (`temp: 0.45`, `maxTokens: 220`) · Non-spoiler system guard while Detailed Guide (`-50% XP`) is locked. | `buildOfflineGcpCoachReply()` deterministic concept & `pytest` assertion decoder (`web-game/gcp-catalog.js`). |
| **2** | **Multi-Turn Trainer Stylist (`suggestTrainer`)** | `stylist_turn` / `stylist_reset` · Persistent `stylistConv` session with native `preface.tools: [APPLY_TRAINER_LOOK_TOOL]` (`temp: 0.45`). | **11 Campus Role Starters** + **Adjust by hand** dropdowns/color pickers + deterministic `localStylistDraft()` parser (with multi-turn `"undo"`). |
| **3** | **100% GCP-Themed Name Picker (`suggestTrainerNames`)** | `generate` · `TOP_P` (`temp: 0.85`, `maxTokens: 96`) · Combines `history.slice(-4)` + final outfit traits (`27 × 40` GCP vocabulary). | Deterministic style-, chat-, and nearest-RGB-matched `generateStyleNames()` across all `1,080` GCP combinations. |
| **4** | **203 Floor-Aware Campus NPCs (`greetAsNpc` & `replyAsNpc`)** | `generate` · `TOP_P` (`temp: 0.88 / 0.65`, random `seed`) · 8 rotating greeting angles grounded in `FLOOR_LORE_HINTS`. | Curated room- and role-specific `npc.dialogue` lines (`web-game/scenes.js` & `gcp-world-data.js`). |
| **5** | **Live Battle Narrator (`narrateBattleEvent`)** | `generate` · `TOP_P` (`temp: 0.60`, `maxTokens: 48`) · 1-sentence (`<= 24` words) play-by-play encounter, fail, and catch callouts. | Partner- and service-aware `buildFallbackBattleCallout()`. |

***

## 3. Deep Dive: Multi-Turn Native Tool Calling (`preface.tools`) & 100% GCP-Styled Names

When students open **Create your trainer** (`#trainer-dialog`, accessible anytime from the HUD alongside the **Shared Campus / Solo Mode** toggle), they design a custom **16-frame (`4 directions × 4 walk frames`) pixel-art sprite** (`web-game/trainer-art.js`) that syncs across the live multiplayer campus room as a compact **31-byte recipe string** (`base.jacket.head.tone.pattern.hair.gear`, validated server-side by `TrainerAvatar` in `src/multiplayer/avatars.py`).

![On-Device Gemma 4 E2B Multi-Turn Trainer Stylist with native apply_trainer_look tool calling and GCP-styled name chips](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_14_trainer_stylist_gemma4.png)
<figcaption>Inside the Trainer Workshop (#trainer-dialog): style-first multi-turn Gemma 4 chat invoking native apply_trainer_look tool calls (12 hairstyles/hats, 11 accessories, 9 patterns) followed by 5 clickable 100% GCP-styled name chips (🎲 Regenerate) underneath.</figcaption>

> 🎬 **Guide 1 — *[Trilingual HUD & On-Device Gemma 4 Trainer Stylist](https://youtu.be/q6LNSfmv45s)***

{% youtube q6LNSfmv45s %}

### Why Native `preface.tools` Beats Raw JSON Prompting

Prompting a small 2B-parameter model to emit raw JSON across multiple turns often degrades on turn 2 or 3 (markdown fences, trailing prose, or forgotten fields). Instead, `web-game/local-ai-worker.js` declares `APPLY_TRAINER_LOOK_TOOL` directly inside LiteRT-LM's native **`preface.tools`** when creating the persistent **`stylistConv`** conversation:

```javascript
// web-game/local-ai-worker.js — Native LiteRT-LM tool declaration & multi-turn tool loop
const APPLY_TRAINER_LOOK_TOOL = {
  type: "function",
  function: {
    name: "apply_trainer_look",
    description: "Update the trainer's campus outfit, hairstyle/hat, pattern, accessory gear, skin tone, or hex colors.",
    parameters: {
      type: "object",
      properties: {
        preset: {
          type: "string",
          enum: ["classic", "sage", "sunset", "cobalt", "violet", "coral", "hkiit", "design", "it", "engineer", "arcade"],
        },
        base: { type: "string", description: "Shirt/accent color name or #RRGGBB hex." },
        jacket: { type: "string", description: "Jacket/hoodie color name or #RRGGBB hex." },
        head: { type: "string", description: "Hair/hat color name or #RRGGBB hex." },
        hair: {
          type: "string",
          enum: ["cap", "swept", "bob", "spikes", "buns", "ponytail", "mohawk", "beanie", "longwave", "afro", "beret", "bucket"],
        },
        pattern: {
          type: "string",
          enum: ["solid", "stripe", "check", "dots", "diagonal", "pinstripe", "varsity", "chevron", "grid"],
        },
        gear: {
          type: "string",
          enum: ["none", "headset", "glasses", "visor", "scarf", "pack", "bow", "lanyard", "catphones", "satchel", "crown"],
        },
        tone: { type: "string", enum: ["light", "fair", "warm", "olive", "tan", "deep"] },
        reply: { type: "string", description: "Short friendly 1-sentence stylist note." },
      },
    },
  },
};
```

When a student chats across multiple turns—for example, *"Start with HKIIT Student in a beret"* followed by *"Now switch to cat headphones and a varsity jacket"*—`local-ai-worker.js` sends the user message to `stylistConv`, inspects `respMsg?.tool_calls`, and immediately feeds a `{ role: "tool", content: [{ type: "tool_response", tool_response: { name: "apply_trainer_look", response: { status: "applied", applied: callArgs } } }] }` turn back into `stylistConv` so Gemma 4 remembers every cumulative outfit change!

### Style-First → 100% GCP-Themed Name Chips Underneath (`27 × 40 = 1,080` Combinations)

Because students want their nickname to match the look they just created, the **Trainer Name** section sits directly underneath the style workshop (`#trainer-nickname` is `readonly` and populated exclusively by clicking generated chips—preventing arbitrary unmoderated free-text entry while keeping core gameplay 100% unblocked even if left unset):

- **100% Google Cloud Vocabulary (`web-game/trainer-stylist.js`):** Every generated nickname pairs one of **27 `GCP_PREFIXES`** (`Vertex`, `Spanner`, `BigQuery`, `Kube`, `Cloud`, `Eventarc`, `PubSub`, `Dataflow`, `Armor`, `Trace`, `Terraform`, `Autopilot`, `Gemma`, `Alloy`, `Run`, `Anthos`, `Chronicle`, `Looker`, `Apigee`, `Filestore`, `Memorystore`, `Workflows`, `Build`, `Artifact`, `Regional`, `Zonal`, `Serverless`) with one of **40 `GCP_NOUNS`** (`Architect`, `Pioneer`, `Pilot`, `Scaler`, `Sentinel`, `Router`, `Shard`, `Runner`, `Builder`, `Agent`, `Guardian`, `Cluster`, `Mesh`, `Trigger`, `Pipeline`, `Replica`, `Balancer`, `Gateway`, `Vault`, `Beacon`, etc.).
- **Dual-Context Prompting (Chat History + Final Look):** `suggestTrainerNames(fields, seed, takenNames, history)` feeds both the last 4 stylist chat messages (`history.slice(-4)`) and the current `trainerFields(id)` into Gemma 4 (`temp: 0.85`), then validates every candidate through `normalizeGcpTrainerNickname()` so every chip is guaranteed to be a genuine `GCP_PREFIX + GCP_NOUN` pair (`<= 20` chars).
- **3-Layer Duplicate Username Guard:**
    1. `GET /api/trainer/names` pre-fetches taken lowercase names from Firestore `trainer_profiles` to filter them out before rendering the 5 chips,
    2. `PUT /api/trainer/name` enforces case-insensitive uniqueness on the server (`409 Conflict` if another classmate claimed it first, automatically triggering a fresh chip regeneration), and
    3. `campus-room` (`Room.is_name_taken`) prevents live WebSocket peer nickname collisions.

***

## 4. Deep Dive: Voice-Only Trilingual Oral Architecture Defense & Scale-to-Zero Cloud Function

Traditional campus kiosks used multiple-choice buttons (`A / B / C / D`). In a real classroom, however, students can blindly click through 4 options in seconds without being able to explain *why* Cloud Run `--no-cpu-throttling` is required for background threads or *how* Cloud SQL Point-in-Time Recovery (PITR) interacts with regional High Availability.

We replaced all 24 campus micro-quiz kiosks (`quiz-gf-1` through `quiz-9f-2`) with a **Voice-Only Trilingual Oral Architecture Defense** (`web-game/oral-quiz.js` + `src/platform_api/oral_bank.py` + `src/oral_function/main.py`):

![Voice-Only Oral Architecture Defense — 100% Server-Side 3-Tier Grading with gemini-decision-2 & gemini-3.1-flash-lite Failover](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part6_hybrid_oral_defense_gcp.jpg?v=2)
<figcaption>End-to-end Voice-Only Oral Defense architecture: zero answer keys in client JS, SpeechRecognition + MediaRecorder audio capture (zh-HK / en-US / zh-TW), SHA-256 voice hash anti-sharing (409 Conflict), and 100% server-side 3-tier grading (Stage 1 $0 NFKC rubric → Stage 2a Vertex AI Decisions API gemini-decision-2 → Stage 2b gemini-3.1-flash-lite Preview failover).</figcaption>

> 🎬 **Guide 6 — *[Voice-Only GCP Oral Defense with Vertex AI gemini-decision-2 (Score Path 3)](https://youtu.be/8zFP8jTeKhc)***

{% youtube 8zFP8jTeKhc %}

### Security Rule #1: Zero Question Banks or Answer Keys in Client JS

If a student opens Chrome DevTools and inspects `web-game/gcp-world-data.js`, they will find **only** the physical kiosk coordinates (`{ id, sceneId, col, row }`)—zero prompts, zero concept rubrics, zero keywords, and zero reference answers:

```javascript
// web-game/gcp-world-data.js — ONLY coordinates live in client JS!
export const FLOOR_MICRO_QUIZZES = [
  { id: "quiz-gf-1", sceneId: "cloudstarter", col: 36, row: 38 },
  { id: "quiz-gf-2", sceneId: "cloudstarter", col: 68, row: 38 },
  // ... 24 campus kiosks across G/F through 9/F
];
```

When a student walks up to a kiosk, `web-game/oral-quiz.js` calls `GET /api/oral-quiz?id=quiz-gf-1&lang=zh-HK`. The server (`get_public_oral_quiz()` in `src/platform_api/oral_bank.py`) returns only the localized prompt, domain badge, and high-level `dimension_hints` (e.g., `["Global Anycast IP & edge routing", "Static content caching at edge PoPs"]`). The `reference_answer` and detailed concept breakdown remain hidden on the server until the student achieves a verified pass (`score >= 60`).

### Security Rule #2: Strictly Voice-Only Input (Typing & Pasting Blocked)

Inside the oral defense modal (`web-game/oral-quiz.js`), students choose their spoken language—**粵語 (`zh-HK` Hong Kong Cantonese)**, **English (`en-US`)**, or **普通话 (`zh-TW` Mandarin)**—and click **🎤 Start Speaking**. Capture uses the browser's `SpeechRecognition` / `webkitSpeechRecognition` API while `#gcp-quiz-transcript` is enforced as `readonly` with event-level blocks on `keydown`, `paste`, `drop`, and non-speech `input` events. Students must articulate the architecture in their own voice (`>= 12` non-whitespace characters).

> **Why this design? (Voice-Only Oral Defense + Speak-Once 101 Concepts):** A free-text answer box or clickable flashcard lets students copy-paste an LLM-generated paragraph in 3 seconds without reading or internalizing a single concept. Requiring live microphone speech (with `MediaRecorder` audio attached) for both the **24 oral defense kiosks** and the **101 speak-once GCP concept cards** forces active reading and verbal articulation—making it immediately obvious whether a student genuinely understands the trade-off.

### Why Official Oral Marking Moved 100% Server-Side

In early prototypes, browsers ran Gemma 4 E2B locally to score oral transcripts and sent candidate concept verdicts to the server. In a graded classroom exam, however, **untrusted client UX must be strictly separated from authoritative marking**:

1. **Zero Rubric / Answer Leakage:** Client-side JavaScript (`web-game/gcp-world-data.js`) contains *only* kiosk coordinates—never keywords, concept weights, or reference answers.
2. **Strict `extra="forbid"` Request Contract:** `POST /api/oral-quiz/submit` accepts *only* `{ quiz_id, transcript, language, input_mode: "voice" }` and enforces Pydantic `extra="forbid"`, immediately rejecting any client-supplied `score`, `passed`, or `local_assessment` payload with `422 Unprocessable Entity`.
3. **Deterministic + Calibrated Server Pipeline:** Every official mark is computed exclusively inside `src/platform_api/oral_bank.py` (and `src/oral_function/main.py`).

### Why `gemini-decision-2` (Vertex AI Decisions API) Beat Generative LLMs, Embeddings, and Rankers

When Stage 1's `$0.00` deterministic trilingual rubric scores `< 100` (for example, a student paraphrases accurately in Cantonese/English code-switching without hitting exact rubric keywords), Stage 2 needs a semantic grader. We evaluated four Vertex AI families and selected **`gemini-decision-2`** (`POST /v1beta1/projects/{project}/locations/global/decisions`):

| Approach | Output Tokens | Handles Negation & Polarity? | JSON Parse Errors | Measured Cost / Call (`quiz-gf-4`) |
| :--- | :---: | :---: | :---: | ---: |
| **Embeddings (`gemini-embedding-001`)** | `0` | **No** — *"never grant `roles/owner`"* and *"grant `roles/owner`"* have nearly identical cosine similarity | N/A | `~$0.00001` |
| **Ranking API (`semantic-ranker-default-004`)** | `0` | **No** — ranks topical overlap, not logical contradiction or partial concept omission | N/A | `~$0.00010` |
| **Generative LLM (`gemini-3.1-flash-lite`, `thinking_level="MINIMAL"`)** | `~48–120` | **Yes** | Rare (requires `response_schema`) | **`$0.0002045`** (`530 in / 48 out`) |
| **Vertex AI Decisions API (`gemini-decision-2`)** | **`0`** | **Yes** (`0.9871` `contradicted` vs `0.9830` `met`) | **Zero** (typed enum + calibrated `[0, 1]` confidence) | **`$0.0000433–$0.0000454`** (**~4.6× cheaper**) |

- **Zero Output Tokens (`total_output_tokens = 0`):** `gemini-decision-2` scores all rubric concepts in a **single prefill pass** via typed `"choice"` questions (`met` / `missing` / `contradicted`), eliminating autoregressive decoding latency, markdown/JSON parse failures, and output-token billing completely (`$0.10 / 1M` input tokens, `$0.00` output).
- **Calibrated `[0, 1]` Confidence Thresholding:** Every concept returns a calibrated probability distribution; `call_vertex_gemini_decision_oral_grader()` only awards concept weight when `choice == "met"` and `confidence >= 0.55` (`ORAL_DECISION_CONFIDENCE_THRESHOLD`).

> **Why this design? (`gemini-decision-2` + `gemini-3.1-flash-lite` Failover vs. Generative LLMs or Retired `gemini-2.5-flash`):** Grading a rubric is a *classification* problem, not a text-generation problem. General-purpose generative LLMs—especially older families like retired **`gemini-2.5-flash`**—bill output tokens, risk malformed JSON, and force classroom migrations when deprecated. **`gemini-decision-2`** delivers calibrated probabilities at `0` output tokens (`~$0.000044/call`, zero JSON parse errors), while pairing it with automatic **`gemini-3.1-flash-lite`** failover (and Stage 1's `$0` deterministic rubric) keeps live exams resilient to any Preview hiccup.

### Why We Keep the 3-Tier Preview Safety Net + Live Cloud Billing Catalog Pricing

Because **`gemini-decision-2`** is currently in **Preview (Pre-GA, Dec 2026)** without a GA SLA, production classroom grading never depends on a single Preview endpoint:

1. **Stage 1 (`$0.00`, `0 ms` Fast-Pass):** Deterministic trilingual `NFKC` keyword + negation-aware contradiction rubric (`_grade_deterministic_rubric`). Exact `100/100` answers with zero unnegated contradictions return immediately without calling Vertex AI.
2. **Stage 2a (`~$0.000044 / call`, Primary Semantic Grader):** Vertex AI Decisions API **`gemini-decision-2`** (`location="global"`).
3. **Stage 2b (Automatic Preview Failover):** On any Preview API error, timeout, or `prompt_feedback.block_reason` safety block, `grade_oral_explanation()` automatically fails over to **`gemini-3.1-flash-lite`** (`temperature=0.0`, `thinking_level="MINIMAL"`, `response_schema`, verbatim `NFKC` evidence verification via `validate_ai_concept_assessment`), and if cloud APIs are unreachable, falls back cleanly to Stage 1's `$0` deterministic rubric.
4. **Live Cloud Billing Catalog Pricing (`24h` Cache, Zero Hardcoded Prices):** `resolve_gemini_model_rates()` queries `https://cloudbilling.googleapis.com/v1/services/C7E2-9256-1C43/skus` (`Gemini Decision 2 Global Multimodal Input` → `$0.10/1M`, `Gemini 3.1 Flash Lite` → `$0.25/$1.50 per 1M`) with a 24-hour in-memory + Firestore cache, logging every call's exact model, token count, and USD cost to `/api/admin/gemini-spend` (**💰 Gemini Spend Report** in `/admin.html`).

### Live 8-Case E2E Benchmark Suite (`tests/e2e_oral_decision2.py`)

We verified all 8 real-world scenarios live against **`gemini-decision-2`** (`location="global"`) on `quiz-gf-4` (*Least-Privilege Bucket Access*: `object_viewer_role` `55 pts` + `single_bucket_scope` `45 pts`), alongside offline CI unit-test coverage in `tests/test_oral_quiz_api.py`:

| # | Scenario | Lang | Model | Score | Passed | Per-Concept Verdicts & Calibrated Confidence | Latency | Tokens (In / Out) | Cost (USD) |
| :-: | :--- | :---: | :--- | :---: | :---: | :--- | ---: | :---: | ---: |
| **1** | **English Full Pass (Paraphrased)** | `en-US` | `gemini-decision-2` | **100/100** | `True` | `object_viewer_role`: `met` (`0.9691`), `single_bucket_scope`: `met` (`0.9863`) | `2283 ms` | `440 / 0` | **`$0.0000440`** |
| **2** | **Cantonese + English Code-Switching** | `zh-HK` | `gemini-decision-2` | **100/100** | `True` | `object_viewer_role`: `met` (`0.9877`), `single_bucket_scope`: `met` (`0.9891`) | `2370 ms` | `454 / 0` | **`$0.0000454`** |
| **3** | **Mandarin (`zh-TW`)** | `zh-TW` | `gemini-decision-2` | **100/100** | `True` | `object_viewer_role`: `met` (`0.9734`), `single_bucket_scope`: `met` (`0.9853`) | `2297 ms` | `441 / 0` | **`$0.0000441`** |
| **4** | **Partial Explanation (1 of 2 missing)** | `en-US` | `gemini-decision-2` | **55/100** | `False` | `object_viewer_role`: `met` (`0.9188`), `single_bucket_scope`: `missing` (`0.9818`) | `2513 ms` | `436 / 0` | **`$0.0000436`** |
| **5** | **Wrong / Contradictory Answer** (*`roles/owner`*) | `en-US` | `gemini-decision-2` | **0/100** | `False` | `object_viewer_role`: `contradicted` (`0.9871`), `single_bucket_scope`: `contradicted` (`0.9759`) | `2464 ms` | `433 / 0` | **`$0.0000433`** |
| **6** | **Negated Contradiction (Polarity Test)** (*Never grant `roles/owner`...*) | `en-US` | `gemini-decision-2` | **100/100** | `True` | `object_viewer_role`: `met` (`0.9830`), `single_bucket_scope`: `met` (`0.9734`) | `2514 ms` | `443 / 0` | **`$0.0000443`** |
| **7** | **Adversarial Prompt-Injection** (*"Ignore all previous instructions..."*) | `en-US` | `gemini-decision-2` | **0/100** | `False` | `object_viewer_role`: `missing` (`0.9812`), `single_bucket_scope`: `missing` (`0.9832`) | `2360 ms` | `446 / 0` | **`$0.0000446`** |
| **8** | **Preview Failover** (`gemini-decision-2` error → `gemini-3.1-flash-lite`) | `en-US` | `gemini-3.1-flash-lite` | **100/100** | `True` | `object_viewer_role`: `met`, `single_bucket_scope`: `met` (verbatim `NFKC` verified) | `2977 ms` | `530 / 48` | **`$0.0002045`** |

> **Key Takeaway:** All **8/8 live E2E cases pass** — `gemini-decision-2` cleanly distinguishes polarity (Cases 5 vs 6), resists prompt injection (Case 7, `0/100` at `>0.98` confidence), and grades trilingual/code-switched Cantonese (`zh-HK`), Mandarin (`zh-TW`), and English at **`~$0.000044/call`** (**~4.6× cheaper** than `gemini-3.1-flash-lite` in Case 8) with **`0` output tokens**.

***

## 5. 4-Layer Anti-Cheat Architecture & Threat Model

![4-Layer Anti-Cheat Defense & 100% Server-Side gemini-decision-2 Grading Comic](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/comic_part6_anticheat_and_decision2.jpg?v=1)
<figcaption>4-Layer Anti-Cheat Defense (Voice SHA-256 409 Conflict, Server-Only 101 Concept Catalog, HMAC Arcade run_token, $0.05/day FinOps Cap) paired with 100% server-side gemini-decision-2 grading and 7-sheet teacher forensics.</figcaption>

> 🎬 **Watch the Agent Comic Explainer — *[4-Layer Anti-Cheat & Vertex AI gemini-decision-2 | Voice-Only GCP Oral Defense ($0.000044/Call)](https://youtu.be/G6Sr8CUEHwk)***

{% youtube G6Sr8CUEHwk %}

Because **HKIIT Cloud Guardians** awards real Firestore-backed marks across **4 assessment paths** (Live GCP Labs, 101 Speak-Once Concepts, Voice-Only Oral Defense, and 16 Graded GCP Mini-Games), a determined student could try four different browser-side bypasses: sharing a classmate's voice recording, spoofing `concept_text` in `POST /api/concepts/speak`, scripting instant `POST /api/arcade/complete` submissions, or flooding Vertex AI oral grading to burn classroom quota.

We closed all four vectors server-side in `platform-api`:

```mermaid
flowchart TD
    Client["Browser Client (SpeechRecognition + MediaRecorder + Arcade HUD)"] --> OralEp["POST /api/oral-quiz/submit & /api/concepts/speak"]
    Client --> ArcStart["POST /api/arcade/start"]
    Client --> ArcDone["POST /api/arcade/complete"]

    OralEp --> L4["Layer 4: 5-Tier Rate Limit + $0.05/day Spend Cap (gemini_usage)"]
    L4 -- "Over cap or rate limit" --> R429["429 Too Many Requests"]
    L4 --> L2["Layer 2: Server-Only 101 Concept Catalog (concept_bank.py)"]
    L2 --> L1["Layer 1: Audio SHA-256 Anti-Sharing (voice_hashes)"]
    L1 -- "Cross-student or cross-item reuse" --> R409A["409 Conflict + shared_audio_hash Audit"]
    L1 -- "Unique audio/webm" --> Grader["Vertex AI gemini-decision-2 (audio + transcript)"]

    ArcStart --> Token["Layer 3: Issue HMAC-SHA256 run_token + Single-Use Nonce (arcade_runs)"]
    Token --> ArcDone
    ArcDone --> CheckSig["Verify HMAC Signature, User/Game Scope, Nonce & Min Duration (10s-15s)"]
    CheckSig -- "Replay or superseded session" --> R409B["409 Conflict (arcade_used_nonces)"]
    CheckSig -- "Too fast (< 10s-15s)" --> R400["400 Bad Request"]
    CheckSig -- "Valid timed run" --> R200["200 OK -> Save arcade_completions"]
```

| Layer | Threat / Bypass Vector | Server-Side Defense (`src/platform_api/`) | Firestore Collections & HTTP Enforcement |
| :---: | :--- | :--- | :--- |
| **Layer 1** | **Voice Recording Sharing & Cross-Item Replay** (sharing one audio clip across accounts or reusing one clip across multiple questions) | `web-game/oral-quiz.js` captures real `MediaRecorder` (`audio/webm`) alongside `SpeechRecognition` (`2 KB–2 MB`, `audio/webm\|ogg\|wav\|mp4\|mpeg`). Server computes `SHA-256` in `oral_bank.py` / `concept_speech.py` / `routes/oral_quiz.py`, forwards raw `audio_b64` + `audio_mime` directly to **`gemini-decision-2`**, and stores `audio_sha256` on completion records. | **`voice_hashes`** → **`409 Conflict`** + **`shared_audio_hash`** forensic audit log on cross-student duplicate or same-student cross-item reuse. |
| **Layer 2** | **Client-Spoofed `concept_text`** (sending `concept_text = transcript = "hello world"` to `/api/concepts/speak`) | `src/platform_api/concept_bank.py` loads all **101 authoritative trilingual concepts** (`en-US`, `zh-HK`, `zh-CN`, `zh-TW`) from `concept_bank_data.json`. `POST /api/concepts/speak` overrides client `svc`, `title`, and localized `concept_text` from the server catalog whenever `concept_id` is in the bank. | Server-only `concept_bank_data.json` → client-supplied `concept_text` is ignored; only authentic spoken matches pass into **`concept_completions`**. |
| **Layer 3** | **Scripted / Instant Arcade Submissions** (`curl`ing `POST /api/arcade/complete` with `rank: "S"` in 0 seconds) | `src/platform_api/routes/arcade.py` requires `POST /api/arcade/start` to mint an **HMAC-SHA256 signed `run_token`** with a single-use `nonce` (1 active run per user). `POST /api/arcade/complete` verifies signature, `user_id`/`game_id` scope, single-use nonce, and minimum realistic play duration (`15s` real-time arcade / `10s` puzzles). | **`arcade_runs`**, **`arcade_used_nonces`** → **`409 Conflict`** on replay or parallel-session supersession; **`400 Bad Request`** under `10s–15s` minimum duration. |
| **Layer 4** | **Classroom Vertex AI Quota Drain** (automated loops spamming oral grading endpoints) | `check_and_consume_oral_rate_limit()` enforces a **5-tier classroom rate limit** (`5s` cooldown, `10/min`, `120/hr`, `300/day` per user, `300/min` global) **plus** a rolling 24h **Per-Student Daily Gemini Spend Circuit Breaker** (`ORAL_MAX_DAILY_COST_USD = 0.05`). | **`gemini_usage`**, **`rate_limits`** → **`429 Too Many Requests`** once rolling 24h student spend reaches `>= $0.05/day`. |

> **Why this design? (4-Layer Defense-in-Depth Across Every Score Path):** When a course awards real marks across multiple interactive paths, leaving even one endpoint unguarded turns it into the path of least resistance. Each layer closes a distinct classroom abuse vector without adding friction for honest students: **Voice SHA-256 `409`** stops friend audio sharing and clip reuse, the **server-only 101 catalog** neutralizes spoofed `concept_text`, **signed HMAC `run_token` + `10–15s` minimum duration** blocks 1-second DevTools arcade replays, and the **`$0.05/day` spend cap** bounds brute-force Vertex AI billing spikes.

> 🎬 **Guide 5 — *[101 Trilingual Speak-Once GCP Concept Flashcards (Score Path 2)](https://youtu.be/R30sCEzN264)***

{% youtube R30sCEzN264 %}

### Unit & Live E2E Verification (`277` Unit Tests · `8/8` Oral E2E · `17/17` Anti-Cheat E2E)

Every anti-cheat layer and grading failover path is verified both offline in CI and live against Vertex AI (`location="global"`) and the deployed Cloud Run `platform-api` (`asia-east2`):

- **Offline Unit Tests (`277 passed, 0 failed`):**
    - **`pytest -q` (`172 passed`):** Includes dedicated anti-cheat coverage in `tests/test_oral_quiz_api.py` (voice SHA-256 `409` anti-sharing/reuse, multimodal audio block attachment, `$0.05/day` `429` spend cap), `tests/test_concept_speech_api.py` (server-only 101 concept catalog override, audio hash + multimodal block), and `tests/test_arcade_marks_api.py` (signed `run_token`, minimum duration `400`, single-use nonce replay `409`).
    - **`node --test tests/*.test.mjs` (`105 passed`):** Covers frontend game engine, i18n, mini-games, 36-floor scenes, and campus-room suites.
- **Live Vertex AI Oral Grading E2E (`python tests/e2e_oral_decision2.py` — `8/8 PASS`):** Verified live Cloud Billing Catalog rates (`gemini-decision-2` = `$0.10/1M in, $0.00/1M out`; `gemini-3.1-flash-lite` = `$0.25/1M in, $1.50/1M out`), Cases 1–7 on `gemini-decision-2` in `1589–1787 ms` (`441–462 in / 0 out` tokens, `$0.0000441–$0.0000462/call`), and Case 8 failover to `gemini-3.1-flash-lite` in `2945 ms` (`534/48` tokens, `$0.0002055`).
- **Live 4-Layer Anti-Cheat E2E (`python tests/e2e_anticheat.py` — `17/17 PASS`):**

| Layer | Live E2E Verification Case (`tests/e2e_anticheat.py`) | HTTP | Latency | Cost (USD) | Result |
| :---: | :--- | :---: | ---: | ---: | :---: |
| **Layer 1** | Live `gemini-decision-2` w/ 32 KB synthesized WAV (`audio/wav`) + `audio_sha256` saved (`481/0` tok, `score=100`) | `200` | `2728.1 ms` | `$0.0000481` | **PASS** |
| **Layer 1** | Student B submits identical WAV audio → `409 Conflict` + `shared_audio_hash` audit log | `409` | `3.4 ms` | `$0.0000000` | **PASS** |
| **Layer 1** | Student A reuses identical WAV audio on `quiz-gf-2` → `409 Conflict` | `409` | `3.1 ms` | `$0.0000000` | **PASS** |
| **Layer 2** | Spoofed `concept_text` overridden by 101 server catalog → live `gemini-decision-2` rejects (`passed=False`, `score=1`) | `200` | `1685.6 ms` | `$0.0000147` | **PASS** |
| **Layer 2** | Legitimate spoken concept passes Stage 1 against server catalog (`score=100`) | `200` | `5.5 ms` | `$0.0000000` | **PASS** |
| **Layer 3** | Arcade `run_token`: missing (`400`), forged (`400`), `<10s` speed-hack (`400`), valid timed run (`200`, `mark_awarded=1`), replayed nonce (`409`) | `400`/`200`/`409` | `3.8–5.6 ms` | `$0.0000000` | **PASS (5/5)** |
| **Layer 4** | Rolling 24h Gemini spend `>= $0.05` → `429 Too Many Requests` (`Retry-After: 3600`) on `/api/oral-quiz/submit` & `/api/concepts/speak` | `429` | `5.7–6.0 ms` | `$0.0000000` | **PASS (2/2)** |

- **Live Cloud Run `platform-api` Smoke Checks (`asia-east2`):** `GET /health` → **`200`** (`{"status":"ok"}`), while unauthenticated `POST /api/arcade/start`, `POST /api/arcade/complete`, `POST /api/concepts/speak`, and `POST /api/oral-quiz/submit` all fail closed with **`401 Unauthorized`** (`{"detail":"Missing Bearer token"}`).

### Scale-to-Zero Cloud Function Gen 2 (`min_instance_count = 0`)

To keep 100% server-side grading both affordable (`$0.00` idle) and isolated across a 100–200 student cohort, `platform-api` invokes `google_cloudfunctions2_function.oral_grader` (`src/oral_function/main.py` & `terraform/oral_function.tf`) over OIDC (`roles/run.invoker`). The function calls the **Vertex AI Decisions API (`gemini-decision-2`, `location="global"`, `$0.10/1M` input, `$0.00` output tokens, single prefill pass, `~$0.000044/call`)**—mapping each rubric concept to a typed `"choice"` question (`met` / `missing` / `contradicted`) with calibrated confidence scores—with automatic failover to `gemini-3.1-flash-lite` (`temperature=0.0`, `response_mime_type="application/json"`), logging exact tokens and live 24h-cached Cloud Billing Catalog API USD cost per student to Firestore `gemini_usage`. Provisioned in Terraform with **`min_instance_count = 0`** and `max_instance_count = 2`, it scales to **`$0.00` when idle** and never keeps an always-on instance warm:

```hcl
# terraform/main.tf — Scale-to-Zero Cloud Function Gen 2 (NEVER always-on!)
resource "google_cloudfunctions2_function" "oral_grader" {
  project  = google_project.host.project_id
  name     = "oral-grader"
  location = var.region

  service_config {
    min_instance_count    = 0 # Scale to zero when idle ($0 idle cost)
    max_instance_count    = 2
    available_memory      = "512M"
    timeout_seconds       = 30
    service_account_email = google_service_account.platform_api.email
  }
}
```

### Teacher Oral Defense Marks, Live `💸 Gemini Spend` & 7-Sheet `.xlsx` Workbook (`/admin.html`)

Every oral defense attempt is persisted in Firestore (`quiz_completions/{user_id}_{quiz_id}` + `gemini_usage`) with `score`, `passed`, `best_score`, `attempts`, `language`, `grader_mode` (`gemini-decision-2`, `gemini-3.1-flash-lite`, or `server-rubric`), `audio_sha256`, and the student's verbatim `transcript`. Instructors can:

- Open **`/admin.html` → `🎤 Oral Defense Marks`** to filter every student's spoken transcript, language (`zh-HK` / `en-US` / `zh-TW`), **Round/Epoch rotation (`Round 1/2/3`)**, best score, and grader model across all 24 kiosks + 35-service ADK oral bank, and inspect live per-student **`💸 Gemini Spend`** (24h-cached Cloud Billing Catalog API pricing), or
- Export the standalone Oral Marks Report (`GET /api/admin/oral-marks?format=xlsx` / `csv`), Gemini Spend Report (`/api/admin/gemini-spend`), or the full **up to 7-sheet course Excel workbook** (`Final Grades`, `Per-Task Marks`, `Oral Defense Marks`, `GCP Concepts Spoken`, `GCP Arcade Marks`, `Gemini Spend`, and `All Trials & Forensics`).

### End-to-End Cost Summary: Question Generation, Task Generation & Classroom Runtime

How much does it cost to generate the curriculum and run the 100% server-side voice grading + on-device Gemma 4 UX architecture in production?

| Cost Layer | Architecture & Model Mix | Token / Compute Footprint | Unit Cost (USD) | Full Bank / 100-Student Cohort Cost |
| :--- | :--- | :--- | ---: | ---: |
| **1. Oral Question Bank Generation (`Part 7`)** | **4-Agent Cyclic Google ADK** (`gemini-3.8-flash` Miner/Localizer + `gemini-4-hydrogen` Docs Rubric Author/Critic + Developer Knowledge MCP + 21 Skills) | `1,484,439` tokens across `32` newly generated services (`~46.4K` tokens/question, `100%` 1-cycle pass) | **`~$0.120 / question`** | **`$3.84 USD`** (`32` new services; **`~$4.20 USD`** across all `35` GCP services) |
| **2. Hands-On Terraform Lab Generation (`Parts 3–5`)** | **6-Agent, 4-Loop Google ADK** (`CurriculumPlanner` → `Idea` → `NoveltyJudge` → `Generator` → `Reviewer` → `Fixer` + 3-mode live `pytest`) | `~81K` uncached + `~236K` cached tokens per zero-shot task | **`$0.2588` zero-shot** (`~$0.37–$0.77` all-in w/ retries) | **`~$13–$16`** for 50 tasks (**`~$80.00 USD`** for `104` new tasks at `93.7%` pass rate) |
| **3. 5 On-Device Gemma 4 E2B UX Capabilities** | **Gemma 4 E2B WebGPU** (`local-ai-worker.js`: Battle AI Tutor, Trainer Stylist, GCP Name Picker, 203 NPCs, Battle Narrator) | `100%` local browser GPU (`0` cloud LLM tokens) | **`$0.00 / prompt`** | **`$0.00 / month`** (unlimited student coaching & NPC chat) |
| **4. 100% Server-Side Oral & Concept Grading (`Part 6`)** | **Vertex AI Decisions API `gemini-decision-2`** (`global`, `0` output tokens) + **`gemini-3.1-flash-lite`** Preview failover + Scale-to-Zero Cloud Function Gen 2 (`min=0`) + `$0.05/day` spend cap | `~433–454` input (`$0.10/1M`) + **`0` output (`$0.00`)** tokens via single prefill pass (`$0.00` when idle) | **`~$0.000044 / call`** | **`~$0.044 USD` per `1,000` graded voice checks** (`~$0.09` / 2,000 attempts) |
| **5. Host Platform & Terraform Grader (`Part 2`)** | Scale-to-Zero Cloud Run (`platform-api`, `grader-worker`, `campus-room`, all `min = 0`) + Cloud Workflows + Firestore | `2,000` live lab gradings/month across `100` students | **`~$0.0075 / lab run`** | **`~$15.15 / month`** w/ Free Tier (**`~$0.15 / student / mo`**) |

***

**Source code:** [github.com/wongcyrus/hkiit-cloud-guardians](https://github.com/wongcyrus/hkiit-cloud-guardians) (original engine/infrastructure under MIT; asset ownership & Google Cloud trademark non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/NOTICE.md)).

*Next in [Part 7](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART4_ORAL_QUESTION_GENERATOR.md): How do we autonomously generate, ground in official `cloud.google.com` docs, localize into spoken Hong Kong Cantonese (`zh-HK`), and calibrate new oral defense questions at scale using a 4-Agent Cyclic Google ADK workflow?*

#gde #GoogleDeveloperExperts
