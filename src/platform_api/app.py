"""Cloud Run Platform API for GCP Pocket Monster RPG."""
from __future__ import annotations

import base64
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import logging
import os
from pathlib import Path
import random
import re
import secrets
import string
import tempfile
import time
from typing import Any
from urllib.parse import urlparse
import uuid
import zipfile

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from src.grader_worker.app import validate_project_id, validate_safe_id, validate_service_account
from src.platform_api.grades import (
    build_grade_rows,
    build_trial_rows,
    compute_error_signature,
    format_gradebook_xlsx,
    format_rows_csv,
    format_trials_csv,
    format_trials_xlsx,
)
from src.platform_api.store import (
    MemoryStore,
    ProjectAlreadyClaimedError,
    SessionLockBusyError,
    create_store,
)

logger = logging.getLogger(__name__)

_REGION_RE = re.compile(r"^[a-z]{2,16}-[a-z]{2,16}[0-9]{1,2}$")

DIFFICULTY_FULL_MARKS: dict[str, int] = {
    "beginner": 20,
    "intermediate": 40,
    "advanced": 60,
}

REGION_BY_SERVICE: dict[str, str] = {
    "pubsub": "Pub/Sub Forest",
    "vpc": "VPC Route",
    "run": "Cloud Run Tower",
    "monitoring": "Monitoring Peak",
    "bigquery": "BigQuery Cavern",
    "storage": "Bucket Bay",
    "firestore": "Firestore Ruins",
    "secretmanager": "Secret Vault",
}

SCENE_REALMS: dict[str, set[str]] = {
    "cloudstarter": {"Cloudlands"},
    "route1": {"Pub/Sub Forest"},
    "harbor": {"Bucket Bay", "VPC Route"},
    "forest": {"BigQuery Cavern", "Firestore Ruins"},
    "ridge": {"Cloud Run Tower", "Secret Vault"},
    "sanctuary": {"Monitoring Peak"},
}

_DIFFICULTY_ORDER: dict[str, int] = {"beginner": 0, "intermediate": 1, "advanced": 2}
_TASK_TYPE_ORDER: dict[str, int] = {"create": 0, "modify": 1, "debug": 2}
_ENCOUNTER_SOURCES: set[str] = {"overworld_sprite", "tall_grass", "rematch", "exam_dex"}


def _derive_power_tier(difficulty: str, task_type: str) -> int:
    diff = str(difficulty or "beginner").lower()
    ttype = str(task_type or "create").lower()
    if diff == "advanced":
        return 4 if ttype == "create" else 5
    if diff == "intermediate":
        return 3 if ttype == "create" else 4
    if ttype == "debug":
        return 3
    if ttype == "modify":
        return 2
    return 1


def _load_game_manifest(game_dir: Path) -> dict[str, dict[str, Any]]:
    """Load optional static `game_manifest.json` from the task pack directory."""
    manifest_path = game_dir / "game_manifest.json"
    if not manifest_path.is_file():
        return {}
    try:
        raw = json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception as exc:
        logger.warning("Failed to parse %s: %s", manifest_path, exc)
        return {}
    if not isinstance(raw, dict):
        return {}
    tasks_raw = raw.get("tasks")
    entries: dict[str, dict[str, Any]] = {}
    if isinstance(tasks_raw, dict):
        for tid, cfg in tasks_raw.items():
            if isinstance(cfg, dict):
                entries[str(tid)] = dict(cfg)
    # Optional shorthand: top-level `starter_tasks: ["task_a", "task_b", ...]`
    starters = raw.get("starter_tasks")
    if isinstance(starters, list):
        for idx, tid in enumerate(starters):
            key = str(tid).strip()
            if not key:
                continue
            slot = entries.setdefault(key, {})
            slot.setdefault("starter_rank", idx)
            slot.setdefault("power_tier", 0)
    return entries
_EPHEMERAL_ENCOUNTER_SECRET = secrets.token_hex(32)


class GcpAccountRequest(BaseModel):
    project_id: str
    region: str = "us-central1"
    impersonate_sa: str | None = None


class MissionStartRequest(BaseModel):
    game: str = "sample"
    task_id: str
    encounter_token: str | None = None
    encounter_source: str = "overworld_sprite"


class MissionUnlockGuideRequest(BaseModel):
    game: str = "sample"
    task_id: str


class MissionSubmitRequest(BaseModel):
    session_id: str
    passed: bool | None = None
    report_object: str | None = None
    telemetry: dict[str, Any] | None = None


class MissionCallbackRequest(BaseModel):
    session_id: str
    callback_url: str
    status: str | None = None
    failure_detail: str | None = None
    report_object: str | None = None
    log_object: str | None = None


class MissionCompleteRequest(BaseModel):
    session_id: str
    passed: bool
    report_object: str | None = None
    log_object: str | None = None
    failed_phase: str | None = None
    failure_detail: str | None = None
    cleanup_passed: bool | None = None


class MissionSkipRequest(BaseModel):
    session_id: str


class ResetMarksRequest(BaseModel):
    game: str | None = None
    task_id: str | None = None
    confirm: str = Field(default="")


class AdminGameSettingUpdate(BaseModel):
    enabled: bool | None = None
    title: str | None = None


class AdminConfigUpdateRequest(BaseModel):
    games: dict[str, AdminGameSettingUpdate] | None = None
    default_game: str | None = None
    exam_mode: bool | None = None
    allow_student_reset: bool | None = None
    submissions_paused: bool | None = None


class AdminResetStudentMarksRequest(BaseModel):
    game: str | None = None
    clear_account: bool = False
    confirm: str = Field(default="")


def _is_exam_mode() -> bool:
    return os.getenv("EXAM_MODE", "false").strip().lower() == "true"


def _is_student_reset_allowed() -> bool:
    return os.getenv("ALLOW_STUDENT_RESET", "false").strip().lower() == "true"


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def _get_encounter_secret() -> bytes:
    secret = os.getenv("ENCOUNTER_TOKEN_SECRET", "").strip()
    in_cloud_run = bool(os.getenv("K_SERVICE", "").strip() or os.getenv("K_REVISION", "").strip())
    if in_cloud_run:
        if len(secret) < 16:
            raise HTTPException(
                status_code=500, detail="ENCOUNTER_TOKEN_SECRET is not configured"
            )
        return secret.encode("utf-8")
    return (secret if len(secret) >= 16 else _EPHEMERAL_ENCOUNTER_SECRET).encode("utf-8")


def _sign_encounter_token(
    user_id: str, game: str, task_id: str, scene: str, *, ttl_seconds: int = 900
) -> str:
    payload = {
        "u": user_id,
        "g": game,
        "t": task_id,
        "s": scene,
        "exp": int(time.time()) + ttl_seconds,
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig_b64 = _b64url_encode(
        hmac.new(_get_encounter_secret(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    )
    return f"{payload_b64}.{sig_b64}"


def _verify_encounter_token(
    token: str, *, user_id: str, game: str, task_id: str
) -> dict[str, Any]:
    parts = str(token or "").split(".")
    if len(parts) != 2:
        raise ValueError("Malformed encounter token")
    payload_b64, sig_b64 = parts
    expected_sig = _b64url_encode(
        hmac.new(_get_encounter_secret(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    )
    if not hmac.compare_digest(sig_b64, expected_sig):
        raise ValueError("Invalid encounter token signature")
    claims = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    exp = claims.get("exp")
    if not isinstance(exp, (int, float)) or int(exp) <= int(time.time()):
        raise ValueError("Encounter token expired")
    if claims.get("u") != user_id or claims.get("g") != game or claims.get("t") != task_id:
        raise ValueError("Encounter token scope mismatch")
    return claims


def _compute_progression(catalog: list[dict[str, Any]], caught_ids: set[str]) -> dict[str, Any]:
    totals = {"beginner": 0, "intermediate": 0, "advanced": 0}
    caught = {"beginner": 0, "intermediate": 0, "advanced": 0}
    for item in catalog:
        diff = str(item.get("difficulty") or "beginner").lower()
        tier = diff if diff in totals else "beginner"
        totals[tier] += 1
        if item.get("task_id") in caught_ids:
            caught[tier] += 1
    req = 3
    inter_unlocked = caught["beginner"] >= min(req, totals["beginner"])
    adv_unlocked = inter_unlocked and (caught["intermediate"] >= min(req, totals["intermediate"]))
    return {
        "beginner_caught": caught["beginner"],
        "intermediate_caught": caught["intermediate"],
        "advanced_caught": caught["advanced"],
        "beginner_total": totals["beginner"],
        "intermediate_total": totals["intermediate"],
        "advanced_total": totals["advanced"],
        "required_per_tier": req,
        "intermediate_unlocked": inter_unlocked,
        "advanced_unlocked": adv_unlocked,
    }


def _is_tier_unlocked(progression: dict[str, Any], difficulty: str) -> bool:
    diff = str(difficulty or "beginner").lower()
    if diff == "intermediate":
        return bool(progression.get("intermediate_unlocked"))
    if diff == "advanced":
        return bool(progression.get("advanced_unlocked"))
    return True


def _get_auth_mode() -> str:
    """Resolve auth mode with fail-closed defaults and Cloud Run hard guard."""
    raw_mode = os.getenv("AUTH_MODE", "").strip().lower() or "firebase"
    in_cloud_run = bool(os.getenv("K_SERVICE", "").strip() or os.getenv("K_REVISION", "").strip())
    if in_cloud_run and raw_mode != "firebase":
        raise RuntimeError("Insecure AUTH_MODE rejected in Cloud Run")
    if raw_mode == "firebase":
        return "firebase"
    if raw_mode == "local":
        if os.getenv("ALLOW_INSECURE_LOCAL_AUTH", "").strip() != "1":
            raise RuntimeError("Local auth requires explicit ALLOW_INSECURE_LOCAL_AUTH=1")
        return "local"
    raise RuntimeError(f"Unsupported AUTH_MODE: {raw_mode!r}")


def _get_auth_mode_http() -> str:
    try:
        return _get_auth_mode()
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


def _extract_bearer_token(authorization: str | None) -> str:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    return token.strip()


def _is_admin_identity(uid: str, email: str, claims: dict[str, Any], auth_mode: str) -> bool:
    """Fail-closed server-side instructor/admin check via ADMIN_EMAILS, ADMIN_UIDS, or custom claim."""
    if claims.get("admin") is True:
        return True
    admin_emails = {
        e.strip().lower()
        for e in os.getenv("ADMIN_EMAILS", "").split(",")
        if e.strip()
    }
    admin_uids = {
        u.strip()
        for u in os.getenv("ADMIN_UIDS", "").split(",")
        if u.strip()
    }
    if email and email.lower() in admin_emails:
        return True
    if uid and uid in admin_uids:
        return True
    if auth_mode == "local" and not admin_emails and not admin_uids:
        return uid in {"admin-local", "trainer-admin"}
    return False


def _resolve_user_identity(
    authorization: str | None = Header(default=None),
    x_dev_user: str | None = Header(default=None),
) -> dict[str, Any]:
    mode = _get_auth_mode_http()
    if mode == "local":
        uid = (x_dev_user or "trainer-demo").strip()
        email = uid.lower() if "@" in uid else ""
        return {
            "uid": uid,
            "email": email,
            "claims": {},
            "auth_mode": mode,
            "is_admin": _is_admin_identity(uid, email, {}, mode),
        }
    token = _extract_bearer_token(authorization)
    audience = (
        os.getenv("FIREBASE_PROJECT_ID")
        or os.getenv("IDENTITY_PLATFORM_PROJECT_ID")
        or os.getenv("GCP_HOST_PROJECT_ID")
        or ""
    ).strip() or None
    try:
        from google.auth.transport import requests as auth_requests
        from google.oauth2 import id_token

        claims = id_token.verify_firebase_token(token, auth_requests.Request(), audience=audience)
        uid = str(claims.get("uid") or claims.get("user_id") or claims.get("sub") or "").strip()
        if not uid:
            raise ValueError("Missing uid/sub claim in Firebase/Identity Platform token")
        email = str(claims.get("email") or "").strip().lower()
        return {
            "uid": uid,
            "email": email,
            "claims": dict(claims),
            "auth_mode": mode,
            "is_admin": _is_admin_identity(uid, email, claims, mode),
        }
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Firebase/Identity Platform token verification failed: %s", exc)
        raise HTTPException(status_code=401, detail="Invalid auth token") from exc


def _resolve_user_id(
    ident: dict[str, Any] = Depends(_resolve_user_identity),
) -> str:
    return str(ident["uid"])


def _resolve_admin_user(
    ident: dict[str, Any] = Depends(_resolve_user_identity),
) -> dict[str, Any]:
    if not ident.get("is_admin"):
        raise HTTPException(
            status_code=403, detail="Instructor/Admin privileges required"
        )
    return ident


def _resolve_workflow_caller(
    request: Request,
    authorization: str | None = Header(default=None),
    x_dev_user: str | None = Header(default=None),
) -> str:
    mode = _get_auth_mode_http()
    if mode == "local":
        return (x_dev_user or "workflow-system").strip()
    token = _extract_bearer_token(authorization)
    host_project = os.getenv("GCP_HOST_PROJECT_ID", "").strip()
    expected_sa = (
        os.getenv("WORKFLOW_CALLER_SA", "").strip()
        or (f"gcp-pocket-api@{host_project}.iam.gserviceaccount.com" if host_project else "")
    ).lower()
    if not expected_sa:
        raise HTTPException(status_code=401, detail="WORKFLOW_CALLER_SA is not configured")
    req_host = request.url.hostname or ""
    oidc_audience = os.getenv("PLATFORM_API_URL", "").strip() or (
        f"https://{request.url.netloc}" if req_host.endswith(".run.app") and request.url.netloc else None
    )
    try:
        from google.auth.transport import requests as auth_requests
        from google.oauth2 import id_token

        req = auth_requests.Request()
        claims = id_token.verify_oauth2_token(token, req, audience=oidc_audience)
        if oidc_audience and claims.get("aud") is not None:
            aud = str(claims.get("aud") or "").strip()
            if aud != oidc_audience and not aud.startswith(f"{oidc_audience}/"):
                raise ValueError("OIDC token audience mismatch")
        email = str(claims.get("email") or "").strip().lower()
        if not claims.get("email_verified") or email != expected_sa:
            raise ValueError("Unauthorized workflow caller identity")
        return email
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Workflow OIDC token verification failed: %s", exc)
        raise HTTPException(status_code=401, detail="Invalid workflow OIDC token") from exc


_MISSING_GAME_CACHE: dict[str, float] = {}
_GAMES_LIST_CACHE: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_SIGNED_URL_CACHE: dict[tuple[str, str], tuple[float, str]] = {}


def _get_blocked_projects() -> set[str]:
    """Return host, sandbox, and explicitly blocked project IDs students may never target."""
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


def _resolve_game_dir(game: str = "sample") -> Path | None:
    """Resolve the extracted game directory from LOCAL_PACKS_ROOT or GAME_PACKS_BUCKET."""
    safe_game = validate_safe_id(game, "game")
    local_root = os.getenv("LOCAL_PACKS_ROOT", "").strip()
    if local_root:
        game_dir = Path(local_root) / safe_game
        if game_dir.is_dir():
            return game_dir

    bucket_name = os.getenv("GAME_PACKS_BUCKET", "").strip()
    if not bucket_name:
        return None

    cache_key = f"{bucket_name}:{safe_game}"
    neg_until = _MISSING_GAME_CACHE.get(cache_key, 0.0)
    if neg_until > time.time():
        return None

    cache_dir = Path(tempfile.gettempdir()) / "pocket_rpg_packs" / safe_game
    for candidate in (cache_dir / "tests" / safe_game, cache_dir / safe_game):
        if candidate.is_dir():
            return candidate

    from google.cloud import storage

    cache_dir.mkdir(parents=True, exist_ok=True)
    zip_path = cache_dir / f"{safe_game}.zip"
    try:
        storage.Client().bucket(bucket_name).blob(f"{safe_game}.zip").download_to_filename(
            str(zip_path)
        )
    except Exception as exc:
        if type(exc).__name__ == "NotFound" or "404" in str(exc):
            if len(_MISSING_GAME_CACHE) >= 512:
                _MISSING_GAME_CACHE.clear()
            _MISSING_GAME_CACHE[cache_key] = time.time() + 60.0
            return None
        raise
    with zipfile.ZipFile(zip_path, "r") as zf:
        cache_resolved = cache_dir.resolve()
        for info in zf.infolist():
            target = (cache_dir / info.filename).resolve()
            if not target.is_relative_to(cache_resolved):
                raise ValueError(f"Unsafe zip path: {info.filename}")
        zf.extractall(cache_dir)

    for candidate in (cache_dir / "tests" / safe_game, cache_dir / safe_game):
        if candidate.is_dir():
            return candidate
    return None


def _load_manifest_meta(game_dir: Path, fallback_game: str) -> dict[str, Any]:
    """Read display metadata (title, order, description, task_count) from game_manifest.json."""
    manifest_path = game_dir / "game_manifest.json"
    meta: dict[str, Any] = {}
    if manifest_path.is_file():
        try:
            raw = json.loads(manifest_path.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                meta = raw
        except Exception:
            meta = {}
    task_count = sum(
        1 for p in game_dir.iterdir() if p.is_dir() and (p / "metadata.json").is_file()
    )
    order_raw = meta.get("order")
    if isinstance(order_raw, (int, float)):
        order = int(order_raw)
    else:
        m = re.match(r"^game(\d+)$", fallback_game, re.IGNORECASE)
        order = int(m.group(1)) if m else 999
    default_title = (
        f"Game {int(re.match(r'^game(\d+)$', fallback_game, re.IGNORECASE).group(1)):02d}"
        if re.match(r"^game(\d+)$", fallback_game, re.IGNORECASE)
        else fallback_game.replace("_", " ").replace("-", " ").title()
    )
    return {
        "game": fallback_game,
        "title": str(meta.get("title") or default_title),
        "description": str(meta.get("description") or ""),
        "order": order,
        "task_count": task_count,
    }


def _list_available_games() -> list[dict[str, Any]]:
    """List available task packs from LOCAL_PACKS_ROOT or GAME_PACKS_BUCKET (with short TTL cache)."""
    local_root = os.getenv("LOCAL_PACKS_ROOT", "").strip()
    bucket_name = os.getenv("GAME_PACKS_BUCKET", "").strip()
    cache_key = f"{local_root}|{bucket_name}"
    if bucket_name and not local_root:
        cached = _GAMES_LIST_CACHE.get(cache_key)
        if cached and cached[0] > time.time():
            return [dict(g) for g in cached[1]]

    seen: set[str] = set()
    games: list[dict[str, Any]] = []
    if local_root and Path(local_root).is_dir():
        for child in sorted(Path(local_root).iterdir()):
            if child.is_dir() and not child.name.startswith("."):
                try:
                    safe = validate_safe_id(child.name, "game")
                except ValueError:
                    continue
                if safe not in seen:
                    seen.add(safe)
                    games.append(_load_manifest_meta(child, safe))

    if bucket_name:
        try:
            from google.cloud import storage

            for blob in storage.Client().bucket(bucket_name).list_blobs():
                if not blob.name.endswith(".zip") or "/" in blob.name:
                    continue
                gid = blob.name[:-4]
                if gid == "sample" and any(g["game"].startswith("game") for g in games):
                    continue
                try:
                    safe = validate_safe_id(gid, "game")
                except ValueError:
                    continue
                if safe in seen:
                    continue
                seen.add(safe)
                gdir = _resolve_game_dir(safe)
                if gdir is not None and gdir.is_dir():
                    games.append(_load_manifest_meta(gdir, safe))
        except Exception as exc:
            logger.warning("Failed to list GAME_PACKS_BUCKET: %s", exc)

    # Hide legacy `sample` pack when numbered games (`game01`, `game02`, ...) exist
    if any(re.match(r"^game\d+$", g["game"], re.IGNORECASE) for g in games):
        games = [g for g in games if g["game"] != "sample"]
    games.sort(key=lambda g: (g["order"], g["game"]))
    if bucket_name and not local_root:
        _GAMES_LIST_CACHE[cache_key] = (time.time() + 120.0, [dict(g) for g in games])
    return games


def _load_dex_catalog(game: str = "sample") -> list[dict[str, Any]]:
    game_dir = _resolve_game_dir(game)
    if game_dir is None or not game_dir.is_dir():
        return []

    manifest_tasks = _load_game_manifest(game_dir)
    monsters: list[dict[str, Any]] = []
    for task_dir in sorted(game_dir.iterdir()):
        meta_path = task_dir / "metadata.json"
        if not task_dir.is_dir() or not meta_path.exists():
            continue
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        manifest_entry = manifest_tasks.get(task_dir.name) or {}

        raw_services = [str(s).lower() for s in (meta.get("services") or ["gcp"]) if str(s).strip()]
        if not raw_services:
            raw_services = ["gcp"]
        non_generic = [s for s in raw_services if s not in {"project", "iam"}]
        mapped_svc = next((s for s in non_generic if s in REGION_BY_SERVICE), None)
        if mapped_svc is None:
            mapped_svc = next((s for s in raw_services if s in REGION_BY_SERVICE), None)
        primary_svc = mapped_svc or (non_generic[0] if non_generic else raw_services[0])
        ordered_services = [primary_svc] + [
            s for s in raw_services if s != primary_svc and s != "project"
        ] + (["project"] if "project" in raw_services and primary_svc != "project" else [])
        difficulty = str(meta.get("difficulty") or "beginner").lower()
        task_type = str(meta.get("task_type") or "create").lower()

        # Resolution order: 1) game_manifest.json -> 2) metadata.json -> 3) deterministic fallback
        raw_tier = manifest_entry.get("power_tier", meta.get("power_tier"))
        if isinstance(raw_tier, int) and not isinstance(raw_tier, bool):
            power_tier = max(0, min(5, raw_tier))
        else:
            power_tier = _derive_power_tier(difficulty, task_type)

        raw_sr = manifest_entry.get("starter_rank", meta.get("starter_rank"))
        if isinstance(raw_sr, int) and not isinstance(raw_sr, bool) and raw_sr >= 0:
            starter_rank = raw_sr
        elif power_tier == 0:
            starter_rank = 5
        else:
            starter_rank = 99

        raw_pid = manifest_entry.get("pokemon_id", meta.get("pokemon_id"))
        pokemon_id = (
            int(raw_pid)
            if isinstance(raw_pid, int) and not isinstance(raw_pid, bool) and 1 <= raw_pid <= 386
            else None
        )
        realm = str(
            manifest_entry.get("realm")
            or meta.get("realm")
            or REGION_BY_SERVICE.get(primary_svc, "Cloudlands")
        )
        entry: dict[str, Any] = {
            "task_id": task_dir.name,
            "name": meta.get("title") or task_dir.name,
            "realm": realm,
            "services": ordered_services,
            "task_type": task_type,
            "difficulty": difficulty,
            "power_tier": power_tier,
            "starter_rank": starter_rank,
            "full_marks": int(meta.get("marks") or DIFFICULTY_FULL_MARKS.get(difficulty, 20)),
            "estimated_minutes": int(meta.get("estimated_minutes") or 5),
            "setup_seconds_estimate": int(meta.get("setup_seconds_estimate") or 15),
            "check_seconds_estimate": int(meta.get("check_seconds_estimate") or 5),
            "check_fail_seconds_estimate": int(meta.get("check_fail_seconds_estimate") or meta.get("check_seconds_estimate") or 15),
            "cleanup_seconds_estimate": int(meta.get("cleanup_seconds_estimate") or 15),
        }
        if pokemon_id is not None:
            entry["pokemon_id"] = pokemon_id
        for opt_int_key in ("level", "cp"):
            opt_val = manifest_entry.get(opt_int_key, meta.get(opt_int_key))
            if isinstance(opt_val, int) and not isinstance(opt_val, bool) and opt_val > 0:
                entry[opt_int_key] = opt_val
        monsters.append(entry)
    return monsters


_CACHED_HOST_PROJECT_NUMBER: str | None = None


def _get_host_project_number() -> str:
    """Resolve the numeric GCP project number for Cloud Workflows callback validation."""
    global _CACHED_HOST_PROJECT_NUMBER
    env_num = os.getenv("GCP_HOST_PROJECT_NUMBER", "").strip()
    if env_num:
        return env_num
    if _CACHED_HOST_PROJECT_NUMBER is not None:
        return _CACHED_HOST_PROJECT_NUMBER
    if not (os.getenv("K_SERVICE", "").strip() or os.getenv("K_REVISION", "").strip()):
        return ""
    try:
        import urllib.request

        req = urllib.request.Request(
            "http://metadata.google.internal/computeMetadata/v1/project/numeric-project-id",
            headers={"Metadata-Flavor": "Google"},
        )
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            val = resp.read().decode("utf-8").strip()
            if val.isdigit():
                _CACHED_HOST_PROJECT_NUMBER = val
                return val
    except Exception as exc:
        logger.debug("Could not resolve host numeric project ID from metadata server: %s", exc)
    _CACHED_HOST_PROJECT_NUMBER = ""
    return ""


def _extract_project_from_workflow_execution(execution_name: str | None) -> str:
    clean = str(execution_name or "").strip()
    parts = clean.split("/")
    if len(parts) >= 2 and parts[0] == "projects" and parts[1].strip():
        return parts[1].strip()
    return ""


def _validate_callback_url(
    callback_url: str, *, expected_execution: str | None = None
) -> str:
    clean = str(callback_url or "").strip()
    parsed = urlparse(clean)
    local_mode = _get_auth_mode_http() == "local"
    if local_mode:
        if parsed.scheme not in {"https", "http"} or not parsed.netloc:
            raise ValueError(f"Invalid callback_url: {callback_url!r}")
        return clean

    if parsed.scheme != "https" or parsed.hostname != "workflowexecutions.googleapis.com":
        raise ValueError(f"Untrusted callback_url host: {callback_url!r}")

    allowed_projects: set[str] = set()
    host_project = os.getenv("GCP_HOST_PROJECT_ID", "").strip()
    if host_project:
        allowed_projects.add(host_project)
    host_number = _get_host_project_number()
    if host_number:
        allowed_projects.add(host_number)
    exec_project = _extract_project_from_workflow_execution(expected_execution)
    if exec_project:
        allowed_projects.add(exec_project)

    if allowed_projects and not any(
        parsed.path.startswith(f"/v1/projects/{pid}/locations/") for pid in allowed_projects
    ):
        raise ValueError(f"callback_url project mismatch: {callback_url!r}")
    return clean


def _start_cloud_workflow(
    session: dict[str, Any],
    executions_client: Any | None = None,
    platform_api_url_override: str | None = None,
) -> str | None:
    """Trigger a Cloud Workflows execution for the mission session when GCP_HOST_PROJECT_ID is configured."""
    host_project = os.getenv("GCP_HOST_PROJECT_ID", "").strip()
    if not host_project or host_project == "your-host-project-id":
        return None
    if os.getenv("WORKFLOW_MODE", "").strip().lower() == "disabled":
        return None

    region = os.getenv("GCP_HOST_REGION", "us-central1").strip() or "us-central1"
    workflow_name = (
        os.getenv("GRADER_WORKFLOW_NAME", "grader-state-machine").strip()
        or "grader-state-machine"
    )
    platform_api_url = (
        os.getenv("PLATFORM_API_URL", "").strip() or (platform_api_url_override or "").strip()
    ).rstrip("/")

    workflow_input: dict[str, Any] = {
        "session_id": session["session_id"],
        "user_id": session["user_id"],
        "game": session["game"],
        "task_id": session["task_id"],
        "target_project_id": session["target_project_id"],
        "target_region": session["target_region"],
        "impersonate_sa": session.get("impersonate_sa"),
        "session_json": session.get("session_json") or {},
    }
    if platform_api_url:
        workflow_input["platform_api_url"] = platform_api_url

    from google.cloud.workflows import executions_v1

    client = executions_client or executions_v1.ExecutionsClient()
    parent = client.workflow_path(host_project, region, workflow_name)
    execution = executions_v1.Execution(argument=json.dumps(workflow_input))
    response = client.create_execution(parent=parent, execution=execution)
    return str(response.name)


class WorkflowCallbackNotFoundError(RuntimeError):
    """Raised when Cloud Workflows reports 404 (no callback registered / already consumed / expired)."""


def _send_workflow_callback(callback_url: str, payload: dict[str, Any]) -> None:
    """Resume a paused Cloud Workflows execution via SendHttpCallback (authenticated POST)."""
    import google.auth
    from google.auth.transport.requests import AuthorizedSession

    credentials, _ = google.auth.default(
        scopes=["https://www.googleapis.com/auth/cloud-platform"]
    )
    authed_session = AuthorizedSession(credentials)
    resp = authed_session.post(callback_url, json=payload, timeout=15)
    if resp.status_code == 404:
        # Handle the brief race right after post_retry_callback registers before await_callback parks
        time.sleep(0.8)
        resp = authed_session.post(callback_url, json=payload, timeout=15)
    if resp.status_code == 404:
        raise WorkflowCallbackNotFoundError(
            f"SendHttpCallback failed (404): {resp.text[:200]}"
        )
    if resp.status_code >= 400:
        raise RuntimeError(
            f"SendHttpCallback failed ({resp.status_code}): {resp.text[:200]}"
        )


def _validate_report_object(report_object: str | None) -> str | None:
    if report_object is None:
        return None
    clean = str(report_object).strip()
    if not clean:
        return None
    if not clean.startswith("reports/") or ".." in clean:
        raise ValueError(f"Invalid report_object path: {report_object!r}")
    return clean


def _generate_report_signed_url(
    report_object: str,
    bucket_name: str,
    storage_client: Any | None = None,
    expiration_minutes: int = 15,
) -> str | None:
    """Generate a cached Cloud Storage V4 signed GET URL for a pytest-html report object."""
    safe_report = _validate_report_object(report_object)
    if not bucket_name or not safe_report:
        return None

    cache_key = (bucket_name, safe_report)
    if storage_client is None:
        cached = _SIGNED_URL_CACHE.get(cache_key)
        if cached and cached[0] > time.time():
            return cached[1]

    from google.cloud import storage

    client = storage_client or storage.Client()
    blob = client.bucket(bucket_name).blob(safe_report)

    sign_kwargs: dict[str, Any] = {
        "version": "v4",
        "expiration": timedelta(minutes=expiration_minutes),
        "method": "GET",
    }
    creds = getattr(client, "_credentials", None)
    if creds is not None and not hasattr(creds, "sign_bytes") and hasattr(creds, "service_account_email"):
        from google.auth.transport import requests as auth_requests

        if not getattr(creds, "valid", False):
            creds.refresh(auth_requests.Request())
        sign_kwargs["service_account_email"] = creds.service_account_email
        sign_kwargs["access_token"] = creds.token

    signed = str(blob.generate_signed_url(**sign_kwargs))
    if storage_client is None:
        if len(_SIGNED_URL_CACHE) >= 2048:
            now_ts = time.time()
            stale = [k for k, (exp, _) in _SIGNED_URL_CACHE.items() if exp <= now_ts]
            for k in stale:
                _SIGNED_URL_CACHE.pop(k, None)
            if len(_SIGNED_URL_CACHE) >= 2048:
                _SIGNED_URL_CACHE.clear()
        ttl_s = max(60.0, (expiration_minutes - 5) * 60.0)
        _SIGNED_URL_CACHE[cache_key] = (time.time() + ttl_s, signed)
    return signed


def _env_int(name: str, default: int) -> int:
    try:
        return max(0, int(os.getenv(name, str(default)).strip()))
    except Exception:
        return default


def _should_enforce_rate_limits() -> bool:
    explicit = os.getenv("ENFORCE_RATE_LIMITS", "").strip().lower()
    if explicit in {"1", "true", "yes"}:
        return True
    if explicit in {"0", "false", "no"}:
        return False
    return _get_auth_mode_http() != "local"


def _get_rate_state(backing_store: Any, user_id: str) -> dict[str, Any]:
    if not hasattr(backing_store, "get_rate_limit_state"):
        return {}
    return dict(backing_store.get_rate_limit_state(user_id) or {})


def _save_rate_state(backing_store: Any, user_id: str, data: dict[str, Any]) -> None:
    if hasattr(backing_store, "save_rate_limit_state"):
        backing_store.save_rate_limit_state(user_id, data)


def _get_active_cooldown(backing_store: Any, user_id: str) -> tuple[int, str]:
    """Return (remaining_seconds, reason) for skip/fail cooldowns."""
    if not _should_enforce_rate_limits():
        return 0, ""
    now_ts = time.time()
    rl = _get_rate_state(backing_store, user_id)
    skip_rem = int(max(0.0, float(rl.get("skip_cooldown_until") or 0.0) - now_ts))
    fail_rem = int(max(0.0, float(rl.get("fail_cooldown_until") or 0.0) - now_ts))
    if skip_rem >= fail_rem and skip_rem > 0:
        return skip_rem, "skip"
    if fail_rem > 0:
        return fail_rem, "fail"
    return 0, ""


def _set_user_cooldown(backing_store: Any, user_id: str, kind: str, seconds: int) -> None:
    if seconds <= 0:
        return
    rl = _get_rate_state(backing_store, user_id)
    key = "skip_cooldown_until" if kind == "skip" else "fail_cooldown_until"
    rl[key] = max(float(rl.get(key) or 0.0), time.time() + float(seconds))
    _save_rate_state(backing_store, user_id, rl)


def _sanitize_client_telemetry(raw: dict[str, Any] | None) -> dict[str, Any]:
    """Clamp optional client behavior telemetry to safe bounded numbers."""
    if not isinstance(raw, dict):
        return {}
    def _clamp_int(key: str, hi: int = 100000) -> int:
        try:
            return max(0, min(hi, int(raw.get(key) or 0)))
        except (TypeError, ValueError):
            return 0
    def _clamp_float(key: str, hi: float = 86400.0) -> float:
        try:
            return round(max(0.0, min(hi, float(raw.get(key) or 0.0))), 1)
        except (TypeError, ValueError):
            return 0.0
    return {
        "brief_copy_count": _clamp_int("brief_copy_count", 500),
        "brief_copy_chars": _clamp_int("brief_copy_chars", 500000),
        "tab_switches": _clamp_int("tab_switches", 5000),
        "focus_away_sec": _clamp_float("focus_away_sec", 86400.0),
        "console_link_clicks": _clamp_int("console_link_clicks", 500),
        "ai_tutor_asks": _clamp_int("ai_tutor_asks", 500),
    }


def _extract_client_fingerprint(request: Request) -> tuple[str, str]:
    """Return privacy-safe (salted_ip_hash_12, user_agent_160) for peer-collusion forensics."""
    fwd = str(request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
    raw_ip = fwd or (request.client.host if request.client else "")
    ip_hash = ""
    if raw_ip:
        salt = (
            os.getenv("ENCOUNTER_TOKEN_SECRET", "").strip()
            or os.getenv("GCP_HOST_PROJECT_ID", "").strip()
            or "pocket-rpg-salt"
        ).encode("utf-8")
        ip_hash = hmac.new(salt, raw_ip.encode("utf-8"), hashlib.sha256).hexdigest()[:12]
    ua = str(request.headers.get("user-agent") or "").strip()[:160]
    return ip_hash, ua


def _compact_error_preview(raw_text: str, max_len: int = 240) -> str:
    """Extract a concise 1-line error preview for Firestore; full Pytest logs stay in GCS."""
    raw = str(raw_text or "").strip()
    if not raw:
        return ""
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    key = next(
        (
            ln
            for ln in reversed(lines)
            if any(
                tok in ln
                for tok in (
                    "AssertionError",
                    "NotFound",
                    "Forbidden",
                    "PermissionDenied",
                    "BadRequest",
                    "InvalidArgument",
                    "Error:",
                    "FAILED ",
                )
            )
        ),
        lines[-1] if lines else raw,
    )
    clean = re.sub(r"\s+", " ", key).strip()
    return clean[:max_len]


def _upload_trial_log_to_gcs(
    session_id: str,
    trial_num: int,
    phase: str,
    raw_text: str,
) -> str | None:
    """Persist full raw Pytest log text in GCS bucket (not Firestore) and return its object path."""
    text = str(raw_text or "").strip()
    bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
    if not text or not bucket_name:
        return None
    try:
        from google.cloud import storage

        ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S")
        safe_sess = re.sub(r"[^A-Za-z0-9_-]", "_", str(session_id or "sess"))
        safe_phase = re.sub(r"[^A-Za-z0-9_-]", "_", str(phase or "check"))
        obj_name = f"reports/{safe_sess}/trial_t{int(trial_num)}_{safe_phase}_{ts}.log"
        storage.Client().bucket(bucket_name).blob(obj_name).upload_from_string(
            text[-65536:], content_type="text/plain; charset=utf-8"
        )
        return obj_name
    except Exception as exc:
        logger.warning("Failed to archive Pytest trial log to GCS for %s: %s", session_id, exc)
        return None


def _record_mission_result(
    backing_store: Any,
    sess: dict[str, Any],
    *,
    passed: bool,
    report_object: str | None = None,
    log_object: str | None = None,
    failed_phase: str | None = None,
    failure_detail: str | None = None,
    cleanup_passed: bool | None = None,
) -> dict[str, Any]:
    user_id = sess["user_id"]
    hint_used = backing_store.is_hint_used(user_id, sess["game"], sess["task_id"])
    full_marks = 20
    task_difficulty = "beginner"
    for item in _load_dex_catalog(sess["game"]):
        if item["task_id"] == sess["task_id"]:
            full_marks = int(item["full_marks"])
            task_difficulty = str(item.get("difficulty") or "beginner").lower()
            break

    awarded = (full_marks // 2 if hint_used else full_marks) if passed else 0
    if passed:
        status = "caught"
    elif failed_phase == "skipped":
        status = "skipped"
    elif failed_phase in {"setup", "ready", "timeout_or_error"}:
        status = "failed"
    else:
        status = "escaped"

    completed_at = datetime.now(timezone.utc).isoformat()
    solve_duration_sec: float | None = None
    ref_ts = sess.get("ready_at") or sess.get("started_at")
    if ref_ts:
        try:
            start_dt = datetime.fromisoformat(str(ref_ts))
            end_dt = datetime.fromisoformat(completed_at)
            solve_duration_sec = round(max(0.0, (end_dt - start_dt).total_seconds()), 2)
        except Exception:
            solve_duration_sec = None

    trials_used = int(sess.get("trials_used") or 0)
    encounter_source = str(sess.get("encounter_source") or "overworld_sprite")
    anomaly_flags: list[str] = []
    if passed and solve_duration_sec is not None and solve_duration_sec < 10.0:
        anomaly_flags.append("ultra_fast_solve")

    timeline_list = list(sess.get("timeline") or [])
    timeline_list.append(
        {
            "step": "completed",
            "status": status,
            "at": completed_at,
            "failed_phase": failed_phase,
        }
    )
    session_update: dict[str, Any] = {
        **sess,
        "status": status,
        "report_object": report_object,
        "completed_at": completed_at,
        "solve_duration_sec": solve_duration_sec,
        "trials_used": trials_used,
        "encounter_source": encounter_source,
        "anomaly_flags": anomaly_flags,
        "timeline": timeline_list,
    }
    if failed_phase is not None:
        session_update["failed_phase"] = failed_phase
    if failure_detail is not None:
        session_update["failure_detail"] = str(failure_detail)[-4000:]
    if cleanup_passed is not None:
        session_update["cleanup_passed"] = cleanup_passed

    backing_store.save_session(sess["session_id"], session_update)
    if hasattr(backing_store, "save_trial_log"):
        if passed:
            outcome = "passed"
            trial_phase = "check"
        elif failed_phase == "skipped":
            outcome = "skipped"
            trial_phase = "skipped"
        elif failed_phase in {"setup", "ready", "timeout_or_error"}:
            outcome = "setup_failed"
            trial_phase = str(failed_phase)
        else:
            outcome = "failed"
            trial_phase = "check"
        raw_full_log = str(
            failure_detail or sess.get("last_test_log") or sess.get("failure_detail") or ""
        )
        trial_num = max(1, trials_used) if trial_phase == "check" else trials_used
        resolved_log_object = (
            log_object
            or (
                _validate_report_object(sess.get("log_object"))
                if sess.get("log_object")
                else None
            )
            or (
                _upload_trial_log_to_gcs(sess["session_id"], trial_num, trial_phase, raw_full_log)
                if raw_full_log
                else None
            )
        )
        err_text = _compact_error_preview(raw_full_log) if not passed else ""
        since_prev_sec: float | None = None
        prev_t_ts = sess.get("last_trial_recorded_at")
        if prev_t_ts:
            try:
                since_prev_sec = round(
                    max(
                        0.0,
                        (
                            datetime.fromisoformat(completed_at)
                            - datetime.fromisoformat(str(prev_t_ts))
                        ).total_seconds(),
                    ),
                    2,
                )
            except Exception:
                since_prev_sec = None
        backing_store.save_trial_log(
            {
                "user_id": user_id,
                "game": sess["game"],
                "task_id": sess["task_id"],
                "difficulty": task_difficulty,
                "session_id": sess["session_id"],
                "target_project_id": str(sess.get("target_project_id") or ""),
                "trial_number": trial_num,
                "outcome": outcome,
                "passed": bool(passed),
                "phase": trial_phase,
                "mark_awarded": awarded,
                "full_marks": full_marks,
                "hint_used": hint_used,
                "solve_duration_sec": solve_duration_sec,
                "since_prev_trial_sec": since_prev_sec,
                "telemetry": dict(sess.get("last_submit_telemetry") or {}),
                "client_ip_hash": str(sess.get("last_client_ip_hash") or sess.get("client_ip_hash") or ""),
                "user_agent": str(sess.get("last_user_agent") or sess.get("user_agent") or ""),
                "anomaly_flags": anomaly_flags,
                "error_signature": compute_error_signature(raw_full_log) if not passed else "",
                "error_summary": err_text,
                "log_object": resolved_log_object,
                "report_object": report_object,
                "encounter_source": encounter_source,
                "recorded_at": completed_at,
            }
        )
    if hasattr(backing_store, "release_active_session_lock"):
        backing_store.release_active_session_lock(user_id, sess["session_id"])
    if status in {"failed", "escaped"}:
        _set_user_cooldown(
            backing_store, user_id, "fail", _env_int("MISSION_FAIL_COOLDOWN_SEC", 30)
        )
    elif status == "skipped":
        _set_user_cooldown(
            backing_store, user_id, "skip", _env_int("MISSION_SKIP_COOLDOWN_SEC", 60)
        )
    return backing_store.save_mark(
        user_id,
        sess["game"],
        sess["task_id"],
        {
            "passed": passed,
            "mark": awarded,
            "full_marks": full_marks,
            "hint_used": hint_used,
            "report_object": report_object,
            "encounter_source": encounter_source,
            "started_at": sess.get("started_at"),
            "ready_at": sess.get("ready_at"),
            "completed_at": completed_at,
            "solve_duration_sec": solve_duration_sec,
            "trials_used": trials_used,
            "anomaly_flags": anomaly_flags,
        },
    )


def _render_task_session_vars(
    task_dir: Path | None,
    *,
    seed: str,
    project_id: str,
    gcp_region: str,
) -> dict[str, Any]:
    """Deterministically render `session.json` once so Challenge Brief and Grader Worker match 100%."""
    context: dict[str, Any] = {
        "project_id": project_id,
        "target_project_id": project_id,
        "gcp_region": gcp_region,
        "region": gcp_region,
        "seed": seed,
        "session_seed": seed,
    }
    if task_dir is None:
        return context
    session_json_path = task_dir / "session.json"
    if not session_json_path.exists():
        return context
    try:
        from jinja2.sandbox import SandboxedEnvironment
        import jinja2

        rng = random.Random(seed)

        def _random_name(length: int = 6) -> str:
            alphabet = string.ascii_lowercase + string.digits
            return "".join(rng.choice(alphabet) for _ in range(length))

        def _random_number(low: int = 100, high: int = 999) -> int:
            return rng.randint(int(low), int(high))

        env = SandboxedEnvironment(undefined=jinja2.DebugUndefined)
        env.globals["random_name"] = _random_name
        env.globals["random_number"] = _random_number
        env.globals["student_id"] = lambda: os.getenv("GCP_GAME_STUDENT_ID", "student-001")
        env.globals["base64_encode"] = lambda text: base64.b64encode(
            str(text).encode("utf-8")
        ).decode("ascii")

        raw_session_vars = json.loads(session_json_path.read_text(encoding="utf-8"))
        if isinstance(raw_session_vars, dict):
            for key, val in raw_session_vars.items():
                if isinstance(val, str) and "{{" in val:
                    context[key] = env.from_string(val).render(**context)
                else:
                    context[key] = val
    except Exception as exc:
        logger.warning("Failed to render session.json for %s: %s", task_dir.name, exc)
    return context


def _render_mission_brief_markdown(
    task_dir: Path,
    raw_text: str,
    *,
    seed: str,
    project_id: str,
    gcp_region: str,
    extra_vars: dict[str, Any] | None = None,
) -> str:
    """Render Jinja2 variables in challenge.md / instruction.md using session.json + account context."""
    if not raw_text:
        return ""
    try:
        import jinja2
        from jinja2.sandbox import SandboxedEnvironment

        context = _render_task_session_vars(
            task_dir, seed=seed, project_id=project_id, gcp_region=gcp_region
        )
        if extra_vars:
            for key, val in extra_vars.items():
                if val is not None:
                    context[key] = val

        env = SandboxedEnvironment(undefined=jinja2.DebugUndefined)
        return env.from_string(raw_text).render(**context)
    except Exception as exc:
        logger.warning("Failed to render markdown template in %s: %s", task_dir.name, exc)
        return raw_text


def _verify_target_project_via_worker(
    project_id: str, impersonate_sa: str | None = None
) -> dict[str, Any]:
    """Call grader-worker POST /verify-project via OIDC to live-test target project & IAM roles."""
    worker_url = os.getenv("GRADER_WORKER_URL", "").strip().rstrip("/")
    if not worker_url:
        if _get_auth_mode_http() == "local":
            return {
                "verified": True,
                "project_id": project_id,
                "granted_permissions": [],
                "skipped_local": True,
            }
        raise HTTPException(
            status_code=503,
            detail="Grader Worker URL is not configured for live GCP project verification.",
        )

    import httpx
    from google.auth.transport.requests import Request as GoogleAuthRequest
    from google.oauth2 import id_token

    try:
        oidc_token = id_token.fetch_id_token(GoogleAuthRequest(), worker_url)
        resp = httpx.post(
            f"{worker_url}/verify-project",
            json={"target_project_id": project_id, "impersonate_sa": impersonate_sa},
            headers={"Authorization": f"Bearer {oidc_token}"},
            timeout=25.0,
        )
    except Exception as exc:
        logger.warning("Grader worker project verification request failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Unable to reach Grader Worker to verify GCP project access. Please try again.",
        ) from exc

    if resp.status_code >= 500:
        raise HTTPException(
            status_code=502,
            detail=f"Grader Worker verification failed (HTTP {resp.status_code}). Please try again.",
        )
    try:
        data = resp.json()
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Invalid response from Grader Worker during project verification.",
        ) from exc
    if resp.status_code >= 400:
        raise HTTPException(
            status_code=422,
            detail=str(
                data.get("detail") or data.get("error") or "GCP project verification failed."
            ),
        )
    return data


def _format_session_response(
    sess: dict[str, Any],
    *,
    signed_url_generator: Any | None = None,
) -> dict[str, Any]:
    """Return a sanitized, backend-authoritative session payload (stripping internal workflow fields)."""
    out = dict(sess)
    # Never expose internal workflow callback URLs, execution ARNs, or SA details to client browsers
    for private_key in (
        "callback_url",
        "workflow_execution",
        "impersonate_sa",
        "client_ip_hash",
        "user_agent",
        "last_client_ip_hash",
        "last_user_agent",
        "last_submit_telemetry",
    ):
        out.pop(private_key, None)
    max_trials = int(out.get("max_trials") or 4)
    trials_used = max(0, int(out.get("trials_used") or 0))
    out["max_trials"] = max_trials
    out["trials_used"] = trials_used
    out["buddy_hp"] = max(0, 100 - trials_used * 25)
    out["check_failed"] = bool(
        out.get("status") == "ready"
        and (
            bool(out.get("failure_detail"))
            or (out.get("last_phase") == "check" and out.get("last_passed") is False)
        )
    )
    raw_timeline = out.get("timeline")
    if isinstance(raw_timeline, list):
        safe_timeline = [
            {
                k: v
                for k, v in item.items()
                if k in {"step", "status", "at", "duration_s", "trial", "failed_phase"}
            }
            for item in raw_timeline
            if isinstance(item, dict)
        ]
        safe_timeline.sort(key=lambda e: str(e.get("at") or ""))
        out["timeline"] = safe_timeline
    else:
        out["timeline"] = []
    report_obj = out.get("report_object")
    bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
    if report_obj and (signed_url_generator is not None or bucket_name):
        try:
            safe_report = _validate_report_object(report_obj)
            if safe_report is None:
                out["report_url"] = None
            elif signed_url_generator is not None:
                out["report_url"] = signed_url_generator(bucket_name, safe_report)
            else:
                out["report_url"] = _generate_report_signed_url(safe_report, bucket_name)
        except Exception as exc:
            logger.warning("Failed to generate V4 signed URL for %s: %s", report_obj, exc)
            out["report_url"] = None
    return out


def create_app(
    store: Any | None = None,
    workflow_starter: Any | None = None,
    workflow_resumer: Any | None = None,
    signed_url_generator: Any | None = None,
    project_verifier: Any | None = None,
) -> FastAPI:
    app = FastAPI(title="GCP Pocket Monster RPG Platform API", version="0.1.0")
    backing_store = store or create_store()
    startup_auth_mode = _get_auth_mode()

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next: Any) -> Any:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault(
            "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
        )
        return response

    raw_origins = os.getenv("ALLOWED_ORIGIN", "").strip()
    if raw_origins:
        allowed_origins = [o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip()]
    elif startup_auth_mode == "local":
        allowed_origins = [
            "http://localhost:8080",
            "http://127.0.0.1:8080",
            "https://storage.googleapis.com",
        ]
    else:
        allowed_origins = []

    if allowed_origins:
        allow_headers = (
            ["Authorization", "Content-Type", "X-Dev-User"]
            if startup_auth_mode == "local"
            else ["Authorization", "Content-Type"]
        )
        app.add_middleware(
            CORSMiddleware,
            allow_origins=allowed_origins,
            allow_credentials=False,
            allow_methods=["GET", "POST", "PUT", "OPTIONS"],
            allow_headers=allow_headers,
        )

    # Per-app 60s cached runtime settings (single Firestore doc: platform_config/settings)
    _settings_cache: dict[str, Any] = {"expires_at": 0.0, "data": {}}
    _profile_email_seen: dict[str, str] = {}
    _identity_roster_cache: dict[str, Any] = {"expires_at": 0.0, "users": {}}
    _grades_snapshot_cache: dict[str, Any] = {"expires_at": 0.0, "data": None}

    def _get_runtime_settings(force: bool = False) -> dict[str, Any]:
        now = time.time()
        if not force and _settings_cache["expires_at"] > now:
            return dict(_settings_cache["data"])
        raw = (
            backing_store.get_platform_settings()
            if hasattr(backing_store, "get_platform_settings")
            else {}
        )
        data = dict(raw) if isinstance(raw, dict) else {}
        _settings_cache["data"] = data
        _settings_cache["expires_at"] = now + 60.0
        return dict(data)

    def _invalidate_settings_cache() -> None:
        _settings_cache["expires_at"] = 0.0

    def _effective_exam_mode() -> bool:
        s = _get_runtime_settings()
        if isinstance(s.get("exam_mode"), bool):
            return bool(s["exam_mode"])
        return _is_exam_mode()

    def _effective_student_reset_allowed() -> bool:
        s = _get_runtime_settings()
        if isinstance(s.get("allow_student_reset"), bool):
            return bool(s["allow_student_reset"])
        return _is_student_reset_allowed()

    def _effective_submissions_paused() -> bool:
        s = _get_runtime_settings()
        return bool(s.get("submissions_paused") is True)

    def _is_game_enabled(game_id: str) -> bool:
        s = _get_runtime_settings()
        g_map = s.get("games") if isinstance(s.get("games"), dict) else {}
        entry = g_map.get(game_id)
        if isinstance(entry, dict) and isinstance(entry.get("enabled"), bool):
            return bool(entry["enabled"])
        return True

    def _assert_game_enabled(game_id: str) -> None:
        if not _is_game_enabled(game_id):
            raise HTTPException(
                status_code=403,
                detail=f"Game '{game_id}' is currently disabled by your instructor.",
            )

    def _fetch_identity_users_readonly(force: bool = False) -> dict[str, dict[str, Any]]:
        """Best-effort read-only Identity Platform roster merged with trainer_profiles."""
        now = time.time()
        users: dict[str, dict[str, Any]] = {}
        if hasattr(backing_store, "list_trainer_profiles"):
            for prof in backing_store.list_trainer_profiles():
                uid = str(prof.get("user_id") or "").strip()
                if uid:
                    users[uid] = {
                        "user_id": uid,
                        "email": str(prof.get("email") or "").strip().lower(),
                    }
        if not force and _identity_roster_cache["expires_at"] > now:
            for uid, rec in (_identity_roster_cache["users"] or {}).items():
                users.setdefault(uid, dict(rec))
                if rec.get("email"):
                    users[uid]["email"] = rec["email"]
            return users
        host_project = (
            os.getenv("FIREBASE_PROJECT_ID")
            or os.getenv("IDENTITY_PLATFORM_PROJECT_ID")
            or os.getenv("GCP_HOST_PROJECT_ID")
            or ""
        ).strip()
        if _get_auth_mode_http() == "firebase" and host_project:
            try:
                import google.auth
                from google.auth.transport.requests import AuthorizedSession

                creds, _ = google.auth.default(
                    scopes=["https://www.googleapis.com/auth/cloud-platform"]
                )
                authed = AuthorizedSession(creds)
                idp_users: dict[str, dict[str, Any]] = {}
                page_token = ""
                while True:
                    url = (
                        f"https://identitytoolkit.googleapis.com/v1/projects/{host_project}"
                        f"/accounts:batchGet?maxResults=500"
                    )
                    if page_token:
                        url += f"&nextPageToken={page_token}"
                    resp = authed.get(
                        url,
                        headers={"X-Goog-User-Project": host_project},
                        timeout=10,
                    )
                    if resp.status_code != 200:
                        break
                    body = resp.json() if resp.content else {}
                    for u in body.get("users") or []:
                        uid = str(u.get("localId") or "").strip()
                        if uid:
                            idp_users[uid] = {
                                "user_id": uid,
                                "email": str(u.get("email") or "").strip().lower(),
                                "disabled": bool(u.get("disabled")),
                            }
                    page_token = str(body.get("nextPageToken") or "").strip()
                    if not page_token:
                        break
                _identity_roster_cache["users"] = idp_users
                _identity_roster_cache["expires_at"] = now + 60.0
                for uid, rec in idp_users.items():
                    users.setdefault(uid, dict(rec))
                    if rec.get("email"):
                        users[uid]["email"] = rec["email"]
            except Exception as exc:
                logger.debug("Read-only Identity Platform roster skipped: %s", exc)
        return users

    def _build_pack_catalog_for_grades() -> dict[str, dict[str, dict[str, Any]]]:
        out: dict[str, dict[str, dict[str, Any]]] = {}
        for g in _list_available_games():
            gid = g["game"]
            tasks = _load_dex_catalog(gid)
            out[gid] = {
                str(t["task_id"]): {
                    "task_id": str(t["task_id"]),
                    "difficulty": str(t.get("difficulty") or "beginner"),
                    "full_marks": int(t.get("full_marks") or 20),
                }
                for t in tasks
                if t.get("task_id")
            }
        return out

    def _get_admin_raw_snapshot(force: bool = False) -> dict[str, Any]:
        now = time.time()
        if not force and _grades_snapshot_cache["expires_at"] > now and _grades_snapshot_cache["data"]:
            return _grades_snapshot_cache["data"]
        snap = {
            "users_by_uid": _fetch_identity_users_readonly(force=force),
            "accounts": backing_store.list_all_accounts() if hasattr(backing_store, "list_all_accounts") else [],
            "marks": backing_store.list_all_marks() if hasattr(backing_store, "list_all_marks") else [],
            "hints_used": backing_store.list_all_hints_used() if hasattr(backing_store, "list_all_hints_used") else [],
            "project_history": backing_store.list_all_project_history() if hasattr(backing_store, "list_all_project_history") else [],
            "active_locks": backing_store.list_all_active_locks() if hasattr(backing_store, "list_all_active_locks") else [],
            "trial_logs": backing_store.list_all_trial_logs() if hasattr(backing_store, "list_all_trial_logs") else [],
            "catalog": _build_pack_catalog_for_grades(),
        }
        _grades_snapshot_cache["data"] = snap
        _grades_snapshot_cache["expires_at"] = now + 15.0
        return snap

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/auth/config")
    def get_auth_config() -> dict[str, Any]:
        auth_mode = _get_auth_mode_http()
        project_id = (
            os.getenv("FIREBASE_PROJECT_ID")
            or os.getenv("IDENTITY_PLATFORM_PROJECT_ID")
            or os.getenv("GCP_HOST_PROJECT_ID")
            or ""
        ).strip()
        api_key = os.getenv("FIREBASE_WEB_API_KEY", "").strip()
        auth_domain = f"{project_id}.firebaseapp.com" if project_id else ""
        allow_self_signup = os.getenv("ALLOW_SELF_SIGNUP", "false").strip().lower() == "true"
        exam_mode = _effective_exam_mode()
        allow_student_reset = _effective_student_reset_allowed()
        submissions_paused = _effective_submissions_paused()
        return {
            "auth_mode": auth_mode,
            "api_key": api_key,
            "auth_domain": auth_domain,
            "allow_self_signup": allow_self_signup,
            "exam_mode": exam_mode,
            "allow_student_reset": allow_student_reset,
            "submissions_paused": submissions_paused,
        }

    @app.get("/api/auth/me")
    def get_auth_me(ident: dict[str, Any] = Depends(_resolve_user_identity)) -> dict[str, Any]:
        uid = str(ident["uid"])
        email = str(ident.get("email") or "").strip().lower()
        if email and _profile_email_seen.get(uid) != email:
            _profile_email_seen[uid] = email
            if hasattr(backing_store, "save_trainer_profile"):
                try:
                    existing = (
                        backing_store.get_trainer_profile(uid)
                        if hasattr(backing_store, "get_trainer_profile")
                        else None
                    )
                    if not existing or existing.get("email") != email:
                        backing_store.save_trainer_profile(uid, {"email": email})
                except Exception as exc:
                    logger.debug("Trainer profile sync skipped for %s: %s", uid, exc)
        return {
            "uid": uid,
            "email": email,
            "auth_mode": str(ident["auth_mode"]),
            "is_admin": bool(ident.get("is_admin")),
        }

    @app.post("/api/gcpaccount")
    def register_gcp_account(
        req: GcpAccountRequest, user_id: str = Depends(_resolve_user_id)
    ) -> dict[str, Any]:
        if _should_enforce_rate_limits():
            now_ts = time.time()
            rl = _get_rate_state(backing_store, user_id)
            verify_max = _env_int("ACCOUNT_VERIFY_MAX_PER_10M", 5)
            recent_v = [
                float(t)
                for t in (rl.get("verify_timestamps") or [])
                if float(t) >= now_ts - 600.0
            ]
            if len(recent_v) >= verify_max:
                raise HTTPException(
                    status_code=429,
                    detail="Too many GCP project verification attempts. Please wait a few minutes.",
                    headers={"Retry-After": "60"},
                )
            recent_v.append(now_ts)
            rl["verify_timestamps"] = recent_v
            _save_rate_state(backing_store, user_id, rl)
        try:
            project_id = validate_project_id(req.project_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        blocked_projects = _get_blocked_projects()
        if project_id.lower() in blocked_projects:
            raise HTTPException(
                status_code=403, detail="Cannot target a platform-managed project"
            )

        region = (req.region or "us-central1").strip() or "us-central1"
        if not _REGION_RE.fullmatch(region):
            raise HTTPException(status_code=400, detail=f"Invalid GCP region: {region!r}")

        try:
            impersonate_sa = validate_service_account(req.impersonate_sa)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        if impersonate_sa:
            local_mode = _get_auth_mode_http() == "local"
            allow_imp = os.getenv("ALLOW_STUDENT_IMPERSONATION", "").strip().lower() == "true"
            if (not local_mode and not allow_imp) or any(
                impersonate_sa.lower().endswith(f"@{bp}.iam.gserviceaccount.com")
                for bp in blocked_projects
            ):
                raise HTTPException(
                    status_code=403, detail="Service account impersonation is not permitted"
                )

        existing_acct = backing_store.get_account(user_id)
        if (
            _get_auth_mode_http() != "local"
            and existing_acct
            and existing_acct.get("project_id") != project_id
            and existing_acct.get("unlocked_for_change") is not True
        ):
            raise HTTPException(
                status_code=423,
                detail="Project binding is locked. Contact your teacher to unlock project changes.",
            )

        existing_owner = backing_store.find_account_owner_by_project(project_id)
        if existing_owner and existing_owner != user_id:
            hist_rec = backing_store.get_project_history(project_id)
            detail = (
                f"GCP project '{project_id}' was previously used by another trainer and cannot be reused."
                if hist_rec
                else "GCP project is already bound to another trainer"
            )
            raise HTTPException(status_code=409, detail=detail)

        verifier = project_verifier or _verify_target_project_via_worker
        verify_res = verifier(project_id, impersonate_sa)
        if not isinstance(verify_res, dict) or not verify_res.get("verified"):
            missing_roles = (verify_res or {}).get("missing_roles") or []
            detail = str(
                (verify_res or {}).get("error")
                or (
                    f"Missing required IAM role(s) on {project_id}: {', '.join(missing_roles)}"
                    if missing_roles
                    else f"Could not verify GCP IAM access to project {project_id}."
                )
            )
            raise HTTPException(status_code=422, detail=detail)

        # Preserve previous project in permanent history before switching
        prev_project_id = (existing_acct or {}).get("project_id")
        if prev_project_id and prev_project_id != project_id:
            try:
                backing_store.claim_project_history(
                    str(prev_project_id),
                    user_id,
                    region=str((existing_acct or {}).get("region") or "us-central1"),
                    active=False,
                )
            except ProjectAlreadyClaimedError:
                pass

        try:
            backing_store.claim_project_history(
                project_id, user_id, region=region, active=True
            )
        except ProjectAlreadyClaimedError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

        history_ids: list[str] = []
        for pid in list((existing_acct or {}).get("historical_project_ids") or []):
            if pid and pid not in history_ids:
                history_ids.append(str(pid))
        for rec in backing_store.list_user_project_history(user_id):
            pid = str(rec.get("project_id") or "")
            if pid and pid not in history_ids:
                history_ids.append(pid)
        if project_id not in history_ids:
            history_ids.append(project_id)

        saved = backing_store.save_account(
            user_id,
            {
                "project_id": project_id,
                "region": region,
                "impersonate_sa": impersonate_sa,
                "auth_mode": "impersonation" if impersonate_sa else "cross_project_iam",
                "verified": True,
                "verified_at": datetime.now(timezone.utc).isoformat(),
                "verified_permissions": list(verify_res.get("granted_permissions") or []),
                "historical_project_ids": history_ids,
                "unlocked_for_change": False,
            },
        )
        return {"connected": True, "verified": True, "account": saved}

    @app.get("/api/gcpaccount/status")
    def get_gcp_account_status(user_id: str = Depends(_resolve_user_id)) -> dict[str, Any]:
        acct = backing_store.get_account(user_id)
        grader_sa = os.getenv("GRADER_SERVICE_ACCOUNT_EMAIL", "").strip()
        hist_rows = backing_store.list_user_project_history(user_id)
        hist_ids: list[str] = []
        for rec in hist_rows:
            pid = str(rec.get("project_id") or "")
            if pid and pid not in hist_ids:
                hist_ids.append(pid)
        for pid in list((acct or {}).get("historical_project_ids") or []):
            if pid and pid not in hist_ids:
                hist_ids.append(str(pid))
        if not acct:
            return {
                "connected": False,
                "account": None,
                "grader_service_account": grader_sa,
                "historical_project_ids": hist_ids,
            }
        return {
            "connected": True,
            "account": acct,
            "grader_service_account": grader_sa,
            "historical_project_ids": hist_ids,
        }

    @app.get("/api/games")
    def list_games(user_id: str = Depends(_resolve_user_id)) -> dict[str, Any]:
        del user_id
        settings = _get_runtime_settings()
        g_overrides = settings.get("games") if isinstance(settings.get("games"), dict) else {}
        visible_games: list[dict[str, Any]] = []
        for g in _list_available_games():
            gid = g["game"]
            ov = g_overrides.get(gid) if isinstance(g_overrides.get(gid), dict) else {}
            if ov.get("enabled") is False:
                continue
            item = dict(g)
            if isinstance(ov.get("title"), str) and ov["title"].strip():
                item["title"] = ov["title"].strip()
            visible_games.append(item)
        cfg_default = str(settings.get("default_game") or "").strip()
        env_default = os.getenv("DEFAULT_GAME", "game01").strip() or "game01"
        game_ids = [g["game"] for g in visible_games]
        if cfg_default and cfg_default in game_ids:
            default_game = cfg_default
        elif env_default in game_ids:
            default_game = env_default
        else:
            default_game = game_ids[0] if game_ids else "game01"
        return {
            "default_game": default_game,
            "games": visible_games,
            "submissions_paused": _effective_submissions_paused(),
        }

    @app.get("/api/dex")
    def list_cloudmon_dex(
        game: str = "sample", user_id: str = Depends(_resolve_user_id)
    ) -> dict[str, Any]:
        try:
            safe_game = validate_safe_id(game, "game")
            _assert_game_enabled(safe_game)
            catalog = _load_dex_catalog(safe_game)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        marks_by_task = {
            m["task_id"]: m for m in backing_store.list_marks(user_id) if m.get("game") == safe_game
        }
        caught_ids = {tid for tid, m in marks_by_task.items() if m.get("passed")}
        progression = _compute_progression(catalog, caught_ids)
        discovered_set = backing_store.list_discovered(user_id, safe_game)
        hints_set = (
            backing_store.list_hints_used(user_id, safe_game)
            if hasattr(backing_store, "list_hints_used")
            else None
        )
        exam_mode = _effective_exam_mode()

        for idx, entry in enumerate(catalog, start=1):
            tid = entry["task_id"]
            mark_rec = marks_by_task.get(tid)
            is_caught = bool(mark_rec and mark_rec.get("passed"))
            entry["dex_index"] = idx
            entry["caught"] = is_caught
            entry["mark"] = mark_rec.get("mark", 0) if mark_rec else 0
            entry["hint_used"] = (
                (tid in hints_set)
                if hints_set is not None
                else backing_store.is_hint_used(user_id, game, tid)
            )
            if exam_mode:
                entry["discovered"] = True
            else:
                discovered = is_caught or (tid in discovered_set)
                entry["discovered"] = discovered
                if not discovered:
                    entry["task_id"] = None
                    entry["name"] = "???"
                    entry["title"] = "Undiscovered CloudMon"
                    entry["description"] = f"Explore {entry['realm']} to discover this CloudMon."

        return {
            "game": game,
            "count": len(catalog),
            "cloudmons": catalog,
            "progression": progression,
        }

    spawns_rate_buckets: dict[str, list[float]] = {}

    @app.get("/api/overworld/spawns")
    def list_overworld_spawns(
        game: str = "sample",
        scene: str = "cloudstarter",
        user_id: str = Depends(_resolve_user_id),
    ) -> dict[str, Any]:
        if scene not in SCENE_REALMS:
            raise HTTPException(status_code=400, detail=f"Invalid scene: {scene!r}")
        now_ts = time.time()
        if len(spawns_rate_buckets) >= 5000:
            stale_u = [u for u, ts_list in spawns_rate_buckets.items() if not any(t >= now_ts - 60.0 for t in ts_list)]
            for u in stale_u:
                spawns_rate_buckets.pop(u, None)
        recent = [ts for ts in spawns_rate_buckets.get(user_id, []) if ts >= now_ts - 60.0]
        if len(recent) >= 30:
            raise HTTPException(status_code=429, detail="Too many spawn requests")
        recent.append(now_ts)
        spawns_rate_buckets[user_id] = recent

        try:
            safe_game = validate_safe_id(game, "game")
            _assert_game_enabled(safe_game)
            catalog = _load_dex_catalog(safe_game)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        marks_by_task = {
            m["task_id"]: m for m in backing_store.list_marks(user_id) if m.get("game") == safe_game
        }
        caught_ids = {tid for tid, m in marks_by_task.items() if m.get("passed")}
        progression = _compute_progression(catalog, caught_ids)

        eligible = [
            dict(item)
            for item in catalog
            if item["task_id"] not in caught_ids
            and _is_tier_unlocked(progression, item.get("difficulty", "beginner"))
        ]
        target_realms = SCENE_REALMS[scene]
        in_scene = [item for item in eligible if item.get("realm") in target_realms]
        if scene == "cloudstarter":
            seen_ids = {item["task_id"] for item in in_scene}
            starter_101s = [
                item
                for item in eligible
                if (int(item.get("starter_rank", 99)) < 10 or int(item.get("power_tier", 1)) == 0)
                and item["task_id"] not in seen_ids
            ]
            in_scene = starter_101s + in_scene
        pool = in_scene if in_scene else eligible
        pool.sort(
            key=lambda item: (
                int(item.get("starter_rank", 99)),
                int(item.get("power_tier", 1)),
                _DIFFICULTY_ORDER.get(str(item.get("difficulty", "beginner")).lower(), 0),
                _TASK_TYPE_ORDER.get(str(item.get("task_type", "create")).lower(), 0),
                len([s for s in (item.get("services") or []) if s != "project"]),
                str(item.get("task_id") or ""),
            )
        )
        spawns = pool[:8]
        for item in spawns:
            item["encounter_token"] = _sign_encounter_token(
                user_id, safe_game, item["task_id"], scene
            )
        return {
            "game": safe_game,
            "scene": scene,
            "spawns": spawns,
            "progression": progression,
        }

    @app.post("/api/mission/start")
    def start_mission(
        req: MissionStartRequest,
        request: Request,
        user_id: str = Depends(_resolve_user_id),
    ) -> dict[str, Any]:
        acct = backing_store.get_account(user_id)
        if not acct:
            raise HTTPException(status_code=400, detail="Connect a target GCP project first.")
        blocked_projects = _get_blocked_projects()
        if str(acct.get("project_id") or "").lower() in blocked_projects:
            raise HTTPException(
                status_code=403, detail="Cannot target a platform-managed project"
            )
        acct_sa = acct.get("impersonate_sa")
        if acct_sa:
            local_mode = _get_auth_mode_http() == "local"
            allow_imp = os.getenv("ALLOW_STUDENT_IMPERSONATION", "").strip().lower() == "true"
            if (not local_mode and not allow_imp) or any(
                str(acct_sa).lower().endswith(f"@{bp}.iam.gserviceaccount.com")
                for bp in blocked_projects
            ):
                raise HTTPException(
                    status_code=403, detail="Service account impersonation is not permitted"
                )
        try:
            safe_game = validate_safe_id(req.game, "game")
            safe_task = validate_safe_id(req.task_id, "task_id")
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        _assert_game_enabled(safe_game)
        if _effective_submissions_paused():
            raise HTTPException(
                status_code=403,
                detail="New lab submissions are currently paused by your instructor.",
            )

        if req.encounter_source not in _ENCOUNTER_SOURCES:
            raise HTTPException(
                status_code=400, detail=f"Invalid encounter_source: {req.encounter_source!r}"
            )

        catalog = _load_dex_catalog(safe_game)
        target_entry = next((item for item in catalog if item["task_id"] == safe_task), None)
        packs_configured = bool(
            os.getenv("LOCAL_PACKS_ROOT", "").strip() or os.getenv("GAME_PACKS_BUCKET", "").strip()
        )
        if (catalog or packs_configured) and target_entry is None:
            raise HTTPException(status_code=404, detail=f"Unknown game or task_id: {safe_game}/{safe_task}")

        marks_by_task = {
            m["task_id"]: m for m in backing_store.list_marks(user_id) if m.get("game") == safe_game
        }
        caught_ids = {tid for tid, m in marks_by_task.items() if m.get("passed")}
        is_caught = safe_task in caught_ids
        if not _effective_exam_mode():
            if target_entry is not None:
                progression = _compute_progression(catalog, caught_ids)
                if not _is_tier_unlocked(progression, target_entry.get("difficulty", "beginner")):
                    raise HTTPException(
                        status_code=403,
                        detail="Complete more Beginner/Intermediate CloudMon to unlock this tier",
                    )
            if not is_caught:
                if not req.encounter_token:
                    raise HTTPException(
                        status_code=403, detail="Valid overworld encounter ticket required"
                    )
                try:
                    _verify_encounter_token(
                        req.encounter_token, user_id=user_id, game=safe_game, task_id=safe_task
                    )
                except Exception as exc:
                    raise HTTPException(
                        status_code=403, detail=f"Valid overworld encounter ticket required: {exc}"
                    ) from exc
                backing_store.mark_discovered(user_id, safe_game, safe_task)

        active_sessions = backing_store.list_active_sessions(user_id)
        same_task_active = next(
            (
                s
                for s in active_sessions
                if s.get("game") == safe_game and s.get("task_id") == safe_task
            ),
            None,
        )
        if same_task_active is not None:
            return {
                "session": _format_session_response(
                    same_task_active, signed_url_generator=signed_url_generator
                ),
                "resumed": True,
            }

        if _get_auth_mode_http() != "local":
            if len(active_sessions) >= 1 and any(
                s.get("task_id") != safe_task for s in active_sessions
            ):
                raise HTTPException(
                    status_code=409,
                    detail="Finish or Skip your active mission before starting another",
                )

        # Enforce post-skip / post-fail cooldowns and start quotas
        cooldown_rem, cooldown_reason = _get_active_cooldown(backing_store, user_id)
        if cooldown_rem > 0:
            reason_label = "skipping a lab" if cooldown_reason == "skip" else "a failed mission"
            raise HTTPException(
                status_code=429,
                detail=f"Cooldown active after {reason_label}. Please wait {cooldown_rem}s before starting another lab.",
                headers={"Retry-After": str(cooldown_rem)},
            )

        session_id = f"sess-{uuid.uuid4().hex[:12]}"
        lock_claimed = False
        if hasattr(backing_store, "claim_active_session_lock"):
            try:
                backing_store.claim_active_session_lock(user_id, session_id, safe_task)
                lock_claimed = True
            except SessionLockBusyError as exc:
                raise HTTPException(status_code=409, detail=str(exc)) from exc

        if _should_enforce_rate_limits():
            now_ts = time.time()
            rl = _get_rate_state(backing_store, user_id)
            max_10m = _env_int("MISSION_START_MAX_PER_10M", 3)
            max_day = _env_int("MISSION_START_MAX_PER_DAY", 20)
            recent_day = [
                float(t)
                for t in (rl.get("start_timestamps") or [])
                if float(t) >= now_ts - 86400.0
            ]
            recent_10m = [t for t in recent_day if t >= now_ts - 600.0]
            if len(recent_10m) >= max_10m:
                if lock_claimed and hasattr(backing_store, "release_active_session_lock"):
                    backing_store.release_active_session_lock(user_id, session_id)
                raise HTTPException(
                    status_code=429,
                    detail=f"Rate limit: max {max_10m} lab starts per 10 minutes. Please wait before trying again.",
                    headers={"Retry-After": "60"},
                )
            if len(recent_day) >= max_day:
                if lock_claimed and hasattr(backing_store, "release_active_session_lock"):
                    backing_store.release_active_session_lock(user_id, session_id)
                raise HTTPException(
                    status_code=429,
                    detail=f"Daily limit reached: max {max_day} lab starts per 24 hours.",
                    headers={"Retry-After": "3600"},
                )
            recent_day.append(now_ts)
            rl["start_timestamps"] = recent_day
            _save_rate_state(backing_store, user_id, rl)

        seed = f"{user_id}:{safe_game}:{safe_task}"
        hint_used = backing_store.is_hint_used(user_id, safe_game, safe_task)
        game_dir = _resolve_game_dir(safe_game)
        task_dir = (game_dir / safe_task) if game_dir is not None else None
        rendered_session_json = _render_task_session_vars(
            task_dir,
            seed=seed,
            project_id=acct["project_id"],
            gcp_region=acct["region"],
        )
        start_ip_hash, start_ua = _extract_client_fingerprint(request)
        session = backing_store.save_session(
            session_id,
            {
                "user_id": user_id,
                "game": safe_game,
                "task_id": safe_task,
                "target_project_id": acct["project_id"],
                "target_region": acct["region"],
                "impersonate_sa": acct.get("impersonate_sa"),
                "client_ip_hash": start_ip_hash,
                "user_agent": start_ua,
                "status": "setting_up",
                "hint_used": hint_used,
                "encounter_source": req.encounter_source,
                "started_at": datetime.now(timezone.utc).isoformat(),
                "trials_used": 0,
                "max_trials": 4,
                "session_json": rendered_session_json,
                "timeline": [
                    {
                        "step": "session_started",
                        "status": "info",
                        "at": datetime.now(timezone.utc).isoformat(),
                    }
                ],
            },
        )
        if workflow_starter is not None:
            workflow_starter(session)
        else:
            local_mode = _get_auth_mode_http() == "local"
            req_host = request.url.hostname or ""
            if not local_mode and req_host.endswith(".run.app") and request.url.netloc:
                derived_url = f"https://{request.url.netloc}"
            elif local_mode and request.url.netloc:
                derived_url = f"{request.url.scheme}://{request.url.netloc}"
            else:
                derived_url = ""
            try:
                execution_name = _start_cloud_workflow(
                    session, platform_api_url_override=derived_url
                )
            except Exception as exc:
                backing_store.save_session(session_id, {**session, "status": "failed"})
                if lock_claimed and hasattr(backing_store, "release_active_session_lock"):
                    backing_store.release_active_session_lock(user_id, session_id)
                raise HTTPException(
                    status_code=502, detail=f"Failed to start Cloud Workflow: {exc}"
                ) from exc
            if execution_name:
                session = (
                    backing_store.update_session(
                        session_id, {"workflow_execution": execution_name}
                    )
                    or {**session, "workflow_execution": execution_name}
                )
        return {
            "session": _format_session_response(
                session, signed_url_generator=signed_url_generator
            ),
            "resumed": False,
        }

    @app.get("/api/mission/active")
    def get_active_mission(user_id: str = Depends(_resolve_user_id)) -> dict[str, Any]:
        """Return the trainer's latest active mission so browser refresh hydrates strictly from backend."""
        cooldown_rem, cooldown_reason = _get_active_cooldown(backing_store, user_id)
        active_sessions = backing_store.list_active_sessions(user_id)
        if not active_sessions:
            return {
                "active": False,
                "session": None,
                "mon": None,
                "cooldown_remaining_sec": cooldown_rem,
                "cooldown_reason": cooldown_reason,
            }
        latest = active_sessions[0]
        sess_out = _format_session_response(latest, signed_url_generator=signed_url_generator)
        safe_game = str(latest.get("game") or "sample")
        task_id = str(latest.get("task_id") or "")
        mon_out: dict[str, Any] | None = None
        try:
            catalog = _load_dex_catalog(safe_game)
            match = next((item for item in catalog if item["task_id"] == task_id), None)
            if match is not None:
                marks_by_task = {
                    m["task_id"]: m
                    for m in backing_store.list_marks(user_id)
                    if m.get("game") == safe_game
                }
                mark_rec = marks_by_task.get(task_id)
                mon_out = {
                    **match,
                    "caught": bool(mark_rec and mark_rec.get("passed")),
                    "mark": int(mark_rec.get("mark", 0)) if mark_rec else 0,
                    "hint_used": backing_store.is_hint_used(user_id, safe_game, task_id),
                    "discovered": True,
                }
        except Exception as exc:
            logger.warning("Failed to resolve active mission catalog item %s: %s", task_id, exc)
        return {
            "active": True,
            "session": sess_out,
            "mon": mon_out,
            "cooldown_remaining_sec": cooldown_rem,
            "cooldown_reason": cooldown_reason,
        }

    @app.get("/api/mission/status/{session_id}")
    def get_mission_status(
        session_id: str, user_id: str = Depends(_resolve_user_id)
    ) -> dict[str, Any]:
        sess = backing_store.get_session(session_id)
        if not sess or sess.get("user_id") != user_id:
            raise HTTPException(status_code=404, detail="Session not found")
        sess_out = _format_session_response(sess, signed_url_generator=signed_url_generator)
        return {"session": sess_out}

    @app.post("/api/mission/unlock-guide")
    def unlock_guide(
        req: MissionUnlockGuideRequest, user_id: str = Depends(_resolve_user_id)
    ) -> dict[str, Any]:
        try:
            safe_game = validate_safe_id(req.game, "game")
            safe_task = validate_safe_id(req.task_id, "task_id")
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        backing_store.mark_hint_used(user_id, safe_game, safe_task)
        return {"game": safe_game, "task_id": safe_task, "hint_used": True, "multiplier": 0.5}

    @app.get("/api/mission/brief")
    def get_mission_brief(
        task_id: str,
        game: str = "sample",
        session_id: str | None = None,
        encounter_token: str | None = None,
        user_id: str = Depends(_resolve_user_id),
    ) -> dict[str, Any]:
        try:
            safe_game = validate_safe_id(game, "game")
            safe_task = validate_safe_id(task_id, "task_id")
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        _assert_game_enabled(safe_game)

        if not _effective_exam_mode():
            if hasattr(backing_store, "get_mark") and hasattr(backing_store, "is_discovered"):
                mark_rec = backing_store.get_mark(user_id, safe_game, safe_task)
                is_caught = bool(mark_rec and mark_rec.get("passed"))
                is_discovered = backing_store.is_discovered(user_id, safe_game, safe_task)
            else:
                marks_by_task = {
                    m["task_id"]: m
                    for m in backing_store.list_marks(user_id)
                    if m.get("game") == safe_game
                }
                is_caught = bool(marks_by_task.get(safe_task, {}).get("passed"))
                is_discovered = safe_task in backing_store.list_discovered(user_id, safe_game)
            if not (is_caught or is_discovered):
                if not encounter_token:
                    raise HTTPException(
                        status_code=403, detail="Valid overworld encounter ticket required"
                    )
                try:
                    _verify_encounter_token(
                        encounter_token, user_id=user_id, game=safe_game, task_id=safe_task
                    )
                except Exception as exc:
                    raise HTTPException(
                        status_code=403, detail=f"Valid overworld encounter ticket required: {exc}"
                    ) from exc
                backing_store.mark_discovered(user_id, safe_game, safe_task)

        game_dir = _resolve_game_dir(safe_game)
        task_dir = game_dir / safe_task if game_dir is not None else None
        if task_dir is None or not task_dir.is_dir():
            raise HTTPException(status_code=404, detail="Mission task not found")

        sess = backing_store.get_session(session_id) if session_id else None
        if sess and sess.get("user_id") != user_id:
            sess = None
        acct = backing_store.get_account(user_id)

        project_id = (
            (sess or {}).get("target_project_id")
            or (acct or {}).get("project_id")
            or "<your-project-id>"
        )
        gcp_region = (
            (sess or {}).get("target_region")
            or (acct or {}).get("region")
            or "us-central1"
        )
        sess_json = (sess or {}).get("session_json") or {}
        seed = str(sess_json.get("seed") or f"{user_id}:{safe_game}:{safe_task}")

        challenge_path = task_dir / "challenge.md"
        instruction_path = task_dir / "instruction.md"
        raw_challenge = (
            challenge_path.read_text(encoding="utf-8") if challenge_path.exists() else ""
        )
        challenge_md = _render_mission_brief_markdown(
            task_dir,
            raw_challenge,
            seed=seed,
            project_id=project_id,
            gcp_region=gcp_region,
            extra_vars=sess_json if isinstance(sess_json, dict) else None,
        )
        hint_used = backing_store.is_hint_used(user_id, safe_game, safe_task)
        raw_instruction = (
            instruction_path.read_text(encoding="utf-8")
            if (hint_used and instruction_path.exists())
            else None
        )
        instruction_md = (
            _render_mission_brief_markdown(
                task_dir,
                raw_instruction,
                seed=seed,
                project_id=project_id,
                gcp_region=gcp_region,
                extra_vars=sess_json if isinstance(sess_json, dict) else None,
            )
            if raw_instruction is not None
            else None
        )
        return {
            "game": safe_game,
            "task_id": safe_task,
            "hint_used": hint_used,
            "locked": not hint_used,
            "challenge_md": challenge_md,
            "instruction_md": instruction_md,
        }

    @app.post("/api/mission/callback")
    def register_mission_callback(
        req: MissionCallbackRequest, _caller: str = Depends(_resolve_workflow_caller)
    ) -> dict[str, Any]:
        existing_sess = backing_store.get_session(req.session_id)
        try:
            valid_url = _validate_callback_url(
                req.callback_url,
                expected_execution=(existing_sess or {}).get("workflow_execution"),
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        patch: dict[str, Any] = {"callback_url": valid_url}
        if req.status is not None:
            patch["status"] = req.status
            if req.status == "ready":
                if existing_sess and not existing_sess.get("ready_at"):
                    patch["ready_at"] = datetime.now(timezone.utc).isoformat()
        if req.failure_detail is not None:
            raw_fail = str(req.failure_detail)
            patch["failure_detail"] = raw_fail[-4000:]
            patch["last_test_log"] = raw_fail[-6000:]
        if req.report_object is not None:
            try:
                safe_report = _validate_report_object(req.report_object)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            if safe_report is not None:
                patch["report_object"] = safe_report
        safe_cb_log: str | None = None
        if req.log_object is not None:
            try:
                safe_cb_log = _validate_report_object(req.log_object)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            if safe_cb_log is not None:
                patch["log_object"] = safe_cb_log
        timeline_ev = (
            {
                "step": "awaiting_player",
                "status": "waiting",
                "trial": int((existing_sess or {}).get("trials_used") or 0) + 1,
                "at": datetime.now(timezone.utc).isoformat(),
            }
            if req.status == "ready"
            else None
        )
        updated = backing_store.update_session(
            req.session_id, patch, timeline_event=timeline_ev
        )
        if updated is None:
            raise HTTPException(status_code=404, detail="Session not found")
        # Record every failed check retry attempt so instructors see full pass/fail history
        if (
            req.status == "ready"
            and req.failure_detail is not None
            and hasattr(backing_store, "save_trial_log")
        ):
            now_iso = datetime.now(timezone.utc).isoformat()
            elapsed_sec: float | None = None
            ref_ts = updated.get("ready_at") or updated.get("started_at")
            if ref_ts:
                try:
                    elapsed_sec = round(
                        max(
                            0.0,
                            (
                                datetime.fromisoformat(now_iso)
                                - datetime.fromisoformat(str(ref_ts))
                            ).total_seconds(),
                        ),
                        2,
                    )
                except Exception:
                    elapsed_sec = None
            full_marks = 20
            task_difficulty = "beginner"
            for item in _load_dex_catalog(str(updated.get("game") or "sample")):
                if item["task_id"] == updated.get("task_id"):
                    full_marks = int(item["full_marks"])
                    task_difficulty = str(item.get("difficulty") or "beginner").lower()
                    break
            raw_fail_log = str(req.failure_detail)
            trial_num = max(1, int(updated.get("trials_used") or 1))
            log_object = (
                safe_cb_log
                or _upload_trial_log_to_gcs(req.session_id, trial_num, "check", raw_fail_log)
            )
            since_prev_sec: float | None = None
            prev_t_ts = updated.get("last_trial_recorded_at")
            if prev_t_ts:
                try:
                    since_prev_sec = round(
                        max(
                            0.0,
                            (
                                datetime.fromisoformat(now_iso)
                                - datetime.fromisoformat(str(prev_t_ts))
                            ).total_seconds(),
                        ),
                        2,
                    )
                except Exception:
                    since_prev_sec = None
            backing_store.update_session(req.session_id, {"last_trial_recorded_at": now_iso})
            backing_store.save_trial_log(
                {
                    "user_id": str(updated.get("user_id") or ""),
                    "game": str(updated.get("game") or ""),
                    "task_id": str(updated.get("task_id") or ""),
                    "difficulty": task_difficulty,
                    "session_id": req.session_id,
                    "target_project_id": str(updated.get("target_project_id") or ""),
                    "trial_number": trial_num,
                    "outcome": "failed",
                    "passed": False,
                    "phase": "check",
                    "mark_awarded": 0,
                    "full_marks": full_marks,
                    "hint_used": backing_store.is_hint_used(
                        str(updated.get("user_id") or ""),
                        str(updated.get("game") or ""),
                        str(updated.get("task_id") or ""),
                    ),
                    "solve_duration_sec": elapsed_sec,
                    "since_prev_trial_sec": since_prev_sec,
                    "telemetry": dict(updated.get("last_submit_telemetry") or {}),
                    "client_ip_hash": str(
                        updated.get("last_client_ip_hash") or updated.get("client_ip_hash") or ""
                    ),
                    "user_agent": str(
                        updated.get("last_user_agent") or updated.get("user_agent") or ""
                    ),
                    "anomaly_flags": [],
                    "error_signature": compute_error_signature(raw_fail_log),
                    "error_summary": _compact_error_preview(raw_fail_log),
                    "log_object": log_object,
                    "report_object": patch.get("report_object"),
                    "encounter_source": str(updated.get("encounter_source") or "overworld_sprite"),
                    "recorded_at": now_iso,
                }
            )
        return {"session_id": req.session_id, "callback_registered": True}

    @app.post("/api/mission/submit")
    def submit_mission(
        req: MissionSubmitRequest,
        request: Request,
        user_id: str = Depends(_resolve_user_id),
    ) -> dict[str, Any]:
        sess = backing_store.get_session(req.session_id)
        if not sess or sess.get("user_id") != user_id:
            raise HTTPException(status_code=404, detail="Session not found")

        submit_ip_hash, submit_ua = _extract_client_fingerprint(request)
        clean_telemetry = _sanitize_client_telemetry(req.telemetry)

        callback_url = sess.get("callback_url")
        if req.passed is not None:
            if _get_auth_mode_http() != "local":
                raise HTTPException(
                    status_code=403, detail="Direct score submission is disabled in production"
                )
            passed = bool(req.passed)
            updated_sess = {
                **sess,
                "trials_used": int(sess.get("trials_used") or 0) + 1,
                "last_submit_telemetry": clean_telemetry,
                "last_client_ip_hash": submit_ip_hash,
                "last_user_agent": submit_ua,
            }
            mark_rec = _record_mission_result(
                backing_store, updated_sess, passed=passed, report_object=req.report_object
            )
            return {"caught": passed, "mark": mark_rec}

        if _should_enforce_rate_limits():
            now_ts = time.time()
            submit_cd = _env_int("MISSION_SUBMIT_COOLDOWN_SEC", 15)
            rl = _get_rate_state(backing_store, user_id)
            last_sub = float(rl.get("last_submit_at") or 0.0)
            wait_s = int(max(0.0, (last_sub + float(submit_cd)) - now_ts))
            if wait_s > 0:
                raise HTTPException(
                    status_code=429,
                    detail=f"Please wait {wait_s}s before throwing another CloudBall.",
                    headers={"Retry-After": str(wait_s)},
                )
            rl["last_submit_at"] = now_ts
            _save_rate_state(backing_store, user_id, rl)

        if hasattr(backing_store, "claim_session_for_submit"):
            try:
                sess, callback_url = backing_store.claim_session_for_submit(
                    req.session_id, user_id
                )
            except KeyError as exc:
                raise HTTPException(status_code=404, detail="Session not found") from exc
            except ValueError as exc:
                raise HTTPException(
                    status_code=409,
                    detail="Lab setup is still in progress (or ended). Wait until status is 'ready' before checking.",
                ) from exc
        elif sess.get("status") != "ready" or not callback_url:
            raise HTTPException(
                status_code=409,
                detail="Lab setup is still in progress (or ended). Wait until status is 'ready' before checking.",
            )

        payload = {"session_id": req.session_id, "user_id": user_id, "submitted": True}
        try:
            if workflow_resumer is not None:
                workflow_resumer(callback_url, payload)
            else:
                _send_workflow_callback(callback_url, payload)
        except WorkflowCallbackNotFoundError as exc:
            msg = "This grading session expired or already ended. Please start a fresh lab."
            backing_store.update_session(
                req.session_id,
                {
                    "status": "failed",
                    "failed_phase": "callback_expired",
                    "failure_detail": msg,
                },
                timeline_event={
                    "step": "completed",
                    "status": "failed",
                    "failed_phase": "callback_expired",
                    "at": datetime.now(timezone.utc).isoformat(),
                },
            )
            if hasattr(backing_store, "release_active_session_lock"):
                backing_store.release_active_session_lock(user_id, req.session_id)
            raise HTTPException(status_code=410, detail=msg) from exc
        except Exception as exc:
            backing_store.update_session(req.session_id, {"status": "ready"})
            raise HTTPException(
                status_code=502, detail=f"Failed to resume workflow callback: {exc}"
            ) from exc
        new_trials = int(sess.get("trials_used") or 0) + 1
        timeline_list = list(sess.get("timeline") or [])
        timeline_list.append(
            {
                "step": "check",
                "status": "running",
                "trial": new_trials,
                "at": datetime.now(timezone.utc).isoformat(),
            }
        )
        updated_sess = backing_store.save_session(
            req.session_id,
            {
                **sess,
                "status": "checking",
                "failure_detail": None,
                "last_test_log": None,
                "trials_used": new_trials,
                "last_submit_telemetry": clean_telemetry,
                "last_client_ip_hash": submit_ip_hash,
                "last_user_agent": submit_ua,
                "timeline": timeline_list,
            },
        )
        return {
            "session_id": req.session_id,
            "status": "checking",
            "callback_sent": True,
            "caught": False,
            "mark": None,
            "session": _format_session_response(
                updated_sess, signed_url_generator=signed_url_generator
            ),
        }

    @app.post("/api/mission/complete")
    def complete_mission(
        req: MissionCompleteRequest, _caller: str = Depends(_resolve_workflow_caller)
    ) -> dict[str, Any]:
        sess = backing_store.get_session(req.session_id)
        if not sess:
            raise HTTPException(status_code=404, detail="Session not found")
        try:
            safe_report = _validate_report_object(req.report_object)
            safe_log = _validate_report_object(req.log_object)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        mark_rec = _record_mission_result(
            backing_store,
            sess,
            passed=req.passed,
            report_object=safe_report,
            log_object=safe_log,
            failed_phase=req.failed_phase,
            failure_detail=req.failure_detail,
            cleanup_passed=req.cleanup_passed,
        )
        return {"caught": req.passed, "mark": mark_rec}

    @app.post("/api/mission/skip")
    def skip_mission(
        req: MissionSkipRequest, user_id: str = Depends(_resolve_user_id)
    ) -> dict[str, Any]:
        sess = backing_store.get_session(req.session_id)
        if not sess or sess.get("user_id") != user_id:
            raise HTTPException(status_code=404, detail="Session not found")
        cur_status = str(sess.get("status") or "")
        if cur_status == "caught":
            return {"session_id": req.session_id, "status": "caught"}
        if cur_status in {"setting_up", "checking", "cleaning_up"}:
            raise HTTPException(
                status_code=409,
                detail=f"Cannot skip while lab is {cur_status.replace('_', ' ')}. Wait for this step to finish.",
            )

        skip_cd = _env_int("MISSION_SKIP_COOLDOWN_SEC", 60)
        callback_url = sess.get("callback_url")
        if cur_status == "ready" and callback_url:
            payload = {
                "session_id": req.session_id,
                "user_id": user_id,
                "action": "skip",
                "submitted": False,
            }
            try:
                if workflow_resumer is not None:
                    workflow_resumer(callback_url, payload)
                else:
                    _send_workflow_callback(callback_url, payload)
            except WorkflowCallbackNotFoundError:
                backing_store.update_session(
                    req.session_id,
                    {"status": "skipped", "failed_phase": "callback_expired"},
                )
                if hasattr(backing_store, "release_active_session_lock"):
                    backing_store.release_active_session_lock(user_id, req.session_id)
                _set_user_cooldown(backing_store, user_id, "skip", skip_cd)
                return {
                    "session_id": req.session_id,
                    "status": "skipped",
                    "callback_expired": True,
                    "cooldown_seconds": skip_cd,
                }
            except Exception as exc:
                raise HTTPException(
                    status_code=502, detail=f"Failed to send skip/cleanup signal: {exc}"
                ) from exc
            backing_store.update_session(req.session_id, {"status": "cleaning_up"})
            if hasattr(backing_store, "append_session_timeline"):
                backing_store.append_session_timeline(
                    req.session_id,
                    {
                        "step": "cleanup",
                        "status": "running",
                        "at": datetime.now(timezone.utc).isoformat(),
                    },
                )
            _set_user_cooldown(backing_store, user_id, "skip", skip_cd)
            return {
                "session_id": req.session_id,
                "status": "cleaning_up",
                "cooldown_seconds": skip_cd,
            }

        backing_store.update_session(req.session_id, {"status": "skipped"})
        if hasattr(backing_store, "release_active_session_lock"):
            backing_store.release_active_session_lock(user_id, req.session_id)
        _set_user_cooldown(backing_store, user_id, "skip", skip_cd)
        return {
            "session_id": req.session_id,
            "status": "skipped",
            "cooldown_seconds": skip_cd,
        }

    @app.get("/api/marks")
    def get_marks(user_id: str = Depends(_resolve_user_id)) -> dict[str, Any]:
        items = backing_store.list_marks(user_id)
        bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
        enriched: list[dict[str, Any]] = []
        for item in items:
            entry = dict(item)
            report_obj = entry.get("report_object")
            report_url: str | None = None
            if report_obj and (signed_url_generator is not None or bucket_name):
                try:
                    safe_report = _validate_report_object(report_obj)
                    if safe_report is None:
                        report_url = None
                    elif signed_url_generator is not None:
                        report_url = signed_url_generator(bucket_name, safe_report)
                    else:
                        report_url = _generate_report_signed_url(safe_report, bucket_name)
                except Exception as exc:
                    logger.warning("Failed to generate V4 signed URL for %s: %s", report_obj, exc)
                    report_url = None
            entry["report_url"] = report_url
            enriched.append(entry)
        total = sum(int(i.get("mark", 0)) for i in enriched)
        return {"user_id": user_id, "total_marks": total, "items": enriched}

    @app.post("/api/reset")
    def reset_marks(
        req: ResetMarksRequest, user_id: str = Depends(_resolve_user_id)
    ) -> dict[str, Any]:
        if not _effective_student_reset_allowed():
            raise HTTPException(
                status_code=403,
                detail="Student progress reset is disabled by the instructor.",
            )
        if req.task_id is None and req.confirm != "RESET":
            raise HTTPException(status_code=400, detail="Full reset requires confirm='RESET'")
        deleted = backing_store.reset_marks(user_id, game=req.game, task_id=req.task_id)
        return {"deleted": deleted}

    # -----------------------------------------------------------------------
    # Instructor / Admin Console API (Fail-Closed RBAC via _resolve_admin_user)
    # -----------------------------------------------------------------------

    def _audit_admin(admin: dict[str, Any], action: str, target: str, detail: dict[str, Any]) -> None:
        if hasattr(backing_store, "append_admin_audit"):
            backing_store.append_admin_audit(
                {
                    "actor_uid": str(admin.get("uid") or ""),
                    "actor_email": str(admin.get("email") or admin.get("uid") or ""),
                    "action": action,
                    "target": target,
                    "detail": detail,
                }
            )

    @app.get("/api/admin/overview")
    def admin_overview(
        refresh: bool = False, admin: dict[str, Any] = Depends(_resolve_admin_user)
    ) -> dict[str, Any]:
        snap = _get_admin_raw_snapshot(force=refresh)
        all_games = _list_available_games()
        enabled_games = [g["game"] for g in all_games if _is_game_enabled(g["game"])]
        caught_marks = sum(1 for m in snap["marks"] if m.get("passed"))
        check_trials = [
            t for t in snap.get("trial_logs") or [] if str(t.get("outcome") or "") in {"passed", "failed"}
        ]
        passed_trials = sum(1 for t in check_trials if t.get("passed"))
        failed_trials = sum(1 for t in check_trials if not t.get("passed"))
        all_uids = (
            set(snap["users_by_uid"].keys())
            | {str(a.get("user_id") or "") for a in snap["accounts"] if a.get("user_id")}
            | {str(m.get("user_id") or "") for m in snap["marks"] if m.get("user_id")}
            | {str(t.get("user_id") or "") for t in (snap.get("trial_logs") or []) if t.get("user_id")}
        )
        return {
            "admin": {"uid": admin["uid"], "email": admin.get("email") or ""},
            "counts": {
                "total_trainers": len(all_uids),
                "connected_projects": sum(1 for a in snap["accounts"] if a.get("project_id")),
                "active_locks": len(snap["active_locks"]),
                "total_caught_marks": caught_marks,
                "total_trials": passed_trials + failed_trials,
                "passed_trials": passed_trials,
                "failed_trials": failed_trials,
                "total_games": len(all_games),
                "enabled_games": len(enabled_games),
            },
            "flags": {
                "exam_mode": _effective_exam_mode(),
                "allow_student_reset": _effective_student_reset_allowed(),
                "submissions_paused": _effective_submissions_paused(),
            },
        }

    @app.get("/api/admin/grades")
    def admin_grades(
        game: str = "",
        email: str = "",
        overall: bool = False,
        detailed: bool = False,
        anomalies_only: bool = False,
        include_empty: bool = True,
        time_bonus_weight: float = 0.25,
        refresh: bool = False,
        format: str = "json",
        _admin: dict[str, Any] = Depends(_resolve_admin_user),
    ) -> Any:
        snap = _get_admin_raw_snapshot(force=refresh)
        rows = build_grade_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            marks=snap["marks"],
            hints_used=snap["hints_used"],
            project_history=snap["project_history"],
            trial_logs=snap.get("trial_logs") or [],
            catalog=snap["catalog"],
            game_filter=game.strip(),
            email_filter=email.strip(),
            overall=overall,
            detailed=detailed,
            include_empty=include_empty,
            time_bonus_weight=time_bonus_weight,
        )
        if anomalies_only:
            rows = [
                r
                for r in rows
                if (int(r.get("anomaly_count") or 0) > 0) or bool(r.get("anomaly_flags"))
            ]
        fmt_low = format.strip().lower()
        if fmt_low == "csv":
            csv_body = format_rows_csv(rows, detailed=detailed)
            fname = (
                f"gcp_rpg_grades_{'detailed' if detailed else ('overall' if overall else (game.strip() or 'all'))}.csv"
            )
            return Response(
                content=csv_body,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": f'attachment; filename="{fname}"'},
            )
        if fmt_low == "xlsx":
            summary_rows = (
                rows
                if not detailed
                else build_grade_rows(
                    users_by_uid=snap["users_by_uid"],
                    accounts=snap["accounts"],
                    marks=snap["marks"],
                    hints_used=snap["hints_used"],
                    project_history=snap["project_history"],
                    trial_logs=snap.get("trial_logs") or [],
                    catalog=snap["catalog"],
                    game_filter=game.strip(),
                    email_filter=email.strip(),
                    overall=overall,
                    detailed=False,
                    include_empty=include_empty,
                    time_bonus_weight=time_bonus_weight,
                )
            )
            detailed_rows = (
                rows
                if detailed
                else build_grade_rows(
                    users_by_uid=snap["users_by_uid"],
                    accounts=snap["accounts"],
                    marks=snap["marks"],
                    hints_used=snap["hints_used"],
                    project_history=snap["project_history"],
                    trial_logs=snap.get("trial_logs") or [],
                    catalog=snap["catalog"],
                    game_filter=game.strip(),
                    email_filter=email.strip(),
                    overall=False,
                    detailed=True,
                    include_empty=include_empty,
                    time_bonus_weight=time_bonus_weight,
                )
            )
            if anomalies_only:
                summary_rows = [
                    r
                    for r in summary_rows
                    if (int(r.get("anomaly_count") or 0) > 0) or bool(r.get("anomaly_flags"))
                ]
                detailed_rows = [
                    r for r in detailed_rows if bool(r.get("anomaly_flags"))
                ]
            trial_rows = build_trial_rows(
                users_by_uid=snap["users_by_uid"],
                accounts=snap["accounts"],
                trial_logs=snap.get("trial_logs") or [],
                catalog=snap["catalog"],
                game_filter=game.strip(),
                search_filter=email.strip(),
                flagged_only=anomalies_only,
            )
            xlsx_bytes = format_gradebook_xlsx(
                summary_rows=summary_rows,
                detailed_rows=detailed_rows,
                trial_rows=trial_rows,
            )
            fname = f"gcp_rpg_gradebook_{'overall' if overall else (game.strip() or 'all')}.xlsx"
            return Response(
                content=xlsx_bytes,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": f'attachment; filename="{fname}"'},
            )
        return {
            "count": len(rows),
            "detailed": detailed,
            "overall": overall,
            "games": [g["game"] for g in _list_available_games()],
            "rows": rows,
        }

    @app.get("/api/admin/config")
    def admin_get_config(_admin: dict[str, Any] = Depends(_resolve_admin_user)) -> dict[str, Any]:
        settings = _get_runtime_settings(force=True)
        g_overrides = settings.get("games") if isinstance(settings.get("games"), dict) else {}
        games_out: list[dict[str, Any]] = []
        for g in _list_available_games():
            gid = g["game"]
            ov = g_overrides.get(gid) if isinstance(g_overrides.get(gid), dict) else {}
            games_out.append(
                {
                    "game": gid,
                    "default_title": g["title"],
                    "title": (
                        ov["title"].strip()
                        if isinstance(ov.get("title"), str) and ov["title"].strip()
                        else g["title"]
                    ),
                    "description": g.get("description") or "",
                    "task_count": int(g.get("task_count") or 0),
                    "order": int(g.get("order") or 999),
                    "enabled": bool(ov.get("enabled", True)),
                }
            )
        cfg_default = str(settings.get("default_game") or "").strip()
        env_default = os.getenv("DEFAULT_GAME", "game01").strip() or "game01"
        game_ids = [g["game"] for g in games_out]
        default_game = (
            cfg_default
            if cfg_default in game_ids
            else (env_default if env_default in game_ids else (game_ids[0] if game_ids else "game01"))
        )
        return {
            "games": games_out,
            "default_game": default_game,
            "exam_mode": _effective_exam_mode(),
            "allow_student_reset": _effective_student_reset_allowed(),
            "submissions_paused": _effective_submissions_paused(),
            "updated_at": settings.get("updated_at"),
        }

    @app.put("/api/admin/config")
    @app.post("/api/admin/config")
    def admin_update_config(
        req: AdminConfigUpdateRequest, admin: dict[str, Any] = Depends(_resolve_admin_user)
    ) -> dict[str, Any]:
        current = _get_runtime_settings(force=True)
        next_settings = dict(current)
        games_map: dict[str, dict[str, Any]] = (
            {k: dict(v) for k, v in current["games"].items() if isinstance(v, dict)}
            if isinstance(current.get("games"), dict)
            else {}
        )
        diff: dict[str, Any] = {}

        if req.games is not None:
            for raw_gid, patch in req.games.items():
                try:
                    gid = validate_safe_id(raw_gid, "game")
                except ValueError as exc:
                    raise HTTPException(status_code=400, detail=str(exc)) from exc
                entry = dict(games_map.get(gid) or {})
                if patch.enabled is not None:
                    entry["enabled"] = bool(patch.enabled)
                if patch.title is not None:
                    clean_title = patch.title.strip()[:80]
                    if clean_title:
                        entry["title"] = clean_title
                    else:
                        entry.pop("title", None)
                games_map[gid] = entry
            next_settings["games"] = games_map
            diff["games"] = {k: v.model_dump(exclude_none=True) for k, v in req.games.items()}

        if req.default_game is not None:
            try:
                safe_def = validate_safe_id(req.default_game, "default_game")
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            next_settings["default_game"] = safe_def
            diff["default_game"] = safe_def

        if req.exam_mode is not None:
            next_settings["exam_mode"] = bool(req.exam_mode)
            diff["exam_mode"] = bool(req.exam_mode)

        if req.allow_student_reset is not None:
            next_settings["allow_student_reset"] = bool(req.allow_student_reset)
            diff["allow_student_reset"] = bool(req.allow_student_reset)

        if req.submissions_paused is not None:
            next_settings["submissions_paused"] = bool(req.submissions_paused)
            diff["submissions_paused"] = bool(req.submissions_paused)

        if hasattr(backing_store, "save_platform_settings"):
            backing_store.save_platform_settings(next_settings)
        _invalidate_settings_cache()
        _audit_admin(admin, "update_config", "platform_config/settings", diff)
        return admin_get_config(_admin=admin)

    @app.get("/api/admin/students")
    def admin_list_students(
        refresh: bool = False, _admin: dict[str, Any] = Depends(_resolve_admin_user)
    ) -> dict[str, Any]:
        snap = _get_admin_raw_snapshot(force=refresh)
        acct_by_uid = {
            str(a.get("user_id") or ""): a for a in snap["accounts"] if a.get("user_id")
        }
        lock_by_uid = {
            str(lk.get("user_id") or ""): lk for lk in snap["active_locks"] if lk.get("user_id")
        }
        hist_by_uid: dict[str, list[str]] = {}
        for h in snap["project_history"]:
            uid = str(h.get("owner_user_id") or "").strip()
            pid = str(h.get("project_id") or "").strip()
            if uid and pid:
                hist_by_uid.setdefault(uid, [])
                if pid not in hist_by_uid[uid]:
                    hist_by_uid[uid].append(pid)

        overall_rows = build_grade_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            marks=snap["marks"],
            hints_used=snap["hints_used"],
            project_history=snap["project_history"],
            trial_logs=snap.get("trial_logs") or [],
            catalog=snap["catalog"],
            overall=True,
            include_empty=True,
        )
        students: list[dict[str, Any]] = []
        for row in overall_rows:
            uid = str(row["user_id"])
            acct = acct_by_uid.get(uid) or {}
            lock = lock_by_uid.get(uid)
            students.append(
                {
                    "user_id": uid,
                    "trainer_email": row["trainer_email"],
                    "gcp_project_id": row["gcp_project_id"],
                    "region": str(acct.get("region") or ""),
                    "historical_projects": hist_by_uid.get(uid) or [],
                    "unlocked_for_change": bool(acct.get("unlocked_for_change") is True),
                    "active_lock": (
                        {
                            "session_id": str(lock.get("session_id") or ""),
                            "task_id": str(lock.get("task_id") or ""),
                            "updated_at": str(lock.get("updated_at") or ""),
                        }
                        if lock
                        else None
                    ),
                    "player_level": row["player_level"],
                    "trainer_rank": row["trainer_rank"],
                    "caught_count": row["caught_count"],
                    "xp_earned": row["xp_earned"],
                    "hints_used": row["hints_used"],
                    "anomaly_count": row["anomaly_count"],
                    "last_completed_at": row["last_completed_at"],
                }
            )
        return {"count": len(students), "students": students}

    @app.get("/api/admin/students/{target_uid}/sessions")
    def admin_student_sessions(
        target_uid: str,
        limit: int = 10,
        _admin: dict[str, Any] = Depends(_resolve_admin_user),
    ) -> dict[str, Any]:
        safe_limit = max(1, min(30, int(limit)))
        raw_sessions = (
            backing_store.list_user_sessions(target_uid, limit=safe_limit)
            if hasattr(backing_store, "list_user_sessions")
            else []
        )
        formatted = []
        for s in raw_sessions:
            safe_s = _format_session_response(s, signed_url_generator=signed_url_generator)
            safe_s.pop("session_json", None)
            formatted.append(safe_s)
        return {"user_id": target_uid, "count": len(formatted), "sessions": formatted}

    @app.post("/api/admin/students/{target_uid}/unlock-project")
    def admin_unlock_student_project(
        target_uid: str, admin: dict[str, Any] = Depends(_resolve_admin_user)
    ) -> dict[str, Any]:
        acct = backing_store.get_account(target_uid)
        if not acct:
            raise HTTPException(status_code=404, detail="Student has no linked GCP project yet")
        updated = backing_store.save_account(target_uid, {**acct, "unlocked_for_change": True})
        _grades_snapshot_cache["expires_at"] = 0.0
        _audit_admin(
            admin,
            "unlock_project_change",
            target_uid,
            {"previous_project_id": acct.get("project_id")},
        )
        return {
            "user_id": target_uid,
            "unlocked_for_change": True,
            "project_id": str(updated.get("project_id") or ""),
        }

    @app.post("/api/admin/students/{target_uid}/release-lock")
    def admin_release_student_lock(
        target_uid: str, admin: dict[str, Any] = Depends(_resolve_admin_user)
    ) -> dict[str, Any]:
        lock = (
            backing_store.get_active_session_lock(target_uid)
            if hasattr(backing_store, "get_active_session_lock")
            else None
        )
        released_sid = str((lock or {}).get("session_id") or "")
        released = (
            backing_store.release_active_session_lock(target_uid)
            if hasattr(backing_store, "release_active_session_lock")
            else False
        )
        if released_sid:
            sess = backing_store.get_session(released_sid)
            if sess and sess.get("status") in {"setting_up", "ready", "checking", "cleaning_up"}:
                backing_store.update_session(
                    released_sid,
                    {
                        "status": "failed",
                        "failed_phase": "admin_released",
                        "failure_detail": "Session lock forcefully released by instructor.",
                    },
                    timeline_event={
                        "step": "completed",
                        "status": "failed",
                        "failed_phase": "admin_released",
                        "at": datetime.now(timezone.utc).isoformat(),
                    },
                )
        _grades_snapshot_cache["expires_at"] = 0.0
        _audit_admin(
            admin,
            "release_active_lock",
            target_uid,
            {"released": released, "session_id": released_sid},
        )
        return {"user_id": target_uid, "released": released, "session_id": released_sid}

    @app.post("/api/admin/students/{target_uid}/reset-marks")
    def admin_reset_student_marks(
        target_uid: str,
        req: AdminResetStudentMarksRequest,
        admin: dict[str, Any] = Depends(_resolve_admin_user),
    ) -> dict[str, Any]:
        if req.confirm != "RESET":
            raise HTTPException(
                status_code=400, detail="Admin mark reset requires confirm='RESET'"
            )
        safe_game: str | None = None
        if req.game:
            try:
                safe_game = validate_safe_id(req.game, "game")
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
        deleted = backing_store.reset_marks(target_uid, game=safe_game)
        _grades_snapshot_cache["expires_at"] = 0.0
        _audit_admin(
            admin,
            "reset_student_marks",
            target_uid,
            {"game": safe_game or "ALL", "deleted_marks": deleted},
        )
        return {"user_id": target_uid, "game": safe_game or "ALL", "deleted": deleted}

    @app.get("/api/admin/trials")
    def admin_list_trials(
        game: str = "",
        outcome: str = "",
        search: str = "",
        user_id: str = "",
        flagged_only: bool = False,
        limit: int = 500,
        refresh: bool = False,
        format: str = "json",
        _admin: dict[str, Any] = Depends(_resolve_admin_user),
    ) -> Any:
        snap = _get_admin_raw_snapshot(force=refresh)
        rows = build_trial_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            trial_logs=snap.get("trial_logs") or [],
            catalog=snap["catalog"],
            game_filter=game,
            outcome_filter=outcome,
            search_filter=search,
            user_id_filter=user_id,
            flagged_only=flagged_only,
        )
        safe_limit = max(1, min(2000, int(limit)))
        fmt_low = format.strip().lower()
        if fmt_low == "csv":
            csv_body = format_trials_csv(rows)
            fname = f"gcp_rpg_trials_{game.strip() or 'all'}_{outcome.strip() or 'all'}.csv"
            return Response(
                content=csv_body,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": f'attachment; filename="{fname}"'},
            )
        if fmt_low == "xlsx":
            xlsx_bytes = format_trials_xlsx(rows)
            fname = f"gcp_rpg_trials_{game.strip() or 'all'}_{outcome.strip() or 'all'}.xlsx"
            return Response(
                content=xlsx_bytes,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": f'attachment; filename="{fname}"'},
            )
        sliced = rows[:safe_limit]
        bucket_name = os.getenv("GRADER_REPORTS_BUCKET", "").strip()
        for row in sliced:
            for obj_field, url_field in (("report_object", "report_url"), ("log_object", "log_url")):
                obj_path = row.get(obj_field)
                signed_u: str | None = None
                if obj_path and (signed_url_generator is not None or bucket_name):
                    try:
                        safe_obj = _validate_report_object(obj_path)
                        if safe_obj is None:
                            signed_u = None
                        elif signed_url_generator is not None:
                            signed_u = signed_url_generator(bucket_name, safe_obj)
                        else:
                            signed_u = _generate_report_signed_url(safe_obj, bucket_name)
                    except Exception as exc:
                        logger.warning("Failed to sign GCS object %s: %s", obj_path, exc)
                        signed_u = None
                row[url_field] = signed_u
        passed_cnt = sum(1 for r in rows if r.get("outcome") == "passed")
        failed_cnt = sum(1 for r in rows if r.get("outcome") == "failed")
        flagged_cnt = sum(1 for r in rows if bool(r.get("forensic_flags")))
        return {
            "count": len(sliced),
            "total": len(rows),
            "passed_count": passed_cnt,
            "failed_count": failed_cnt,
            "flagged_count": flagged_cnt,
            "games": [g["game"] for g in _list_available_games()],
            "rows": sliced,
        }

    @app.get("/api/admin/audit")
    def admin_list_audit(
        limit: int = 50, _admin: dict[str, Any] = Depends(_resolve_admin_user)
    ) -> dict[str, Any]:
        safe_limit = max(1, min(100, int(limit)))
        items = (
            backing_store.list_admin_audit(limit=safe_limit)
            if hasattr(backing_store, "list_admin_audit")
            else []
        )
        return {"count": len(items), "items": items}

    @app.api_route("/api/{_rest:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
    def api_not_found(_rest: str) -> None:
        raise HTTPException(status_code=404, detail="Not Found")

    web_game_dir = Path(
        os.getenv("WEB_GAME_DIR", "").strip()
        or (Path(__file__).resolve().parent.parent.parent / "web-game")
    )
    if web_game_dir.is_dir():
        from fastapi.staticfiles import StaticFiles

        app.mount("/", StaticFiles(directory=str(web_game_dir), html=True), name="web-game")

    return app


app = create_app()
