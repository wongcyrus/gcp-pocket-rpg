"""Scale-to-Zero Google Cloud Function (2nd Gen) for Server-Side Gemini Oral Defense Grading.

Deployed with `min_instance_count = 0` (scales to zero when idle — NEVER always-on) and
enforces strong per-student & global rate limits before invoking Vertex AI Gemini.
"""
from __future__ import annotations

from datetime import datetime, timezone
import json
from typing import Any

from src.platform_api.oral_bank import (
    ORAL_ALLOWED_LANGUAGES,
    ORAL_MAX_TRANSCRIPT_CHARS,
    ORAL_QUIZ_BANK,
    OralRateLimitExceededError,
    check_and_consume_oral_rate_limit,
    get_oral_quiz_by_id,
    get_oral_quiz_for_prop,
    get_oral_quiz_for_service,
    grade_oral_explanation,
    public_oral_quiz_view,
)
from src.platform_api.store import create_store

_STORE = None


def _get_store() -> Any:
    global _STORE
    if _STORE is None:
        _STORE = create_store()
    return _STORE


def handle_oral_function_request(
    method: str,
    path: str,
    query_params: dict[str, Any],
    body: dict[str, Any] | None,
    user_id: str,
    email: str = "",
    store: Any | None = None,
) -> tuple[int, dict[str, Any], dict[str, str]]:
    """Pure HTTP handler for Cloud Functions Gen 2 (`oral_grader_http`)."""
    backing_store = store or _get_store()
    headers = {"Content-Type": "application/json"}
    settings = (
        backing_store.get_platform_settings()
        if hasattr(backing_store, "get_platform_settings")
        else {}
    ) or {}
    epoch = max(1, int(settings.get("oral_bank_epoch") or 1))

    if method == "GET" and path.endswith("/progress"):
        if hasattr(backing_store, "list_quiz_completions"):
            try:
                completions = backing_store.list_quiz_completions(user_id, epoch=epoch)
            except TypeError:
                completions = backing_store.list_quiz_completions(user_id)
        else:
            completions = {}
        unique_passed = {
            str(v.get("slot_id") or v.get("quiz_id") or k)
            for k, v in completions.items()
            if isinstance(v, dict) and v.get("passed")
        }
        return (
            200,
            {
                "user_id": user_id,
                "oral_bank_epoch": epoch,
                "total_available": len(ORAL_QUIZ_BANK),
                "solved_count": len(unique_passed),
                "solved_quizzes": completions,
            },
            headers,
        )

    if method == "GET":
        quiz_id = str(query_params.get("quiz_id") or "").strip()
        service = str(query_params.get("service") or "").strip()
        scene_id = str(query_params.get("scene_id") or "cloudstarter").strip()
        col = int(query_params.get("col") or 0)
        row = int(query_params.get("row") or 0)
        if quiz_id:
            quiz = get_oral_quiz_by_id(quiz_id)
            if quiz is None:
                return 404, {"detail": f"Unknown quiz_id: {quiz_id}"}, headers
            quiz = {**quiz, "slot_id": str(quiz.get("slot_id") or quiz["id"])}
        elif service:
            quiz = get_oral_quiz_for_service(service, scene_id=scene_id, oral_bank_epoch=epoch)
        else:
            quiz = get_oral_quiz_for_prop(scene_id, col, row, oral_bank_epoch=epoch)

        slot_id = str(quiz.get("slot_id") or quiz["id"])
        completion = None
        if hasattr(backing_store, "get_quiz_completion"):
            try:
                completion = backing_store.get_quiz_completion(user_id, slot_id, epoch=epoch)
            except TypeError:
                completion = backing_store.get_quiz_completion(user_id, slot_id)
            if completion is None and quiz["id"] != slot_id:
                try:
                    completion = backing_store.get_quiz_completion(user_id, quiz["id"], epoch=epoch)
                except TypeError:
                    completion = backing_store.get_quiz_completion(user_id, quiz["id"])

        solved = bool(completion and completion.get("passed"))
        best_score = int((completion or {}).get("best_score") or 0)
        return (
            200,
            {
                "quiz": public_oral_quiz_view(quiz, oral_bank_epoch=epoch),
                "solved": solved,
                "best_score": best_score,
                "oral_bank_epoch": epoch,
                "reference_answer": quiz["reference_answer"] if solved else None,
            },
            headers,
        )

    if method == "POST":
        payload = body or {}
        input_mode = str(payload.get("input_mode") or "voice").strip().lower()
        if input_mode != "voice":
            return (
                400,
                {"detail": "Voice explanation is required (text typing/pasting is disabled)."},
                headers,
            )
        quiz_id = str(payload.get("quiz_id") or "").strip()
        slot_id_in = str(payload.get("slot_id") or "").strip()
        transcript = str(payload.get("transcript") or "")
        if len(transcript) > ORAL_MAX_TRANSCRIPT_CHARS:
            return (
                400,
                {"detail": f"Transcript exceeds maximum allowed length ({ORAL_MAX_TRANSCRIPT_CHARS} chars)."},
                headers,
            )
        language = str(payload.get("language") or "en-US").strip()
        if language not in ORAL_ALLOWED_LANGUAGES:
            return (
                400,
                {"detail": f"Unsupported language: {language!r}. Allowed: {sorted(ORAL_ALLOWED_LANGUAGES)}"},
                headers,
            )

        quiz = get_oral_quiz_by_id(quiz_id)
        if quiz is None:
            return 404, {"detail": f"Unknown quiz_id: {quiz_id}"}, headers
        slot_id = slot_id_in or str(quiz.get("slot_id") or quiz["id"])

        # Always grade 100% server-side and enforce rate limiting (ignore any client-supplied grader fields)
        try:
            rate_limit_info = check_and_consume_oral_rate_limit(backing_store, user_id)
        except OralRateLimitExceededError as rl_exc:
            headers["Retry-After"] = str(rl_exc.retry_after_seconds)
            return 429, {"detail": rl_exc.message, "retry_after_seconds": rl_exc.retry_after_seconds}, headers

        try:
            graded = grade_oral_explanation(
                quiz,
                transcript,
                language=language,
                backing_store=backing_store,
            )
        except ValueError as exc:
            return 400, {"detail": str(exc)}, headers

        existing = None
        if hasattr(backing_store, "get_quiz_completion"):
            try:
                existing = backing_store.get_quiz_completion(user_id, slot_id, epoch=epoch)
            except TypeError:
                existing = backing_store.get_quiz_completion(user_id, slot_id)
            if existing is None and quiz["id"] != slot_id:
                try:
                    existing = backing_store.get_quiz_completion(user_id, quiz["id"], epoch=epoch)
                except TypeError:
                    existing = backing_store.get_quiz_completion(user_id, quiz["id"])

        already_passed = bool(existing and existing.get("passed"))
        first_clear = bool(graded["passed"] and not already_passed)
        xp_awarded = int(quiz.get("xp_reward", 25)) if first_clear else 0
        balls_awarded = int(quiz.get("ball_reward", 2)) if first_clear else 0
        prev_best = int((existing or {}).get("best_score") or 0)
        best_score = max(prev_best, int(graded["score"]))
        now_iso = datetime.now(timezone.utc).isoformat()
        prompts = quiz.get("prompts") if isinstance(quiz.get("prompts"), dict) else {}
        question_prompt_snap = str(prompts.get(language) or quiz.get("question") or "").strip()[:1000]
        question_ver = int(quiz.get("version") or 1)
        gemini_usage = graded.get("gemini_usage") if isinstance(graded.get("gemini_usage"), dict) else None

        if gemini_usage is not None and hasattr(backing_store, "record_gemini_usage"):
            backing_store.record_gemini_usage(
                user_id,
                {
                    "email": email or user_id,
                    "quiz_id": quiz["id"],
                    "slot_id": slot_id,
                    "oral_bank_epoch": epoch,
                    "language": language,
                    "grader_mode": str(graded.get("grader_mode") or "gemini-cloud-function"),
                    **gemini_usage,
                    "recorded_at": now_iso,
                },
            )

        if hasattr(backing_store, "save_quiz_completion") and (graded["passed"] or existing is None):
            rec_payload = {
                "quiz_id": quiz["id"],
                "slot_id": slot_id,
                "question_version": question_ver,
                "oral_bank_epoch": epoch,
                "question_prompt": question_prompt_snap,
                "title": quiz["title"],
                "domain": quiz["domain"],
                "svc": quiz["svc"],
                "scene_id": quiz["scene_id"],
                "email": email or user_id,
                "passed": bool(already_passed or graded["passed"]),
                "best_score": best_score,
                "last_score": int(graded["score"]),
                "transcript": transcript.strip()[:ORAL_MAX_TRANSCRIPT_CHARS],
                "language": language,
                "input_mode": "voice",
                "grader_mode": str(graded.get("grader_mode") or "server-rubric"),
                "gemini_model": str(gemini_usage.get("model") or "") if gemini_usage else str((existing or {}).get("gemini_model") or ""),
                "gemini_tokens": int(gemini_usage.get("total_tokens") or 0) if gemini_usage else int((existing or {}).get("gemini_tokens") or 0),
                "gemini_cost_usd": float(gemini_usage.get("estimated_cost_usd") or 0.0) if gemini_usage else float((existing or {}).get("gemini_cost_usd") or 0.0),
                "feedback": str(graded.get("feedback") or ""),
                "xp_awarded": int((existing or {}).get("xp_awarded") or xp_awarded),
                "balls_awarded": int((existing or {}).get("balls_awarded") or balls_awarded),
                "completed_at": (existing or {}).get("completed_at") or (now_iso if graded["passed"] else ""),
            }
            try:
                backing_store.save_quiz_completion(user_id, slot_id, rec_payload, epoch=epoch)
            except TypeError:
                backing_store.save_quiz_completion(user_id, slot_id, rec_payload)

        return (
            200,
            {
                **graded,
                "slot_id": slot_id,
                "question_version": question_ver,
                "oral_bank_epoch": epoch,
                "first_clear": first_clear,
                "solved": bool(already_passed or graded["passed"]),
                "best_score": best_score,
                "xp_awarded": xp_awarded,
                "balls_awarded": balls_awarded,
                "rate_limit": rate_limit_info,
            },
            headers,
        )

    return 405, {"detail": "Method not allowed"}, headers


def oral_grader_http(request: Any) -> Any:
    """Cloud Functions (2nd Gen) HTTP entry point (`functions-framework --target=oral_grader_http`)."""
    method = str(getattr(request, "method", "GET")).upper()
    path = str(getattr(request, "path", "/api/oral-quiz"))
    query_params = dict(getattr(request, "args", {}) or {})
    body = request.get_json(silent=True) if hasattr(request, "get_json") else None
    user_id = str(request.headers.get("X-Dev-User") or "trainer-demo").strip()
    status, payload, headers = handle_oral_function_request(
        method=method,
        path=path,
        query_params=query_params,
        body=body,
        user_id=user_id,
    )
    return json.dumps(payload, ensure_ascii=False), status, headers
