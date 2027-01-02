---
title: "Part 2: Inside HKIIT Cloud Guardians — WebSockets for Classmates, Workflows for Grades"
published: false
description: "How the Hong Kong campus shares nearby avatars and consent-based chat without writing movement to Firestore, while durable Cloud Workflows grade individual GCP labs."
series: "HKIIT Cloud Guardians & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/cover_hkiit_cloud_guardians_arch.jpg?v=2
tags: googlecloud, gcp, terraform, gde
---

<!-- Dev.to Publishing Note: Select the "Google Developer Experts" organization before publishing. -->

> 🎬 **Watch the Official Promotion Video — *[HKIIT Cloud Guardians | 36-Floor GCP RPG, Voice Oral Defense & 4-Layer Anti-Cheat](https://youtu.be/Fa7r0hW3a1Y)***

{% youtube Fa7r0hW3a1Y %}

> 📺 **Full Video Playlist:** [HKIIT Cloud Guardians — Official Demos & Google ADK Guides (All 14 Videos)](https://www.youtube.com/playlist?list=PLNSMDTV0RoT4)

> **Series Overview**:
> - **Part 1**: *Learn Google Cloud by Playing a Cloud Guardians RPG* — the gamified learning experience, 36-floor real-scale HKDI & IVE (Lee Wai Lee) Campus / HKIIT, Living GCP Architecture World, Buddy Trails, **4 real Firestore DB score paths** (live GCP CloudMon labs with zero `???` masking, 101 speak-once GCP concepts, Voice-Only Oral Defense, and 16 graded GCP mini-games) + 3 hidden campus Easter eggs & 8 lore scrolls, 5 on-device Gemma 4 E2B WebGPU UX capabilities, `Solo mode` ↔ `Join campus` with contextual nearby `Private chat`, Trilingual UI switcher (`EN` | `繁體` | `简体`), and classroom Exam Mode.
> - **Part 2 (this post)**: *Inside HKIIT Cloud Guardians* — the Hong Kong campus room (`Open`/`Close` toggle + `Solo mode` ↔ `Join campus`), Firebase admission, durable Cloud Workflows grading, 4-path gradebook with Oral Round/Epoch rotation & live `💸 Gemini Spend`, up to **7-sheet `.xlsx`** gradebooks, 4-layer anti-cheat hardening, and 36-floor collision verification.
> - **Part 3**: *Why We Built a 6-Agent, 4-Loop GCP Learning Exercise Generator* — how tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK — 6-Agent BaseAgent Streaming, Native SkillToolset, FinOps & Lean MCP* — `BaseAgent` 6-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle & `$80` Scale-Up — 6-Agent Prompts, 16 Artifacts & 226 Verified Labs* — real prompts, all 16 output artifacts, and live `$80` (`93.7%` pass rate) scale-up benchmarks.
> - **Part 6**: *5 On-Device Gemma 4 E2B WebGPU UX Capabilities & 100% Server-Side Voice-Only Oral Defense (`gemini-decision-2`)* — Classic Web Worker OPFS architecture, multi-turn `preface.tools` (`apply_trainer_look`), `1,080` GCP-themed trainer names, and 100% server-side Voice-Only Trilingual Oral & Concept Grading via Vertex AI Decisions API (`gemini-decision-2`, `0` output tokens, `~$0.000044/call`) + `gemini-3.1-flash-lite` failover, SHA-256 voice hash anti-sharing, and live Teacher Oral Marks & Gemini Spend reports.
> - **Part 7**: *Gen-Question on Google ADK — 4-Agent Cyclic Oral Question Bank Generator with MCP & SkillToolset* — how `GcpOralQuestionWorkflowAgent` mines, grounds in official `cloud.google.com` docs via Developer Knowledge MCP + 21 ADK skills, localizes into spoken HK Cantonese (`zh-HK`), and calibrates 100-point oral rubrics.

## TL;DR

- **Two different lifetimes & 4 Real Firestore DB Score Paths:** A Cloud Run WebSocket shares nearby avatars while classmates are connected (with an instructor **`Open` / `Close`** toggle in `/admin.html`, student **`Solo mode` ↔ `Join campus`** switch, and contextual nearby **`Private chat`**). Official grades persist strictly server-side across **4 Firestore score paths** — (1) Live GCP CloudMon Labs (`marks`, zero `???` masking, any order) via durable Cloud Workflows, (2) **101 Speak-Once GCP Concepts (`concept_completions`)**, (3) **Voice-Only Trilingual Oral Defense (`quiz_completions` + `gemini_usage`, Round/Epoch rotation)** via **100% server-side `gemini-decision-2`** (`0` output tokens, `~$0.000044/call`) + `gemini-3.1-flash-lite` failover, and (4) **16 Graded GCP Concept Mini-Games (`arcade_completions`)** — while the **3 non-GCP campus breaks** (`rooftop_hoops`, `swim_sprint`, `canteen_rush`) and **8 Campus Lore Scrolls** remain hidden non-graded Easter Eggs.
- **Off-thread Gemma 4 E2B WebGPU (`web-game/local-ai-worker.js` — 5 UX Capabilities):** A **Classic Web Worker** runs LiteRT-LM WebGPU + OPFS caching completely off the UI thread (`4.19s` warm boot, `47–60 FPS`, `p95 19ms` frame time on Intel Gen-12LP)—powering the **Battle AI Tutor (`0% XP` penalty)**, **Multi-Turn Trainer Stylist (`preface.tools`: `apply_trainer_look`)**, **100% GCP-Styled Name Picker (`suggestTrainerNames` + 3-layer dedup)**, **203 Floor-Aware Campus NPCs (`SamplerType.TOP_P`)**, and **Live Battle Narrator**, each backed by a deterministic zero-latency fallback — while official oral & concept marking runs **100% server-side** with **4-layer anti-cheat hardening** (full deep dive in **[Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)**).
- **Data-driven campus:** The browser handles collision, pathfinding and arcade play locally. Remote avatars are drawn on top; a position message cannot move the local player or complete a task.
- **Separate cost drivers:** Grader compute follows lab runs; room compute follows time with open sockets. Neither player movement nor chat is written to Firestore. The historical US cost table below excludes the room.

![TL;DR Infographic showing 5-step grading pipeline, 6 security controls, 100-student cost table, and reliability checks](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/tldr_part2_security_finops.jpg)
<figcaption>The original grading pipeline and US cost model. The optional campus room is a separate service.</figcaption>

In **Part 1**, we explored the 36-floor player experience of **HKIIT Cloud Guardians**. Now let's look under the hood at how we grade live student GCP projects durably at `$0` idle cost, harden Firebase and Terraform for a public GitHub repo, run **on-device Gemma 4 E2B WebGPU** smoothly inside a Classic Web Worker, and mathematically verify all 36 campus floors in CI.

![HKIIT Cloud Guardians full architecture diagram](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/arch_hkiit_cloud_guardians.jpg)
<figcaption>The assessment path connects Firebase Hosting, Cloud Run, Cloud Workflows, Firestore and isolated student sandboxes. No classmate traffic traverses the grading workflow.</figcaption>

## Why walking across a floor should not write to a database

Say 30 students leave the plaza at once. Their browsers need smooth movement, but nobody needs a permanent record of each tile. The local canvas moves immediately. The browser sends a start, stop, turn or room change, with a position correction roughly once a second during uninterrupted walking. A separate Cloud Run service, `campus-room`, holds those positions in memory. Every 250 ms it checks for changes and sends each player only a changed view of their nearest eight classmates in the same game, scene and room. This is not a broadcast to the whole class on every animation frame.

A **room ticket** and a **chat code** serve different purposes. To join the shared map, a signed-in browser presents its Firebase ID token to the platform API. While campus is open and Exam Mode is off, the API issues a class-bound, single-use ticket lasting at most 30 seconds. The browser sends that ticket in the first WebSocket message, never in a URL. The room validates the origin, ticket and active lease; other players see a classmate avatar, not a Firebase identity. **To start a private conversation**, a player instead shares a short-lived invite outside the game. Redeeming it requests consent; it does not open chat until the creator accepts.

The tradeoff for keeping a single room instance is deliberate. There is no database fan-out or transcript to recover, but a restart drops positions and conversations. A reconnect needs fresh admission. The room service account has no Firestore or grading role. If the room is closed, the player can still submit a lab and retrieve a signed report over HTTPS. The [design diagram and implementation links](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/ONLINE_CAMPUS_DESIGN.md) trace both paths.

The live host is in **Hong Kong (`asia-east2`)**; the US host has been retired. Cloud Run, Workflows, Firestore, game packs, reports and application logs are regional. That is not a blanket data-residency claim: Firebase Hosting serves through a global CDN, Firebase Authentication is project-wide, and mandatory audit logs on this project use a global bucket.

### What 100 connected students saw on the Hong Kong campus

On January 1, 2027, we connected **100 simulated students** to the deployed room using real Firebase accounts and WebSockets. We put 25 in the plaza and 25 in classroom A004 in `game01`, then repeated that layout in `game02`. That put students at identical coordinates in different worlds. Across eight synchronized movement and lab-badge updates, two seconds apart, every client saw its nearest eight classmates in its own game and space. No avatar or badge appeared across that boundary.

| What we measured at the client | Result |
| --- | --- |
| Time to join, from the saved-appearance request through ticket issuance to a ready socket; account creation excluded | 95th percentile: **531 ms** |
| Time from issuing an update until all eight nearby avatars reflected it | 95th percentile: **234 ms**; slowest: **265 ms** across 800 observations |
| Presence data received across all 100 clients | **685,004 payload bytes** in **900 frames**, excluding transport overhead |

In two real Chromium browsers, the players declined a chat invitation, paired again, and exchanged a private message. A separate live check showed that walking through the classroom doorway ended the chat. The student's marks were the same before and after.

We also completed **one** Cloud Storage practical in a disposable GCP project: the grader awarded marks, the signed HTML report downloaded, and the test bucket was removed. The 100-client result measures multiplayer, **not** 100 simultaneous graded labs or a full lesson at sustained load. The [release measurements and edge-case checklist](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/ONLINE_CAMPUS_DESIGN.md#classroom-release-edge-cases) distinguish what ran on GCP from what was tested locally.

***

## 1. Durable Grading Architecture: Cloud Workflows + Cloud Run

Long-running Terraform provisions (`30–120s`) and multi-minute student Console debugging cannot live inside a synchronous HTTP request. Instead, `platform-api` starts a **Cloud Workflows** execution (`grader-state-machine` in `src/workflows/grader_workflow.yaml`) that orchestrates the entire lifecycle durably at `$0` idle cost (full reference in [`docs/CLOUD_WORKFLOWS_DESIGN.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/CLOUD_WORKFLOWS_DESIGN.md)):

![Durable Cloud Workflows Grader State Machine](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/workflows_state_machine_gcp.jpg)
<figcaption>Cloud Workflows state machine suspending at $0 idle cost while students debug in the GCP Console.</figcaption>

> **Why this design? (Cloud Workflows vs. Plain HTTP Grading Loops):** Orchestrating `setup → student debug → 4× retry → cleanup` inside plain HTTP requests or Cloud Run background threads is fragile: HTTP requests time out, idle containers get evicted mid-lab, and failed retries strand student resources. **Cloud Workflows** suspends at `$0` idle cost while a student works in the Console, provides durable per-step retries and execution forensics, and guarantees `phase_cleanup` executes even after timeouts or skips.

Key production-hardening choices in `src/grader_worker/app.py` and `src/workflows/grader_workflow.yaml`:

- **OIDC-Verified Callbacks**: Every workflow step calls `grader-worker` (`ingress = INGRESS_TRAFFIC_ALL` with Cloud Run IAM invoker) and `platform-api` using OIDC tokens.
- **One-Time Callback Retry Loop (`max_trials = 4`)**: Cloud Workflows callback URLs are single-use. On each failed check with `trial_count < 4`, the workflow generates a **brand-new** callback endpoint, calls `POST /api/mission/callback` with `status: "ready"`, `failure_detail` (`--tb=short`, up to `6000` chars), and `report_object`, clears `failed_phase` / `failure_detail`, and loops back to `await_student_submit`.
- **Practical Check Evidence Guard (`src/grader_worker/check_runner.py` / `no_checks`)**: `pytest` can exit `0` when all tests are skipped or marked `xfail`. `check_runner.py` wraps `test_05_check.py` and requires at least one ordinary passing test call; otherwise it returns exit code `5` (`no_checks`), the workflow bypasses student retries straight to cleanup, and `platform-api` logs an `ungraded` trial, releases the lock without a failure cooldown, and leaves the student's marks unchanged.
- **Self-Healing `404` Callback Handling**: If a student clicks during the sub-second retry-registration race, `platform-api` waits `0.8s` and retries once. If the callback is permanently dead (`404`), `submit` marks `failed` (`callback_expired`) and returns `410 Gone`, while `skip` marks `skipped` — both release `active_locks/{user_id}` immediately.
- **Guarded `run_cleanup_safely` (`try / except`)**: Because cleanup itself can hit an HTTP `500`, `504` timeout, or network error, `phase_cleanup` runs inside its own `try / except`. Even if cleanup fails, `cleanup_passed: false` is recorded and `maybe_report_complete` **always runs and releases `active_locks/{user_id}`** so no student is ever locked out for 2 hours.
- **Partial `.tfstate` Persistence on Timeout**: During `setup`, `ready`, and `answer`, `grader-worker` uploads any existing `.tfstate` to GCS inside a `finally:` block so `phase_cleanup` can still tear down partially created resources after a timeout.
- **Safe Player-Initiated Skip (`check_skip_action`)**: Giving up sends `{"action": "skip"}` to the callback, sets `failed_phase = "skipped"`, jumps straight to `run_cleanup_safely`, and skips re-raising `workflow_error` so Cloud Workflows records a clean exit instead of a false outage.

![Live Complete 11-Step Execution Flow](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_06_battle_caught_flow.png)
<figcaption>Live Cloud Workflows execution timeline (sess-d9be91f10f14): Prepare Lab (14.9s) → Readiness Check (2.5s) → Trial 1 (✗ 73.3s) → Waiting (Trial 2) → Trial 2 (✓ 3.1s) → Cleanup (✓ 11.0s) → Caught!</figcaption>

***

## 2. Making Firebase Safe for a Public GitHub Repo

Hosting a static web game with Firebase in a public repo requires defense-in-depth at every layer:

1. **Isolated Random-Suffixed Projects (`terraform/main.tf`)**:
    - `google_project.host` (`<host_project_prefix>-<random_hex>`) is created fresh with `deletion_policy = "DELETE"`, zero hardcoded personal project IDs or billing IDs. An optional `google_project.sandbox` is disabled by default (`create_sandbox_project = false`) since students connect their own isolated sandbox projects.
    - **Why 2 Separate GCP Projects (Public GitHub Demo vs. Private GCS Production Bank)?** Publishing the platform engine and sample tasks on GitHub lets educators audit, fork, and self-host freely, while running real graded cohorts in a separate GCP project backed by a private GCS task-pack bucket guarantees zero leakage of production `answer.tf` solutions, oral rubrics, or student telemetry into public source control.
2. **Referrer + API-Restricted Browser Key (`google_apikeys_key`)**:
    - Terraform provisions a restricted key locked to `https://<site-id>.web.app/*` and `https://<site-id>.firebaseapp.com/*` referrers, and restricted exclusively to `identitytoolkit.googleapis.com` and `securetoken.googleapis.com`.
3. **Disabled Public Self-Signup (`allow_self_signup = false` default)**:
    - `google_identity_platform_config.default` sets `disabled_user_signup = true` unless explicitly enabled. Instructors provision strong-password (`>= 12` chars) trainer accounts via `scripts/create_firebase_trainer.py`.
4. **Deny-All `firestore.rules`**:
    - `allow read, write: if false;` ensures zero client-side Firestore SDK access is ever possible. All reads and writes go through `platform-api` via Cloud Run IAM (`roles/datastore.user`).
5. **Fail-Closed `K_SERVICE` Auth Guard**:
    - `platform-api` defaults `AUTH_MODE` to `"firebase"` and raises `RuntimeError` / HTTP `500` if insecure local auth is ever attempted on Cloud Run (`K_SERVICE` / `K_REVISION` set).
    - `web-game/app.js` stores tokens in `sessionStorage` (never `localStorage`), polls `GET /api/mission/status` with Bearer auth, and fails closed if `/api/auth/config` is unreachable.
6. **Server-Side Anti-Bypass, 4-Layer Anti-Cheat Hardening & Safe Skip Controls**:
    - **Unmasked Zero-`???` CloudDex (Any-Order Play) + Encounter Tickets**: All CloudMon are visible and playable in any order with zero `???` masking or tier locks, while `GET /api/overworld/spawns` still mints time-limited HMAC-SHA256 encounter tokens using the host region's Secret Manager replica (`POST /api/mission/start` checks these separately from campus-room admission).
    - **4-Layer Anti-Cheat Hardening Across Oral, Concept & Arcade Score Paths**:
      1. **SHA-256 Voice Audio Hash Anti-Sharing (`voice_hashes`)**: Browser `MediaRecorder` captures real `audio/webm` alongside `SpeechRecognition` and sends it on `POST /api/oral-quiz/submit` and `POST /api/concepts/speak` to `gemini-decision-2`; the server hashes the raw audio bytes (`SHA-256`) and rejects cross-student sharing (with a `shared_audio_hash` forensic audit log) or same-student cross-item audio reuse with **`409 Conflict`**.
      2. **Server-Only 101 Concept Catalog (`src/platform_api/concept_bank.py` + `concept_bank_data.json`)**: `POST /api/concepts/speak` always resolves authoritative trilingual concept texts (`en-US`, `zh-HK`, `zh-CN`, `zh-TW`) server-side by `concept_id`, ignoring any client-spoofed `concept_text`.
      3. **Signed Single-Use Arcade `run_token` + Minimum Play Duration (`arcade_runs`, `arcade_used_nonces`)**: Launching any of the 16 graded GCP mini-games calls `POST /api/arcade/start` for an HMAC-SHA256 single-use `run_token` (1 active run per student); `POST /api/arcade/complete` rejects replayed or superseded nonces (`409 Conflict`) and impossibly fast completions (`< 15s` real-time / `< 10s` puzzles, `400 Bad Request`).
      4. **Per-Student `$0.05/day` Gemini Spend Circuit Breaker (`gemini_usage`)**: Sums each student's rolling 24h `gemini_usage` USD cost inside `check_and_consume_oral_rate_limit()` and returns **`429 Too Many Requests`** if the daily grading budget (`ORAL_MAX_DAILY_COST_USD = 0.05`) is reached.
    - **Atomic Single-Active-Mission Lock (`active_locks/{user_id}`)**: A `@firestore.transactional` lock guarantees at most **1 active mission per student** even under parallel `/api/mission/start` bursts (`409 Conflict`), preventing duplicate Terraform runs and `.tfstate` corruption.
    - **Safe Skip with Automatic Cleanup**: Skipping during `setting_up`, `checking`, or `cleaning_up` is rejected (`409`). Skipping from `ready` sends `{"action": "skip"}` to the Cloud Workflows callback (`check_skip_action`) so execution jumps directly to **`phase_cleanup`**, destroys temporary lab resources, and releases the lock only after cleanup finishes.
    - **Persistent Rate Limits & Cooldowns (`rate_limits/{user_id}`)**: Enforces `60s` skip cooldown, `30s` fail cooldown, `15s` check submit cooldown, `3` starts / 10 min, `20` starts / 24h, and `5` project verifications / 10 min (`429 Too Many Requests` with `Retry-After`).
    - **Sanitized Per-Session Execution Flow (`timeline`)**: `grader-worker` and `platform-api` atomically append `{step, status, at, duration_s, trial}` via `firestore.ArrayUnion`, allowing players to inspect their own live workflow timeline inside **`📋 Log & Flow`** without exposing `callback_url`, `workflow_execution`, or extra IAM roles.
    - **Disabled Self-Reset & Solve-Time Telemetry**: `POST /api/reset` returns `403` by default (`allow_student_reset = false`), while sessions record `solve_duration_sec`, `trials_used`, `hint_used`, and anomaly flags.
    - **HTTPS for mission status**: The browser polls active grading phases at four-second intervals and pauses when hidden. Only the optional social room holds a WebSocket; neither transport exposes grader code or lets the client award a pass.
    - **Zero Firestore Read/Write Amplification**: O(1) active session lookup via `active_locks/{user_id}`, single `list_hints_used()` call per `/api/dex` request (no N+1 loop), O(1) `get_mark()` + `is_discovered()` on `/api/mission/brief`, and timeline events folded directly into primary session writes.

***

## 3. Zero-Key Cloud Shell Onboarding, Live IAM Verification & Hardened Hosting

- **Designed Exclusively for Isolated Sandbox Projects (Education Grants & Events):** Students grant `roles/editor` and `roles/resourcemanager.projectIamAdmin` to the Grader Worker service account strictly on a dedicated throwaway sandbox project—such as projects funded by **Google Cloud Education Grants (Teaching Credits)** (up to `$50`/student, no student credit card required), **GDG Cloud Study Jams**, **DevFest Buildathons**, or **hackathons**—never on production or personal-billing projects.
- **Proof of project control:** Only authenticated `GET /api/gcpaccount/status` supplies the grader identity and a trainer-specific project label. **Connect GCP Project** shows the Cloud Shell commands. The private grader reads the label from the target project; the API checks it against the signed-in trainer before claiming the project. Legacy bindings must be reverified before new grading sessions.
- **Live Preflight IAM Check (`POST /verify-project`) & Permanent Historical Project Ledger (`project_history`):** The Cloud Shell return link makes no binding request. When the signed-in student chooses **Verify & connect to `<project-id>`**, `platform-api` calls `grader-worker /verify-project` over OIDC. The worker queries Cloud Resource Manager v3 (`GET /v3/projects/{id}` + `:testIamPermissions`) to verify the project is `ACTIVE` and that the Grader Service Account holds the required permissions from `roles/editor` (`resourcemanager.projects.get`, `serviceusage.services.enable`, `storage.buckets.create`, `pubsub.topics.create`) and `roles/resourcemanager.projectIamAdmin` (`getIamPolicy`, `setIamPolicy`). Missing permissions or mistyped project IDs fail closed without locking a broken record. Once verified, an atomic Firestore transaction claims `project_history/{project_id}` permanently for that trainer so no other student can ever reuse a current or historical project ID (`409 Conflict`), even after a teacher-unlocked project switch or reset.
- **Zero-npm Firebase Hosting Uploader (`scripts/deploy_firebase_hosting.py`)**: Uses Python 3 stdlib only to gzip, hash, and deploy `web-game/` with **`Content-Security-Policy`**, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy` (applied to both `/` and `/*.{html,js,css}` so the root route is covered).
- **Decoupled Static Task-Pack Manifest (`game_manifest.json` — `187+` Live-Verified GCP Tasks)**: Zero task IDs are hardcoded in `platform-api` or `web-game/app.js`. Each task pack ships its own `tests/<game>/game_manifest.json` pinning `pokemon_id` (retained as a backward-compatible JSON schema key across 6 Cloud Guardian Power Tiers), `power_tier`, `starter_rank`, and `realm`. Our private curriculum pack now powers **`187+` live-verified GCP tasks**, and `scripts/sync_game_manifest.py` appends newly generated tasks with unique unused Cloud Guardians without mutating existing entries—growing cleanly to 300+ tasks with zero game code edits or CloudDex breakage (see [`docs/TASK_PACK_MANIFEST.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/TASK_PACK_MANIFEST.md)).

***

## 4. Off-Thread On-Device Gemma 4 E2B via Classic Web Worker (`web-game/local-ai-worker.js`)

Running a `2.0 GB` quantized LLM (`gemma-4-E2B-it-web.litertlm`) inside an active 60 FPS canvas RPG initially caused noticeable frame drops during WASM initialization, OPFS reads, and WebGPU shader compilation on the main thread. Moving the entire LiteRT-LM lifecycle into a dedicated **Classic Web Worker (`web-game/local-ai-worker.js`)** eliminated main-thread freezes—delivering a **`4.19s` warm OPFS boot** and **`47–60 FPS` (`p95 19ms` frame time)** during live streaming inference on integrated **Chromium WebGPU (`intel gen-12lp`)**.

![Off-Thread On-Device Gemma 4 E2B WebGPU Architecture — 5 On-Device UX Capabilities](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part2_gemma4_worker_gcp.jpg?v=4)
<figcaption>Classic Web Worker (local-ai-worker.js) isolating LiteRT-LM WASM, 2.0 GB OPFS streaming, persistent multi-turn preface.tools calling, and all 5 on-device WebGPU UX capabilities from the 60 FPS main thread (while official oral & concept grading runs 100% server-side).</figcaption>

### Summary of All 5 On-Device Worker RPC Flows (+ 100% Server-Side Oral & Concept Grading in [Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md))

Because our on-device WebGPU UX engine and 100% server-side voice grading architecture grew into distinct classroom subsystems, we dedicated **[Part 6: 5 On-Device Gemma 4 E2B WebGPU UX Capabilities & 100% Server-Side Voice-Only Oral Defense (`gemini-decision-2`)](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)** (and **[Part 7: 4-Agent Cyclic ADK Oral Question Bank Generator](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART4_ORAL_QUESTION_GENERATOR.md)**) to their implementation. At an architectural glance, `web-game/local-ai.js` and `web-game/local-ai-worker.js` isolate 5 on-device UX capabilities:

1. **Zero-Penalty Battle AI Tutor (`coachBattleTask`):** Decodes `pytest` `404`/`403` assertion failures at `0% XP` penalty with server-gated non-spoiler guardrails (offline fallback: `buildOfflineGcpCoachReply()`).
2. **Multi-Turn Trainer Stylist with Native `preface.tools` (`suggestTrainer`):** Uses a persistent `stylistConv` session declared with `APPLY_TRAINER_LOOK_TOOL` (`apply_trainer_look`) to style 16-frame pixel-art sprites (`31-byte` multiplayer recipe) across **11 role presets**, **12 hairstyles/hats**, **11 accessories**, **9 patterns**, and **6 skin tones** (manual fallback: Role Starters + Adjust-by-hand + `localStylistDraft()`).
3. **100% GCP-Themed Trainer Name Picker (`suggestTrainerNames`):** Combines recent stylist chat turns + final outfit traits across **`27 GCP_PREFIXES × 40 GCP_NOUNS` (`1,080` combinations)** with `🎲 Regenerate` and 3-layer duplicate prevention (`GET /api/trainer/names`, `PUT /api/trainer/name` `409 Conflict`, and live `campus-room` collision check).
4. **203 Floor-Aware Campus NPCs (`greetAsNpc` & `replyAsNpc`):** Seeded `SamplerType.TOP_P` (`k: 40, p: 0.92, temp: 0.88`) + 8 rotating greeting angles grounded in `FLOOR_LORE_HINTS`.
5. **Live Battle Narrator (`narrateBattleEvent`):** 1-sentence (`<= 24` words) play-by-play callouts for encounters, failed check counter-attacks, and Deploy Token certifications.

*Official **Voice-Only Trilingual Oral Architecture Defense** (`quiz_completions`) and **101 Speak-Once GCP Concepts** (`concept_completions`) never trust on-device grading — they run **100% server-side** via Vertex AI Decisions API **`gemini-decision-2`** (`0` output tokens, `~$0.000044/call`) with **`gemini-3.1-flash-lite`** Preview failover, SHA-256 voice audio hash anti-sharing (`409 Conflict`), and a `$0.05/day` per-student spend circuit breaker.*

> **Why this design? (On-Device Gemma 4 Strictly for 5 UX Features, Never for Grading):** The browser is an untrusted execution boundary—if local WebGPU models awarded official marks, any student with DevTools could spoof prompts or verdicts. Running **Gemma 4 E2B** locally *strictly* for the 5 ungraded UX features delivers unlimited interactive coaching and NPC dialogue at **`$0` cloud AI spend** with zero quota-drain risk, while keeping all graded marks **100% server-side** preserves exam integrity.

***

## 5. Data-Driven 36-Floor Campus Engine, `5,138` Solid Collision Tiles & Blueprint Pipeline

Scaling from 6 toy regions to a faithful **36-floor, 258-room** recreation of **HKDI & IVE (Lee Wai Lee) / HKIIT** required separating geometry, collision, pathfinding, and GCP domain metadata into zero-DOM ES modules that run identically in the browser and in Node unit tests:

- **`web-game/scenes.js`:** Declaratively constructs all **36 floors** (`6` unified `112×78` floors + `30` independent `76×54` towers/wings), `258` four-walled rooms, `59` single 4-way directional lifts with vertical shaft metadata, and `5` animated cross-building sky bridges.
- **`web-game/room-furniture.js` & `web-game/campus-path.js`:** Generates **1-to-1 visual ↔ hitbox** collision geometry across **`5,138` solid tiles** (`1,551` indoor furniture items + `198` wall-hugging campus props) and runs unified BFS pathfinding for both click-to-walk and **Buddy Trails** (`findCardTrail`), so what the player sees on canvas matches what blocks movement down to the exact tile without ever trapping a doorway, NPC, or flashcard pickup.
- **`web-game/gcp-world-data.js`:** Maps all `36` floor GCP domains, `101` collectible GCP concept flashcards, `24` interactive scenario micro-quiz kiosks (with option shuffling & retry hints), `52` holographic landmarks (`36` SVG product icons), `203` campus NPC placements, `38` walk-up Cloud Arcade stations, and `8` strictly apolitical campus lore Easter eggs.
- **Automated Blueprint & 13-Floor Source-vs-Game Overlay Diff Pipeline (`docs/campus-maps/`):** Running `node scripts/export_campus_maps.mjs` renders all 36 deterministic floor blueprints, an interactive zero-server HTML atlas, and side-by-side **Official Campus Plan vs. Game Architecture Overlay Diffs** across all 13 physical elevation levels (`G/F` through `10/F`):

![Official Source vs Game Architectural Overlay Diff across all 13 physical campus floors](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/campus-maps/OVERVIEW_SOURCE_VS_GAME_OVERLAY.png)
<figcaption>Automated 13-floor Official Source-vs-Game Architectural Overlay Diff generated by scripts/export_campus_maps.mjs.</figcaption>

***

## 6. Classroom costs: historical US baseline vs. live Hong Kong rooms

Instructors often ask: *how much does it actually cost to run live Terraform + pytest cloud grading for a full 100-student course?*

### One-Time Curriculum Generation Costs (Hands-On Tasks + Oral Question Bank)

Before a semester begins, instructors can generate or expand both the **hands-on Terraform + `pytest` lab bank** (Parts 3–5) and the **35-service trilingual oral defense question bank** (Part 7) via Google ADK:

| Curriculum Generation Pipeline | ADK Agent Architecture | Token Footprint | Unit Cost | Full Bank Cost |
| :--- | :--- | :--- | ---: | ---: |
| **1. Trilingual Oral Question Bank (`Part 7`)** | **4-Agent Cyclic Google ADK** (`Miner` → `DocsRubricAuthor` + MCP + 21 Skills → `Localizer` → `CalibrationCritic`) | `1,484,439` tokens across `32` new services (`~46.4K` tokens/question, `100%` 1-cycle pass) | **`~$0.120 / question`** | **`$3.84 USD`** (`32` new services; **`~$4.20 USD`** across all `35` GCP services) |
| **2. Hands-On Terraform + `pytest` Labs (`Parts 3–5`)** | **6-Agent, 4-Loop Google ADK** (`CurriculumPlanner` → `Idea` → `NoveltyJudge` → `Generator` → `Reviewer` → `Fixer` + 3-mode live `pytest`) | `~81K` uncached + `~236K` cached tokens per zero-shot task | **`$0.2588` zero-shot** (`~$0.37–$0.77` w/ retries) | **`~$13–$16`** for 50 tasks (**`~$80.00 USD`** for `104` new tasks / `226` total labs) |

### Ongoing Monthly Runtime Costs (100 Active Students)

The table below models **100 students × 20 labs/month** on the former `us-central1` + `nam5` architecture. It is **not a Hong Kong price quote** and includes **no multiplayer time or egress**. For HK, price grading at `asia-east2` rates and add room usage: 30 concurrent sockets sharing one instance for 45 minutes are about 45 active instance-minutes, not 30 separately billed instances. Fewer movement frames reduce bandwidth, but do not stop Cloud Run billing while a socket is open.

| Service | 100-Student Monthly Usage (2,000 Labs) | Idle / mo | With Free Tier | Pure Pay-As-You-Go |
| :--- | :--- | ---: | ---: | ---: |
| **Cloud Run (`grader-worker`, 2 vCPU / 2 GiB)** | `720k` vCPU-s, `720k` GiB-s, `10k` reqs | `$0.00` | `$13.86`* | `$19.08` |
| **Cloud Run (`platform-api`, 1 vCPU / 512 MiB)** | `18k` vCPU-s, `9k` GiB-s, `120k` reqs | `$0.00` | `$0.45`* | `$0.50` |
| **Cloud Workflows (`grader-state-machine`)** | `~48k` internal + `~16k` HTTP steps (`$0` callback wait) | `$0.00` | `$0.78` | `$0.88` |
| **Firestore Native (`nam5`)** | `~4k` reads/day avg (`~12k` peak), `~800` writes/day | `$0.00` | `$0.00` | `$0.12` |
| **Firebase Hosting** | Static assets (`web-game/`), `~3.5 GB` cached transfer | `$0.00` | `$0.00` | `$0.53` |
| **Identity Platform, GCS, Secret Mgr, Build & Logs** | `100` MAUs, `~0.5 GB` reports & `.log` (180d TTL), `1` secret | `$0.00` | `$0.00` | `$0.09` |
| **Artifact Registry (`1.09 GB` across `10` tags)** | `0.59 GB` over `0.5 GB` free (`$0.00` w/ 2-tag cleanup) | `$0.06` | `$0.06` | `$0.11` |
| **AI Tutor & NPCs (On-Device Gemma 4 E2B WebGPU)** | `~6,000+` local prompts/mo (`0` Cloud AI calls) | `$0.00` | `$0.00` | `$0.00` |
| **Host Platform Total** | **100 Students · `~$0.15 / student / mo`** | **`$0.06`** | **`$15.15`** | **`$21.31`** |

*\*Combined Cloud Run Always Free tier (`180k` vCPU-s, `360k` GiB-s, `2M` requests) reduces gross `$19.58` compute to `$14.31` net.*

> **Why this design? (Scale-to-Zero Cloud Run `min=0` for Classroom FinOps):** Academic workloads are intensely bursty—100 students hammering the grader during a 2-hour lab or exam, followed by zero traffic overnight and between semesters. Keeping always-on VMs or `min_instance_count >= 1` services wastes budget 90% of the month. Running `platform-api`, `grader-worker`, `campus-room`, and `oral-grader` at **`min = 0`** trades a brief cold start on the first request for near-`$0` idle cost while still bursting cleanly to 35+ concurrent exam instances on demand.

Three practical classroom FinOps takeaways from running this stack (full formulas in [`docs/RUNNING_COST_100_STUDENTS.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/RUNNING_COST_100_STUDENTS.md)):

1. **On-Device Gemma 4 Eliminates LLM Token Risk**: Running Gemma 4 E2B locally in the browser keeps thousands of monthly tutor and NPC prompts at **`$0.00`** instead of `$15–$60+/month` in cloud LLM API calls—with zero risk of a student script draining an instructor's Vertex AI quota.
2. **Raise `max_instance_count` for Live Exams at `$0` Idle Cost**: Default `grader_worker_max_instances = 10` works for asynchronous homework, while a 100-student synchronized exam benefits from `grader_worker_max_instances = 35` and `platform_api_max_instances = 10`. Under Cloud Run request-based billing (`min = 0`), higher max concurrency adds zero idle cost.
3. **Use Dedicated Sandbox Projects (Education Grants / Event Credits):** This platform is built for throwaway sandbox projects funded by **Google Cloud Education Grants (Teaching Credits)**, **Cloud Study Jams**, **DevFest Buildathons**, or **hackathons**—never production accounts. While `grader-worker` automatically tears down Terraform lab resources (`~$0.00–$0.10/student/month`), the #1 real cost risk is a student manually creating non-Terraform resources (Cloud SQL, GKE, Cloud NAT, or large VMs) in the Console. Pair 1-to-1 student sandbox isolation with GCP Billing Budget Alerts—and add an Artifact Registry cleanup policy keeping the latest 2 image versions to bring idle host cost to **`$0.00/month`**.

***

## 7. Instructor Admin Console, Time-Ranked Excel Export & GCS-Only Forensic Logs

For graded university courses, completion alone isn't always enough—instructors need fair **speed-order ranking**, **full pass/fail audit trails**, and **academic-integrity telemetry** without bloating Firestore costs.

![Instructor Admin, Time-Ranked Scoring & GCS-Only Forensic Pipeline — GCP-style architecture diagram](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part2_admin_forensics_gcp.jpg?v=2)
<figcaption>Zero raw Pytest logs in Firestore — full .html and .log artifacts stay in GCS (180d TTL) while time-ranked scoring and cross-student forensic flags run in Cloud Run RAM.</figcaption>

![Instructor Admin Console fail-closed sign-in gate](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_08_admin_signin.png)
<figcaption>Fail-closed Instructor Admin Console (/admin.html) protected by ADMIN_EMAILS, CSP, and X-Frame-Options: DENY.</figcaption>

- **Instructor access:** On the hosted game, the API checks the verified identity against `ADMIN_EMAILS`, `ADMIN_UIDS`, or the `admin: true` custom claim. Signing in as a student does not grant permission to open the room, pause submissions or unlock a lab. The API can read the Firebase roster but cannot edit Firebase accounts.
- **Modular Codebase**: Shared zip-slip safe pack extraction lives in `src/common/pack_zip.py` (used by both `platform-api` and `grader-worker`), `/api/admin/*` lives in `src/platform_api/routes/admin.py`, **paginated Admin tables** (`25`/`50`/`100`/`250` rows/page; exports still include all matched rows) keep large cohorts snappy, and `web-game/app.js` + `admin.js` directly import the unit-tested pure helpers from `web-game/utils.js`. Audio in `web-game/sound-engine.js` auto-mutes/suspends on window `blur` and `hidden`.
- **Completion-Time Ranked Final Marks**: First student to complete each task earns `+weight × base_mark` (configurable `0%`–`50%` in `/admin.html`, default `+25%`), scaling linearly down to `0%` for the last passer; leaderboard ties break by earliest `last_completed_at`.
- **Full Pytest Logs in GCS Only (Never Firestore DB)**: `grader-worker` writes both the paired `pytest-html` report (`.html`) and full untruncated stdout/stderr (`.log`) directly to GCS (`180-day` retention) using its existing `roles/storage.objectAdmin` role—keeping `platform-api` strictly read-only (`roles/storage.objectViewer`). Firestore `trial_logs` holds only compact metadata, telemetry counters, a 12-char normalized `error_signature`, a `<=240`-char preview, and GCS object pointers signed via V4 URLs on demand.
- **Cross-Student Forensic Correlation (Zero Extra DB Writes)**: `web-game/app.js` attaches lightweight behavior counters (`brief_copy_count`, `brief_copy_chars`, `tab_switches`, `focus_away_sec`, `console_link_clicks`, `ai_tutor_asks`) directly to `POST /api/mission/submit`. At export time, Cloud Run computes 6 flags in RAM: `ultra_fast_solve`, `brief_copied_full`, `zero_console_quick_pass`, `burst_peer_pass`, `shared_error_signature`, and `same_device_fingerprint`.
- **Zero-Dependency 7-Sheet Excel (`.xlsx`) Export, Oral Round/Epoch Rotation & Live `💸 Gemini Spend`**: `src/platform_api/grades.py` builds standards-compliant OOXML `.xlsx` workbooks with **up to 7 sheets** (`Final Grades`, `Per-Task Marks`, `Oral Defense Marks`, `GCP Concepts Spoken`, `GCP Arcade Marks`, `Gemini Spend`, and `All Trials & Forensics`) featuring frozen headers, auto-filters, native numeric cells, and spreadsheet formula-injection neutralization—accessible from `/admin.html` (including the 4-path Gradebook KPIs, dedicated **🎤 Oral Defense Marks** tab with **Round/Epoch rotation `Round 1/2/3`**, live per-student **`💸 Gemini Spend`** backed by 24h-cached Cloud Billing Catalog API pricing, and the simple **`Open` / `Close`** campus room toggle), `/api/admin/grades?format=xlsx`, `/api/admin/oral-marks?format=xlsx`, `/api/admin/gemini-spend`, or `scripts/export_grades.py --format xlsx`.

***

## 8. Automated Verification & CI

- **Room, Assessment & Anti-Cheat Unit Tests (`pytest -q` — `172 passed`):** `tests/test_multiplayer.py` exercises admission, expiry, consent, disconnect, and message delivery with an observer present. Dedicated suites (`tests/test_oral_quiz_api.py`, `tests/test_concept_speech_api.py`, `tests/test_arcade_marks_api.py`, `tests/test_store.py`, `tests/test_grader_worker.py`, `tests/test_grades.py`) verify the Firestore store, Cloud Workflows grader, gradebook, and all 4 anti-cheat layers (`voice_hashes`, server-only 101 concept catalog, signed single-use `arcade_runs`/`arcade_used_nonces`, and `$0.05/day` Gemini spend cap). Combined with `node --test tests/*.test.mjs` (**`105 passed`**), the offline unit suite totals **`277 passed, 0 failed`**.
- **Live Vertex AI & Anti-Cheat E2E Suites:** `python tests/e2e_oral_decision2.py` (**`8/8 PASS`**) verifies live trilingual `gemini-decision-2` grading (`1589–1787 ms`, `$0.0000441–$0.0000462/call`, `0` output tokens) + `gemini-3.1-flash-lite` failover (`2945 ms`, `$0.0002055`), and `python tests/e2e_anticheat.py` (**`17/17 PASS`**) verifies all 4 anti-cheat layers end-to-end (including live 32 KB WAV `gemini-decision-2` grading, `409 Conflict` voice hash rejection + `shared_audio_hash` audit, server-side 101 concept override, signed arcade token enforcement, and `$0.05/day` `429` spend circuit breaker). Live Cloud Run `platform-api` smoke checks (`asia-east2`) confirm `GET /health` → `200` and unauthenticated `POST /api/arcade/start`, `/api/arcade/complete`, `/api/concepts/speak`, and `/api/oral-quiz/submit` → `401 Unauthorized`.
- **Browser engine unit tests (`node --test tests/*.test.mjs`)** cover movement throttling, idle and reconnect deadlines, and the local game:
    - **Full-campus BFS reachability & Buddy Trails** across all `36` floors, `258` walled rooms, `203` NPCs, `101` flashcards (verifying every floor's cards can be hunted via `findCardTrail` without transfers), `24` kiosks, and `8` lore eggs **with all `5,138` solid furniture & prop tiles blocking**.
    - **3D vertical elevator shaft alignment** (within `<= ±3`–`±4` tiles across unified floors), **zero floating lifts**, **zero street lifts**, and **position-aware two-building lift isolation** (zero HKDI ↔ IVE teleports).
    - **Worker-backed Gemma 4 lifecycle** (`init`, `progress`, off-thread `generate`, `TOP_P` greeting diversity, timeout cancellation, `dispose`).
    - **Asset existence & apolitical content guard:** asserts every sprite and GCP SVG exists on disk (zero 404s) and verifies all campus lore eggs and floor hints remain strictly architectural and apolitical.
- **CI vs. live testing:** GitHub Actions runs the Python coverage gate, Node tests, a three-client Playwright room scenario with mocked network boundaries, and Terraform validation and plan tests. Separately, `tests/e2e_deployed_classroom.py --browser` on the HK dev host uses real Firebase accounts and sockets to check private delivery, re-pairing and unchanged marks. With a disposable lab project, it also checks a real GCS practical through cleanup and signed-report download; this is not part of CI.
- **Playwright Live E2E (`tests/e2e_ui_check.mjs` & `tests/e2e_admin_check.mjs`)** verifying sign-in, zero HUD horizontal overflow across `1024×768` to `1440×900`, all 36 GCP SVG icons loading, non-overlapping Radar & Mini-Map, real overworld encounters, 4-step Battle Mission Progress Bar, `📋 Log & Flow`, `✨ AI Tutor (Free)`, and the fail-closed `/admin.html` gate (`200`, CSP, `X-Frame-Options: DENY`).

***

**Source code:** [github.com/wongcyrus/hkiit-cloud-guardians](https://github.com/wongcyrus/hkiit-cloud-guardians) (original engine/infrastructure under MIT; asset ownership & Google Cloud trademark non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/NOTICE.md)).

*Next in Part 3: Where do `187+` live-verified GCP tasks come from without writing every Terraform file and pytest check by hand?*

#gde #GoogleDeveloperExperts
