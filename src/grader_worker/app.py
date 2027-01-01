"""Cloud Run Grader Worker executing stateful pytest + Terraform phases per session."""
from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
from typing import Any, Literal
import zipfile

from src.common import DEFAULT_REGION, PROJECT_OWNER_LABEL
from src.common.pack_zip import safe_extract_zip
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

_SAFE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
_PROJECT_ID_RE = re.compile(r"^[a-z][a-z0-9-]{4,28}[a-z0-9]$")
_REGION_RE = re.compile(r"^[a-z]{2,16}-[a-z]{2,16}[0-9]{1,2}$")
_SA_EMAIL_RE = re.compile(r"^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")

PHASE_TO_FILE: dict[str, str] = {
    "setup": "test_01_setup.py",
    "ready": "test_02_ready.py",
    "answer": "test_03_answer.py",
    "challenge": "test_04_challenge.py",
    "check": "test_05_check.py",
    "cleanup": "test_06_cleanup.py",
}

PHASE_TO_SESSION_STATUS: dict[str, str] = {
    "setup": "setting_up",
    "ready": "ready",
    "check": "checking",
    "cleanup": "cleaning_up",
}


def validate_safe_id(value: str, label: str) -> str:
    clean = str(value or "").strip()
    if not _SAFE_ID_RE.fullmatch(clean):
        raise ValueError(f"Invalid {label}: {value!r}")
    return clean


def validate_project_id(value: str) -> str:
    clean = str(value or "").strip()
    if not _PROJECT_ID_RE.fullmatch(clean):
        raise ValueError(f"Invalid GCP project_id: {value!r}")
    return clean


def validate_service_account(value: str | None) -> str | None:
    if value is None:
        return None
    clean = str(value).strip()
    if not clean:
        return None
    if not _SA_EMAIL_RE.fullmatch(clean):
        raise ValueError(f"Invalid impersonate_sa: {value!r}")
    return clean


def _get_firestore_client() -> Any:
    from google.cloud import firestore

    project = (
        os.getenv("FIRESTORE_PROJECT")
        or os.getenv("GCP_HOST_PROJECT_ID")
        or os.getenv("GCP_PROJECT_ID")
        or ""
    ).strip() or None
    return firestore.Client(project=project) if project else firestore.Client()


def _update_session_status(
    session_id: str,
    status: str,
    *,
    phase: str,
    extra: dict[str, Any] | None = None,
    timeline_event: dict[str, Any] | None = None,
) -> bool:
    """Optionally update Firestore sessions/{session_id} when STORE_MODE=firestore."""
    if os.getenv("STORE_MODE", "memory").strip().lower() != "firestore":
        return False
    payload: dict[str, Any] = {
        "session_id": session_id,
        "status": status,
        "phase": phase,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if extra:
        payload.update(extra)
    if timeline_event:
        try:
            from google.cloud import firestore

            payload["timeline"] = firestore.ArrayUnion([timeline_event])
        except Exception:  # pragma: no cover - defensive fallback
            pass
    try:
        db = _get_firestore_client()
        db.collection("sessions").document(session_id).set(payload, merge=True)
        return True
    except Exception as exc:  # pragma: no cover - defensive telemetry guard
        logger.warning("Failed to update Firestore session %s status=%s: %s", session_id, status, exc)
        return False


class PhaseRequest(BaseModel):
    session_id: str
    user_id: str
    game: str = "sample"
    task_id: str
    phase: Literal["setup", "ready", "answer", "challenge", "check", "cleanup"]
    target_project_id: str
    target_region: str = DEFAULT_REGION
    impersonate_sa: str | None = None
    session_json: dict[str, Any] = Field(default_factory=dict)
    timeout_seconds: int = Field(default=300, ge=10, le=1800)


class PhaseResult(BaseModel):
    session_id: str
    phase: str
    passed: bool
    exit_code: int
    duration_seconds: float
    report_object: str | None = None
    log_object: str | None = None
    stdout_tail: str = ""


class VerifyProjectRequest(BaseModel):
    target_project_id: str
    impersonate_sa: str | None = None


class VerifyProjectResult(BaseModel):
    verified: bool
    project_id: str
    project_state: str | None = None
    owner_label: str | None = None
    granted_permissions: list[str] = Field(default_factory=list)
    missing_permissions: list[str] = Field(default_factory=list)
    missing_roles: list[str] = Field(default_factory=list)
    error: str | None = None


_EDITOR_VERIFY_PERMS: tuple[str, ...] = (
    "resourcemanager.projects.get",
    "serviceusage.services.enable",
    "storage.buckets.create",
    "pubsub.topics.create",
)
_IAM_ADMIN_VERIFY_PERMS: tuple[str, ...] = (
    "resourcemanager.projects.getIamPolicy",
    "resourcemanager.projects.setIamPolicy",
)
_ALL_VERIFY_PERMS: tuple[str, ...] = _EDITOR_VERIFY_PERMS + _IAM_ADMIN_VERIFY_PERMS


def _get_target_access_token(impersonate_sa: str | None = None) -> str:
    """Obtain an OAuth2 access token for the Grader Worker (optionally impersonating a target SA)."""
    import google.auth
    from google.auth.transport.requests import Request as GoogleAuthRequest

    creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    if impersonate_sa:
        from google.auth import impersonated_credentials

        creds = impersonated_credentials.Credentials(
            source_credentials=creds,
            target_principal=impersonate_sa,
            target_scopes=["https://www.googleapis.com/auth/cloud-platform"],
            lifetime=300,
        )
    creds.refresh(GoogleAuthRequest())
    token = str(getattr(creds, "token", "") or "").strip()
    if not token:
        raise RuntimeError("Empty access token returned from Google Auth")
    return token


def _get_blocked_projects() -> set[str]:
    """Return host, sandbox, and explicitly blocked project IDs that students may never target."""
    blocked: set[str] = set()
    for var in ("GCP_HOST_PROJECT_ID", "GCP_SANDBOX_PROJECT_ID"):
        val = os.getenv(var, "").strip().lower()
        if val:
            blocked.add(val)
    extra = os.getenv("BLOCKED_TARGET_PROJECTS", "").strip()
    for item in extra.split(","):
        clean = item.strip().lower()
        if clean:
            blocked.add(clean)
    return blocked


_HOST_INTERNAL_ENV_KEYS: tuple[str, ...] = (
    "GCP_HOST_PROJECT_ID",
    "GCP_HOST_PROJECT_NUMBER",
    "GCP_HOST_REGION",
    "GCP_SANDBOX_PROJECT_ID",
    "BLOCKED_TARGET_PROJECTS",
    "GAME_PACKS_BUCKET",
    "GRADER_REPORTS_BUCKET",
    "PLATFORM_API_URL",
    "GRADER_WORKER_URL",
    "GRADER_WORKFLOW_NAME",
    "GRADER_WORKER_SA_EMAIL",
    "STORE_MODE",
    "FIRESTORE_PROJECT",
    "AUTH_MODE",
    "EXAM_MODE",
    "ALLOW_SELF_SIGNUP",
    "ALLOW_STUDENT_RESET",
    "ENCOUNTER_TOKEN_SECRET",
    "FIREBASE_WEB_API_KEY",
    "FIREBASE_PROJECT_ID",
    "FIREBASE_AUTH_DOMAIN",
    "K_SERVICE",
    "K_REVISION",
    "K_CONFIGURATION",
)

_HOST_INTERNAL_ENV_PREFIXES: tuple[str, ...] = (
    "FIREBASE_",
    "ENCOUNTER_",
)


def verify_target_project(
    req: VerifyProjectRequest,
    *,
    http_client: Any | None = None,
    token_getter: Any | None = None,
) -> VerifyProjectResult:
    """Call Cloud Resource Manager v3 on the target project to verify existence and required IAM roles."""
    safe_project = validate_project_id(req.target_project_id)
    safe_impersonate_sa = validate_service_account(req.impersonate_sa)

    blocked_projects = _get_blocked_projects()
    if safe_project.lower() in blocked_projects:
        raise ValueError("Refusing to verify platform-managed project as student target")
    if safe_impersonate_sa and any(
        safe_impersonate_sa.lower().endswith(f"@{bp}.iam.gserviceaccount.com")
        for bp in blocked_projects
    ):
        raise ValueError("Refusing to impersonate platform-managed project service account")

    try:
        token = (token_getter or _get_target_access_token)(safe_impersonate_sa)
    except Exception as exc:
        logger.warning("Failed to obtain access token for project %s: %s", safe_project, exc)
        return VerifyProjectResult(
            verified=False,
            project_id=safe_project,
            missing_permissions=list(_ALL_VERIFY_PERMS),
            missing_roles=["roles/editor", "roles/resourcemanager.projectIamAdmin"],
            error=(
                f"Failed to authenticate Grader Service Account for project '{safe_project}'. "
                "Verify impersonation / IAM permissions and retry."
            ),
        )

    import httpx

    headers = {"Authorization": f"Bearer {token}"}
    base_url = f"https://cloudresourcemanager.googleapis.com/v3/projects/{safe_project}"

    def _run_checks(client: Any) -> VerifyProjectResult:
        proj_resp = client.get(base_url, headers=headers, timeout=12.0)
        if proj_resp.status_code in (403, 404):
            return VerifyProjectResult(
                verified=False,
                project_id=safe_project,
                missing_permissions=list(_ALL_VERIFY_PERMS),
                missing_roles=["roles/editor", "roles/resourcemanager.projectIamAdmin"],
                error=(
                    f"Cannot access GCP project '{safe_project}' (HTTP {proj_resp.status_code}). "
                    "Verify the Project ID is spelled correctly and run the Cloud Shell command "
                    "below to grant roles/editor and roles/resourcemanager.projectIamAdmin."
                ),
            )
        if proj_resp.status_code >= 400:
            return VerifyProjectResult(
                verified=False,
                project_id=safe_project,
                error=(
                    f"Cloud Resource Manager returned HTTP {proj_resp.status_code} "
                    f"while checking project '{safe_project}'."
                ),
            )

        proj_data = proj_resp.json() if proj_resp.content else {}
        project_state = str(proj_data.get("state") or "ACTIVE").upper()
        if project_state != "ACTIVE":
            return VerifyProjectResult(
                verified=False,
                project_id=safe_project,
                project_state=project_state,
                error=f"GCP project '{safe_project}' is in state {project_state} (must be ACTIVE).",
            )

        perm_resp = client.post(
            f"{base_url}:testIamPermissions",
            headers=headers,
            json={"permissions": list(_ALL_VERIFY_PERMS)},
            timeout=12.0,
        )
        if perm_resp.status_code >= 400:
            return VerifyProjectResult(
                verified=False,
                project_id=safe_project,
                project_state=project_state,
                error=(
                    f"IAM permission check failed on project '{safe_project}' "
                    f"(HTTP {perm_resp.status_code})."
                ),
            )

        perm_data = perm_resp.json() if perm_resp.content else {}
        granted_set = set(perm_data.get("permissions") or [])
        missing_perms = [p for p in _ALL_VERIFY_PERMS if p not in granted_set]
        missing_roles: list[str] = []
        if any(p not in granted_set for p in _EDITOR_VERIFY_PERMS):
            missing_roles.append("roles/editor")
        if any(p not in granted_set for p in _IAM_ADMIN_VERIFY_PERMS):
            missing_roles.append("roles/resourcemanager.projectIamAdmin")

        if missing_perms:
            roles_str = ", ".join(missing_roles) if missing_roles else "required project roles"
            return VerifyProjectResult(
                verified=False,
                project_id=safe_project,
                project_state=project_state,
                granted_permissions=sorted(granted_set),
                missing_permissions=missing_perms,
                missing_roles=missing_roles,
                error=(
                    f"Project '{safe_project}' exists, but the Grader Service Account is missing "
                    f"{roles_str} (missing: {', '.join(missing_perms)}). "
                    "Run the Cloud Shell IAM commands below and click Verify & Connect again."
                ),
            )

        return VerifyProjectResult(
            verified=True,
            project_id=safe_project,
            project_state=project_state,
            owner_label=(proj_data.get("labels") or {}).get(PROJECT_OWNER_LABEL),
            granted_permissions=sorted(granted_set),
            missing_permissions=[],
            missing_roles=[],
            error=None,
        )

    try:
        if http_client is not None:
            return _run_checks(http_client)
        with httpx.Client() as client:
            return _run_checks(client)
    except Exception as exc:
        logger.warning("Project verification call failed for %s: %s", safe_project, exc)
        return VerifyProjectResult(
            verified=False,
            project_id=safe_project,
            error=f"Network error verifying GCP project '{safe_project}'. Please retry.",
        )


def _resolve_pack_root(game: str, work_dir: Path) -> Path:
    """Resolve the game pack from LOCAL_PACKS_ROOT or Cloud Storage (<game>.zip)."""
    safe_game = validate_safe_id(game, "game")
    local_root = os.getenv("LOCAL_PACKS_ROOT", "").strip()
    if local_root:
        candidate = Path(local_root).resolve()
        if (candidate / safe_game).is_dir():
            return candidate.parent if candidate.name == "tests" else candidate

    bucket_name = os.getenv("GAME_PACKS_BUCKET", "").strip()
    if not bucket_name:
        raise RuntimeError(
            "Neither LOCAL_PACKS_ROOT (with matching game dir) nor GAME_PACKS_BUCKET is configured."
        )

    from google.cloud import storage

    client = storage.Client()
    blob = client.bucket(bucket_name).blob(f"{safe_game}.zip")
    zip_path = work_dir / f"{safe_game}.zip"
    blob.download_to_filename(str(zip_path))

    extract_dir = work_dir / "pack"
    safe_extract_zip(zip_path, extract_dir)
    return extract_dir


def _get_storage_client() -> Any:
    from google.cloud import storage

    return storage.Client()


def _tf_seed_root(req: PhaseRequest, safe_session: str) -> tuple[str, Path]:
    seed = str(
        req.session_json.get("session_seed")
        or req.session_json.get("seed")
        or safe_session
    ).strip()
    safe_seed = re.sub(r"[^a-zA-Z0-9_-]", "_", seed) or safe_session
    return seed, Path(tempfile.gettempdir()) / "gcp-game-tf" / safe_seed


def _restore_tfstate_if_configured(session_id: str, tf_seed_root: Path) -> int:
    bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
    if not bucket_name:
        return 0
    prefix = f"tfstate/{session_id}/"
    client = _get_storage_client()
    bucket = client.bucket(bucket_name)
    tf_seed_root.mkdir(parents=True, exist_ok=True)
    root_resolved = tf_seed_root.resolve()
    count = 0
    for blob in bucket.list_blobs(prefix=prefix):
        rel = blob.name[len(prefix) :]
        if not rel or rel.endswith("/"):
            continue
        dest = (tf_seed_root / rel).resolve()
        if not dest.is_relative_to(root_resolved):
            raise ValueError(f"Unsafe tfstate object path: {blob.name}")
        dest.parent.mkdir(parents=True, exist_ok=True)
        blob.download_to_filename(str(dest))
        count += 1
    return count


def _upload_tfstate_if_configured(session_id: str, tf_seed_root: Path) -> int:
    bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
    if not bucket_name or not tf_seed_root.exists():
        return 0
    client = _get_storage_client()
    bucket = client.bucket(bucket_name)
    count = 0
    for path in tf_seed_root.rglob("*"):
        if not path.is_file():
            continue
        rel = path.relative_to(tf_seed_root)
        if ".terraform" in rel.parts:
            continue
        object_name = f"tfstate/{session_id}/{rel.as_posix()}"
        bucket.blob(object_name).upload_from_filename(str(path))
        count += 1
    return count


def _delete_tfstate_if_configured(session_id: str) -> int:
    bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
    if not bucket_name:
        return 0
    prefix = f"tfstate/{session_id}/"
    client = _get_storage_client()
    bucket = client.bucket(bucket_name)
    count = 0
    for blob in list(bucket.list_blobs(prefix=prefix)):
        blob.delete()
        count += 1
    return count


def _upload_report_if_configured(
    html_path: Path, session_id: str, task_id: str, phase: str, *, ts: str | None = None
) -> str | None:
    bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
    if not bucket_name or not html_path.exists():
        return None

    if phase == "check":
        stamp = ts or datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S")
        object_name = f"reports/{session_id}/{task_id}_check_{stamp}.html"
    else:
        object_name = f"reports/{session_id}/{task_id}_{phase}.html"
    client = _get_storage_client()
    client.bucket(bucket_name).blob(object_name).upload_from_filename(
        str(html_path), content_type="text/html"
    )
    return object_name


def _upload_log_if_configured(
    combined_log: str, session_id: str, task_id: str, phase: str, *, ts: str | None = None
) -> str | None:
    """Archive full untruncated Pytest stdout+stderr to GCS bucket (never Firestore DB)."""
    bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
    text = str(combined_log or "").strip()
    if not bucket_name or not text:
        return None
    stamp = ts or datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S")
    if phase == "check":
        object_name = f"reports/{session_id}/{task_id}_check_{stamp}.log"
    else:
        object_name = f"reports/{session_id}/{task_id}_{phase}_{stamp}.log"
    try:
        client = _get_storage_client()
        client.bucket(bucket_name).blob(object_name).upload_from_string(
            text, content_type="text/plain; charset=utf-8"
        )
        return object_name
    except Exception as exc:  # pragma: no cover - best-effort forensic archival
        logger.warning("Failed to archive Pytest .log for %s phase=%s: %s", session_id, phase, exc)
        return None


def run_phase_in_workspace(req: PhaseRequest) -> PhaseResult:
    """Execute one stateful grader pytest phase inside an isolated session workspace."""
    safe_session = validate_safe_id(req.session_id, "session_id")
    safe_game = validate_safe_id(req.game, "game")
    safe_task = validate_safe_id(req.task_id, "task_id")
    safe_project = validate_project_id(req.target_project_id)
    safe_region = req.target_region.strip() or DEFAULT_REGION
    if not _REGION_RE.fullmatch(safe_region):
        raise ValueError(f"Invalid target_region: {req.target_region!r}")
    safe_impersonate_sa = validate_service_account(req.impersonate_sa)

    blocked_projects = _get_blocked_projects()
    if safe_project.lower() in blocked_projects:
        raise ValueError("Refusing to run grader against platform-managed project")
    if safe_impersonate_sa and any(
        safe_impersonate_sa.lower().endswith(f"@{bp}.iam.gserviceaccount.com")
        for bp in blocked_projects
    ):
        raise ValueError("Refusing to impersonate platform-managed project service account")

    tmp_base = Path(os.getenv("STATEFUL_TMP_ROOT", tempfile.gettempdir())) / "gcp-pocket-rpg"
    work_dir = (tmp_base / safe_session).resolve()
    work_dir.mkdir(parents=True, exist_ok=True)
    session_seed, tf_seed_root = _tf_seed_root(req, safe_session)

    if req.phase == "setup":
        _update_session_status(
            safe_session,
            "setting_up",
            phase=req.phase,
            timeline_event={
                "step": "setup",
                "status": "running",
                "at": datetime.now(timezone.utc).isoformat(),
            },
        )
    elif req.phase == "check":
        _update_session_status(safe_session, "checking", phase=req.phase)

    cleanup_extra: dict[str, Any] | None = None
    cleanup_event: dict[str, Any] | None = None
    try:
        pack_root = _resolve_pack_root(safe_game, work_dir)
        task_dir = pack_root / "tests" / safe_game / safe_task
        test_file = task_dir / PHASE_TO_FILE[req.phase]
        if not test_file.exists():
            raise FileNotFoundError(f"Missing phase test file: {test_file}")

        if req.phase in ("ready", "answer", "check", "cleanup"):
            _restore_tfstate_if_configured(safe_session, tf_seed_root)

        report_html = work_dir / f"{safe_task}_{req.phase}.html"
        env = os.environ.copy()
        for internal_key in _HOST_INTERNAL_ENV_KEYS:
            env.pop(internal_key, None)
        for key in list(env.keys()):
            if key.startswith(_HOST_INTERNAL_ENV_PREFIXES):
                env.pop(key, None)
        env["GCP_TARGET_PROJECT_ID"] = safe_project
        env["GCP_TARGET_REGION"] = safe_region
        env["GCP_GAME_SESSION_SEED"] = session_seed
        existing_pypath = env.get("PYTHONPATH", "").strip()
        env["PYTHONPATH"] = (
            f"{pack_root}{os.pathsep}{existing_pypath}" if existing_pypath else str(pack_root)
        )
        env["TF_PLUGIN_CACHE_DIR"] = env.get("TF_PLUGIN_CACHE_DIR", str(tmp_base / "tf_plugin_cache"))
        Path(env["TF_PLUGIN_CACHE_DIR"]).mkdir(parents=True, exist_ok=True)
        if safe_impersonate_sa:
            env["GCP_TARGET_IMPERSONATE_SA"] = safe_impersonate_sa
            env["GOOGLE_IMPERSONATE_SERVICE_ACCOUNT"] = safe_impersonate_sa
        else:
            env.pop("GCP_TARGET_IMPERSONATE_SA", None)
            env.pop("GOOGLE_IMPERSONATE_SERVICE_ACCOUNT", None)
        # Only pass pre-rendered GCP_GAME_SESSION_JSON when it holds actual task variables
        # beyond metadata-only seed keys; otherwise let conftest.py render session.json.
        extra_var_keys = {
            k for k in (req.session_json or {}).keys() if k not in {"seed", "session_seed"}
        }
        if extra_var_keys:
            env["GCP_GAME_SESSION_JSON"] = json.dumps(req.session_json)
        else:
            env.pop("GCP_GAME_SESSION_JSON", None)

        runner = (
            [str(Path(__file__).with_name("check_runner.py"))]
            if req.phase == "check"
            else ["-m", "pytest"]
        )
        cmd = [
            sys.executable,
            *runner,
            str(test_file),
            "-v",
            "--tb=short",
            f"--html={report_html}",
            "--self-contained-html",
        ]
        started = time.monotonic()
        proc = subprocess.run(
            cmd,
            cwd=str(pack_root),
            env=env,
            capture_output=True,
            text=True,
            timeout=req.timeout_seconds,
        )
        elapsed = round(time.monotonic() - started, 3)

        passed = proc.returncode == 0
        if req.phase in ("setup", "ready", "answer"):
            _upload_tfstate_if_configured(safe_session, tf_seed_root)
        elif req.phase == "cleanup" and passed:
            _delete_tfstate_if_configured(safe_session)

        artifact_ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S")
        combined = ((proc.stdout or "") + "\n" + (proc.stderr or "")).strip()
        report_object = _upload_report_if_configured(
            report_html, safe_session, safe_task, req.phase, ts=artifact_ts
        )
        log_object = _upload_log_if_configured(
            combined, safe_session, safe_task, req.phase, ts=artifact_ts
        )

        if req.phase == "cleanup":
            cleanup_extra = {
                "last_phase": req.phase,
                "last_exit_code": proc.returncode,
                "last_passed": passed,
            }
            cleanup_event = {
                "step": "cleanup",
                "status": "passed" if passed else "failed",
                "duration_s": elapsed,
                "at": datetime.now(timezone.utc).isoformat(),
            }
            if report_object:
                cleanup_extra["cleanup_report_object"] = report_object
        elif req.phase in PHASE_TO_SESSION_STATUS:
            next_status = (
                "failed"
                if req.phase in ("setup", "ready") and not passed
                else PHASE_TO_SESSION_STATUS[req.phase]
            )
            keep_log = req.phase == "check" or not passed
            extra: dict[str, Any] = {
                "last_phase": req.phase,
                "last_exit_code": proc.returncode,
                "last_passed": passed,
                "last_test_log": combined[-6000:] if keep_log else None,
                "failure_detail": combined[-4000:] if not passed else None,
            }
            if report_object:
                extra["report_object"] = report_object
            if log_object:
                extra["log_object"] = log_object
            _update_session_status(
                safe_session,
                next_status,
                phase=req.phase,
                extra=extra,
                timeline_event={
                    "step": req.phase,
                    "status": "passed" if passed else "failed",
                    "duration_s": elapsed,
                    "at": datetime.now(timezone.utc).isoformat(),
                },
            )

        return PhaseResult(
            session_id=safe_session,
            phase=req.phase,
            passed=passed,
            exit_code=proc.returncode,
            duration_seconds=elapsed,
            report_object=report_object,
            log_object=log_object,
            stdout_tail=combined[-6000:],
        )
    finally:
        if req.phase in ("setup", "ready", "answer"):
            try:
                _upload_tfstate_if_configured(safe_session, tf_seed_root)
            except Exception as exc:  # pragma: no cover - best-effort partial state upload
                logger.warning("Best-effort tfstate upload failed for %s phase=%s: %s", safe_session, req.phase, exc)
        if req.phase == "cleanup":
            shutil.rmtree(work_dir, ignore_errors=True)
            shutil.rmtree(tf_seed_root, ignore_errors=True)
            _update_session_status(
                safe_session,
                PHASE_TO_SESSION_STATUS["cleanup"],
                phase="cleanup",
                extra=cleanup_extra,
                timeline_event=cleanup_event
                or {
                    "step": "cleanup",
                    "status": "failed",
                    "at": datetime.now(timezone.utc).isoformat(),
                },
            )


app = FastAPI(title="HKIIT Cloud Guardians Grader Worker", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/verify-project", response_model=VerifyProjectResult)
def verify_project_endpoint(req: VerifyProjectRequest) -> VerifyProjectResult:
    try:
        return verify_target_project(req)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/phase", response_model=PhaseResult)
def execute_phase(req: PhaseRequest) -> PhaseResult:
    try:
        return run_phase_in_workspace(req)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(
            status_code=504,
            detail=f"Phase {req.phase!r} timed out after {req.timeout_seconds}s",
        ) from exc
