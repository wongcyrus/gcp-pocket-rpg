# Durable Cloud Workflows Grader Design

`src/workflows/grader_workflow.yaml` is the core orchestration engine of **GCP Pocket Monster RPG**. It turns long-running, multi-phase Terraform + `pytest` grading into a **durable, zero-idle-cost, failure-safe state machine**.

---

## End-to-End Flow Diagram

```mermaid
flowchart TD
    A["POST /api/mission/start<br/>(atomic active_locks/{uid})"] --> B["create_callback + register_callback<br/>(POST /api/mission/callback)"]
    B --> C["phase_setup<br/>(test_01_setup.py + TF apply)"]
    C -->|"passed = false"| ERR["except: failed_phase = setup"]
    C -->|"passed = true"| D["phase_ready<br/>(test_02_ready.py)"]
    D -->|"passed = false"| ERR2["except: failed_phase = ready"]
    D -->|"passed = true"| E["await_student_submit<br/>(Paused · $0 compute · timeout 7200s)"]

    E -->|"action = skip<br/>(Give Up & Clean Up)"| SKIP["failed_phase = skipped<br/>jump to cleanup"]
    E -->|"timeout (2h) or error"| ERR3["except: failed_phase = timeout_or_error"]
    E -->|"submitted = true<br/>(Attack & Verify)"| F["phase_check<br/>(test_05_check.py · --tb=short)"]

    F -->|"passed = true"| CLEAN
    F -->|"passed = false & trial < 4"| RETRY["create_retry_callback<br/>+ register new callback_url<br/>(status = ready + failure_detail)"]
    RETRY --> E
    F -->|"passed = false & trial == 4"| CLEAN

    ERR --> CLEAN
    ERR2 --> CLEAN
    ERR3 --> CLEAN
    SKIP --> CLEAN

    subgraph CLEAN["run_cleanup_safely (ALWAYS RUNS · wrapped in try/except)"]
      G["phase_cleanup<br/>(test_06_cleanup.py + TF destroy)"] -->|"ok"| H["record_cleanup<br/>cleanup_passed = body.passed"]
      G -->|"HTTP 500/504/network error"| I["mark_cleanup_failed<br/>cleanup_passed = false"]
    end

    H --> J["maybe_report_complete<br/>(POST /api/mission/complete<br/>releases active_locks/{uid})"]
    I --> J
```

---

## Why Cloud Workflows Is the Key Architectural Choice

1. **Zero idle billing while students think:** `events.await_callback` suspends the workflow execution for up to **2 hours** (`wait_timeout_seconds = 7200`) with **zero running Cloud Run containers**.
2. **No single-request timeouts:** Terraform provisioning (`30–120s`), student work (`5–60 min`), multi-trial verification, and `terraform destroy` cleanup never share one HTTP connection.
3. **Strict server-side authority:** Every transition calls `grader-worker` and `platform-api` with **OIDC authentication**. Students cannot skip steps, forge `passed: true`, or read `answer.tf` / `test_05_check.py`.

---

## Phase-by-Phase Unhappy Path & Failure Matrix

| Phase | What Can Go Wrong | How the Workflow & Worker Handle It |
| --- | --- | --- |
| **Setup (`test_01_setup.py`)** | Terraform error, missing API, quota error, or `504` timeout | `check_setup_ok` raises `"setup_failed"` → sets `failed_phase = "setup"`. `grader-worker` uploads any partial `.tfstate` inside `finally:` so `phase_cleanup` can still tear down partially created resources. |
| **Ready (`test_02_ready.py`)** | Readiness assertion fails or times out | `check_ready_ok` raises `"ready_failed"` → sets `failed_phase = "ready"` → falls straight into `run_cleanup_safely`. |
| **Wait (`await_student_submit`)** | Student abandons tab for 2h | `events.await_callback` times out → `except` sets `failed_phase = "timeout_or_error"` → runs `run_cleanup_safely` → `/api/mission/complete` marks `failed` and releases `active_locks/{user_id}`. |
| **Callback (`SendHttpCallback`)** | Sub-second retry race or dead/expired `404` URL | `platform-api` retries once after `0.8s`. On persistent `404`, `submit` marks `failed` (`callback_expired`), releases the lock, and returns `410 Gone`; `skip` marks `skipped` and releases the lock immediately. |
| **Give Up (`action: "skip"`)** | Student wants to abandon a live lab | Blocked with `409` during `setting_up`/`checking`/`cleaning_up`. From `ready`, sends `{"action": "skip"}` → `check_skip_action` sets `failed_phase = "skipped"` → runs `run_cleanup_safely` → does **not** falsely re-raise the workflow as failed. Applies a `60s` cooldown. |
| **Check (`test_05_check.py`)** | Student config wrong / resource missing | Runs with `--tb=short` and preserves up to `6000` chars of log tail. If `trial_count < 4`, registers a **brand-new one-time callback URL** and loops back to `await_student_submit`. On Trial 4 failure, exits to `run_cleanup_safely` → status `escaped` (`30s` cooldown). |
| **Cleanup (`test_06_cleanup.py`)** | `pytest` returns `passed = false` **OR** HTTP `500`/`504` timeout | Wrapped in its own `run_cleanup_safely` (`try / except`). Never skips `maybe_report_complete`: records `cleanup_passed = false` and **always releases `active_locks/{user_id}`** so no student is ever stuck locked for 2 hours. |

---

## Player-Visible Execution Timeline (`timeline`)

Both `grader-worker` and `platform-api` atomically append sanitized step records to Firestore `sessions/{session_id}.timeline` using `firestore.ArrayUnion`:

```json
{ "step": "check", "status": "failed", "duration_s": 1.12, "at": "2026-12-28T10:15:22Z" }
```

`_format_session_response()` strictly whitelists `{step, status, at, duration_s, trial, failed_phase}` — so players see their own live step-by-step flow in the **`📋 Log & Flow`** tab without ever exposing `callback_url`, `workflow_execution`, or requiring `roles/workflows.viewer`.

---

## Anti-DoS Guards Protecting the Workflow

- **Atomic single-session lock:** `active_locks/{user_id}` (`@firestore.transactional`) enforces at most **1 active workflow per student** even under parallel `POST /api/mission/start` bursts (`409 Conflict`).
- **Rate limits & cooldowns (`rate_limits/{user_id}`):**
  - `60s` cooldown after skip, `30s` cooldown after failed/escaped lab
  - `15s` cooldown between check submissions
  - `3` lab starts / 10 min, `20` lab starts / 24h
  - `5` GCP project verifications / 10 min
