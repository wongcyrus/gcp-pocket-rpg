---
title: "Part 2: Inside HKIIT Cloud Guardians — WebSockets for Classmates, Workflows for Grades"
published: false
description: "Under the hood of HKIIT Cloud Guardians: Cloud Run WebSockets for nearby avatars without Firestore writes, durable Cloud Workflows + pytest grading, zero-key Cloud Shell IAM, 100-student FinOps, and the /admin.html gradebook."
series: "HKIIT Cloud Guardians & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/cover_hkiit_cloud_guardians_arch.jpg?v=3
tags: googlecloud, gcp, terraform, gde
---

<!-- Dev.to Publishing Note: Select the "Google Developer Experts" organization before publishing. -->

> **7-Part Series Roadmap**:
> - **Part 1** — *Introduce & Showcase*: classroom problem, 36-floor shared campus RPG, and all 4 real Firestore score paths ([Full `5:40` Demo](https://youtu.be/o6ftj8GZlwA) · [All 15 Videos](https://www.youtube.com/playlist?list=PLNSMDTV0RoT4)).
> - **Part 2 (this post)** — *Cloud Architecture & FinOps*: WebSockets (`campus-room`) vs. Cloud Workflows grading, Firebase & zero-key IAM hardening, 36-floor blueprint engine, classroom costs, `/admin.html`, and CI.
> - **Parts 3–5** — *Autonomous Lab Factory*: 6-agent, 4-loop Google ADK exercise generator, native `SkillToolset`, FinOps callbacks, and `$80` (`93.7%` pass) scale-up to 226 verified labs.
> - **Part 6** — *On-Device Gemma 4 & Voice Oral Defense*: Classic Web Worker OPFS architecture (5 UX features at `$0` cloud spend) + 100% server-side `gemini-decision-2` oral grading & 4-layer anti-cheat.
> - **Part 7** — *ADK Oral Question Bank Generator*: 4-agent cyclic graph with Developer Knowledge MCP + 21 skills (`$3.84` for 35 GCP services).

## TL;DR

- **Two Separate Lifetimes:** A dedicated Cloud Run WebSocket service (`campus-room`) holds ephemeral classmate positions and consent-based private chat in RAM — **never writing movement or chat to Firestore**. Official grades persist strictly server-side through `platform-api` across 4 Firestore collections (`marks`, `concept_completions`, `quiz_completions`, `arcade_completions`).
- **Durable `$0`-Idle Grading:** `Cloud Workflows` orchestrates `setup → readiness → up to 4 student retries → guaranteed cleanup` against each student's isolated GCP sandbox, suspending at `$0` idle cost while students debug in Cloud Console.
- **Public-Repo Security:** Referrer-restricted Firebase keys, deny-all `firestore.rules`, fail-closed `K_SERVICE` auth guard, zero-key Cloud Shell IAM onboarding with permanent `project_history` anti-reuse locks, and GCS-only forensic logs.
- **Predictable Classroom FinOps:** Scale-to-zero Cloud Run (`min = 0`) keeps a 100-student cohort at **`~$0.15 / student / month`** on the US baseline (plus active HK socket-minutes when `campus-room` is open).

![TL;DR Infographic showing 5-step grading pipeline, 6 security controls, 100-student cost table, and reliability checks](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/tldr_part2_security_finops.jpg)
<figcaption>Core grading pipeline, defense-in-depth controls, and 100-student runtime cost model.</figcaption>

In **Part 1**, we introduced the classroom problem and player experience. Now let's go straight into the production engineering: how we run real-time multiplayer without database write amplification, grade live student GCP projects durably, harden Firebase for a public GitHub repo, and keep 100-student classroom costs predictable.

![HKIIT Cloud Guardians full architecture diagram](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/arch_hkiit_cloud_guardians.jpg)
<figcaption>Assessment path connecting Firebase Hosting, Cloud Run, Cloud Workflows, Firestore, and isolated student sandboxes. No classmate presence traffic traverses the grading workflow.</figcaption>

***

## 1. Why Walking Across a Floor Should Never Write to a Database

If 30 students walk across G/F Plaza at 10 Hz, writing tile updates to Firestore would generate 18,000 writes/minute of throwaway data. Instead, we split **ephemeral presence** from **durable grades**:

- **Local Canvas + Throttled Intent:** The browser moves immediately and sends only start, stop, turn, or room-change events (plus a ~1 Hz drift correction while walking).
- **In-Memory `campus-room` (Cloud Run WebSockets):** Holds positions in RAM, diffs every `250 ms`, and pushes each client only its **nearest 8 classmates** in the same game, floor, and room.
- **Two Separate Tokens:** Joining the map requires a 30-second, single-use **room ticket** issued by `platform-api` (sent in the first WebSocket frame, never in a URL). Starting **`Private chat`** requires an out-of-band short-lived invite code + explicit acceptance from the creator; walking out of the room ends the chat, with zero saved transcript.
- **Zero Privilege Overlap:** The `campus-room` service account has **no Firestore or grading IAM role**. If the room restarts or is closed (e.g., during Exam Mode), labs and HTTPS grade reports continue unaffected.

### Live Hong Kong (`asia-east2`) 100-Client Load Measurement

We connected **100 simulated students** (real Firebase accounts + WebSockets) across two games (`game01`, `game02`) and two spaces (`G/F Plaza`, `A004`), placing students at identical coordinates across isolated worlds to verify boundary isolation:

| Client-Side Metric (100 Concurrent WebSockets, `asia-east2`) | Measured Result |
| :--- | :--- |
| Join latency (appearance save → ticket → ready socket) | **p95: `531 ms`** |
| Update fan-out across nearest 8 avatars (`800` observations) | **p95: `234 ms`** (max `265 ms`) |
| Total presence payload across all 100 clients (`900` frames) | **`685,004` bytes** (zero cross-room leaks) |

*(Full edge-case checklist and room architecture in [`docs/ONLINE_CAMPUS_DESIGN.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/ONLINE_CAMPUS_DESIGN.md).)*

***

## 2. Durable Grading Architecture: Cloud Workflows + Cloud Run

Long-running Terraform provisions (`30–120s`) and multi-minute Console debugging cannot live inside a synchronous HTTP request. `platform-api` starts a **Cloud Workflows** execution (`src/workflows/grader_workflow.yaml`) that orchestrates the entire lifecycle durably at `$0` idle cost (full spec in [`docs/CLOUD_WORKFLOWS_DESIGN.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/CLOUD_WORKFLOWS_DESIGN.md)):

![Durable Cloud Workflows Grader State Machine](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/workflows_state_machine_gcp.jpg)
<figcaption>Cloud Workflows state machine suspending at $0 idle cost while students debug in Google Cloud Console.</figcaption>

> **Why this design? (Cloud Workflows vs. Plain HTTP Grading Loops):** Plain HTTP requests time out, idle containers get evicted mid-lab, and failed retries strand student resources. **Cloud Workflows** suspends at `$0` idle cost during student debugging, provides durable per-step retries and execution forensics, and guarantees `phase_cleanup` executes even after timeouts or skips.

Key production-hardening choices in `src/grader_worker/app.py` and `grader_workflow.yaml`:

- **OIDC-Only Service Calls:** Every workflow step calls `grader-worker` and `platform-api` with Cloud Run IAM OIDC tokens.
- **Single-Use Callback Retry Loop (`max_trials = 4`):** On each failed trial (`trial_count < 4`), the workflow mints a brand-new callback URL, posts `status: "ready"`, truncated `failure_detail` (`--tb=short`, `<= 6000` chars), and `report_object` to `platform-api`, and suspends until the student resubmits.
- **Practical Check Evidence Guard (`check_runner.py` / `no_checks`):** Prevents false passes when all `pytest` cases are skipped or `xfail` — requires at least one ordinary passing test call; otherwise exits `5`, skips retries straight to cleanup, and leaves marks unchanged.
- **Self-Healing `404` Callback & Guarded Cleanup:** `platform-api` retries a `404` callback race once after `0.8s`; permanently expired callbacks release `active_locks/{user_id}` immediately (`410 Gone`). `phase_cleanup` runs inside `try / except` so even a cleanup error still releases the student's lock, while `setup`/`ready` upload partial `.tfstate` in a `finally:` block so timeouts never strand resources.
- **Clean Player Skip (`check_skip_action`):** Giving up sends `{"action": "skip"}`, jumps directly to `run_cleanup_safely`, and exits cleanly without triggering false workflow outage alerts.

![Live Complete 11-Step Execution Flow](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_06_battle_caught_flow.png)
<figcaption>Live Cloud Workflows timeline: Prepare Lab (14.9s) → Readiness (2.5s) → Trial 1 Fail (73.3s) → Trial 2 Pass (3.1s) → Cleanup (11.0s) → Caught!</figcaption>

***

## 3. Public-Repo Security & Zero-Key Cloud Shell Onboarding

Hosting the platform open-source on GitHub requires defense-in-depth at every boundary:

1. **Isolated Host vs. Private Production Bank:** `terraform/main.tf` provisions random-suffixed host projects (`<prefix>-<random_hex>`) with zero hardcoded project or billing IDs. Running graded cohorts in a separate GCP project backed by a private GCS task-pack bucket ensures production `answer.tf` solutions and oral rubrics never touch public source control.
2. **Firebase Hardening:** Terraform locks the browser API key (`google_apikeys_key`) to `https://<site-id>.web.app/*` referrers and only Identity Toolkit + Secure Token APIs; `disabled_user_signup = true` disables public self-signup (`scripts/create_firebase_trainer.py` provisions `>= 12`-char accounts); `firestore.rules` is strictly `allow read, write: if false;` (all DB traffic flows through `platform-api` IAM).
3. **Fail-Closed Auth & Atomic Locks:** `platform-api` raises `RuntimeError` if insecure local auth is ever attempted on Cloud Run (`K_SERVICE` set). `web-game/app.js` keeps tokens in `sessionStorage` only. `@firestore.transactional` `active_locks/{user_id}` enforces at most **1 active mission per student** (`409 Conflict`), paired with persistent `rate_limits/{user_id}` cooldowns (`60s` skip, `30s` fail, `15s` submit, `3` starts / 10 min, `20` starts / 24h).
4. **Zero-Key Cloud Shell Onboarding & Permanent `project_history` Lock:** Students never download a service-account JSON key. Running the personal Cloud Shell script applies a trainer-specific project label (`cloud-guardians-trainer`) and grants `roles/editor` + `roles/resourcemanager.projectIamAdmin` to the grader on their disposable sandbox. Clicking **Verify & connect** triggers `grader-worker /verify-project` (`GET /v3/projects/{id}` + `:testIamPermissions`), and an atomic Firestore transaction claims `project_history/{project_id}` permanently so no second student can ever reuse that project ID (`409 Conflict`).
5. **Hardened Static Hosting & Decoupled Task Packs:** `scripts/deploy_firebase_hosting.py` (Python stdlib only) deploys `web-game/` with strict `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Permissions-Policy`. Zero task IDs are hardcoded in game code — each pack ships its own `game_manifest.json` (`187+` live-verified tasks today).

> **On-Device AI & 4-Layer Anti-Cheat (Deep Dive in [Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)):** All 5 ungraded UX AI features (Battle Tutor, Trainer Stylist, Name Picker, 203 NPCs, Narrator) run off-thread in a **Classic Web Worker** via **Gemma 4 E2B WebGPU** (`$0` cloud LLM cost, `47–60 FPS` UI), while official oral, concept, and arcade marks run **100% server-side** with SHA-256 voice audio hash anti-sharing, server-only concept catalog validation, signed single-use arcade `run_token`s, and a `$0.05/day` per-student Gemini spend cap.

***

## 4. Data-Driven 36-Floor Campus Engine & Blueprint Pipeline

Separating geometry, collision, and GCP domain metadata into zero-DOM ES modules lets the exact same code run in both Chromium and Node unit tests:

- **`web-game/scenes.js` & `room-furniture.js`:** Declaratively builds all **36 floors**, **258 rooms**, **59 lifts**, **5 sky bridges**, and **`5,138` solid 1-to-1 visual ↔ hitbox collision tiles** (`1,551` furniture items + `198` campus props).
- **`web-game/campus-path.js`:** Unified BFS pathfinder for click-to-walk, **Auto-Navigation (`🏃 Run to ...`)**, and **Buddy Trails (`findCardTrail`)**.
- **`scripts/export_campus_maps.mjs`:** Automatically renders all 36 floor blueprints and a 13-floor **Official Campus Plan vs. Game Architecture Overlay Diff** (`docs/campus-maps/`):

![Official Source vs Game Architectural Overlay Diff across all 13 physical campus floors](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/campus-maps/OVERVIEW_SOURCE_VS_GAME_OVERLAY.png)
<figcaption>Automated 13-floor Official Source-vs-Game Architectural Overlay Diff generated by scripts/export_campus_maps.mjs.</figcaption>

***

## 5. Classroom Runtime FinOps (100 Active Students)

*(One-time ADK curriculum generation costs — `$0.26–$0.77/lab` and `$3.84` for all 35 oral services — are benchmarked in **[Part 5](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART3_CYCLE_AND_BENCHMARKS.md)** and **[Part 7](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART4_ORAL_QUESTION_GENERATOR.md)**.)*

The table below models **100 students × 20 labs/month (`2,000` graded runs)** on the historical `us-central1` + `nam5` baseline (excluding optional `campus-room` socket time; for Hong Kong `asia-east2`, price grading at regional rates and add active room instance-minutes — 30 concurrent sockets sharing one instance for 45 min = ~45 active instance-minutes):

| Service | 100-Student Monthly Usage (2,000 Labs) | Idle / mo | With Free Tier | Pure Pay-As-You-Go |
| :--- | :--- | ---: | ---: | ---: |
| **Cloud Run (`grader-worker`, 2 vCPU / 2 GiB)** | `720k` vCPU-s, `720k` GiB-s, `10k` reqs | `$0.00` | `$13.86`* | `$19.08` |
| **Cloud Run (`platform-api`, 1 vCPU / 512 MiB)** | `18k` vCPU-s, `9k` GiB-s, `120k` reqs | `$0.00` | `$0.45`* | `$0.50` |
| **Cloud Workflows (`grader-state-machine`)** | `~48k` internal + `~16k` HTTP steps (`$0` wait) | `$0.00` | `$0.78` | `$0.88` |
| **Firestore, Hosting, Identity, GCS, Logs & AR** | `~4k` reads/day, `~3.5 GB` transfer, `~0.5 GB` reports | `$0.06` | `$0.06` | `$0.85` |
| **On-Device Gemma 4 E2B WebGPU (5 UX Features)** | `~6,000+` local prompts/mo (`0` Cloud AI calls) | `$0.00` | `$0.00` | `$0.00` |
| **Host Platform Total** | **100 Students · `~$0.15 / student / mo`** | **`$0.06`** | **`$15.15`** | **`$21.31`** |

*\*Combined Cloud Run Always Free tier (`180k` vCPU-s, `360k` GiB-s, `2M` requests) reduces gross `$19.58` compute to `$14.31` net.*

> **Why this design? (Scale-to-Zero Cloud Run `min = 0` for Classroom FinOps):** Academic traffic is intensely bursty — 100 students during a 2-hour lab, zero overnight. Running all Cloud Run services at `min = 0` (and raising `grader_worker_max_instances = 35` for live exams) keeps idle spend near `$0` while bursting cleanly on demand. Pair 1-to-1 student Education Grant sandboxes with Billing Budget Alerts to guard against manual Console resources (Cloud SQL/GKE/NAT). Full formulas in [`docs/RUNNING_COST_100_STUDENTS.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/RUNNING_COST_100_STUDENTS.md).

***

## 6. Instructor Admin Console, Forensic Gradebook & Automated CI

![Instructor Admin, Time-Ranked Scoring & GCS-Only Forensic Pipeline](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part2_admin_forensics_gcp.jpg?v=2)
<figcaption>Zero raw Pytest logs in Firestore — full .html and .log artifacts stay in GCS (180d TTL) while time-ranked scoring and 6 behavioral integrity flags compute in Cloud Run RAM.</figcaption>

- **Fail-Closed `/admin.html`:** Gated by `ADMIN_EMAILS` / `ADMIN_UIDS` / `admin: true` custom claim; includes paginated cohort tables (`25`/`50`/`100`/`250`), the one-click **`Open` / `Close`** campus room toggle, **Exam Mode**, **Oral Round/Epoch rotation (`Round 1/2/3`)**, and live per-student **`💸 Gemini Spend`**.
- **GCS-Only Logs & 7-Sheet `.xlsx` Export:** `grader-worker` writes full `pytest-html` (`.html`) and stdout/stderr (`.log`) to GCS (`180d` TTL), keeping `platform-api` read-only (`roles/storage.objectViewer`). `src/platform_api/grades.py` exports standards-compliant OOXML `.xlsx` workbooks (`Final Grades`, `Per-Task Marks`, `Oral Defense Marks`, `GCP Concepts Spoken`, `GCP Arcade Marks`, `Gemini Spend`, `All Trials & Forensics`) with completion-time ranking (`+25%` configurable bonus), 6 RAM-computed integrity flags (`ultra_fast_solve`, `brief_copied_full`, `zero_console_quick_pass`, `burst_peer_pass`, `shared_error_signature`, `same_device_fingerprint`), and formula-injection neutralization.
- **Automated Verification (`277` Offline Unit Tests + Live E2E):**
  - **`pytest -q` (`172 passed`):** Store transactions, Cloud Workflows grader, multiplayer admission/consent, gradebook, and all 4 anti-cheat layers.
  - **`node --test tests/*.test.mjs` (`105 passed`):** Full-campus BFS reachability across all `36` floors / `258` rooms / `5,138` solid tiles, 3D lift alignment, Worker Gemma 4 lifecycle, and asset/apolitical guards.
  - **Live E2E & CI:** GitHub Actions runs Python coverage, Node tests, Playwright 3-client room tests, and Terraform plan validation; live HK suites verify `gemini-decision-2` (`8/8 PASS`), 4-layer anti-cheat (`17/17 PASS`), and full real-GCP grading + cleanup.

***

**Source code:** [github.com/wongcyrus/hkiit-cloud-guardians](https://github.com/wongcyrus/hkiit-cloud-guardians) (original engine/infrastructure under MIT; asset ownership & Google Cloud trademark non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/NOTICE.md)).

**Next in the series:** **[Part 3: Why We Built a 6-Agent, 4-Loop GCP Learning Exercise Generator](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART1_ARCHITECTURE.md)** explains how Google ADK autonomously generates and live-verifies all `187+`–`226` Terraform + `pytest` tasks powering the game!
