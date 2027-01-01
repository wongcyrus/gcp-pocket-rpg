# Durable Cloud Workflows Grader Design

`src/workflows/grader_workflow.yaml` is the core orchestration engine of **HKIIT Cloud Guardians**. It turns long-running, multi-phase Terraform + `pytest` grading into a **durable, zero-idle-cost, failure-safe state machine**.

This is the **assessment path**, not the multiplayer server. The [online campus](./ONLINE_CAMPUS_DESIGN.md) uses a separate WebSocket connection for avatars and paired chat. Losing that socket does not cancel a workflow; the browser reads mission status over HTTPS when the student returns.

---

## End-to-End Architecture Diagram

![Durable Cloud Workflows Grader State Machine](./images/workflows_state_machine_gcp.jpg)

> **Live Demo Video (`00:44`–`03:00`):** [Watch the end-to-end Cloud Workflows grading loop on YouTube (`https://youtu.be/lgXpJ5IzlJo?t=44`)](https://youtu.be/lgXpJ5IzlJo?t=44) — real GCP lab setup, Trial 1 `404` failure decoded by on-device Gemma 4, Trial 2 pass, guaranteed cleanup, and live player-visible `Execution Flow`.

---

## Why Cloud Workflows Is the Key Architectural Choice

1. **No grading worker waiting for the student:** `events.await_callback` suspends the workflow execution for up to **2 hours** (`wait_timeout_seconds = 7200`) without keeping a grader instance active. A connected multiplayer room has its own billing lifecycle.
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
| **Check (`test_05_check.py`)** | No tests collected, or only skipped / expected-failure results | A pass requires pytest success and at least one ordinary passing test call. With no such evidence and no test failure, the worker returns exit code `5` (`no_checks`). The workflow goes straight to cleanup. The API logs an `ungraded` trial, releases the lock and leaves marks unchanged, without applying the failure cooldown. |
| **Cleanup (`test_06_cleanup.py`)** | `pytest` returns `passed = false` **OR** HTTP `500`/`504` timeout | Wrapped in its own `run_cleanup_safely` (`try / except`). Never skips `maybe_report_complete`: records `cleanup_passed = false` and **always releases `active_locks/{user_id}`** so no student is ever stuck locked for 2 hours. |

---

## Player-Visible Execution Timeline (`timeline`)

Both `grader-worker` and `platform-api` atomically append sanitized step records to Firestore `sessions/{session_id}.timeline` using `firestore.ArrayUnion`:

```json
{ "step": "check", "status": "failed", "duration_s": 1.12, "at": "2026-12-28T10:15:22Z" }
```

`_format_session_response()` strictly whitelists `{step, status, at, duration_s, trial, failed_phase}` — so players see their own live step-by-step flow in the **`📋 Log & Flow`** tab without ever exposing `callback_url`, `workflow_execution`, or requiring `roles/workflows.viewer`.

---

- **One-Time Callback Retry Loop (`max_trials = 4`) & GCS Artifact Forwarding:** On each failed check with `trial_count < 4`, the workflow registers a fresh callback URL and forwards both **`report_object`** (paired `pytest-html` report) and **`log_object`** (full untruncated Pytest stdout/stderr `.log` archived in GCS, never stored in Firestore). On completion, `maybe_report_complete` forwards both pointers so instructors can inspect every pass/fail attempt in `/admin.html` or Excel (`.xlsx`) export for **180 days**.
- **Contract Verification & Admin Lock Recovery:** `tests/test_grader_workflow_yaml.py` validates workflow structure, nested `try / except` cleanup guards, `check_skip_action`, and strict Pydantic field parity across `PhaseResult`, `MissionCallbackRequest`, and `MissionCompleteRequest`. If an execution ever leaves a student stuck, an instructor can call **Release Lock** in `/admin.html` (`failed_phase = "admin_released"`).

## Anti-DoS Guards Protecting the Workflow

- **Atomic single-session lock:** `active_locks/{user_id}` (`@firestore.transactional`) enforces at most **1 active workflow per student** even under parallel `POST /api/mission/start` bursts (`409 Conflict`).
- **Rate limits & cooldowns (`rate_limits/{user_id}`):**
  - `60s` cooldown after skip, `30s` cooldown after failed/escaped lab
  - `15s` cooldown between check submissions
  - `3` lab starts / 10 min, `20` lab starts / 24h
  - `5` GCP project verifications / 10 min
