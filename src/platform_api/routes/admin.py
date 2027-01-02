"""Instructor / Admin Console FastAPI router (fail-closed RBAC)."""
from datetime import datetime, timezone
import logging
from typing import Any, Callable

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from src.grader_worker.app import validate_safe_id
from src.platform_api.grades import (
    build_arcade_mark_rows,
    build_concept_mark_rows,
    build_gemini_spend_rows,
    build_grade_rows,
    build_oral_mark_rows,
    build_trial_rows,
    format_arcade_marks_csv,
    format_arcade_marks_xlsx,
    format_concept_marks_csv,
    format_concept_marks_xlsx,
    format_gemini_spend_csv,
    format_gemini_spend_xlsx,
    format_gradebook_xlsx,
    format_oral_marks_csv,
    format_oral_marks_xlsx,
    format_rows_csv,
    format_trials_csv,
    format_trials_xlsx,
)
from src.platform_api.oral_bank import get_active_oral_gemini_model
from src.platform_api.routes.multiplayer import campus_mode

logger = logging.getLogger(__name__)


class AdminGameSettingUpdate(BaseModel):
    enabled: bool | None = None
    title: str | None = None


class AdminConfigUpdateRequest(BaseModel):
    games: dict[str, AdminGameSettingUpdate] | None = None
    default_game: str | None = None
    exam_mode: bool | None = None
    allow_student_reset: bool | None = None
    submissions_paused: bool | None = None
    oral_bank_epoch: int | None = Field(default=None, ge=1, le=999)


class AdminResetStudentMarksRequest(BaseModel):
    game: str | None = None
    clear_account: bool = False
    confirm: str = Field(default="")


def build_admin_router(
    *,
    backing_store: Any,
    resolve_admin_user: Callable[..., dict[str, Any]],
    get_admin_raw_snapshot: Callable[..., dict[str, Any]],
    invalidate_grades_cache: Callable[[], None],
    get_runtime_settings: Callable[..., dict[str, Any]],
    invalidate_settings_cache: Callable[[], None],
    list_available_games: Callable[[], list[dict[str, Any]]],
    is_game_enabled: Callable[[str], bool],
    effective_exam_mode: Callable[..., bool],
    effective_student_reset_allowed: Callable[[], bool],
    effective_submissions_paused: Callable[[], bool],
    default_game_env: Callable[[], str],
    format_session_response: Callable[..., dict[str, Any]],
    validate_report_object: Callable[[str | None], str | None],
    generate_report_signed_url: Callable[[str, str], str | None],
    reports_bucket_getter: Callable[[], str],
    signed_url_generator: Any | None,
) -> APIRouter:
    """Construct the `/api/admin/*` router with explicit dependencies from create_app()."""
    router = APIRouter()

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

    @router.get("/api/admin/overview")
    def admin_overview(
        refresh: bool = False, admin: dict[str, Any] = Depends(resolve_admin_user)
    ) -> dict[str, Any]:
        snap = get_admin_raw_snapshot(force=refresh)
        all_games = list_available_games()
        enabled_games = [g["game"] for g in all_games if is_game_enabled(g["game"])]
        caught_marks = sum(1 for m in snap["marks"] if m.get("passed"))
        check_trials = [
            t for t in snap.get("trial_logs") or [] if str(t.get("outcome") or "") in {"passed", "failed"}
        ]
        passed_trials = sum(1 for t in check_trials if t.get("passed"))
        failed_trials = sum(1 for t in check_trials if not t.get("passed"))
        oral_completions = snap.get("quiz_completions") or []
        oral_passed_total = sum(1 for qc in oral_completions if qc.get("passed"))
        concept_completions = snap.get("concept_completions") or []
        total_concepts_spoken = sum(1 for cc in concept_completions if cc.get("passed"))
        arcade_completions = snap.get("arcade_completions") or []
        total_arcade_passed = sum(1 for ac in arcade_completions if ac.get("passed"))
        gemini_usage = snap.get("gemini_usage") or []
        total_gemini_calls = len(gemini_usage)
        total_gemini_tokens = sum(int(g.get("total_tokens") or 0) for g in gemini_usage)
        total_gemini_cost_usd = round(
            sum(float(g.get("estimated_cost_usd") or 0.0) for g in gemini_usage), 8
        )
        all_uids = (
            set(snap["users_by_uid"].keys())
            | {str(a.get("user_id") or "") for a in snap["accounts"] if a.get("user_id")}
            | {str(m.get("user_id") or "") for m in snap["marks"] if m.get("user_id")}
            | {str(t.get("user_id") or "") for t in (snap.get("trial_logs") or []) if t.get("user_id")}
            | {str(qc.get("user_id") or "") for qc in oral_completions if qc.get("user_id")}
            | {str(cc.get("user_id") or "") for cc in concept_completions if cc.get("user_id")}
            | {str(ac.get("user_id") or "") for ac in arcade_completions if ac.get("user_id")}
            | {str(gu.get("user_id") or "") for gu in gemini_usage if gu.get("user_id")}
        )
        return {
            "admin": {"uid": admin["uid"], "email": admin.get("email") or ""},
            "counts": {
                "total_trainers": len(all_uids),
                "connected_projects": sum(1 for a in snap["accounts"] if a.get("project_id")),
                "active_locks": len(snap["active_locks"]),
                "total_caught_marks": caught_marks,
                "total_oral_passed": oral_passed_total,
                "total_concepts_spoken": total_concepts_spoken,
                "total_arcade_passed": total_arcade_passed,
                "total_gemini_calls": total_gemini_calls,
                "total_gemini_tokens": total_gemini_tokens,
                "total_gemini_cost_usd": total_gemini_cost_usd,
                "active_gemini_model": get_active_oral_gemini_model(),
                "total_trials": passed_trials + failed_trials,
                "passed_trials": passed_trials,
                "failed_trials": failed_trials,
                "total_games": len(all_games),
                "enabled_games": len(enabled_games),
            },
            "flags": {
                "exam_mode": effective_exam_mode(),
                "allow_student_reset": effective_student_reset_allowed(),
                "submissions_paused": effective_submissions_paused(),
            },
        }

    @router.get("/api/admin/grades")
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
        _admin: dict[str, Any] = Depends(resolve_admin_user),
    ) -> Any:
        snap = get_admin_raw_snapshot(force=refresh)
        rows = build_grade_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            marks=snap["marks"],
            hints_used=snap["hints_used"],
            project_history=snap["project_history"],
            trial_logs=snap.get("trial_logs") or [],
            quiz_completions=snap.get("quiz_completions") or [],
            concept_completions=snap.get("concept_completions") or [],
            arcade_completions=snap.get("arcade_completions") or [],
            gemini_usage=snap.get("gemini_usage") or [],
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
                    quiz_completions=snap.get("quiz_completions") or [],
                    concept_completions=snap.get("concept_completions") or [],
                    gemini_usage=snap.get("gemini_usage") or [],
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
                    quiz_completions=snap.get("quiz_completions") or [],
                    concept_completions=snap.get("concept_completions") or [],
                    gemini_usage=snap.get("gemini_usage") or [],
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
                detailed_rows = [r for r in detailed_rows if bool(r.get("anomaly_flags"))]
            trial_rows = build_trial_rows(
                users_by_uid=snap["users_by_uid"],
                accounts=snap["accounts"],
                trial_logs=snap.get("trial_logs") or [],
                catalog=snap["catalog"],
                game_filter=game.strip(),
                search_filter=email.strip(),
                flagged_only=anomalies_only,
            )
            oral_rows = build_oral_mark_rows(
                users_by_uid=snap["users_by_uid"],
                accounts=snap["accounts"],
                quiz_completions=snap.get("quiz_completions") or [],
                search_filter=email.strip(),
            )
            concept_rows = build_concept_mark_rows(
                users_by_uid=snap["users_by_uid"],
                accounts=snap["accounts"],
                concept_completions=snap.get("concept_completions") or [],
                search_filter=email.strip(),
            )
            arcade_rows = build_arcade_mark_rows(
                users_by_uid=snap["users_by_uid"],
                accounts=snap["accounts"],
                arcade_completions=snap.get("arcade_completions") or [],
                search_filter=email.strip(),
            )
            gemini_spend_rows = build_gemini_spend_rows(
                users_by_uid=snap["users_by_uid"],
                accounts=snap["accounts"],
                gemini_usage=snap.get("gemini_usage") or [],
                search_filter=email.strip(),
            )
            xlsx_bytes = format_gradebook_xlsx(
                summary_rows=summary_rows,
                detailed_rows=detailed_rows,
                trial_rows=trial_rows,
                oral_rows=oral_rows,
                concept_rows=concept_rows,
                arcade_rows=arcade_rows,
                gemini_spend_rows=gemini_spend_rows,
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
            "games": [g["game"] for g in list_available_games()],
            "rows": rows,
        }

    @router.get("/api/admin/config")
    def admin_get_config(_admin: dict[str, Any] = Depends(resolve_admin_user)) -> dict[str, Any]:
        settings = get_runtime_settings(force=True)
        g_overrides = settings.get("games") if isinstance(settings.get("games"), dict) else {}
        games_out: list[dict[str, Any]] = []
        for g in list_available_games():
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
        env_default = default_game_env()
        game_ids = [g["game"] for g in games_out]
        default_game = (
            cfg_default
            if cfg_default in game_ids
            else (env_default if env_default in game_ids else (game_ids[0] if game_ids else "game01"))
        )
        return {
            "games": games_out,
            "default_game": default_game,
            "exam_mode": effective_exam_mode(),
            "allow_student_reset": effective_student_reset_allowed(),
            "submissions_paused": effective_submissions_paused(),
            "oral_bank_epoch": max(1, int(settings.get("oral_bank_epoch") or 1)),
            "updated_at": settings.get("updated_at"),
        }

    @router.put("/api/admin/config")
    @router.post("/api/admin/config")
    def admin_update_config(
        req: AdminConfigUpdateRequest, admin: dict[str, Any] = Depends(resolve_admin_user)
    ) -> dict[str, Any]:
        current = get_runtime_settings(force=True)
        # The store merges patches. Don't overwrite a concurrent class open/close.
        next_settings: dict[str, Any] = {}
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

        if req.oral_bank_epoch is not None:
            safe_epoch = max(1, int(req.oral_bank_epoch))
            next_settings["oral_bank_epoch"] = safe_epoch
            diff["oral_bank_epoch"] = safe_epoch
            invalidate_grades_cache()

        if req.exam_mode is not None:
            def exam_patch(latest: dict) -> dict:
                if req.exam_mode or effective_exam_mode(latest):
                    # End the old session. Only an always-open campus resumes after an exam.
                    mode = "always" if campus_mode(latest) == "always" else "closed"
                    return {**next_settings, "multiplayer_mode": mode,
                            "multiplayer_ends_at": 0, "multiplayer_session_key": ""}
                return next_settings

            backing_store.update_platform_settings(exam_patch)
        elif hasattr(backing_store, "save_platform_settings"):
            backing_store.save_platform_settings(next_settings)
        invalidate_settings_cache()
        _audit_admin(admin, "update_config", "platform_config/settings", diff)
        return admin_get_config(_admin=admin)

    @router.get("/api/admin/students")
    def admin_list_students(
        refresh: bool = False, _admin: dict[str, Any] = Depends(resolve_admin_user)
    ) -> dict[str, Any]:
        snap = get_admin_raw_snapshot(force=refresh)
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
            quiz_completions=snap.get("quiz_completions") or [],
            concept_completions=snap.get("concept_completions") or [],
            arcade_completions=snap.get("arcade_completions") or [],
            gemini_usage=snap.get("gemini_usage") or [],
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
                    "oral_passed_count": row.get("oral_passed_count", 0),
                    "oral_avg_score": row.get("oral_avg_score", ""),
                    "concepts_spoken_count": row.get("concepts_spoken_count", 0),
                    "concepts_marks": row.get("concepts_marks", 0),
                    "arcade_passed_count": row.get("arcade_passed_count", 0),
                    "gemini_calls": row.get("gemini_calls", 0),
                    "gemini_tokens": row.get("gemini_tokens", 0),
                    "gemini_cost_usd": row.get("gemini_cost_usd", 0.0),
                    "anomaly_count": row["anomaly_count"],
                    "last_completed_at": row["last_completed_at"],
                }
            )
        return {"count": len(students), "students": students}

    @router.get("/api/admin/oral-marks")
    def admin_list_oral_marks(
        search: str = "",
        passed_only: bool = False,
        epoch: int | None = None,
        refresh: bool = False,
        format: str = "json",
        _admin: dict[str, Any] = Depends(resolve_admin_user),
    ) -> Any:
        snap = get_admin_raw_snapshot(force=refresh)
        settings = get_runtime_settings() or {}
        current_epoch = max(1, int(settings.get("oral_bank_epoch") or 1))
        rows = build_oral_mark_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            quiz_completions=snap.get("quiz_completions") or [],
            search_filter=search,
            passed_only=passed_only,
            epoch_filter=epoch,
        )
        fmt_low = format.strip().lower()
        if fmt_low == "csv":
            csv_body = format_oral_marks_csv(rows)
            return Response(
                content=csv_body,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_oral_marks.csv"'},
            )
        if fmt_low == "xlsx":
            xlsx_bytes = format_oral_marks_xlsx(rows)
            return Response(
                content=xlsx_bytes,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_oral_marks.xlsx"'},
            )
        return {
            "count": len(rows),
            "oral_bank_epoch": current_epoch,
            "passed_count": sum(1 for r in rows if r.get("passed")),
            "rows": rows,
        }

    @router.get("/api/admin/concept-marks")
    def admin_list_concept_marks(
        search: str = "",
        passed_only: bool = False,
        refresh: bool = False,
        format: str = "json",
        _admin: dict[str, Any] = Depends(resolve_admin_user),
    ) -> Any:
        snap = get_admin_raw_snapshot(force=refresh)
        rows = build_concept_mark_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            concept_completions=snap.get("concept_completions") or [],
            search_filter=search,
            passed_only=passed_only,
        )
        fmt_low = format.strip().lower()
        if fmt_low == "csv":
            csv_body = format_concept_marks_csv(rows)
            return Response(
                content=csv_body,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_concept_marks.csv"'},
            )
        if fmt_low == "xlsx":
            xlsx_bytes = format_concept_marks_xlsx(rows)
            return Response(
                content=xlsx_bytes,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_concept_marks.xlsx"'},
            )
        return {
            "count": len(rows),
            "passed_count": sum(1 for r in rows if r.get("passed")),
            "total_marks": sum(int(r.get("concept_mark") or 0) for r in rows if r.get("passed")),
            "rows": rows,
        }

    @router.get("/api/admin/arcade-marks")
    def admin_list_arcade_marks(
        search: str = "",
        passed_only: bool = False,
        refresh: bool = False,
        format: str = "json",
        _admin: dict[str, Any] = Depends(resolve_admin_user),
    ) -> Any:
        snap = get_admin_raw_snapshot(force=refresh)
        rows = build_arcade_mark_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            arcade_completions=snap.get("arcade_completions") or [],
            search_filter=search,
            passed_only=passed_only,
        )
        fmt_low = format.strip().lower()
        if fmt_low == "csv":
            csv_body = format_arcade_marks_csv(rows)
            return Response(
                content=csv_body,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_arcade_marks.csv"'},
            )
        if fmt_low == "xlsx":
            xlsx_bytes = format_arcade_marks_xlsx(rows)
            return Response(
                content=xlsx_bytes,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_arcade_marks.xlsx"'},
            )
        return {
            "count": len(rows),
            "passed_count": sum(1 for r in rows if r.get("passed")),
            "total_marks": sum(int(r.get("arcade_mark") or 0) for r in rows if r.get("passed")),
            "rows": rows,
        }

    @router.get("/api/admin/gemini-spend")
    def admin_gemini_spend(
        search: str = "",
        refresh: bool = False,
        format: str = "json",
        _admin: dict[str, Any] = Depends(resolve_admin_user),
    ) -> Any:
        snap = get_admin_raw_snapshot(force=refresh)
        rows = build_gemini_spend_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            gemini_usage=snap.get("gemini_usage") or [],
            search_filter=search,
        )
        fmt_low = format.strip().lower()
        if fmt_low == "csv":
            csv_body = format_gemini_spend_csv(rows)
            return Response(
                content=csv_body,
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_gemini_spend.csv"'},
            )
        if fmt_low == "xlsx":
            xlsx_bytes = format_gemini_spend_xlsx(rows)
            return Response(
                content=xlsx_bytes,
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": 'attachment; filename="gcp_rpg_gemini_spend.xlsx"'},
            )
        total_calls = sum(int(r.get("gemini_calls") or 0) for r in rows)
        total_tokens = sum(int(r.get("total_tokens") or 0) for r in rows)
        total_cost_usd = round(sum(float(r.get("estimated_cost_usd") or 0.0) for r in rows), 8)
        sources = sorted({str(r.get("pricing_source") or "") for r in rows if r.get("pricing_source")})
        fetched_dates = [str(r.get("pricing_fetched_at") or "") for r in rows if r.get("pricing_fetched_at")]
        return {
            "count": len(rows),
            "total_calls": total_calls,
            "total_tokens": total_tokens,
            "total_cost_usd": total_cost_usd,
            "active_model": get_active_oral_gemini_model(),
            "pricing_source": ";".join(sources) if sources else "cloud-billing-api",
            "pricing_fetched_at": max(fetched_dates) if fetched_dates else "",
            "rows": rows,
        }

    @router.get("/api/admin/students/{target_uid}/sessions")
    def admin_student_sessions(
        target_uid: str,
        limit: int = 10,
        _admin: dict[str, Any] = Depends(resolve_admin_user),
    ) -> dict[str, Any]:
        safe_limit = max(1, min(30, int(limit)))
        raw_sessions = (
            backing_store.list_user_sessions(target_uid, limit=safe_limit)
            if hasattr(backing_store, "list_user_sessions")
            else []
        )
        formatted = []
        for s in raw_sessions:
            safe_s = format_session_response(s, signed_url_generator=signed_url_generator)
            safe_s.pop("session_json", None)
            formatted.append(safe_s)
        return {"user_id": target_uid, "count": len(formatted), "sessions": formatted}

    @router.post("/api/admin/students/{target_uid}/unlock-project")
    def admin_unlock_student_project(
        target_uid: str, admin: dict[str, Any] = Depends(resolve_admin_user)
    ) -> dict[str, Any]:
        acct = backing_store.get_account(target_uid)
        if not acct:
            raise HTTPException(status_code=404, detail="Student has no linked GCP project yet")
        updated = backing_store.save_account(target_uid, {**acct, "unlocked_for_change": True})
        invalidate_grades_cache()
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

    @router.post("/api/admin/students/{target_uid}/release-lock")
    def admin_release_student_lock(
        target_uid: str, admin: dict[str, Any] = Depends(resolve_admin_user)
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
        invalidate_grades_cache()
        _audit_admin(
            admin,
            "release_active_lock",
            target_uid,
            {"released": released, "session_id": released_sid},
        )
        return {"user_id": target_uid, "released": released, "session_id": released_sid}

    @router.post("/api/admin/students/{target_uid}/reset-marks")
    def admin_reset_student_marks(
        target_uid: str,
        req: AdminResetStudentMarksRequest,
        admin: dict[str, Any] = Depends(resolve_admin_user),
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
        invalidate_grades_cache()
        _audit_admin(
            admin,
            "reset_student_marks",
            target_uid,
            {"game": safe_game or "ALL", "deleted_marks": deleted},
        )
        return {"user_id": target_uid, "game": safe_game or "ALL", "deleted": deleted}

    @router.get("/api/admin/trials")
    def admin_list_trials(
        game: str = "",
        outcome: str = "",
        search: str = "",
        user_id: str = "",
        flagged_only: bool = False,
        limit: int = 500,
        refresh: bool = False,
        format: str = "json",
        _admin: dict[str, Any] = Depends(resolve_admin_user),
    ) -> Any:
        snap = get_admin_raw_snapshot(force=refresh)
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
        bucket_name = reports_bucket_getter()
        for row in sliced:
            for obj_field, url_field in (("report_object", "report_url"), ("log_object", "log_url")):
                obj_path = row.get(obj_field)
                signed_u: str | None = None
                if obj_path and (signed_url_generator is not None or bucket_name):
                    try:
                        safe_obj = validate_report_object(obj_path)
                        if safe_obj is None:
                            signed_u = None
                        elif signed_url_generator is not None:
                            signed_u = signed_url_generator(bucket_name, safe_obj)
                        else:
                            signed_u = generate_report_signed_url(safe_obj, bucket_name)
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
            "games": [g["game"] for g in list_available_games()],
            "rows": sliced,
        }

    @router.get("/api/admin/audit")
    def admin_list_audit(
        limit: int = 50, _admin: dict[str, Any] = Depends(resolve_admin_user)
    ) -> dict[str, Any]:
        safe_limit = max(1, min(100, int(limit)))
        items = (
            backing_store.list_admin_audit(limit=safe_limit)
            if hasattr(backing_store, "list_admin_audit")
            else []
        )
        return {"count": len(items), "items": items}

    return router
