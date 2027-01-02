<p align="center">
  <img src="./docs/images/logo_hkiit_cloud_guardians.jpg" alt="HKIIT Cloud Guardians Logo" width="160" />
</p>

# HKIIT Cloud Guardians

[![CI](https://github.com/wongcyrus/hkiit-cloud-guardians/actions/workflows/ci.yml/badge.svg)](https://github.com/wongcyrus/hkiit-cloud-guardians/actions/workflows/ci.yml)

![HKIIT Cloud Guardians Cover](./docs/images/cover_hkiit_cloud_guardians.jpg)

### Watch the Full 6-Minute Showcase (English · 粵語 Cantonese · 國語 Mandarin)

[![HKIIT Cloud Guardians Full Showcase (HKDI & IVE Lee Wai Lee Campus + Gemma 4 + ADK)](https://img.youtube.com/vi/lgXpJ5IzlJo/maxresdefault.jpg)](https://youtu.be/lgXpJ5IzlJo)

- **Full 6-Min Showcase (Multi-Language Audio — English / Cantonese / Mandarin):** [HKIIT Cloud Guardians: HKDI & IVE (Lee Wai Lee) Campus, Gemma 4 AI Tutor, 17 Cloud Arcade Mini-Games & Google ADK 6-Agent Lab Factory (`https://youtu.be/lgXpJ5IzlJo`)](https://youtu.be/lgXpJ5IzlJo)
- **Live Battle & Cloud Workflows Grading (`00:44`–`03:00`):** [Watch Chapter 1 (`youtu.be/lgXpJ5IzlJo?t=44`)](https://youtu.be/lgXpJ5IzlJo?t=44) — real Pub/Sub & Secret Manager encounters, Trial 1 live `404` failure decoded by on-device Gemma 4 (`0% XP` penalty), live GCP Console fix, Trial 2 pass + Deploy Token certification animation, full `Log & Flow` execution timeline, and auto-cleanup.

Students solve **practical Google Cloud tasks** in a dedicated sandbox project. A server-side grader runs `pytest` against their live resources. Only verified lab results earn marks; the RPG, quizzes and Arcade are optional practice. The game is set on a **36-floor, 258-room HKDI & IVE (Lee Wai Lee) / HKIIT campus** with an on-device Gemma 4 E2B tutor.

**[Play on the Hong Kong host](https://gcp-pocket-hk-63721756-web.web.app)** with an instructor-provisioned account. **Only Google Chrome on desktop is supported.** The shared campus connects signed-in trainers automatically. You see nearby classmates in the same game and physical room; if the campus is paused or disconnected, the map waits rather than switching to solo play. **Private chat** still requires an invitation. Switching to Cloud Console does not cancel your lab. See the **[classroom walkthrough](./docs/ONLINE_CAMPUS_DESIGN.md)** for trainer creation, campus availability and finding a particular monster.

![HKIIT Cloud Guardians grading architecture](./docs/images/arch_hkiit_cloud_guardians.jpg)

---

## Core Features

### 1. HKDI & IVE (Lee Wai Lee) / HKIIT Real-Scale Campus
- **Architectural Scale & Navigation** ([36-Floor Architectural Blueprints & Source-vs-Game Overlay Diff](./docs/campus-maps/README.md)):
  - **36 Floors & 258 Walled Rooms**: **6 unified `112×78` connected floors** (`G/F`, `1/F`, `2/F`, `7/F`, `8/F`, `9/F`) + **30 independent `76×54` towers/wings** (**24** HKDI standalone towers & mezzanines `M/F (B)`, `M/F (CD)`, `2C–6D`, `10A–10D` + **6** IVE/HKIIT floors `M/F`, `LW3–LW6M`).
  - **Realistic Vertical & Cross-Building Circulation**: **59 single 4-way directional lifts** with 3D vertical shaft alignment (`±4` tiles across unified floors) and strict position-aware two-building lift isolation (zero `HKDI ↔ IVE` lift teleports), **5 animated Sky Link-Bridges**, HKDI's iconic 60m open-air **Sky Escalator** (`G/F → 1/F → 7/F`), and interactive 360° Marzipano lab tours (`LW332`, `C822`, `B004`).
  - **Physical Collision & Furnished Interiors**: Props and room furniture occupy **5,138 solid tiles** across 36 floors. Navigation tests check that rooms, pickups and Arcade cabinets remain reachable.
- **Living Google Cloud Architecture World (`web-game/gcp-world-data.js`)**:
  - **Floor GCP Domains & Zonal Mapping**: Every floor maps to a live Google Cloud domain, with HKDI **Towers A/B/C/D modeled as GCP Zones `a/b/c/d`** and animated sky-bridge data conduits connecting HKDI & IVE (Lee Wai Lee).
  - **Optional practice & Voice-Only Oral Defense**: Collect **101 GCP Concept Flashcards**, defend **24 Voice-Only Trilingual Oral Architecture Kiosks** (`粵語 zh-HK`, `en-US`, `普通话 zh-TW` via `SpeechRecognition`, zero answer keys in client JS), or play **19 Cloud Arcade mini-games** (16 GCP drills and 3 campus breaks) at **38 walk-up stations** or from the Arcade menu. In **Cloud Pairs**, match services to jobs from memory (`1–6` and `A–F`). In **Cloud CDN Cache Dash**, use the next five requests to decide which file to replace (`1–3`). Arcade scores and Bonus XP stay in the browser and never affect lab marks, while Oral Defense transcripts and scores are recorded in the Teacher Oral Marks Report.
  - **Campus artwork:** **52 holographic landmarks**, **36 Google Cloud Product SVG icons** (`web-game/assets/gcp-icons/*.svg`), **64 custom transparent 16-bit campus pixel-art sprites** (`web-game/assets/campus-sprites/`), and **8 seamless architectural tiles**.
- **Dynamic Floor-Habitat & Room-Spread CloudMon Spawning**:
  - 386 original Cloud Guardian sprites organized into **6 Power Tiers** (`Tier 0` GCP 101 starters → `Tier 5` Legendaries), dynamically distributed into matching GCP floor habitats & campus rooms with a **Room-Aware `NEARBY RADAR`** and CloudDex habitat badges.
  - **Zero hardcoded task IDs in the game engine**: Static task-to-CloudMon pins (`pokemon_id` backward-compatible JSON schema key, `power_tier`, `starter_rank`, `realm`) live inside each task pack's `tests/<game>/game_manifest.json` (synced via [scripts/sync_game_manifest.py](./scripts/sync_game_manifest.py)) with automatic fallback to `metadata.json` and deterministic BST hashing—see [docs/TASK_PACK_MANIFEST.md](./docs/TASK_PACK_MANIFEST.md).
- **Desktop Controls & Running Shoes**:
  - **`WASD` / `Arrow Keys`**: Physical `e.code` movement checked before `e.isComposing` (so Chinese/Japanese IME never blocks walking) with a stuck-key auto-release watchdog (`blur` / `visibilitychange` / `pointerdown` guards).
  - **Running Shoes (`2×` Speed)**: Hold **`Shift`** to sprint (`12 px/frame`), or press **`R`** / click the HUD **`⚡ Run` / `👟 Walk`** button to toggle persistent Auto-Run (`localStorage`).
  - **Mouse Click-to-Walk & Click-to-Interact**: 4-directional BFS pathfinding to any walkable tile, Lift/Escalator, NPC, CloudStop, GCP Landmark, Flashcard, Lore Scroll, or roaming CloudMon.
  - **Buddy Trails**: Click your partner’s portrait to switch companions. Press **`F`** or **Find card** to reveal gold arrows to the nearest reachable flashcard on this floor. Follow them on foot, or press **`F`** again to stop. Your partners share a Scout rank: at **0 / 20 / 80 / 200 / 500 Bonus XP** they reveal **3 / 4 / 5 / 6 / 7 steps** ahead. Bonus XP stays in this browser and never affects grades. Trails are off in Exam Mode.
  - **Shortcuts**: **`Space` / `Enter`** interact · **`M`** open CloudDex · **`Esc`** close any active modal or NPC chat.
- **Easter Eggs & Campus Lore** ([Full Easter Eggs & Campus Lore Guide](./docs/EASTER_EGGS.md)):
  - **8 Hidden HKDI & IVE (Lee Wai Lee) Campus Lore Scrolls** (`+25 Bonus XP` each, tracked in CloudDex **`📘 GCP Concepts` → `🥚 Campus Lore Easter Eggs (X / 8)`**), plus **4 Playful Interactive Secrets**: **Konami Code** (`↑↑↓↓←→←→BA` → **👑 Golden Cloud Architect Crown** + `+3 Deploy Tokens` + `+50 Bonus XP`), **☕ Pacific Coffee Espresso Overdrive** (`15s` `16 px/frame` turbo boost from `B002`, `D724`, or the Barista), **🚀 Sky Escalator Zero-Downtime Rider** (`G/F → 1/F → 7/F`), and **4 playable campus facility mini-animations** (`C112` Basketball, `LW998` Tennis, `BBQ` Terrace, `LW332` Cloud Innovation Centre). Strictly apolitical & lighthearted—enforced by CI tests.
- **Retro Web Audio Engine (`web-game/sound-engine.js`)**:
  - First-gesture `AudioContext` unlock, `DynamicsCompressorNode`, BGM low-pass filter & ducking, white-noise synthesis, 32-step multi-channel BGM loops, elemental move SFX (`bolt`/`beam`/`wave`/`slash`/`orb`/`stars`), `ready` chime & `champion` fanfare, a **3-state HUD toggle** (`🔊 All` / `🔔 SFX` / `🔇 Mute`), and **focus-aware auto-mute/suspend** on `blur` & `visibilitychange` (so switching to Cloud Console is completely silent).

### 2. Battle Arena, Off-Thread Gemma 4 E2B Web Worker & Campus NPCs
- **4-Step Student Mission Progress Bar, Per-Phase ETAs & Full Test Log Tab**: `1. Prepare Lab → 2. Solve in GCP → 3. Verify & Catch → 4. Cleanup` (synced via authenticated `4s` `GET /api/mission/status` polling with `document.hidden` pause), showing **per-phase estimated waiting times**, a **long-running lab notice** so players can skip before setup with zero penalty, a live elapsed timer, and a spacious `📋 Log & Flow` tab with root-cause error summary, one-click log copy, and direct `✨ Ask AI Tutor` troubleshooting.
- **1-Click Google Cloud Console Deep Links**: Opens the exact GCP Console pages for `mon.services` scoped to the student's connected project.
- **4-Trial Capture Loop**:
  - `Challenge Mode (100% XP)` vs `Unlock Detailed Guide (-50% XP)`.
  - Each failed `Activate Deploy Token!` deals `-25 HP` to Buddy Voltspark (up to 4 trials) and shares the sanitized `pytest` failure log.
- **Off-Thread On-Device Gemma 4 E2B Classic Web Worker (`web-game/local-ai.js` + `web-game/local-ai-worker.js` — 6 Live Capabilities + Fallbacks)**:
  - The worker loads `gemma-4-E2B-it-web.litertlm` (`2.0 GB`) from the OPFS cache or downloads it via `TransformStream`, initializes WebGPU off the main thread (`47–60 FPS` UI, `$0` cloud LLM cost), and provides a deterministic manual or scale-to-zero fallback for every capability if WebGPU is unavailable:
  - **1. `✨ AI Tutor (Free, 0% XP Penalty)` (`coachBattleTask`)**: Plain-English GCP concept explanations and `pytest` `404`/`403` error decoding (enforcing non-spoiler guardrails while the Detailed Guide is locked; offline fallback: `buildOfflineGcpCoachReply()`).
  - **2. Live Battle Narrator (`narrateBattleEvent`)**: 1-sentence play-by-play encounter, trial counter-attack, and Deploy Token capture callouts (offline fallback: `buildFallbackBattleCallout()`).
  - **3. 203 Floor-Aware Campus NPCs (`greetAsNpc` & `replyAsNpc`)**: `SamplerType.TOP_P` (`k: 40, p: 0.92, temp: 0.88`, randomized `seed`) + 8 rotating greeting angles for always-fresh bilingual (English/Cantonese) dialogue grounded in each character's role, floor, and GCP domain (**proximity chat** closes automatically when you walk away).
  - **4. Multi-Turn Conversational Trainer Stylist (`suggestTrainer` + `APPLY_TRAINER_LOOK_TOOL`)**: Persistent `stylistConv` session using LiteRT-LM's native `preface.tools` (`apply_trainer_look`) to edit 16-frame pixel-art trainer sprites (`web-game/trainer-art.js`, `31-byte` recipe) across **11 campus role presets**, **12 hairstyles/hats**, **11 accessories**, **9 patterns**, **6 skin tones**, and hex colors (offline fallback: Role Starters + Adjust-by-hand controls + `localStylistDraft()`).
  - **5. GCP-Styled Trainer Name Generator (`suggestTrainerNames`)**: Generates 5 clickable Google Cloud-themed two-word nicknames (`27 GCP_PREFIXES × 40 GCP_NOUNS`, e.g., `Eventarc Trigger`, `Vertex Pioneer`, `Kube Architect`, `Spanner Shard`) below the style controls based on both stylist chat history and final outfit, with `🎲 Regenerate`, anytime customization, and 3-layer duplicate prevention (`GET /api/trainer/names`, `PUT /api/trainer/name` `409 Conflict`, and live `campus-room` collision check).
  - **6. Voice-Only Trilingual Oral Architecture Defense Grader (`gradeOralExplanation`)**: Evaluates spoken `粵語 zh-HK`, `en-US`, and `普通话 zh-TW` architecture explanations (`SpeechRecognition` only; typing/pasting blocked; zero answer keys in client JS) using Two-Phase `NFKC` Verbatim Substring Verification (`src/platform_api/oral_bank.py`), backed by a rate-limited **Scale-to-Zero Cloud Function Gen 2 (`src/oral_function/main.py`, `min_instance_count = 0`)** fallback and Teacher Oral Marks Report (`/admin.html`).

### 3. Production Security & Hardened Firebase
- **Isolated Random-Suffixed GCP Projects** (`terraform/main.tf`):
  - Provisions `google_project.host` (`<host_project_prefix>-<random_hex>`) with `deletion_policy = "DELETE"`. Optional `google_project.sandbox` is disabled by default (`create_sandbox_project = false`) since students connect their own isolated sandbox projects.
- **Hardened Firebase Hosting & Identity Platform**:
  - Zero-npm Python uploader (`scripts/deploy_firebase_hosting.py`) setting **`Content-Security-Policy`**, `Cache-Control`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy` on both `/` and `/*.{html,js,css}`.
  - **Fail-Closed Auth**: `AUTH_MODE=firebase` by default with a Cloud Run `K_SERVICE` hard guard rejecting insecure local mode; `google_apikeys_key` restricted strictly to the Hosting site referrers and `identitytoolkit`/`securetoken` APIs; `disabled_user_signup = true` by default (`allow_self_signup = false` opt-in).
  - **Deny-All `firestore.rules`**: `allow read, write: if false;` — Firestore is accessed strictly server-side via Cloud Run IAM (`roles/datastore.user`).
  - **Frontend Security**: Tokens stored in `sessionStorage` (cleared on tab close/sign-out), zero client-side Firestore SDK, fail-closed `fetchAuthConfig()`.
  - **4 Server-Side Anti-Bypass Controls**: CloudDex Fog-of-War (`???` for unseen tasks in Game Mode), Secret Manager HMAC-SHA256 encounter tickets (`GET /api/overworld/spawns`), server-side difficulty tier gates (`beginner → intermediate → advanced`), and disabled student self-reset (`allow_student_reset = false` default) with solve-time telemetry.

### 4. Zero-Key Cloud Shell Onboarding & Opt-In Exam Mode
- **Designed for Isolated Sandbox Projects:** Built specifically for throwaway lab projects funded by **Google Cloud Education Grants (Teaching Credits)** (up to `$50`/student, no student credit card required) or **event credits** (**GDG DevFests**, **Cloud Study Jams**, **Buildathons**, **hackathons**)—never production accounts.
- **Connect GCP Project (`#modal-connect`)**:
  - Auto-opens right after sign-in when no project is bound yet.
  - Authenticated-only `GET /api/gcpaccount/status` supplies `grader_service_account` (never exposed unauthenticated on `/api/auth/config`).
  - Choose **Copy setup script**, then **Open Cloud Shell**. Check that the active **Project ID** is your disposable lab before running the script: it grants the grader **Editor** and **Project IAM Admin** without a second prompt. It stops before changing IAM if the project is blocked or labelled for another trainer. Open the game link on the last line (or paste the whole link into desktop Chrome), sign in if prompted, and choose **Verify & connect to `<project-id>`**. Opening the link alone does not bind the project to your trainer.
  - New projects use the classroom's lab region automatically (`asia-east2` on the Hong Kong host). Verifying the same project again keeps its saved region.
  - **Proof of project control:** Connect GCP shows a `gcloud alpha projects update` command with a trainer-specific `cloud-guardians-trainer` label. The project operator must apply it (or set the same key/value in the Google Cloud console's **Labels** page). On **Verify & Connect**, the private grader reads the label from the project and tests its IAM permissions through Cloud Resource Manager. Neither a project ID nor grader IAM access alone can bind a lab. A failed check writes no ownership record.
  - **Permanent Historical Project Tracking (`project_history`):** Records every project ID a student has ever bound (`first_bound_at`, `last_bound_at`, `bind_count`, `historical_project_ids`) using an atomic Firestore transaction; blocks other trainers (`409 Conflict`) from reusing any current **or historical** project ID even after a teacher-unlocked project switch or account reset.
  - Enforces 1-to-1 project exclusivity and teacher-locked project binding (single-use unlock cleared on switch).
  - **Finished with your project?** [Disconnect the grader in Cloud Shell](./docs/DISCONNECT_LAB.md). Revoking its access does not reset your marks or unlock a project switch.
- **Opt-In Exam / Test Mode (`exam_mode = false` default)**:
  - When `exam_mode = true`, students skip the overworld/story and land directly on CloudDex with direct `Encounter` buttons.

---

## Running Cost Estimate (100 Active Students / Month)

This historical **grading-only** estimate uses US prices, not Hong Kong prices. It excludes the optional WebSocket room. For a live class, [budget separately for connected time and bandwidth](./docs/RUNNING_COST_100_STUDENTS.md#budgeting-for-online-classes-in-hong-kong).

| Scenario (`us-central1` + `nam5`, 20 labs / student = 2,000 lab runs / mo) | Host Platform / mo | Per Student / mo |
| --- | ---: | ---: |
| **Idle (Between Semesters)** | **`$0.06`** (`$0.00` w/ Artifact Registry cleanup) | `$0.00` |
| **100 Active Students (With GCP Free Tier)** | **`~$15.15 / mo`** | **`~$0.15`** |
| **100 Active Students (Zero Free Tier / Pure Pay-As-You-Go)** | **`~$21.31 / mo`** | **`~$0.21`** |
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

**Choose your region before creating the host.** Hong Kong (`asia-east2`) is the default, not a requirement. For direct Terraform use, set `region = "europe-west1"` (for example) in `terraform/terraform.tfvars`, or set `TF_VAR_region`. For the deployment scripts, use `-Region europe-west1` or `REGION=europe-west1`. Firestore and the optional campus room follow that region unless you set `firestore_location` or `multiplayer_region` separately (`-FirestoreLocation` / `FIRESTORE_LOCATION`, `-MultiplayerRegion` / `MULTIPLAYER_REGION`). Select a location supported by the services you enable. If adopting this configuration for an existing stack, **pin the database's actual location and review the plan before applying**: Firestore cannot be moved in place, and changing the host region can replace resources. The hosted Hong Kong game does not change when you configure your own installation.

PowerShell (Windows):
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 `
  -BillingAccount "<YOUR_BILLING_ACCOUNT_ID>" `
  -Region "asia-east2" `
  -AuthMode "firebase" `
  -ImageTag "v1" `
  -PacksDir "<PATH_TO_PACKS_DIR>"
```

Bash (Linux / macOS):
```bash
BILLING_ACCOUNT="<YOUR_BILLING_ACCOUNT_ID>" \
REGION="asia-east2" \
AUTH_MODE="firebase" \
IMAGE_TAG="v1" \
PACKS_DIR="<PATH_TO_PACKS_DIR>" \
./scripts/deploy.sh
```

Optional deployment flags:
- `-EnableMultiplayer` / `ENABLE_MULTIPLAYER=true`: Provision the Cloud Run room required for the shared map. A newly configured campus opens automatically. Instructors can pause it or resume it under **Games & Settings → Campus room**; an existing closed or expired class stays closed until resumed.
- For the **[Hong Kong dev game](https://gcp-pocket-hk-63721756-web.web.app)**, select workspace `hk-dev` from its existing Terraform state before deployment and verify `host_project_id` is `gcp-pocket-hk-63721756`. The US host is retired. Keep multiplayer enabled and use a new image tag for changed containers. Compute, Firestore, storage, build staging, application logs and the encounter secret replica default to `asia-east2`. Firebase Hosting uses a global CDN, Firebase Authentication is project-wide, and the built-in `_Required` audit log bucket is global on this project.
- **Previously linked student labs:** Before starting another lab, run the personal label command from **Connect GCP** and verify again. Grant the displayed roles to the new grader if migrating hosts; remove obsolete grants after cutover. Existing marks and project history are retained. The platform does not write the ownership label or migrate student IAM.
- On a **closed, disposable HK dev room**, run `python tests/e2e_deployed_classroom.py --project <gcp-pocket-hk-xxxxxxxx> --browser` with an authorized dev-project operator account. This uses real Firebase sign-in and WebSockets for a private-pair and spectator check. For browser checks, install the dev dependencies with `npm ci` and `npx playwright install chromium`. Pass `--lab-project <hk-lab-e2e-suffix>` only for an empty, billing-enabled test project bound to the new grader IAM roles; this also completes the `game01` storage practical and verifies the signed report.
- Add `--load-students 100` to exercise 100 **simultaneous authenticated room sockets**, not 100 GCP practicals. The fixture provisions disposable users four at a time, checks `game01` and `game02`, and measures eight movement/badge waves across four game/room groups. It checks convergence, nearest-eight scope, JSON/delta/gzip traffic and unchanged marks, then cleans up. Use a maintenance window; never run it alongside a real class. See the [edge-case checklist](./docs/ONLINE_CAMPUS_DESIGN.md#classroom-release-edge-cases).
- New Cloud Builds scan each finished image before publishing any tags. A critical vulnerability or scanner failure stops the build. If IAM on a newly created project has not propagated, wait before retrying. `-SkipBuild` / `SKIP_BUILD=1` reuses existing images without scanning or rebuilding them; use it only for previously verified artifacts.
- `-BuildOnly` / `BUILD_ONLY=1`: Build images for the host in the selected, already provisioned Terraform workspace; no Terraform apply takes place. Terraform blocks destruction or replacement of a managed host project or Firestore database. Deliberate retirement requires backups and a separately reviewed change to those lifecycle guards.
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
- **Completion-Time Ranked Gradebook, Oral Defense Marks & 4-Sheet Excel (`.xlsx`) Export:** Configurable Time-Rank Bonus Weight (`0%`–`50%`, default `+25%` for the 1st student to finish each task, scaling linearly to `0%` for the last passer; ties break by earliest completion). Filter by game (`game01`, `game02`, `game03`, …), overall cross-game, detailed per-task, **🎤 Oral Defense Marks** (`GET /api/admin/oral-marks?format=xlsx`), or anomaly flags with built-in **pagination (`25` / `50` / `100` / `250` rows/page)** on Gradebook, All Trials, Oral Marks, and Students — while Excel, CSV, and JSON buttons still export **all** matched rows (including the 4-sheet `.xlsx` workbook: `Final Grades`, `Per-Task Marks`, `All Trials & Forensics`, and `Oral Defense Marks`).
- **All Trials (Pass/Fail) & GCS-Only Forensic Logs:** Every check attempt (pass, fail, setup failure, skip) is logged with lightweight client telemetry (`brief_copy_count`, `brief_copy_chars`, `tab_switches`, `focus_away_sec`, `console_link_clicks`, `ai_tutor_asks`), salted SHA-256 IP hash, normalized `error_signature`, and cross-student forensic flags (`ultra_fast_solve`, `brief_copied_full`, `zero_console_quick_pass`, `burst_peer_pass`, `shared_error_signature`, `same_device_fingerprint`). Full untruncated **Pytest `.log` and `.html` reports stay exclusively in GCS** (`grader_reports` bucket, **180-day retention**) — never in Firestore DB.
- **Enable / Disable Games & Classroom Modes:** Toggle any game pack on/off live, rename titles, switch default game, toggle Exam Mode, allow/disable student reset, or pause new lab submissions (stored in a single 60s-cached Firestore doc `platform_config/settings`).
- **Student Recovery, Isolation & Audit Log:** Unlock student GCP project changes, force-release stuck lab locks, inspect recent grading sessions + Pytest reports, reset marks per game, and review the immutable `admin_audit_logs` trail. Even an authorized (or compromised) admin **cannot control student GCP or Firebase Auth accounts**: `platform-api` holds strictly read-only `roles/firebaseauth.viewer`, `/unlock-project` strips `impersonate_sa` / `verified_permissions`, `/sessions` strips `session_json`, and `tfstate/` objects are never signed into URLs.

Prefer instructor Firebase UIDs (`TF_VAR_admin_uids`) or an administrator-issued `admin: true` custom claim. For an email allowlist (`TF_VAR_admin_emails`), the Firebase token must also have `email_verified: true`; a matching address alone never grants access. To update the running service directly:
```bash
gcloud run services update platform-api \
  --project "<HOST_PROJECT_ID>" \
  --region "asia-east2" \
  --update-env-vars="^|^ADMIN_EMAILS=teacher1@school.edu,teacher2@school.edu"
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
GitHub Actions CI ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) runs the **85% coverage gate**, JS checks, and Terraform validation on every push/PR to `main`. The Node suite covers campus navigation, Buddy Trails, kiosk quizzes, Cloud Arcade, audio, and on-device AI.

```bash
# Backend suite with coverage gate (includes mocked FirestoreStore, workflow YAML contract & shared pack_zip tests)
python -m pytest tests --cov=src --cov-fail-under=85 --cov-report=term -q

# Validate static task-pack manifest (zero duplicate pokemon_id within each game, valid tiers)
python scripts/sync_game_manifest.py --pack-dir "../gcp-game-rule-sample/tests/game01" --check
python scripts/sync_game_manifest.py --pack-dir "../gcp-game-rule-sample/tests/game02" --check

# Terraform formatting & validation
terraform -chdir=terraform fmt -check -recursive
terraform -chdir=terraform validate
terraform -chdir=terraform test

# Frontend JS syntax checks & pure Node unit tests (zero npm dependencies)
node --check web-game/utils.js
node --check web-game/app.js
node --check web-game/admin.js
node --check web-game/sound-engine.js
node --check web-game/local-ai.js
node --check web-game/local-ai-worker.js
node --check web-game/scenes.js
node --check web-game/room-furniture.js
node --check web-game/gcp-world-data.js
node --check web-game/minigames.js
node --check web-game/minigames-gcp-infra.js
node --check web-game/minigames-gcp-aiops.js
node --check web-game/minigames-gcp-puzzles.js
node --test tests/*.test.mjs

# Three browser clients exercising the online room locally; no cloud credentials required
npm ci
npx playwright install chromium
npm run test:room-browser

# Live Playwright E2E (against deployed Firebase Hosting URL)
GAME_URL="https://<site-id>.web.app" E2E_CREDENTIALS_CSV="./tester_credentials.csv" node tests/e2e_ui_check.mjs
GAME_URL="https://<site-id>.web.app" node tests/e2e_admin_check.mjs
```

---

## Engineering Blog Series & Campus Docs

Read the full 7-part Dev.to / GDE engineering series and campus guides:
- **Part 1 (this repository):** [Learning Google Cloud on a shared campus: meet a classmate, solve your own lab](./docs/BLOG_PART1_LEARN_GCP_BY_PLAYING.md)
- **Part 2 (this repository):** [Why presence uses WebSockets and practical grading uses Cloud Workflows](./docs/BLOG_PART2_CLOUD_GUARDIANS_ARCHITECTURE.md)
- **Part 3:** [Why We Built a 6-Agent, 4-Loop GCP Learning Exercise Generator](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART1_ARCHITECTURE.md)
- **Part 4:** [Inside Google ADK: SkillToolset, Middleware & FinOps](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART2_ADK_CALLBACKS.md)
- **Part 5:** [One Complete $0.26 Cycle & $80 Scale-Up Benchmarks](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART3_CYCLE_AND_BENCHMARKS.md)
- **Part 6 (this repository):** [6 On-Device Gemma 4 E2B WebGPU Use Cases, Native Tool Calling & Hybrid Voice-Only Oral Defense](./docs/BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)
- **Part 7:** [Gen-Question on Google ADK: 4-Agent Cyclic Oral Question Bank Generator with MCP & SkillToolset](https://github.com/wongcyrus/gcp-game-rule-builder/blob/main/docs/BLOG_DEVTO_GCP_PART4_ORAL_QUESTION_GENERATOR.md)
- **Campus Guides & Reference**: [Campus Lore & Interactive Easter Eggs](./docs/EASTER_EGGS.md) · [36-Floor Architectural Blueprints](./docs/campus-maps/README.md) · [Durable Cloud Workflows Grader Design](./docs/CLOUD_WORKFLOWS_DESIGN.md) · [100-Student Running Cost](./docs/RUNNING_COST_100_STUDENTS.md) · [Static Task-Pack Manifest](./docs/TASK_PACK_MANIFEST.md)

---

## License & Third-Party Notices

- **Original code, Terraform, workflows, and docs:** [MIT License](./LICENSE)
- **Third-party assets & references:** See [NOTICE.md](./NOTICE.md). All Cloud Guardian sprites, Deploy Token icons, and campus overworld tilesets are original MIT-licensed assets. Google Cloud names and icons belong to **Google LLC**. This is an independent educational project, not affiliated with or endorsed by Google LLC.
