<p align="center">
  <img src="./docs/images/logo_gcp_pocket_rpg.jpg" alt="GCP Pocket Monster RPG Logo" width="160" />
</p>

# GCP Pocket Monster RPG

[![CI](https://github.com/wongcyrus/gcp-pocket-rpg/actions/workflows/ci.yml/badge.svg)](https://github.com/wongcyrus/gcp-pocket-rpg/actions/workflows/ci.yml)

![GCP Pocket Monster RPG Cover](./docs/images/cover_gcp_pocket_rpg.jpg)

### Watch the Full Showcase, Setup & Gameplay Demos

| Full 6-Min Showcase (EN · 粵語 · 國語) | Setup & Connect GCP Project (Cloud Shell + IAM) | Quick Battle Clip (1m 12s) |
| :---: | :---: | :---: |
| [![GCP Pocket Monster RPG Full Showcase (HKDI & IVE Lee Wai Lee Campus + Gemma 4 + ADK)](https://img.youtube.com/vi/e6G1h-YtfO0/hqdefault.jpg)](https://youtu.be/e6G1h-YtfO0) | [![GCP Pocket Monster RPG: Setup & Connect Your Google Cloud Project (Cloud Shell + IAM)](https://img.youtube.com/vi/o308qUcSZ5Y/hqdefault.jpg)](https://youtu.be/o308qUcSZ5Y) | [![Live GCP Pocket RPG Demo: Catching Pidgey with Gemma 4 & Cloud Workflows](https://img.youtube.com/vi/cOU2Y6K7hd4/hqdefault.jpg)](https://youtu.be/cOU2Y6K7hd4) |
| **[Full Showcase → `youtu.be/e6G1h-YtfO0`](https://youtu.be/e6G1h-YtfO0)** | **[Setup Walkthrough → `youtu.be/o308qUcSZ5Y`](https://youtu.be/o308qUcSZ5Y)** | **[Quick Battle Clip → `youtu.be/cOU2Y6K7hd4`](https://youtu.be/cOU2Y6K7hd4)** |

- **Full 6-Min Showcase (Multi-Language Audio — English / Cantonese / Mandarin):** [GCP Pocket Monster RPG: HKDI & IVE (Lee Wai Lee) Campus, Gemma 4 AI Tutor, 11 Cloud Arcade Mini-Games & Google ADK 6-Agent Lab Factory](https://youtu.be/e6G1h-YtfO0)
- **Setup video:** [GCP Pocket Monster RPG: Setup & Connect Your Google Cloud Project (Cloud Shell + IAM)](https://youtu.be/o308qUcSZ5Y)
- **Quick battle clip:** real Artifact Registry encounter (`Caterpie` vs wild `Pidgey`): branded splash screen, Trial 1 live `404` failure decoded by on-device Gemma 4 (`0% XP` penalty), Trial 2 pass + catch animation, full `Log & Flow` execution timeline, and unlocked partners.

A playable Pokémon FireRed-style 2.5D top-down Google Cloud lab RPG set across a real-scale **36-floor, 256-room HKDI & IVE (Lee Wai Lee) / HKIIT campus**, where every wild encounter is a real, live Google Cloud engineering challenge graded by **Cloud Workflows**, **Cloud Run**, **Terraform**, and **pytest**, paired with an **off-thread on-device Gemma 4 E2B Classic Web Worker AI** (`0% XP` penalty, `$0` API cost).

![GCP Pocket Monster RPG Architecture](./docs/images/arch_gcp_pocket_rpg.jpg)

---

## Core Features

### 1. 36-Floor, 256-Room HKDI & IVE (Lee Wai Lee) / HKIIT Real-Scale Campus
- **Architectural Scale & Navigation** ([36-Floor Architectural Blueprints & Source-vs-Game Overlay Diff](./docs/campus-maps/README.md)):
  - **36 Floors & 256 Walled Rooms**: **6 unified `112×78` connected floors** (`G/F`, `1/F`, `2/F`, `7/F`, `8/F`, `9/F`) + **30 independent `76×54` towers/wings** (**24** HKDI standalone towers & mezzanines `M/F (B)`, `M/F (CD)`, `2C–6D`, `10A–10D` + **6** IVE/HKIIT floors `M/F`, `LW3–LW6M`).
  - **Realistic Vertical & Cross-Building Circulation**: **59 single 4-way directional lifts** with 3D vertical shaft alignment (`±4` tiles across unified floors) and strict position-aware two-building lift isolation (zero `HKDI ↔ IVE` lift teleports), **5 animated Sky Link-Bridges**, HKDI's iconic 60m open-air **Sky Escalator** (`G/F → 1/F → 7/F`), and interactive 360° Marzipano lab tours (`LW332`, `C822`, `B004`).
  - **Physical Collision & Furnished Interiors**: **2,475 solid collision tiles** (`198` wall-hugging campus props + `1,551` indoor room furniture pieces in `web-game/room-furniture.js`), 100% BFS-reachable across all 36 floors.
- **Living Google Cloud Architecture World (`web-game/gcp-world-data.js`)**:
  - **Floor GCP Domains & Zonal Mapping**: Every floor maps to a live Google Cloud domain, with HKDI **Towers A/B/C/D modeled as GCP Zones `a/b/c/d`** and animated sky-bridge data conduits connecting HKDI & IVE (Lee Wai Lee).
  - **Interactive Study Objects**: **101 collectible GCP Concept Flashcards** tracked in CloudDex's **`📘 GCP Concepts`** tab, **24 interactive GCP Scenario Micro-Quiz Kiosks**, **51 holographic SVG service landmarks**, **36 crisp Google Cloud Product SVG icons** (`web-game/assets/gcp-icons/*.svg`), **64 custom transparent 16-bit campus pixel-art sprites** (`web-game/assets/campus-sprites/`), and **8 seamless architectural tiles**.
- **Dynamic Floor-Habitat & Room-Spread CloudMon Spawning**:
  - 386 Gen 1–3 Pokémon sprites organized into **6 Canon Base Stat Total (BST) Power Tiers** (`Tier 0` GCP 101 starters → `Tier 5` Legendaries), dynamically distributed into matching GCP floor habitats & campus rooms with a **Room-Aware `NEARBY RADAR`** and CloudDex habitat badges.
  - **Zero hardcoded task IDs in the game engine**: Static task-to-CloudMon pins (`pokemon_id`, `power_tier`, `starter_rank`, `realm`) live inside each task pack's `tests/<game>/game_manifest.json` (synced via [scripts/sync_game_manifest.py](./scripts/sync_game_manifest.py)) with automatic fallback to `metadata.json` and deterministic BST hashing—see [docs/TASK_PACK_MANIFEST.md](./docs/TASK_PACK_MANIFEST.md).
- **Desktop Controls & Running Shoes**:
  - **`WASD` / `Arrow Keys`**: Physical `e.code` movement checked before `e.isComposing` (so Chinese/Japanese IME never blocks walking) with a stuck-key auto-release watchdog (`blur` / `visibilitychange` / `pointerdown` guards).
  - **Running Shoes (`2×` Speed)**: Hold **`Shift`** to sprint (`12 px/frame`), or press **`R`** / click the HUD **`⚡ Run` / `👟 Walk`** button to toggle persistent Auto-Run (`localStorage`).
  - **Mouse Click-to-Walk & Click-to-Interact**: 4-directional BFS pathfinding to any walkable tile, Lift/Escalator, NPC, CloudStop, GCP Landmark, Flashcard, Lore Scroll, or roaming CloudMon.
  - **Shortcuts**: **`Space` / `Enter`** interact · **`M`** open CloudDex · **`Esc`** close any active modal or NPC chat.
- **Easter Eggs & Campus Lore** ([Full Easter Eggs & Campus Lore Guide](./docs/EASTER_EGGS.md)):
  - **8 Hidden HKDI & IVE (Lee Wai Lee) Campus Lore Scrolls** (`+25 Bonus XP` each, tracked in CloudDex **`📘 GCP Concepts` → `🥚 Campus Lore Easter Eggs (X / 8)`**), plus **4 Playful Interactive Secrets**: **Konami Code** (`↑↑↓↓←→←→BA` → **👑 Golden Cloud Architect Crown** + `+3 CloudBalls` + `+50 Bonus XP`), **☕ Pacific Coffee Espresso Overdrive** (`15s` `16 px/frame` turbo boost from `B002`, `D724`, or the Barista), **🚀 Sky Escalator Zero-Downtime Rider** (`G/F → 1/F → 7/F`), and **4 playable campus facility mini-animations** (`C112` Basketball, `LW998` Tennis, `BBQ` Terrace, `LW332` Cloud Innovation Centre). Strictly apolitical & lighthearted—enforced by CI tests.
- **Retro Web Audio Engine (`web-game/sound-engine.js`)**:
  - First-gesture `AudioContext` unlock, `DynamicsCompressorNode`, BGM low-pass filter & ducking, white-noise synthesis, 32-step multi-channel BGM loops, elemental move SFX (`bolt`/`beam`/`wave`/`slash`/`orb`/`stars`), `ready` chime & `champion` fanfare, a **3-state HUD toggle** (`🔊 All` / `🔔 SFX` / `🔇 Mute`), and **focus-aware auto-mute/suspend** on `blur` & `visibilitychange` (so switching to Cloud Console is completely silent).

### 2. Battle Arena, Off-Thread Gemma 4 E2B Web Worker & 96 Campus NPCs
- **4-Step Student Mission Progress Bar, Per-Phase ETAs & Full Test Log Tab**: `1. Prepare Lab → 2. Solve in GCP → 3. Verify & Catch → 4. Cleanup` (synced via authenticated `4s` `GET /api/mission/status` polling with `document.hidden` pause), showing **per-phase estimated waiting times**, a **long-running lab notice** so players can skip before setup with zero penalty, a live elapsed timer, and a spacious `📋 Log & Flow` tab with root-cause error summary, one-click log copy, and direct `✨ Ask AI Tutor` troubleshooting.
- **1-Click Google Cloud Console Deep Links**: Opens the exact GCP Console pages for `mon.services` scoped to the student's connected project.
- **4-Trial Capture Loop**:
  - `Challenge Mode (100% XP)` vs `Unlock Detailed Guide (-50% XP)`.
  - Each failed `Throw CloudBall!` deals `-25 HP` to Buddy Pikachu (up to 4 trials) and shares the sanitized `pytest` failure log.
- **Off-Thread On-Device Gemma 4 E2B Classic Web Worker (`web-game/local-ai.js` + `web-game/local-ai-worker.js`)**:
  - Runs 100% locally in a dedicated **Classic Web Worker** via **WebGPU + OPFS cache** (`~4s` warm OPFS boot, smooth `47–60 FPS` gameplay with zero main-thread UI stalls, zero Cloud AI fallback, `$0` API cost).
  - **96 Grounded Campus NPCs**: Each NPC is grounded in its real campus role, floor, and GCP domain, using `SamplerType.TOP_P` sampling for always-different greetings and **physical-proximity NPC chat** (auto-closes if you walk away).
  - **Battle Narration & `✨ AI Tutor (Free)`**: Delivers real-time battle callouts plus `0% XP` penalty plain-English concept explanations and `pytest` error decoding.

### 3. Production Security & Hardened Firebase
- **Isolated Random-Suffixed GCP Projects** (`terraform/main.tf`):
  - Provisions `google_project.host` (`<host_project_prefix>-<random_hex>`) with `deletion_policy = "DELETE"`. Optional `google_project.sandbox` is disabled by default (`create_sandbox_project = false`) since students connect their own isolated sandbox projects.
- **Hardened Firebase Hosting & Identity Platform**:
  - Zero-npm Python uploader (`scripts/deploy_firebase_hosting.py`) setting **`Content-Security-Policy`**, `Cache-Control`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy` on both `/` and `/*.{html,js,css}`.
  - **Fail-Closed Auth**: `AUTH_MODE=firebase` by default with a Cloud Run `K_SERVICE` hard guard rejecting insecure local mode; `google_apikeys_key` restricted strictly to the Hosting site referrers and `identitytoolkit`/`securetoken` APIs; `disabled_user_signup = true` by default (`allow_self_signup = false` opt-in).
  - **Deny-All `firestore.rules`**: `allow read, write: if false;` — Firestore is accessed strictly server-side via Cloud Run IAM (`roles/datastore.user`).
  - **Frontend Security**: Tokens stored in `sessionStorage` (cleared on tab close/sign-out), zero client-side Firestore SDK, fail-closed `fetchAuthConfig()`.
  - **4 Server-Side Anti-Bypass Controls**: Pokédex Fog-of-War (`???` for unseen tasks in Game Mode), Secret Manager HMAC-SHA256 encounter tickets (`GET /api/overworld/spawns`), server-side difficulty tier gates (`beginner → intermediate → advanced`), and disabled student self-reset (`allow_student_reset = false` default) with solve-time telemetry.

### 4. 3-Step Zero-Key Cloud Shell Onboarding (Live-Verified) & Opt-In Exam Mode
- **Setup Walkthrough Video:** [GCP Pocket Monster RPG: Setup & Connect Your Google Cloud Project (Cloud Shell + IAM)](https://youtu.be/o308qUcSZ5Y)
- **Designed for Isolated Sandbox Projects:** Built specifically for throwaway lab projects funded by **Google Cloud Education Grants (Teaching Credits)** (up to `$50`/student, no student credit card required) or **event credits** (**GDG DevFests**, **Cloud Study Jams**, **Buildathons**, **hackathons**)—never production accounts.
- **Connect GCP Project (`#modal-connect`)**:
  - Auto-opens right after sign-in when no project is bound yet.
  - Authenticated-only `GET /api/gcpaccount/status` supplies `grader_service_account` (never exposed unauthenticated on `/api/auth/config`).
  - Displays ready-to-paste `gcloud projects add-iam-policy-binding` commands for Google Cloud Shell (`Open Cloud Shell ↗`), plus an optional self-contained Terraform alternative.
  - **Live IAM Preflight Verification (`POST /verify-project`):** Clicking **Verify & Connect Project** calls `grader-worker` over OIDC to live-test Cloud Resource Manager v3 `GET project` + `:testIamPermissions` (`roles/editor` + `roles/resourcemanager.projectIamAdmin`) before saving—rejecting typos or missing roles (`422`) without locking a broken record.
  - **Permanent Historical Project Tracking (`project_history`):** Records every project ID a student has ever bound (`first_bound_at`, `last_bound_at`, `bind_count`, `historical_project_ids`) using an atomic Firestore transaction; blocks other trainers (`409 Conflict`) from reusing any current **or historical** project ID even after a teacher-unlocked project switch or account reset.
  - Enforces 1-to-1 project exclusivity and teacher-locked project binding (single-use unlock cleared on switch).
- **Opt-In Exam / Test Mode (`exam_mode = false` default)**:
  - When `exam_mode = true`, students skip the overworld/story and land directly on CloudDex with direct `Encounter` buttons.

---

## Running Cost Estimate (100 Active Students / Month)

Designed for classroom budgets with scale-to-zero Cloud Run, `$0` durable waiting in Cloud Workflows (`events.await_callback`), and `$0` AI Tutor spend via on-device Gemma 4 E2B WebGPU.

| Scenario (`us-central1` + `nam5`, 20 labs / student = 2,000 lab runs / mo) | Host Platform / mo | Per Student / mo |
| --- | ---: | ---: |
| **Idle (Between Semesters)** | **`$0.06`** (`$0.00` w/ Artifact Registry cleanup) | `$0.00` |
| **100 Active Students (With GCP Free Tier)** | **`~$15.15 / mo`** | **`~$0.15`** |
| **100 Active Students (Zero Free Tier / Pure Pay-As-You-Go)** | **`~$21.30 / mo`** | **`~$0.21`** |
| **AI Tutor (`~6,000` prompts / mo via on-device Gemma 4 E2B)** | **`$0.00 / mo`** | **`$0.00`** |

- **Primary cost driver:** `grader-worker` Cloud Run compute (`2 vCPU / 2 GiB`, `~180s` active per lab -> `~$13.86/mo` net with free tier, `~$19.08/mo` gross); Firebase Hosting, Identity Platform, Firestore (`nam5`), GCS, Secret Manager, and Cloud Logging all fit inside GCP Always Free allowances.
- **Exam Mode burst sizing:** For 100 students launching labs simultaneously, increase `grader_worker_max_instances = 35` and `platform_api_max_instances = 10` (zero extra idle or monthly cost under request-based billing).
- **Full breakdown, exact formulas, and student sandbox guardrails:** [docs/RUNNING_COST_100_STUDENTS.md](./docs/RUNNING_COST_100_STUDENTS.md).

---

## Quick Start & Deployment

### Prerequisites
- Google Cloud SDK (`gcloud`) authenticated with an active billing account (`<YOUR_BILLING_ACCOUNT_ID>`)
- Terraform `>= 1.6`
- Python `>= 3.11` (for `pytest` and `scripts/deploy_firebase_hosting.py`)
- Node.js `>= 20` (for JS syntax checks and optional Playwright E2E)

### 1. Deploy to Isolated Host & Sandbox GCP Projects

PowerShell (Windows):
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 `
  -BillingAccount "<YOUR_BILLING_ACCOUNT_ID>" `
  -Region "us-central1" `
  -AuthMode "firebase" `
  -ImageTag "v1" `
  -PacksDir "<PATH_TO_PACKS_DIR>"
```

Bash (Linux / macOS):
```bash
BILLING_ACCOUNT="<YOUR_BILLING_ACCOUNT_ID>" \
REGION="us-central1" \
AUTH_MODE="firebase" \
IMAGE_TAG="v1" \
PACKS_DIR="<PATH_TO_PACKS_DIR>" \
./scripts/deploy.sh
```

Optional deployment flags:
- `-SkipBuild` / `SKIP_BUILD=1`: Skip Cloud Build image builds for fast Terraform/static-only updates.
- `-AllowSelfSignup` / `ALLOW_SELF_SIGNUP=true`: Opt-in to public Identity Platform registration (disabled `false` by default).
- `-ExamMode` / `EXAM_MODE=true`: Enable direct-launch Exam Mode in CloudDex (disabled `false` by default).
- `-AllowStudentReset` / `ALLOW_STUDENT_RESET=true`: Allow students to call `POST /api/reset` to clear marks (disabled `false` by default).

### 2. Provision & Reset Trainer Accounts
Because public self-signup is disabled by default, instructors provision strong-password (`>= 12` chars) trainer accounts via:
```bash
python scripts/create_firebase_trainer.py \
  --project-id "<HOST_PROJECT_ID>" \
  --email "trainer@example.com" \
  --generate-password \
  --output-file "./tester_credentials.csv"
```

To reset a trainer's Firestore state between live demos or retakes (unlinks their GCP project and clears marks/sessions/discovered progress while keeping their login active):
```bash
python scripts/reset_trainer.py \
  --project-id "<HOST_PROJECT_ID>" \
  --email "trainer@example.com"
```

### 3. Instructor Admin Console (`/admin.html`), Time-Ranked Excel Export & Forensic Telemetry

![Instructor Admin Console Sign-In](./docs/images/live_08_admin_signin.png)

Authorized instructors can manage the live game from **`https://<site-id>.web.app/admin.html`** (a `🛠 Admin` shortcut also appears in the game HUD only for authorized admins):
- **Completion-Time Ranked Gradebook & 3-Sheet Excel (`.xlsx`) Export:** Configurable Time-Rank Bonus Weight (`0%`–`50%`, default `+25%` for the 1st student to finish each task, scaling linearly to `0%` for the last passer; ties break by earliest completion). Filter by game (`game01`, `game02`, `game03`, …), overall cross-game, detailed per-task, or anomaly flags with built-in **pagination (`25` / `50` / `100` / `250` rows/page)** on Gradebook, All Trials, and Students — while Excel, CSV, and JSON buttons still export **all** matched rows.
- **All Trials (Pass/Fail) & GCS-Only Forensic Logs:** Every check attempt (pass, fail, setup failure, skip) is logged with lightweight client telemetry (`brief_copy_count`, `brief_copy_chars`, `tab_switches`, `focus_away_sec`, `console_link_clicks`, `ai_tutor_asks`), salted SHA-256 IP hash, normalized `error_signature`, and cross-student forensic flags (`ultra_fast_solve`, `brief_copied_full`, `zero_console_quick_pass`, `burst_peer_pass`, `shared_error_signature`, `same_device_fingerprint`). Full untruncated **Pytest `.log` and `.html` reports stay exclusively in GCS** (`grader_reports` bucket, **180-day retention**) — never in Firestore DB.
- **Enable / Disable Games & Classroom Modes:** Toggle any game pack on/off live, rename titles, switch default game, toggle Exam Mode, allow/disable student reset, or pause new lab submissions (stored in a single 60s-cached Firestore doc `platform_config/settings`).
- **Student Recovery, Isolation & Audit Log:** Unlock student GCP project changes, force-release stuck lab locks, inspect recent grading sessions + Pytest reports, reset marks per game, and review the immutable `admin_audit_logs` trail. Even an authorized (or compromised) admin **cannot control student GCP or Firebase Auth accounts**: `platform-api` holds strictly read-only `roles/firebaseauth.viewer`, `/unlock-project` strips `impersonate_sa` / `verified_permissions`, `/sessions` strips `session_json`, and `tfstate/` objects are never signed into URLs.

Authorize instructor email(s) via CLI (fail-closed by default — empty `ADMIN_EMAILS` denies all `/api/admin/*` requests with `403`):
```bash
gcloud run services update platform-api \
  --project "<HOST_PROJECT_ID>" \
  --region "us-central1" \
  --update-env-vars="ADMIN_EMAILS=teacher1@school.edu,teacher2@school.edu"
```

Alternatively, instructors can also export every trainer's progress, earned XP, derived **Player Level** (`1 + XP // 20`), Trainer Rank, connected/historical GCP project IDs, first-try aces, hints used, and anti-cheat anomaly flags directly from the CLI (zero `pip` dependencies required):

```bash
# 3-sheet Excel workbook (Final Grades, Per-Task Marks, All Trials & Forensics) with +25% 1st-finisher time bonus
python scripts/export_grades.py \
  --project-id "<HOST_PROJECT_ID>" \
  --game "game01" \
  --time-bonus-weight 0.25 \
  --packs-dir "../gcp-game-rule-sample/tests" \
  --format xlsx \
  --output "./grades_game01.xlsx"

# Per-game gradebook CSV (game01, game02, game03, ...)
python scripts/export_grades.py \
  --project-id "<HOST_PROJECT_ID>" \
  --packs-dir "../gcp-game-rule-sample/tests" \
  --format csv \
  --output "./grades_by_game.csv"

# Single game filter (e.g. game03) as Markdown table
python scripts/export_grades.py \
  --project-id "<HOST_PROJECT_ID>" \
  --game "game03" \
  --format markdown

# Combined overall score & player level across all games
python scripts/export_grades.py \
  --project-id "<HOST_PROJECT_ID>" \
  --overall \
  --format csv \
  --output "./grades_overall.csv"

# Per-task detailed audit log (one row per trainer + game + task)
python scripts/export_grades.py \
  --project-id "<HOST_PROJECT_ID>" \
  --detailed \
  --format csv \
  --output "./grades_detailed.csv"

# Forensic-flagged pass/fail trial history as Excel (.xlsx) or CSV
python scripts/export_grades.py \
  --project-id "<HOST_PROJECT_ID>" \
  --trials \
  --flagged-only \
  --format xlsx \
  --output "./flagged_trials.xlsx"
```

### 4. Run Tests & Verification
GitHub Actions CI ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) runs the **85% coverage gate**, JS checks, and Terraform validation on every push/PR to `main` (currently **83 `pytest` tests at `89.50%` coverage** + **22 `node --test` unit tests** covering campus topology, solid prop/furniture BFS, 3D vertical lift alignment, Easter egg apolitical guards, and worker-backed Gemma 4 AI):

```bash
# Backend suite with coverage gate (includes mocked FirestoreStore, workflow YAML contract & shared pack_zip tests)
python -m pytest tests --cov=src --cov-fail-under=85 --cov-report=term -q

# Validate static task-pack manifest (zero duplicate pokemon_id within each game, valid tiers)
python scripts/sync_game_manifest.py --pack-dir "../gcp-game-rule-sample/tests/game01" --check
python scripts/sync_game_manifest.py --pack-dir "../gcp-game-rule-sample/tests/game02" --check

# Terraform formatting & validation
terraform -chdir=terraform fmt -check -recursive
terraform -chdir=terraform validate

# Frontend JS syntax checks & 22 pure Node unit tests (zero npm dependencies)
node --check web-game/utils.js
node --check web-game/app.js
node --check web-game/admin.js
node --check web-game/sound-engine.js
node --check web-game/local-ai.js
node --check web-game/local-ai-worker.js
node --check web-game/scenes.js
node --check web-game/room-furniture.js
node --check web-game/gcp-world-data.js
node --test tests/utils.test.mjs tests/sound-engine.test.mjs tests/scenes.test.mjs tests/local-ai.test.mjs

# Live Playwright E2E (against deployed Firebase Hosting URL)
GAME_URL="https://<site-id>.web.app" E2E_CREDENTIALS_CSV="./tester_credentials.csv" node tests/e2e_ui_check.mjs
GAME_URL="https://<site-id>.web.app" node tests/e2e_admin_check.mjs
```

---

## Engineering Blog Series & Campus Docs

Read the full 5-part Dev.to / GDE engineering series and campus guides:
- **Part 1 (this repository)**: [Part 1: Learn Google Cloud by Playing a Pocket Monster RPG (36-Floor Campus, 101 GCP Flashcards & On-Device Gemma 4)](./docs/BLOG_PART1_LEARN_GCP_BY_PLAYING.md)
- **Part 2 (this repository)**: [Part 2: Inside GCP Pocket Monster RPG — Durable Cloud Workflows Grading, Off-Thread Gemma 4 WebGPU & 36-Floor Verification](./docs/BLOG_GCP_POCKET_RPG_ARCHITECTURE.md)
- **Campus Guides & Reference**: [Campus Lore & Interactive Easter Eggs](./docs/EASTER_EGGS.md) · [36-Floor Architectural Blueprints](./docs/campus-maps/README.md) · [Durable Cloud Workflows Grader Design](./docs/CLOUD_WORKFLOWS_DESIGN.md) · [100-Student Running Cost](./docs/RUNNING_COST_100_STUDENTS.md) · [Static Task-Pack Manifest](./docs/TASK_PACK_MANIFEST.md)
- **Parts 3–5** (in `gcp-game-rule-builder`): *Why We Built a 4-Loop GCP Learning Exercise Generator*, *Inside Google ADK (SkillToolset & Middleware)*, and *One Complete `$0.26` Cycle End-to-End*.

---

## License & Third-Party Notices

- **Original code, Terraform, workflows, and docs:** [MIT License](./LICENSE)
- **Third-party assets & references:** See [NOTICE.md](./NOTICE.md). Pokémon / Pocket Monsters names, sprites, and tilesets (referenced from [PokeAPI/sprites](https://github.com/PokeAPI/sprites) and [blackscythe123/FireRed-RPG](https://github.com/blackscythe123/FireRed-RPG)) are **not** public domain and remain the intellectual property of **Nintendo, Creatures Inc., and GAME FREAK inc.** (not covered by the MIT License). Google Cloud names and icons belong to **Google LLC**. This is an independent educational fan project, not affiliated with or endorsed by either organization.
