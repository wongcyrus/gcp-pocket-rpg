---
title: "Part 2: Inside HKIIT Cloud Guardians — WebSockets for Classmates, Workflows for Grades"
published: false
description: "How the Hong Kong campus shares nearby avatars and consent-based chat without writing movement to Firestore, while durable Cloud Workflows grade individual GCP labs."
series: "HKIIT Cloud Guardians & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/cover_hkiit_cloud_guardians_arch.jpg?v=2
tags: googlecloud, gcp, terraform, gde
---

<!-- Dev.to Publishing Note: Select the "Google Developer Experts" organization before publishing. -->

{% youtube lgXpJ5IzlJo %}

> **Series Overview**:
> - **Part 1**: *Learn Google Cloud by Playing a Cloud Guardians RPG* — the gamified learning experience, 36-floor real-scale HKDI & IVE (Lee Wai Lee) Campus / HKIIT, Living GCP Architecture World, Buddy Trails, 19 Cloud Arcade mini-games, 4-trial capture battles, all 5 off-thread Gemma 4 E2B WebGPU use cases (Battle AI Tutor, Live Battle Narrator, 203 Floor-Aware NPCs, Multi-Turn Trainer Stylist with `apply_trainer_look` tool calling & GCP-Styled Name Generator), campus Easter eggs, and classroom Exam Mode.
> - **Part 2 (this post)**: *Inside HKIIT Cloud Guardians* — the Hong Kong campus room, Firebase admission, durable grading, all 5 on-device Gemma 4 E2B Web Worker RPC flows + deterministic fallbacks, and verification.
> - **Part 3**: *Why We Built a 6-Agent, 4-Loop GCP Learning Exercise Generator* — how tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK — 6-Agent BaseAgent Streaming, Native SkillToolset, FinOps & Lean MCP* — `BaseAgent` 6-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle & `$80` Scale-Up — 6-Agent Prompts, 16 Artifacts & 226 Verified Labs* — real prompts, all 16 output artifacts, and live `$80` (`93.7%` pass rate) scale-up benchmarks.

## TL;DR

- **Two different lifetimes:** A Cloud Run WebSocket shares nearby avatars while classmates are connected. Cloud Workflows can wait for a student to finish a practical without keeping a grading worker running. Closing the socket only affects the first path.
- **Off-thread Gemma 4 E2B WebGPU (`web-game/local-ai-worker.js` — 5 Use Cases):** A **Classic Web Worker** runs LiteRT-LM WebGPU + OPFS caching completely off the UI thread (`4.19s` warm boot, `47–60 FPS`, `p95 19ms` frame time on Intel Gen-12LP)—powering the **Battle AI Tutor (`0% XP` penalty)**, **Multi-Turn Trainer Stylist (`preface.tools`: `apply_trainer_look`)**, **GCP-Styled Name Generator (`suggestTrainerNames` + 3-layer dedup)**, **203 Floor-Aware Campus NPCs (`SamplerType.TOP_P`)**, and **Live Battle Narrator**, each backed by a deterministic zero-latency manual/offline fallback.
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

> [!TIP]
> **Watch it live (`00:44`–`03:00`):** [HKIIT Cloud Guardians Full Showcase — Chapter 1: Real GCP Lab Battle, Gemma 4 AI Tutor & Deploy Token Certification (`https://youtu.be/lgXpJ5IzlJo?t=44`)](https://youtu.be/lgXpJ5IzlJo?t=44) shows the real Trial 1 `404` failure, Gemma 4 log decoding, live GCP Console fix, Trial 2 pass, cleanup, and the full sanitized `Log & Flow` timeline end to end.

***

## 2. Making Firebase Safe for a Public GitHub Repo

Hosting a static web game with Firebase in a public repo requires defense-in-depth at every layer:

1. **Isolated Random-Suffixed Projects (`terraform/main.tf`)**:
    - `google_project.host` (`<host_project_prefix>-<random_hex>`) is created fresh with `deletion_policy = "DELETE"`, zero hardcoded personal project IDs or billing IDs. An optional `google_project.sandbox` is disabled by default (`create_sandbox_project = false`) since students connect their own isolated sandbox projects.
2. **Referrer + API-Restricted Browser Key (`google_apikeys_key`)**:
    - Terraform provisions a restricted key locked to `https://<site-id>.web.app/*` and `https://<site-id>.firebaseapp.com/*` referrers, and restricted exclusively to `identitytoolkit.googleapis.com` and `securetoken.googleapis.com`.
3. **Disabled Public Self-Signup (`allow_self_signup = false` default)**:
    - `google_identity_platform_config.default` sets `disabled_user_signup = true` unless explicitly enabled. Instructors provision strong-password (`>= 12` chars) trainer accounts via `scripts/create_firebase_trainer.py`.
4. **Deny-All `firestore.rules`**:
    - `allow read, write: if false;` ensures zero client-side Firestore SDK access is ever possible. All reads and writes go through `platform-api` via Cloud Run IAM (`roles/datastore.user`).
5. **Fail-Closed `K_SERVICE` Auth Guard**:
    - `platform-api` defaults `AUTH_MODE` to `"firebase"` and raises `RuntimeError` / HTTP `500` if insecure local auth is ever attempted on Cloud Run (`K_SERVICE` / `K_REVISION` set).
    - `web-game/app.js` stores tokens in `sessionStorage` (never `localStorage`), polls `GET /api/mission/status` with Bearer auth, and fails closed if `/api/auth/config` is unreachable.
6. **Server-Side Anti-Bypass, Anti-DoS & Safe Skip Controls**:
    - **CloudDex Fog-of-War**: Unseen tasks are redacted (`???`) in `GET /api/dex` and blocked on `GET /api/mission/brief` (`403`) in Game Mode.
    - **Encounter tickets**: `GET /api/overworld/spawns` mints time-limited encounter tokens using the host region's Secret Manager replica. `POST /api/mission/start` checks these separately from campus-room admission.
    - **Server-Side Tier Progression Gates**: Students unlock `beginner → intermediate → advanced` server-side in Game Mode (bypassed automatically when `exam_mode = true`).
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

Running a `2.0 GB` quantized LLM (`gemma-4-E2B-it-web.litertlm`) inside an active 60 FPS canvas RPG initially caused noticeable frame drops during WASM initialization, OPFS reads, and WebGPU shader compilation on the main thread. Moving the entire LiteRT-LM lifecycle into a dedicated Web Worker (`web-game/local-ai-worker.js`) eliminated main-thread freezes—delivering a **`4.19s` warm OPFS boot** and **`47–60 FPS` (`p95 19ms` frame time)** during live streaming inference on integrated **Chromium WebGPU (`intel gen-12lp`)**.

![Off-Thread On-Device Gemma 4 E2B WebGPU Architecture — All 5 Use Cases](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part2_gemma4_worker_gcp.jpg?v=2)
<figcaption>Classic Web Worker (local-ai-worker.js) isolating LiteRT-LM WASM, 2.0 GB OPFS streaming, persistent multi-turn preface.tools calling, and all 5 WebGPU capabilities from the 60 FPS main thread.</figcaption>

### All 5 On-Device Gemma 4 E2B Worker RPC Flows (+ Deterministic Fallbacks)

Every AI capability in `web-game/local-ai.js` communicates with `web-game/local-ai-worker.js` over a non-blocking `postMessage` queue (`genQueue`) and degrades gracefully to a zero-latency deterministic fallback if WebGPU is unavailable, blocked, or still downloading:

1. **Zero-Penalty Battle AI Tutor (`coachBattleTask` → `generate`, `temp: 0.45`)**:
   - Extracts actionable `E ...` / `FAILED` assertion lines from the latest `pytest` failure log and explains the underlying Google Cloud concept at **`0% XP` penalty**.
   - **Defense-in-depth non-spoiler guard:** Unless the student has explicitly unlocked the `-50% XP` Detailed Guide on the server (`guideUnlocked === true`), `instructionMd` is never passed to the worker and the system prompt strictly forbids `gcloud` CLI commands, Terraform code, or step-by-step click spoilers.
   - *Manual / Offline Fallback:* `buildOfflineGcpCoachReply()` in `web-game/gcp-catalog.js`.
2. **Multi-Turn Conversational Trainer Stylist with Native Tool Calling (`suggestTrainer` → `stylist_turn` / `stylist_reset`, `temp: 0.45`)**:
   - Instead of fragile single-turn JSON prompting, `local-ai-worker.js` maintains a persistent multi-turn **`stylistConv`** conversation initialized with LiteRT-LM's native **`preface.tools: [APPLY_TRAINER_LOOK_TOOL]`** (`apply_trainer_look` function schema in `web-game/trainer-stylist.js`).
   - Across follow-up turns (*"HKIIT Student with a beret" → "swap to cat headphones and make the jacket coral"*), Gemma 4 emits structured `tool_calls` (`preset`, `base`, `jacket`, `head`, `hair`, `pattern`, `gear`, `tone`, `reply`), receives a `role: "tool"` confirmation turn inside `stylistConv`, and updates the 16-frame (`4 directions × 4 walk frames`) procedural pixel-art sprite (`web-game/trainer-art.js`) across **11 campus role presets**, **12 hairstyles/hats**, **11 accessories**, **9 patterns**, **6 skin tones**, and custom hex colors.
   - The resulting appearance compiles into a bounded **31-byte recipe string** (`base.jacket.head.tone.pattern.hair.gear`, validated server-side by `TrainerAvatar` in `src/multiplayer/avatars.py`) that syncs live across the shared campus room (`PUT /api/trainer/appearance`) and can be customized anytime.
   - *Manual / Offline Fallback:* **11 Role Starters** + **Adjust by hand** dropdowns/color pickers + deterministic `localStylistDraft()` (including instant multi-turn `"undo"`).
3. **GCP-Styled Trainer Name Generator & 3-Layer Duplicate Guard (`suggestTrainerNames` → `generate`, `temp: 0.85`)**:
   - Located directly underneath the style controls (`#trainer-nickname`, with a `readonly` chip-selected input so arbitrary unmoderated text cannot be free-typed), `suggestTrainerNames` combines the player's **recent stylist chat history** (`history.slice(-4)`) and **final trainer style** (`trainerFields(id)`) to generate **5 clickable Google Cloud-flavored nicknames** (`<= 20` chars, combining **27 `GCP_PREFIXES`** like `Vertex`, `Spanner`, `BigQuery`, `Kube`, `Cloud`, `Eventarc`, `PubSub`, `Dataflow`, `Armor`, `Trace`, `Terraform`, `Autopilot`, `Gemma` with **40 `GCP_NOUNS`** like `Architect`, `Pioneer`, `Pilot`, `Scaler`, `Sentinel`, `Router`, `Shard`, `Runner`, `Builder`, `Agent`).
   - Clicking **🎲 Regenerate** (or changing any style trait/chat turn) streams fresh non-repeating picks while enforcing **3-layer duplicate username prevention**:
     1. `GET /api/trainer/names` pre-fetches taken lowercase names from Firestore `trainer_profiles` to exclude them from chip generation,
     2. `PUT /api/trainer/name` enforces case-insensitive uniqueness (`409 Conflict` if another student holds the name, automatically triggering a fresh chip regeneration), and
     3. `campus-room` (`Room.is_name_taken`) prevents live WebSocket peer nickname collisions—while keeping core gameplay, lab grading, and room admission 100% independent if a nickname is unset.
   - *Manual / Offline Fallback:* Deterministic style-, chat-, and nearest-RGB-matched `generateStyleNames()` across all `1,080` (`27 × 40`) pure GCP combinations.
4. **203 Floor-Aware Campus NPCs (`greetAsNpc` & `replyAsNpc` → `generate`, `temp: 0.88 / 0.65`)**:
   - Rotates through 8 greeting angles with randomized seeds (`SamplerType.TOP_P`) and grounds bilingual (English / Cantonese) conversations in the NPC's exact room, role, and `FLOOR_LORE_HINTS`.
   - *Manual / Offline Fallback:* Curated per-NPC `npc.dialogue` lines in `web-game/scenes.js` and `web-game/gcp-world-data.js`.
5. **Live Battle Narrator (`narrateBattleEvent` → `generate`, `temp: 0.60`)**:
   - Generates 1-sentence (`<= 24` words) play-by-play callouts for wild encounters, failed check counter-attacks, and Deploy Token captures.
   - *Manual / Offline Fallback:* `buildFallbackBattleCallout()` in `web-game/gcp-catalog.js`.

### Three Chromium + LiteRT-LM Web Worker Pitfalls We Solved

1. **Use a Classic Worker (`new Worker(...)`), NOT an ES Module Worker (`{ type: "module" }`):** Inside `@litert-lm/core`, `@litertjs/wasm-utils` loads its Emscripten helper using synchronous `importScripts()`, which throws inside ES Module Workers. Instantiating a **Classic Worker** lets `importScripts()` succeed while still allowing dynamic `await import(`${litertCdnBase}/+esm`)` to load the ESM bundle!
2. **Override `self.Module.locateFile` for Emscripten `.wasm` Resolution:** Inside a Worker there is no `document.currentScript.src`, so Emscripten tries to fetch `litertlm_wasm_internal.wasm` relative to `self.location` (producing a 404 on Firebase Hosting). Defining `self.Module.locateFile` before calling `loadLiteRtLm(wasmBase)` cleanly redirects every `.wasm` request to the CDN `/wasm/` path.
3. **Pass Exact LiteRT-LM `SamplerType.TOP_P` Proto Field Names (`k`, `p`, `temperature`, `seed`):** Passing JavaScript-idiomatic camelCase keys (`topK`, `topP`) silently leaves the protobuf fields unset (`0`), causing the WASM sampler to return `token_id = -1` and abort with `Aborted()`. Supplying exact proto field names plus a randomized `seed` per request powers always-fresh NPC greetings, GCP trainer names, and tutor replies with zero WASM crashes:

```javascript
// web-game/local-ai-worker.js (Classic Worker: supports importScripts + dynamic ESM import + preface.tools)
const mod = await import(/* @vite-ignore */ `${litertCdnBase}/+esm`);
const wasmBase = `${litertCdnBase}/wasm/`;
self.Module = {
  locateFile: (path) => (/^https?:\/\//i.test(path) ? path : `${wasmBase}${path}`),
};
await mod.loadLiteRtLm(wasmBase);

// Exact LiteRT-LM protobuf fields (NOT camelCase topK/topP, which crashes WASM with token_id = -1!)
const samplerParams = {
  type: mod.SamplerType.TOP_P,
  k: 40,
  p: 0.92,
  temperature: temp,
  seed: Math.floor(Math.random() * 0x7fffffff),
};

// Persistent multi-turn Trainer Stylist session with native apply_trainer_look tool declaration
stylistConv = await rawEngine.createConversation({
  preface: {
    messages: [{ role: "system", content: opts.systemPrompt }],
    tools: [APPLY_TRAINER_LOOK_TOOL],
    extra_context: { enable_thinking: false },
  },
  sessionConfig: { maxOutputTokens: 160, samplerParams },
});
```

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

The table models **100 students × 20 labs/month** on the former `us-central1` + `nam5` architecture. It is **not a Hong Kong price quote** and includes **no multiplayer time or egress**. For HK, price grading at `asia-east2` rates and add room usage: 30 concurrent sockets sharing one instance for 45 minutes are about 45 active instance-minutes, not 30 separately billed instances. Fewer movement frames reduce bandwidth, but do not stop Cloud Run billing while a socket is open.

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

Three practical classroom FinOps takeaways from running this stack (full formulas in [`docs/RUNNING_COST_100_STUDENTS.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/RUNNING_COST_100_STUDENTS.md)):

1. **On-Device Gemma 4 Eliminates LLM Token Risk**: Running Gemma 4 E2B locally in the browser keeps thousands of monthly tutor and NPC prompts at **`$0.00`** instead of `$15–$60+/month` in cloud LLM API calls—with zero risk of a student script draining an instructor's Vertex AI quota.
2. **Raise `max_instance_count` for Live Exams at `$0` Idle Cost**: Default `grader_worker_max_instances = 10` works for asynchronous homework, while a 100-student synchronized exam benefits from `grader_worker_max_instances = 35` and `platform_api_max_instances = 10`. Under Cloud Run request-based billing (`min = 0`), higher max concurrency adds zero idle cost.
3. **Use Dedicated Sandbox Projects (Education Grants / Event Credits):** This platform is built for throwaway sandbox projects funded by **Google Cloud Education Grants (Teaching Credits)**, **Cloud Study Jams**, **DevFest Buildathons**, or **hackathons**—never production accounts. While `grader-worker` automatically tears down Terraform lab resources (`~$0.00–$0.10/student/month`), the #1 real cost risk is a student manually creating non-Terraform resources (Cloud SQL, GKE, Cloud NAT, or large VMs) in the Console. Pair 1-to-1 student sandbox isolation with GCP Billing Budget Alerts—and add an Artifact Registry cleanup policy keeping the latest 2 image versions to bring idle host cost to **`$0.00/month`**.

***

## 7. Instructor Admin Console, Time-Ranked Excel Export & GCS-Only Forensic Logs

For graded university courses, completion alone isn't always enough—instructors need fair **speed-order ranking**, **full pass/fail audit trails**, and **academic-integrity telemetry** without bloating Firestore costs.

![Instructor Admin, Time-Ranked Scoring & GCS-Only Forensic Pipeline — GCP-style architecture diagram](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part2_admin_forensics_gcp.jpg)
<figcaption>Zero raw Pytest logs in Firestore — full .html and .log artifacts stay in GCS (180d TTL) while time-ranked scoring and cross-student forensic flags run in Cloud Run RAM.</figcaption>

![Instructor Admin Console fail-closed sign-in gate](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_08_admin_signin.png)
<figcaption>Fail-closed Instructor Admin Console (/admin.html) protected by ADMIN_EMAILS, CSP, and X-Frame-Options: DENY.</figcaption>

- **Instructor access:** On the hosted game, the API checks the verified identity against `ADMIN_EMAILS`, `ADMIN_UIDS`, or the `admin: true` custom claim. Signing in as a student does not grant permission to open the room, pause submissions or unlock a lab. The API can read the Firebase roster but cannot edit Firebase accounts.
- **Modular Codebase**: Shared zip-slip safe pack extraction lives in `src/common/pack_zip.py` (used by both `platform-api` and `grader-worker`), `/api/admin/*` lives in `src/platform_api/routes/admin.py`, **paginated Admin tables** (`25`/`50`/`100`/`250` rows/page; exports still include all matched rows) keep large cohorts snappy, and `web-game/app.js` + `admin.js` directly import the unit-tested pure helpers from `web-game/utils.js`. Audio in `web-game/sound-engine.js` auto-mutes/suspends on window `blur` and `hidden`.
- **Completion-Time Ranked Final Marks**: First student to complete each task earns `+weight × base_mark` (configurable `0%`–`50%` in `/admin.html`, default `+25%`), scaling linearly down to `0%` for the last passer; leaderboard ties break by earliest `last_completed_at`.
- **Full Pytest Logs in GCS Only (Never Firestore DB)**: `grader-worker` writes both the paired `pytest-html` report (`.html`) and full untruncated stdout/stderr (`.log`) directly to GCS (`180-day` retention) using its existing `roles/storage.objectAdmin` role—keeping `platform-api` strictly read-only (`roles/storage.objectViewer`). Firestore `trial_logs` holds only compact metadata, telemetry counters, a 12-char normalized `error_signature`, a `<=240`-char preview, and GCS object pointers signed via V4 URLs on demand.
- **Cross-Student Forensic Correlation (Zero Extra DB Writes)**: `web-game/app.js` attaches lightweight behavior counters (`brief_copy_count`, `brief_copy_chars`, `tab_switches`, `focus_away_sec`, `console_link_clicks`, `ai_tutor_asks`) directly to `POST /api/mission/submit`. At export time, Cloud Run computes 6 flags in RAM: `ultra_fast_solve`, `brief_copied_full`, `zero_console_quick_pass`, `burst_peer_pass`, `shared_error_signature`, and `same_device_fingerprint`.
- **Zero-Dependency 3-Sheet Excel (`.xlsx`) Export**: `src/platform_api/grades.py` builds standards-compliant OOXML `.xlsx` workbooks (`Final Grades`, `Per-Task Marks`, and `All Trials & Forensics`) with frozen headers, auto-filters, native numeric cells, and spreadsheet formula-injection neutralization—accessible from `/admin.html`, `/api/admin/grades?format=xlsx`, or `scripts/export_grades.py --format xlsx`.

***

## 8. Automated Verification & CI

- **Room and assessment tests:** `tests/test_multiplayer.py` exercises admission, expiry, consent, disconnect and message delivery with an observer present. Separate Python suites exercise the Firestore store, grader, workflow and gradebook.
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
