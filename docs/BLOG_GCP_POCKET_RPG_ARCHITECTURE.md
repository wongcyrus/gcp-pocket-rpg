---
title: "Part 2: Inside GCP Pocket Monster RPG — Durable Cloud Workflows Grading, Hardened Firebase & Isolated Terraform"
published: false
description: "Under the hood of GCP Pocket Monster RPG: Cloud Workflows durable grading, OIDC-verified Cloud Run workers, hardened Firebase auth, 4 server-side anti-bypass controls, and real ~$15/mo running cost for 100 students."
series: "GCP Pocket Monster RPG & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/cover_gcp_pocket_rpg_arch.jpg
tags: googlecloud, gcp, terraform, gde
---

<!-- Dev.to Publishing Note: Select the "Google Developer Experts" organization before publishing. -->

> **Series Overview**:
> - **Part 1**: *Learn Google Cloud by Playing a Pocket Monster RPG* — the gamified learning experience, 6 GCP regions, 36 interactive service pylons, 4-trial capture battles, on-device Gemma 4 AI Tutor, and classroom Exam Mode.
> - **Part 2 (this post)**: *Inside GCP Pocket Monster RPG* — durable Cloud Workflows grading, hardened Firebase Hosting/Identity Platform, isolated random-suffixed Terraform projects, and zero-key Cross-Project IAM.
> - **Part 3**: *Why We Built a 4-Loop GCP Learning Exercise Generator* — how tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK* — `BaseAgent` multi-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle End-to-End* — real prompts, all 16 output artifacts, and live `SkillToolset` benchmarks.

## TL;DR

- **Durable grading at `$0` idle wait:** **Cloud Workflows** (`grader-state-machine`) suspends executions during student Console debugging with zero running Cloud Run containers, self-heals `404` callbacks, and wraps cleanup in `try / except`.
- **Safe for public GitHub repos:** Isolated random-suffixed Terraform projects, referrer/API-restricted Firebase keys, deny-all `firestore.rules`, fail-closed `K_SERVICE` auth guards, atomic `active_locks`, rate limits, and permanent `project_history` anti-reuse.
- **Classroom FinOps:** `~$0.06 / mo` idle, **`~$15.15 / mo` active** for 100 students (`2,000` labs/mo) with GCP free tier, and **`$0.00` AI Tutor spend** via on-device Gemma 4 E2B WebGPU.

![TL;DR Infographic showing 5-step grading pipeline, 6 security controls, 100-student cost table, and reliability checks](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/tldr_part2_security_finops.jpg)
<figcaption>Part 2 at a glance — serverless pipeline, defense-in-depth controls, and 100-student monthly cost.</figcaption>

In **Part 1**, we explored the player experience of **GCP Pocket Monster RPG**. Now let's look under the hood at how we grade live student GCP projects durably at `$0` idle cost—and how we hardened Firebase and Terraform so the entire repository can live publicly on GitHub without leaking secrets or leaving open attack surfaces.

![GCP Pocket Monster RPG full architecture diagram](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/arch_gcp_pocket_rpg.jpg)
<figcaption>End-to-end architecture connecting Firebase Hosting, Cloud Run, Cloud Workflows, Firestore, and isolated student sandboxes.</figcaption>

***

## 1. Durable Grading Architecture: Cloud Workflows + Cloud Run

Long-running Terraform provisions (`30–120s`) and multi-minute student Console debugging cannot live inside a synchronous HTTP request. Instead, `platform-api` starts a **Cloud Workflows** execution (`grader-state-machine` in `src/workflows/grader_workflow.yaml`) that orchestrates the entire lifecycle durably at `$0` idle cost (full reference in [`docs/CLOUD_WORKFLOWS_DESIGN.md`](https://github.com/wongcyrus/gcp-pocket-rpg/blob/main/docs/CLOUD_WORKFLOWS_DESIGN.md)):

![Durable Cloud Workflows Grader State Machine](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/workflows_state_machine_gcp.jpg)

Key production-hardening choices in `src/grader_worker/app.py` and `src/workflows/grader_workflow.yaml`:
- **OIDC-Verified Callbacks**: Every workflow step calls `grader-worker` (`ingress = INGRESS_TRAFFIC_ALL` with Cloud Run IAM invoker) and `platform-api` using OIDC tokens.
- **One-Time Callback Retry Loop (`max_trials = 4`)**: Cloud Workflows callback URLs are single-use. On each failed check with `trial_count < 4`, the workflow generates a **brand-new** callback endpoint, calls `POST /api/mission/callback` with `status: "ready"`, `failure_detail` (`--tb=short`, up to `6000` chars), and `report_object`, and loops back to `await_student_submit`.
- **Self-Healing `404` Callback Handling**: If a student clicks during the sub-second retry-registration race, `platform-api` waits `0.8s` and retries once. If the callback is permanently dead (`404`), `submit` marks `failed` (`callback_expired`) and returns `410 Gone`, while `skip` marks `skipped` — both release `active_locks/{user_id}` immediately.
- **Guarded `run_cleanup_safely` (`try / except`)**: Because cleanup itself can hit an HTTP `500`, `504` timeout, or network error, `phase_cleanup` runs inside its own `try / except`. Even if cleanup fails, `cleanup_passed: false` is recorded and `maybe_report_complete` **always runs and releases `active_locks/{user_id}`** so no student is ever locked out for 2 hours.
- **Partial `.tfstate` Persistence on Timeout**: During `setup`, `ready`, and `answer`, `grader-worker` uploads any existing `.tfstate` to GCS inside a `finally:` block so `phase_cleanup` can still tear down partially created resources after a timeout.
- **Safe Player-Initiated Skip (`check_skip_action`)**: Giving up sends `{"action": "skip"}` to the callback, sets `failed_phase = "skipped"`, jumps straight to `run_cleanup_safely`, and skips re-raising `workflow_error` so Cloud Workflows records a clean exit instead of a false outage.

![Live Complete 11-Step Execution Flow](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_06_battle_caught_flow.png)
*Live Cloud Workflows execution timeline (`sess-d9be91f10f14`): `Prepare Lab (14.9s)` → `Readiness Check (2.5s)` → `Verify Check Trial 1 (✗ 73.3s)` → `Waiting for You (Trial 2)` → `Verify Check Trial 2 (✓ 3.1s)` → `Cleanup (✓ 11.0s)` → `Completed — Caught!`*

> [!TIP]
> **Watch it live (1m 12s):** [Live GCP Pocket RPG Demo — Catching Pidgey with Gemma 4 & Cloud Workflows](https://youtu.be/cOU2Y6K7hd4) shows the real Trial 1 `404` failure, Gemma 4 log decoding, Trial 2 pass, cleanup, and the full sanitized `Log & Flow` timeline end to end.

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
   - **Pokédex Fog-of-War**: Unseen tasks are redacted (`???`) in `GET /api/dex` and blocked on `GET /api/mission/brief` (`403`) in Game Mode.
   - **Secret Manager HMAC Encounter Tickets**: `GET /api/overworld/spawns` (rate-limited) mints 15-minute HMAC-SHA256 tokens signed with `pocket-rpg-encounter-secret`; `POST /api/mission/start` rejects missing or forged tickets (`403`).
   - **Server-Side Tier Progression Gates**: Students unlock `beginner → intermediate → advanced` server-side in Game Mode (bypassed automatically when `exam_mode = true`).
   - **Atomic Single-Active-Mission Lock (`active_locks/{user_id}`)**: A `@firestore.transactional` lock guarantees at most **1 active mission per student** even under parallel `/api/mission/start` bursts (`409 Conflict`), preventing duplicate Terraform runs and `.tfstate` corruption.
   - **Safe Skip with Automatic Cleanup**: Skipping during `setting_up`, `checking`, or `cleaning_up` is rejected (`409`). Skipping from `ready` sends `{"action": "skip"}` to the Cloud Workflows callback (`check_skip_action`) so execution jumps directly to **`phase_cleanup`**, destroys temporary lab resources, and releases the lock only after cleanup finishes.
   - **Persistent Rate Limits & Cooldowns (`rate_limits/{user_id}`)**: Enforces `60s` skip cooldown, `30s` fail cooldown, `15s` check submit cooldown, `3` starts / 10 min, `20` starts / 24h, and `5` project verifications / 10 min (`429 Too Many Requests` with `Retry-After`).
   - **Sanitized Per-Session Execution Flow (`timeline`)**: `grader-worker` and `platform-api` atomically append `{step, status, at, duration_s, trial}` via `firestore.ArrayUnion`, allowing players to inspect their own live workflow timeline inside **`📋 Log & Flow`** without exposing `callback_url`, `workflow_execution`, or extra IAM roles.
   - **Disabled Self-Reset & Solve-Time Telemetry**: `POST /api/reset` returns `403` by default (`allow_student_reset = false`), while sessions record `solve_duration_sec`, `trials_used`, `hint_used`, and anomaly flags.
   - **HTTPS REST Polling vs. WebSockets**: Stateless `4s` polling (with `document.hidden` pause and an 8-error cap) during active `setting_up`/`checking`/`cleaning_up` windows keeps Cloud Run scale-to-zero (`min = 0`) with zero idle WebSocket billing—and since Chrome DevTools captures both WS and REST frames anyway, real security comes from keeping `answer.tf`, `test_05_check.py`, locked guides, and grading strictly server-side.
   - **Zero Firestore Read/Write Amplification**: O(1) active session lookup via `active_locks/{user_id}`, single `list_hints_used()` call per `/api/dex` request (no N+1 loop), O(1) `get_mark()` + `is_discovered()` on `/api/mission/brief`, and timeline events folded directly into primary session writes.

***

## 3. Zero-Key Cloud Shell Onboarding, Live IAM Verification & Hardened Hosting

> [!TIP]
> **Watch the Setup Walkthrough:** [GCP Pocket Monster RPG: Setup & Connect Your Google Cloud Project (Cloud Shell + IAM)](https://youtu.be/o308qUcSZ5Y) — shows the 3-step zero-key Cloud Shell IAM binding and live `POST /verify-project` preflight check.

- **Designed Exclusively for Isolated Sandbox Projects (Education Grants & Events):** Students grant `roles/editor` and `roles/resourcemanager.projectIamAdmin` to the Grader Worker service account strictly on a dedicated throwaway sandbox project—such as projects funded by **Google Cloud Education Grants (Teaching Credits)** (up to `$50`/student, no student credit card required), **GDG Cloud Study Jams**, **DevFest Buildathons**, or **hackathons**—never on production or personal-billing projects.
- **Authenticated-Only `grader_service_account`**: `GET /api/auth/config` never exposes `grader_service_account` or `project_id`. Only authenticated `GET /api/gcpaccount/status` returns `grader_service_account`, auto-filling the 3-step Google Cloud Shell `gcloud projects add-iam-policy-binding` commands. When no project is bound yet, the **Connect GCP Project** modal opens automatically right after sign-in.
- **Live Preflight IAM Check (`POST /verify-project`) & Permanent Historical Project Ledger (`project_history`):** Clicking **Verify & Connect Project** does not blindly store a string in Firestore. `platform-api` calls `grader-worker /verify-project` over OIDC, which queries Cloud Resource Manager v3 (`GET /v3/projects/{id}` + `:testIamPermissions`) to verify the project is `ACTIVE` and that the Grader Service Account holds both `roles/editor` (`resourcemanager.projects.get`, `serviceusage.services.enable`, `storage.buckets.create`, `pubsub.topics.create`) and `roles/resourcemanager.projectIamAdmin` (`getIamPolicy`, `setIamPolicy`). Missing roles or mistyped project IDs fail closed with HTTP `422` without locking a broken record. Once verified, an atomic Firestore transaction claims `project_history/{project_id}` permanently for that trainer so no other student can ever reuse a current or historical project ID (`409 Conflict`), even after a teacher-unlocked project switch or reset.
- **Zero-npm Firebase Hosting Uploader (`scripts/deploy_firebase_hosting.py`)**: Uses Python 3 stdlib only to gzip, hash, and deploy `web-game/` with **`Content-Security-Policy`**, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy` (applied to both `/` and `/*.{html,js,css}` so the root route is covered).
- **Decoupled Static Task-Pack Manifest (`game_manifest.json`)**: Zero task IDs are hardcoded in `platform-api` or `web-game/app.js`. Each task pack ships its own `tests/<game>/game_manifest.json` pinning `pokemon_id` (across 6 Canon Pokémon BST Power Tiers), `power_tier`, `starter_rank`, and `realm`. At runtime, `_load_dex_catalog()` resolves `game_manifest.json` → per-task `metadata.json` → stable `FNV1a(task_id:primary_service)` fallback, and `scripts/sync_game_manifest.py` appends newly generated tasks with unique unused Pokémon without mutating existing entries—so instructors can grow a pack from 30 to 300+ tasks with zero game code edits or CloudDex breakage (see [`docs/TASK_PACK_MANIFEST.md`](./TASK_PACK_MANIFEST.md)).

***

## 4. Real-World Running Cost for a 100-Student Classroom (~$15 / Month)

Instructors often ask: *how much does it actually cost to run live Terraform + pytest cloud grading for a full 100-student course?*

Modeling **100 active students** completing **20 labs/student/month** (**`2,000` lab runs/month**, avg `2` `Throw CloudBall!` checks, `~180s` active `grader-worker` compute per lab) on `us-central1` Tier 1 + `nam5` Firestore:

| Service | 100-Student Monthly Usage (2,000 Labs) | Idle / mo | With Free Tier | Pure Pay-As-You-Go |
| --- | --- | ---: | ---: | ---: |
| **Cloud Run (`grader-worker`, 2 vCPU / 2 GiB)** | `720k` vCPU-s, `720k` GiB-s, `10k` reqs | `$0.00` | `$13.86`* | `$19.08` |
| **Cloud Run (`platform-api`, 1 vCPU / 512 MiB)** | `18k` vCPU-s, `9k` GiB-s, `120k` reqs | `$0.00` | `$0.45`* | `$0.50` |
| **Cloud Workflows (`grader-state-machine`)** | `~48k` internal + `~16k` HTTP steps (`$0` callback wait) | `$0.00` | `$0.78` | `$0.88` |
| **Firestore Native (`nam5`)** | `~4k` reads/day avg (`~12k` peak), `~800` writes/day | `$0.00` | `$0.00` | `$0.12` |
| **Firebase Hosting** | `51.3 MB` (`900` files), `~3.5 GB` cached transfer | `$0.00` | `$0.00` | `$0.53` |
| **Identity Platform, GCS, Secret Mgr, Build & Logs** | `100` MAUs, `~0.5 GB` reports & `.log` (180d TTL), `1` secret | `$0.00` | `$0.00` | `$0.09` |
| **Artifact Registry (`1.09 GB` across `10` tags)** | `0.59 GB` over `0.5 GB` free (`$0.00` w/ 2-tag cleanup) | `$0.06` | `$0.06` | `$0.11` |
| **AI Tutor (On-Device Gemma 4 E2B WebGPU)** | `~6,000` student tutor prompts/mo (`0` Cloud AI calls) | `$0.00` | `$0.00` | `$0.00` |
| **Host Platform Total** | **100 Students · `~$0.15 / student / mo`** | **`$0.06`** | **`$15.15`** | **`$21.31`** |

*\*Combined Cloud Run Always Free tier (`180k` vCPU-s, `360k` GiB-s, `2M` requests) reduces gross `$19.58` compute to `$14.31` net.*

Three practical classroom FinOps takeaways from running this stack (full formulas in [`docs/RUNNING_COST_100_STUDENTS.md`](https://github.com/wongcyrus/gcp-pocket-rpg/blob/main/docs/RUNNING_COST_100_STUDENTS.md)):
1. **On-Device Gemma 4 Eliminates LLM Token Risk**: Running Gemma 4 E2B locally in the browser keeps `~6,000` monthly tutor prompts at **`$0.00`** instead of `$15–$60+/month` in cloud LLM API calls—with zero risk of a student script draining an instructor's Vertex AI quota.
2. **Raise `max_instance_count` for Live Exams at `$0` Idle Cost**: Default `grader_worker_max_instances = 10` works for asynchronous homework, while a 100-student synchronized exam benefits from `grader_worker_max_instances = 35` and `platform_api_max_instances = 10`. Under Cloud Run request-based billing (`min = 0`), higher max concurrency adds zero idle cost.
3. **Use Dedicated Sandbox Projects (Education Grants / Event Credits):** This platform is built for throwaway sandbox projects funded by **Google Cloud Education Grants (Teaching Credits)**, **Cloud Study Jams**, **DevFest Buildathons**, or **hackathons**—never production accounts. While `grader-worker` automatically tears down Terraform lab resources (`~$0.00–$0.10/student/month`), the #1 real cost risk is a student manually creating non-Terraform resources (Cloud SQL, GKE, Cloud NAT, or large VMs) in the Console. Pair 1-to-1 student sandbox isolation with GCP Billing Budget Alerts—and add an Artifact Registry cleanup policy keeping the latest 2 image versions to bring idle host cost to **`$0.00/month`**.

***

## 5. Instructor Admin Console, Time-Ranked Excel Export & GCS-Only Forensic Logs

For graded university courses, completion alone isn't always enough—instructors need fair **speed-order ranking**, **full pass/fail audit trails**, and **academic-integrity telemetry** without bloating Firestore costs.

```mermaid
flowchart LR
    B["Browser Telemetry<br/>(copy, tabs, links, tutor)"] --> API["platform-api<br/>(Cloud Run)"]
    GW["grader-worker<br/>(pytest)"] --> GCS["GCS Bucket (180d TTL)<br/>Pytest .html + full .log"]
    GW --> WF["Cloud Workflows<br/>(report_object + log_object)"]
    WF --> API
    API --> FS["Firestore trial_logs<br/>(metadata + 12ch sig ONLY)"]
    API --> RAM["In-RAM Cross-Student<br/>Forensics & Time Ranking"]
    RAM --> XLS["/admin.html & CLI<br/>3-Sheet Excel (.xlsx)"]
```

![Instructor Admin Console fail-closed sign-in gate](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_08_admin_signin.png)
<figcaption>Fail-closed Instructor Admin Console (`/admin.html`) protected by `ADMIN_EMAILS`, CSP, and `X-Frame-Options: DENY`.</figcaption>

- **Fail-Closed RBAC & Zero Student-Account Control (`src/platform_api/routes/admin.py`)**: Empty `ADMIN_EMAILS` denies all requests with `403`. Instructors configure `ADMIN_EMAILS` via Cloud Run CLI, toggle game packs on/off live, pause submissions, and unlock stuck student labs via a single 60s-cached Firestore doc (`platform_config/settings`) with an immutable `admin_audit_logs` trail. Even an authorized (or compromised) admin **cannot control student GCP or Firebase Auth accounts**: `platform-api` holds strictly read-only `roles/firebaseauth.viewer`, `/unlock-project` strips `impersonate_sa` and `verified_permissions`, `/sessions` strips `session_json`, and `tfstate/` objects are never signed into URLs.
- **Modular Codebase**: Shared zip-slip safe pack extraction lives in `src/common/pack_zip.py` (used by both `platform-api` and `grader-worker`), `/api/admin/*` lives in `src/platform_api/routes/admin.py`, **paginated Admin tables** (`25`/`50`/`100`/`250` rows/page; exports still include all matched rows) keep large cohorts snappy, and `web-game/app.js` + `admin.js` directly import the unit-tested pure helpers from `web-game/utils.js`. Audio in `web-game/sound-engine.js` auto-mutes/suspends on window `blur` and `hidden`.
- **Completion-Time Ranked Final Marks**: First student to complete each task earns `+weight × base_mark` (configurable `0%`–`50%` in `/admin.html`, default `+25%`), scaling linearly down to `0%` for the last passer; leaderboard ties break by earliest `last_completed_at`.
- **Full Pytest Logs in GCS Only (Never Firestore DB)**: `grader-worker` writes both the paired `pytest-html` report (`.html`) and full untruncated stdout/stderr (`.log`) directly to GCS (`180-day` retention) using its existing `roles/storage.objectAdmin` role—keeping `platform-api` strictly read-only (`roles/storage.objectViewer`). Firestore `trial_logs` holds only compact metadata, telemetry counters, a 12-char normalized `error_signature`, a `<=240`-char preview, and GCS object pointers signed via V4 URLs on demand.
- **Cross-Student Forensic Correlation (Zero Extra DB Writes)**: `web-game/app.js` attaches lightweight behavior counters (`brief_copy_count`, `brief_copy_chars`, `tab_switches`, `focus_away_sec`, `console_link_clicks`, `ai_tutor_asks`) directly to `POST /api/mission/submit`. At export time, Cloud Run computes 6 flags in RAM: `ultra_fast_solve`, `brief_copied_full`, `zero_console_quick_pass`, `burst_peer_pass`, `shared_error_signature`, and `same_device_fingerprint`.
- **Zero-Dependency 3-Sheet Excel (`.xlsx`) Export**: `src/platform_api/grades.py` builds standards-compliant OOXML `.xlsx` workbooks (`Final Grades`, `Per-Task Marks`, and `All Trials & Forensics`) with frozen headers, auto-filters, native numeric cells, and spreadsheet formula-injection neutralization—accessible from `/admin.html`, `/api/admin/grades?format=xlsx`, or `scripts/export_grades.py --format xlsx`.

***

## 6. Automated Verification & CI

- **83 `pytest` tests (`89.50%` coverage across `src/`)** — covering `src/common/pack_zip.py` (`100%`), `src/platform_api/store.py` (`94%`), `src/platform_api/grades.py` (`93%`), `src/grader_worker/app.py` (`92%`), `src/platform_api/routes/admin.py` (`91%`), and `src/platform_api/app.py` (`86%`). Test suites: `test_platform_api.py`, `test_admin_api.py`, `test_export_grades.py`, `test_firestore_store.py`, `test_grader_worker.py`, `test_grader_workflow_yaml.py`, `test_pack_zip.py`, `test_deploy_firebase_hosting.py`, `test_reset_trainer.py`, and `test_sync_game_manifest.py`.
- **Zero-dependency JS unit tests (`7` tests via `node --test tests/utils.test.mjs tests/sound-engine.test.mjs`)** covering URL safety, CSV formula-injection neutralization, ETA formatting, telemetry clamping, pagination clamping, and focus-aware audio suspend/resume.
- **GitHub Actions CI (`.github/workflows/ci.yml`, passing in ~46s)** checking out the public `wongcyrus/gcp-game-rule-sample` pack side-by-side and running `pytest --cov=src --cov-fail-under=85`, JS syntax & unit checks, and `terraform fmt -check` + `terraform validate` on every push/PR to `main`.
- **Playwright Live E2E (`tests/e2e_ui_check.mjs` & `tests/e2e_admin_check.mjs`)** verifying sign-in, zero HUD horizontal overflow across `1024×768` to `1440×900`, all 36 GCP SVG icons loading, non-overlapping Radar & Mini-Map, real overworld encounters, 4-step Battle Mission Progress Bar, `📋 Log & Flow`, `✨ AI Tutor (Free)`, and the fail-closed `/admin.html` gate (`200`, CSP, `X-Frame-Options: DENY`).

***

**Source code:** [github.com/wongcyrus/gcp-pocket-rpg](https://github.com/wongcyrus/gcp-pocket-rpg) (original engine/infrastructure under MIT; third-party Pokémon/Google Cloud asset attributions & non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/gcp-pocket-rpg/blob/main/NOTICE.md)).

*Next in Part 3: Where do dozens of live-verified GCP tasks come from without writing every Terraform file and pytest check by hand?*
