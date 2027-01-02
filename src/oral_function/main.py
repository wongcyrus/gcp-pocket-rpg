"""Scale-to-Zero Google Cloud Function (2nd Gen) for Server-Side Gemini Oral Defense Grading.

Deployed with `min_instance_count = 0` (scales to zero when idle — NEVER always-on) and
enforces strong per-student & global rate limits before invoking Vertex AI Gemini.
"""
from __future__ import annotations

from datetime import datetime, timezone
import json
from typing import Any

from src.platform_api.oral_bank import (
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

    if method == "GET" and path.endswith("/progress"):
        completions = (
            backing_store.list_quiz_completions(user_id)
            if hasattr(backing_store, "list_quiz_completions")
            else {}
        )
        return (
            200,
            {
                "user_id": user_id,
                "total_available": len(ORAL_QUIZ_BANK),
                "solved_count": sum(1 for v in completions.values() if v.get("passed")),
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
        elif service:
            quiz = get_oral_quiz_for_service(service, scene_id=scene_id)
        else:
            quiz = get_oral_quiz_for_prop(scene_id, col, row)

        completion = (
            backing_store.get_quiz_completion(user_id, quiz["id"])
            if hasattr(backing_store, "get_quiz_completion")
            else None
        )
        solved = bool(completion and completion.get("passed"))
        best_score = int((completion or {}).get("best_score") or 0)
        return (
            200,
            {
                "quiz": public_oral_quiz_view(quiz),
                "solved": solved,
                "best_score": best_score,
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
        transcript = str(payload.get("transcript") or "")
        language = str(payload.get("language") or "en-US").strip()
        grader_mode = str(payload.get("grader_mode") or "auto").strip()
        gemma_assessment = payload.get("gemma_assessment")

        quiz = get_oral_quiz_by_id(quiz_id)
        if quiz is None:
            return 404, {"detail": f"Unknown quiz_id: {quiz_id}"}, headers

        using_local_gemma = (
            grader_mode == "gemma4-local" and isinstance(gemma_assessment, dict)
        )
        rate_limit_info = None
        if not using_local_gemma:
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
                gemma_assessment=gemma_assessment if using_local_gemma else None,
            )
        except ValueError as exc:
            return 400, {"detail": str(exc)}, headers

        existing = (
            backing_store.get_quiz_completion(user_id, quiz["id"])
            if hasattr(backing_store, "get_quiz_completion")
            else None
        )
        already_passed = bool(existing and existing.get("passed"))
        first_clear = bool(graded["passed"] and not already_passed)
        xp_awarded = int(quiz.get("xp_reward", 25)) if first_clear else 0
        balls_awarded = int(quiz.get("ball_reward", 2)) if first_clear else 0
        prev_best = int((existing or {}).get("best_score") or 0)
        best_score = max(prev_best, int(graded["score"]))
        now_iso = datetime.now(timezone.utc).isoformat()

        if hasattr(backing_store, "save_quiz_completion") and (graded["passed"] or existing is None):
            backing_store.save_quiz_completion(
                user_id,
                quiz["id"],
                {
                    "quiz_id": quiz["id"],
                    "title": quiz["title"],
                    "domain": quiz["domain"],
                    "svc": quiz["svc"],
                    "scene_id": quiz["scene_id"],
                    "email": email or user_id,
                    "passed": bool(already_passed or graded["passed"]),
                    "best_score": best_score,
                    "last_score": int(graded["score"]),
                    "transcript": transcript.strip()[:2000],
                    "language": language,
                    "input_mode": "voice",
                    "grader_mode": str(graded.get("grader_mode") or "gemini-cloud-function"),
                    "feedback": str(graded.get("feedback") or ""),
                    "xp_awarded": int((existing or {}).get("xp_awarded") or xp_awarded),
                    "balls_awarded": int((existing or {}).get("balls_awarded") or balls_awarded),
                    "completed_at": (existing or {}).get("completed_at") or (now_iso if graded["passed"] else ""),
                },
            )

        return (
            200,
            {
                **graded,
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
