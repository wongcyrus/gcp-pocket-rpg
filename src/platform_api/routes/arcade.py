"""FastAPI router for Real DB Marks on the 16 Graded GCP Concept Mini-Games."""
from __future__ import annotations

from datetime import datetime, timezone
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


class ArcadeCompleteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    game_id: str = Field(min_length=1, max_length=64)
    score: int
    rank: Literal["S", "A", "B", "C"]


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
