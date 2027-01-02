# Running Cost & Capacity Guide — 100-Student Classroom Model

The active host is in **Hong Kong (`asia-east2`)**. The dollar tables below preserve the original **US grading-only baseline** (`us-central1` + `nam5`); they are neither a Hong Kong quote nor a measured multiplayer bill.

## Budgeting for online classes in Hong Kong

Use the [Cloud Run pricing calculator](https://cloud.google.com/products/calculator) with Hong Kong rates and your billing account's available free tier. Budget the [campus room](./ONLINE_CAMPUS_DESIGN.md) separately from the API, grading workers and student projects:

| What drives usage | How to estimate it |
| --- | --- |
| Connected time | A WebSocket is one ongoing request. With one room instance, 30 students connected for the **same** 45 minutes use roughly 2,700 active instance-seconds, **not** 30 × 2,700. At 1 vCPU and 512 MiB that's about 2,700 vCPU-seconds and 1,350 GiB-seconds, before startup, reconnects, network transfer or free-tier adjustments. An open class window with no sockets is not 45 minutes of room compute. |
| Network transfer | Sum bytes **sent to recipients**, not tiles walked. Each client gets at most four presence updates per second for up to eight classmates in its game, scene and room. One synthetic eight-peer view was about 1.3 kB as JSON or 0.25 kB with gzip; a subsequent badge change needed only 69 bytes. These exclude transport overhead and are not a production egress estimate. Use observed outbound bytes from a representative class. |
| Firestore and API | No movement or chat writes. Opening/closing a class updates its settings document. Admission reads settings, and the occupied room checks class policy through the API about every five seconds for the whole room, not once per student per tick. Grading still has its own reads and writes. |

Budget for connected time even when students are stationary or switch to Cloud Console: the game keeps its socket while the tab can send heartbeats. Pausing the campus disconnects the class and lets the room scale to zero. Cloud Workflows independently waits for lab submissions.

---

## Historical US baseline: executive summary

| Scenario | Host Platform / Month | Cost per Student / Month | Cost per Lab Run |
| --- | ---: | ---: | ---: |
| **Idle (Between Semesters / Holidays)** | **`$0.06`** (`$0.00` w/ AR cleanup) | `$0.00` | — |
| **100 Active Students (With GCP Free Tier)** | **`~$15.15 / mo`** | **`~$0.15`** | **`~$0.0076`** |
| **100 Active Students (Zero Free Tier / Pure Pay-As-You-Go)** | **`~$21.31 / mo`** | **`~$0.21`** | **`~$0.0107`** |
| **One-Time 50-Task Curriculum Generation (`gcp-game-rule-builder`)** | **`~$13–$16`** *(one-time)* | `~$0.13–$0.16` *(one-time)* | — |

> **Why is it ~$0.15 / student / month?**
> 1. **Zero idle compute:** Both `platform-api` and `grader-worker` run on Cloud Run v2 with `min_instance_count = 0` and request-based billing.
> 2. **Zero-cost durable waiting:** While a student spends 15–45 minutes solving a lab in the Google Cloud Console, **Cloud Workflows (`events.await_callback`)** suspends the grading state machine at `$0.00` compute—no polling workers or idle VMs.
> 3. **Zero AI API bill:** The battle **AI Tutor (`✨ AI Tutor (Free)`)** runs **Gemma 4 E2B LiteRT** 100% on-device in the student's browser (WebGPU + OPFS cache), saving an estimated **`$15–$60+/month`** compared to a hosted cloud LLM API at 6,000+ tutor prompts/month.

---

## 1. 100-Student Workload Assumptions (1 Month)

- **Active Cohort:** `100` monthly active students (Identity Platform email/password).
- **Lab Volume:** `20` lab sessions per student per month (~5 labs/week) = **`2,000` total lab runs / month** (`~67` runs/day average; **`~200` runs/day** on peak class or exam days).
- **Trials per Lab:** Average `2` `Activate Deploy Token!` checks per lab (`setup` + `ready` + `2 × check` + `cleanup` = `5` `grader-worker` HTTP phase calls).
- **Active `grader-worker` Compute per Lab (`2 vCPU / 2 GiB`):**
  - `setup` (unpack GCS task + `terraform apply`): `~60s`
  - `ready` (readiness verification): `~15s`
  - `check` (`pytest` assertions, avg 2 trials × `25s`): `~50s`
  - `cleanup` (`terraform destroy` + report upload): `~55s`
  - **Total billed compute per lab:** **`~180s` (3 minutes)** -> `360` vCPU-seconds + `360` GiB-seconds (`~$0.00954` gross per lab).
- **Active `platform-api` Compute (`1 vCPU / 512 MiB`):**
  - `~50` fast API calls per lab (encounter ticket minting, session start, `4s` status polls paused when `document.hidden`, submit, CloudDex refresh) + `~20k` general sign-in/overworld requests = **`~120,000` requests/month** × `~0.15s` avg = `18,000` vCPU-s, `9,000` GiB-s.
- **Static Web Assets (`web-game/`):**
  - `900` static files (`~51.3 MB` total on Firebase Hosting: core app/admin/tiles/icons + `387` lazily loaded battle artworks at `~130 KB` each, browser-cached 24h via `Cache-Control: public, max-age=86400`).
  - Assuming each student loads `~3.5 MB` (core bundle + 20 encountered artworks) and clears/refreshes cache 10 times/month: **`~3.5 GB / month`** CDN egress.

---

## 2. Service-by-Service Monthly Cost Breakdown (`us-central1` / `nam5`)

| Service | Configuration modeled | 100-Student Usage (2,000 Labs / mo) | Idle / mo | With Free Tier | Pure Pay-As-You-Go |
| --- | --- | --- | ---: | ---: | ---: |
| **Cloud Run (`grader-worker`)** | `min=0`, `max=10`, `2 vCPU / 2 GiB`, request-billed | `720k` vCPU-s, `720k` GiB-s, `10k` reqs | `$0.00` | `$13.86`* | `$19.08` |
| **Cloud Run (`platform-api`)** | `min=0`, `max=5`, `1 vCPU / 512 MiB`, request-billed | `18k` vCPU-s, `9k` GiB-s, `120k` reqs | `$0.00` | `$0.45`* | `$0.50` |
| **Cloud Workflows** | `grader-state-machine` (`events.await_callback`) | `~48k` internal + `~16k` HTTP steps | `$0.00` | `$0.78` | `$0.88` |
| **Firestore Native (`nam5`)** | Deny-all browser rules; backend IAM only | `~120k` reads/mo (`~4k`/day avg, `~12k` peak), `~24k` writes/mo | `$0.00` | `$0.00` | `$0.12` |
| **Firebase Hosting** | `900` static files (`~51.3 MB`), CDN cached | `0.05 GB` storage, `~3.5 GB` transfer/mo | `$0.00` | `$0.00` | `$0.53` |
| **Identity Platform** | Email/password (`allow_self_signup=false`) | `100` MAUs (`50,000` free MAUs) | `$0.00` | `$0.00` | `$0.00` |
| **Cloud Storage** | Private `game_packs` (`~1 MB`) + `grader_reports` (`.html` + `.log`, **180d TTL**) | `~0.5 GB`, `4k` Class A, `10k` Class B ops | `$0.00` | `$0.00` | `$0.03` |
| **Artifact Registry** | Docker repo (`1.09 GB` deduplicated across `10` tags `v1..v5`) | `0.59 GB` above `0.5 GB` free tier | `$0.06`† | `$0.06`† | `$0.11` |
| **Secret Manager** | `pocket-rpg-encounter-secret` (`1` active version) | `1` version (`6` free), `~500` cold-start reads | `$0.00` | `$0.00` | `$0.06` |
| **Cloud Build & Logging** | Deploy builds + Cloud Run/Auth request logs | `<30` build-min (`2,500` free); `~1–2 GiB` logs (`50 GiB` free) | `$0.00` | `$0.00` | `$0.00` |
| **AI Tutor (Gemma 4 E2B)** | On-device WebGPU + OPFS (zero Cloud AI fallback) | `~6,000` student tutor prompts/mo | `$0.00` | `$0.00` | `$0.00` |
| **Host Platform Total** | **100 Students · 2,000 Lab Runs / mo** | — | **`$0.06`†** | **`$15.15`** | **`$21.31`** |

*\*Cloud Run Tier 1 (`us-central1`) request-based rates: `$0.00002400 / vCPU-s`, `$0.00000250 / GiB-s`, `$0.40 / 1M requests`. The billing-account monthly free tier (`180k` vCPU-s = `$4.32`, `360k` GiB-s = `$0.90`, `2M` requests = `$0.05` on `130k` reqs) reduces combined Cloud Run from `$19.58` gross to **`$14.31` net**.*  
*†Artifact Registry (`$0.10 / GB-month` after `0.5 GB` free) is the **only non-zero idle cost**. Adding a cleanup policy that retains only the latest 2 tagged images per service shrinks storage to `~0.45 GB`, bringing idle cost to **`$0.00 / month`**.*

---

## 3. Exact Math Reference

1. **Cloud Run (`platform-api` + `grader-worker`):**
   - Combined vCPU-s: `720,000 + 18,000 = 738,000` -> billable after `180,000` free = `558,000 × $0.000024 = $13.39`
   - Combined GiB-s: `720,000 + 9,000 = 729,000` -> billable after `360,000` free = `369,000 × $0.0000025 = $0.92`
   - Combined Requests: `130,000` (fully inside `2,000,000` free tier -> `$0.00`)
   - **Net Cloud Run:** `$13.39 + $0.92 = $14.31 / month` (`$19.58` without free tier)
2. **Cloud Workflows (`grader-state-machine`):**
   - `2,000 × ~24` internal steps = `48,000` -> `(48k − 5k free) × $0.01 / 1k = $0.43`
   - `2,000 × 8` HTTP calls (conservatively priced as external steps) = `16,000` -> `(16k − 2k free) × $0.025 / 1k = $0.35`
   - **Net Cloud Workflows:** `$0.78 / month` (`$0.88` without free tier)
3. **Firestore Native (`nam5`):**
   - Free quota resets daily (`50,000` reads/day, `20,000` writes/day, `20,000` deletes/day, `1 GiB` storage).
   - Even on a peak class day (`200` labs in a single day = `~12,000` reads, `~2,400` writes), usage stays below **25% of the daily free quota** -> **`$0.00 / month`**.
   - **GCS-only forensic Pytest logging:** Full untruncated Pytest `.log` and `pytest-html` `.html` files are stored exclusively in GCS (`grader_reports`, **180-day TTL** for full-semester auditability). Firestore `trial_logs` stores only compact metadata, telemetry counters, a 12-char normalized `error_signature`, a `<=240`-char error preview, and GCS object pointers. Client behavior telemetry rides inside the existing `POST /api/mission/submit` payload (**0 extra Firestore writes**).

---

## 4. Concurrency Tuning for 100 Simultaneous Students (Exam Mode)

The default `terraform/variables.tf` limits are sized for modest cohorts (`grader_worker_max_instances = 10`, `platform_api_max_instances = 5`). If all **100 students launch a timed lab or Exam Mode assessment (`exam_mode = true`) simultaneously**, burst setup traffic will queue behind 10 worker instances.

For a 100-student live class or exam, set:

```hcl
grader_worker_max_instances = 35
platform_api_max_instances  = 10
```

Because Cloud Run uses request-based billing with `min_instance_count = 0`, raising `max_instance_count` **does not increase idle cost or total monthly cost**—the same `2,000` lab runs simply finish faster in parallel and immediately scale back to zero once students enter the Cloud Console solving phase.

---

## 5. Student Sandbox Projects (Education Grants & Event Credits)

**Intended Deployment Scope:** HKIIT Cloud Guardians is designed specifically for **isolated, throwaway student sandbox projects** provisioned via:
- **Google Cloud Education Grants (Faculty / Teaching Credits):** Eligible university/college instructors receive teaching credits (typically up to `$50` per student and `$100` for faculty, requiring no student credit card) that students redeem into individual course sandbox projects.
- **Community Event & Workshop Credits:** Temporary promotional credits distributed at **GDG DevFests**, **Cloud Study Jams**, **Buildathons**, and **student hackathons**.

Because `grader-worker` requires `roles/editor` + `roles/resourcemanager.projectIamAdmin` (live-verified via `POST /verify-project` before saving) to provision and tear down real lab infrastructure, students should **never** connect a production or personal-billing GCP project.

The historical US estimate covers the host only. Student sandbox projects have a separate bill, especially for resources created manually rather than by the grader:

- **Normal ephemeral lab cost (`~$0.00–$0.10 / student / month`):** `grader-worker` executes `terraform destroy` during `cleanup` after pass, escape, error, or timeout, so short-lived serverless/IAM/storage/VPC lab resources cost pennies or stay inside each student project's free tier.
- **What can spike a sandbox bill:**
  1. A student manually provisions an expensive non-Terraform resource in the Cloud Console (e.g., **Cloud SQL**, **GKE cluster**, **Cloud NAT**, **static external IPs**, or **large Compute VMs**) and leaves it running overnight.
  2. A student unlinks their project or revokes `grader-worker` IAM mid-lab before `cleanup` runs, leaving orphaned resources behind.
- **Recommended classroom guardrails:**
  1. **1-to-1 Student Project Isolation:** Have each student connect their own GCP lab project (backed by Google Cloud student credits or a dedicated course project) rather than sharing one billing pool. The Platform API already enforces 1-to-1 project exclusivity and teacher-locked bindings.
  2. **GCP Billing Budget Alerts:** Attach a Billing Budget Alert (`$5` / `$10` / `$25` thresholds) to the host project and every instructor-managed sandbox project.
  3. **Artifact Registry Cleanup Policy:** Keep only the latest 2 tagged images per service (`platform-api`, `grader-worker`) and delete untagged digests after 1 day so host idle cost stays at **`$0.00/month`**.

---

## 6. Offline Task Authoring Cost (`gcp-game-rule-builder`)

Task generation runs offline only when instructors author new curriculum content—never during student gameplay:
- Live-verified autonomous task generation via Google ADK `SkillToolset` costs **`~$0.26–$0.31` per passing task** on Vertex AI (strictly capped by `--max-cost-usd`).
- Generating a complete **50-task semester curriculum** costs **`~$13–$16` one-time**, or **`~$0.13–$0.16` per student** across a 100-student cohort.
