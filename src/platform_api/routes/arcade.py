"""FastAPI router for Real DB Marks on the 16 Graded GCP Concept Mini-Games."""
from __future__ import annotations

import base64
from datetime import datetime, timezone
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any, Callable, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

GRADED_GCP_ARCADE_GAMES: tuple[str, ...] = (
    "vpc_firewall",
    "gke_stacker",
    "iam_inspector",
    "bq_optimizer",
    "lb_router",
    "kms_vault",
    "pubsub_wiring",
    "tf_plan_audit",
    "cloudrun_scaler",
    "gcs_lifecycle",
    "cloudsql_ha",
    "workflows_orchestrator",
    "vertex_rag_tuner",
    "observability_sre",
    "cloud_pairs",
    "cdn_cache",
)

GRADED_GCP_ARCADE_GAME_SET: frozenset[str] = frozenset(GRADED_GCP_ARCADE_GAMES)
TOTAL_GRADED_ARCADE_GAMES: int = len(GRADED_GCP_ARCADE_GAMES)

GRADED_GCP_ARCADE_TITLES: dict[str, str] = {
    "vpc_firewall": "VPC Firewall Rush",
    "gke_stacker": "GKE Pod Stacker",
    "iam_inspector": "IAM Least-Privilege Inspector",
    "bq_optimizer": "BigQuery SQL Optimizer",
    "lb_router": "Cloud Load Balancer Router",
    "kms_vault": "Secret & KMS Vault Guardian",
    "pubsub_wiring": "Pub/Sub DLQ Pipeline",
    "tf_plan_audit": "Terraform Plan Spot-the-Bug",
    "cloudrun_scaler": "Cloud Run Autoscaler & Cold-Start Tuner",
    "gcs_lifecycle": "Cloud Storage Tier & FinOps Sorter",
    "cloudsql_ha": "Cloud SQL HA & Read Replica Commander",
    "workflows_orchestrator": "Cloud Workflows & Eventarc Orchestrator",
    "vertex_rag_tuner": "Vertex AI & Gemini Architecture Tuner",
    "observability_sre": "Cloud Trace, Logging & SLO Commander",
    "cloud_pairs": "Cloud Pairs",
    "cdn_cache": "Cloud CDN Cache Dash",
}

_RANK_ORDER: dict[str, int] = {"C": 1, "B": 2, "A": 3, "S": 4}
_PASSING_RANKS: frozenset[str] = frozenset({"S", "A", "B"})

ARCADE_REALTIME_GAMES: frozenset[str] = frozenset(
    {"vpc_firewall", "gke_stacker", "lb_router", "cdn_cache"}
)
ARCADE_MIN_DURATION_PUZZLE_SEC = 10
ARCADE_MIN_DURATION_REALTIME_SEC = 15
ARCADE_RUN_TOKEN_TTL_SEC = 3600

_EPHEMERAL_ARCADE_SECRET = secrets.token_hex(32)


def get_arcade_min_duration_sec(game_id: str) -> int:
    """Return minimum realistic play duration (15s for real-time arcade, 10s for puzzles)."""
    return (
        ARCADE_MIN_DURATION_REALTIME_SEC
        if str(game_id or "").strip() in ARCADE_REALTIME_GAMES
        else ARCADE_MIN_DURATION_PUZZLE_SEC
    )


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def _get_arcade_token_secret() -> bytes:
    secret = (
        os.getenv("ARCADE_TOKEN_SECRET", "").strip()
        or os.getenv("ENCOUNTER_TOKEN_SECRET", "").strip()
    )
    in_cloud_run = bool(os.getenv("K_SERVICE", "").strip() or os.getenv("K_REVISION", "").strip())
    if in_cloud_run:
        if len(secret) < 16:
            raise HTTPException(
                status_code=500, detail="ARCADE_TOKEN_SECRET / ENCOUNTER_TOKEN_SECRET is not configured"
            )
        return secret.encode("utf-8")
    return (secret if len(secret) >= 16 else _EPHEMERAL_ARCADE_SECRET).encode("utf-8")


def sign_arcade_run_token(
    user_id: str,
    game_id: str,
    nonce: str,
    started_at: float,
    *,
    ttl_seconds: int = ARCADE_RUN_TOKEN_TTL_SEC,
) -> str:
    payload = {
        "u": user_id,
        "g": game_id,
        "n": nonce,
        "iat": round(float(started_at), 3),
        "exp": int(started_at) + int(ttl_seconds),
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig_b64 = _b64url_encode(
        hmac.new(_get_arcade_token_secret(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    )
    return f"{payload_b64}.{sig_b64}"


def verify_arcade_run_token(
    token: str, *, user_id: str, game_id: str, now_ts: float | None = None
) -> dict[str, Any]:
    parts = str(token or "").split(".")
    if len(parts) != 2:
        raise ValueError("Malformed arcade run_token")
    payload_b64, sig_b64 = parts
    expected_sig = _b64url_encode(
        hmac.new(_get_arcade_token_secret(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    )
    if not hmac.compare_digest(sig_b64, expected_sig):
        raise ValueError("Invalid arcade run_token signature")
    try:
        claims = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise ValueError("Corrupted arcade run_token payload") from exc
    if not isinstance(claims, dict):
        raise ValueError("Invalid arcade run_token claims")
    now = float(now_ts if now_ts is not None else time.time())
    exp = claims.get("exp")
    if not isinstance(exp, (int, float)) or float(exp) <= now:
        raise ValueError("Arcade run_token expired")
    if claims.get("u") != user_id or claims.get("g") != game_id:
        raise ValueError("Arcade run_token scope mismatch")
    if not str(claims.get("n") or "").strip():
        raise ValueError("Arcade run_token missing nonce")
    if not isinstance(claims.get("iat"), (int, float)):
        raise ValueError("Arcade run_token missing started_at")
    return claims


class ArcadeStartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    game_id: str = Field(min_length=1, max_length=64)


class ArcadeCompleteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    game_id: str = Field(min_length=1, max_length=64)
    score: int
    rank: Literal["S", "A", "B", "C"]
    run_token: str | None = Field(default=None, max_length=1024)


def build_arcade_router(
    *,
    backing_store: Any,
    resolve_user_identity: Callable[..., dict[str, Any]],
    invalidate_grades_cache: Callable[[], None] | None = None,
) -> APIRouter:
    router = APIRouter()

    @router.get("/api/arcade/progress")
    def get_arcade_progress(
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        user_id = str(identity.get("uid") or "")
        raw_completions = (
            backing_store.list_arcade_completions(user_id)
            if hasattr(backing_store, "list_arcade_completions")
            else {}
        )
        completions = {
            gid: rec
            for gid, rec in raw_completions.items()
            if gid in GRADED_GCP_ARCADE_GAME_SET and isinstance(rec, dict)
        }
        passed_count = sum(1 for rec in completions.values() if rec.get("passed"))
        return {
            "user_id": user_id,
            "passed_count": passed_count,
            "total_graded": TOTAL_GRADED_ARCADE_GAMES,
            "completions": completions,
        }

    @router.post("/api/arcade/start")
    def start_arcade_game(
        req: ArcadeStartRequest,
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        game_id = str(req.game_id or "").strip()
        if game_id not in GRADED_GCP_ARCADE_GAME_SET:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Game '{game_id}' is not a graded GCP concept mini-game "
                    "(Campus Easter Eggs award no marks)."
                ),
            )
        user_id = str(identity.get("uid") or "")
        nonce = secrets.token_hex(16)
        started_at = round(time.time(), 3)
        run_token = sign_arcade_run_token(user_id, game_id, nonce, started_at)
        min_duration_sec = get_arcade_min_duration_sec(game_id)
        if hasattr(backing_store, "save_arcade_run"):
            backing_store.save_arcade_run(
                user_id,
                {
                    "game_id": game_id,
                    "nonce": nonce,
                    "started_at": started_at,
                    "min_duration_sec": min_duration_sec,
                },
            )
        return {
            "game_id": game_id,
            "run_token": run_token,
            "nonce": nonce,
            "started_at": started_at,
            "min_duration_sec": min_duration_sec,
        }

    @router.post("/api/arcade/complete")
    def complete_arcade_game(
        req: ArcadeCompleteRequest,
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        game_id = str(req.game_id or "").strip()
        if game_id not in GRADED_GCP_ARCADE_GAME_SET:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Game '{game_id}' is not a graded GCP concept mini-game "
                    "(Campus Easter Eggs award no marks)."
                ),
            )

        user_id = str(identity.get("uid") or "")
        email = str(identity.get("email") or user_id)
        auth_mode = str(identity.get("auth_mode") or "firebase").strip().lower()

        if auth_mode != "local" and not (req.run_token and req.run_token.strip()):
            raise HTTPException(
                status_code=400,
                detail="Missing arcade run_token. Start the mini-game via /api/arcade/start first.",
            )

        if req.run_token is not None:
            raw_token = str(req.run_token or "").strip()
            if not raw_token:
                raise HTTPException(
                    status_code=400,
                    detail="Missing arcade run_token. Start the mini-game via /api/arcade/start first.",
                )
            now_ts = time.time()
            try:
                claims = verify_arcade_run_token(
                    raw_token, user_id=user_id, game_id=game_id, now_ts=now_ts
                )
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc

            nonce = str(claims["n"])
            if hasattr(backing_store, "is_arcade_nonce_used") and backing_store.is_arcade_nonce_used(nonce):
                raise HTTPException(
                    status_code=409,
                    detail="Arcade run token has already been used.",
                )

            if hasattr(backing_store, "get_arcade_run"):
                active_run = backing_store.get_arcade_run(user_id)
                if active_run is not None and str(active_run.get("nonce") or "") != nonce:
                    raise HTTPException(
                        status_code=409,
                        detail="Arcade run token is no longer active (superseded by a newer game session).",
                    )

            min_duration_sec = get_arcade_min_duration_sec(game_id)
            elapsed_sec = now_ts - float(claims["iat"])
            if elapsed_sec < min_duration_sec:
                raise HTTPException(
                    status_code=400,
                    detail=f"Arcade run completed too quickly ({elapsed_sec:.1f}s < {min_duration_sec}s minimum).",
                )

            if hasattr(backing_store, "consume_arcade_nonce"):
                consumed = backing_store.consume_arcade_nonce(user_id, nonce)
                if not consumed:
                    raise HTTPException(
                        status_code=409,
                        detail="Arcade run token has already been used.",
                    )
        score = max(0, min(50000, int(req.score)))
        rank = str(req.rank)
        passed_now = rank in _PASSING_RANKS

        existing = (
            backing_store.get_arcade_completion(user_id, game_id)
            if hasattr(backing_store, "get_arcade_completion")
            else None
        )
        already_passed = bool(existing and existing.get("passed"))
        passed = bool(already_passed or passed_now)
        first_pass = bool(passed_now and not already_passed)
        mark_awarded = 1 if first_pass else 0
        arcade_mark = 1 if passed else 0

        prev_best_score = int((existing or {}).get("best_score") or 0)
        best_score = max(prev_best_score, score)

        prev_best_rank = str((existing or {}).get("best_rank") or "")
        if not prev_best_rank or _RANK_ORDER.get(rank, 0) > _RANK_ORDER.get(prev_best_rank, 0):
            best_rank = rank
        else:
            best_rank = prev_best_rank

        plays = int((existing or {}).get("plays") or 0) + 1
        now_iso = datetime.now(timezone.utc).isoformat()
        completed_at = str((existing or {}).get("completed_at") or "") or (
            now_iso if passed_now else ""
        )

        rec_payload = {
            "game_id": game_id,
            "title": GRADED_GCP_ARCADE_TITLES.get(game_id, game_id),
            "email": email,
            "passed": passed,
            "arcade_mark": arcade_mark,
            "best_score": best_score,
            "last_score": score,
            "best_rank": best_rank,
            "last_rank": rank,
            "plays": plays,
            "completed_at": completed_at,
        }
        if hasattr(backing_store, "save_arcade_completion"):
            backing_store.save_arcade_completion(user_id, game_id, rec_payload)
            if invalidate_grades_cache is not None:
                invalidate_grades_cache()

        raw_completions = (
            backing_store.list_arcade_completions(user_id)
            if hasattr(backing_store, "list_arcade_completions")
            else {}
        )
        passed_count = sum(
            1
            for gid, rec in raw_completions.items()
            if gid in GRADED_GCP_ARCADE_GAME_SET and isinstance(rec, dict) and rec.get("passed")
        )

        return {
            "user_id": user_id,
            "game_id": game_id,
            "title": rec_payload["title"],
            "passed": passed,
            "passed_now": passed_now,
            "first_pass": first_pass,
            "arcade_mark": arcade_mark,
            "mark_awarded": mark_awarded,
            "score": score,
            "best_score": best_score,
            "rank": rank,
            "best_rank": best_rank,
            "plays": plays,
            "completed_at": completed_at,
            "passed_count": passed_count,
            "total_graded": TOTAL_GRADED_ARCADE_GAMES,
        }

    return router
