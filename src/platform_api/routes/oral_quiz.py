"""FastAPI router for 100% Server-Side 2-Stage GCP Oral Defense Quizzes (Deterministic Fast-Pass + Rate-Limited Gemini CF)."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Callable, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field

from src.platform_api.concept_bank import get_authoritative_concept
from src.platform_api.concept_speech import (
    CONCEPT_MARK_AWARD,
    CONCEPT_XP_AWARD,
    TOTAL_GCP_CONCEPTS,
    grade_concept_speech,
    validate_concept_id,
)
from src.platform_api.oral_bank import (
    ORAL_MAX_TRANSCRIPT_CHARS,
    ORAL_QUIZ_BANK,
    OralRateLimitExceededError,
    VoiceHashConflictError,
    check_and_consume_oral_rate_limit,
    check_and_register_voice_hash,
    decode_and_validate_audio,
    get_oral_quiz_by_id,
    get_oral_quiz_for_prop,
    get_oral_quiz_for_service,
    grade_oral_explanation,
    public_oral_quiz_view,
)


class OralQuizSubmitRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    quiz_id: str = Field(min_length=1, max_length=80)
    slot_id: str | None = Field(default=None, max_length=80)
    transcript: str = Field(min_length=1, max_length=ORAL_MAX_TRANSCRIPT_CHARS)
    language: Literal["en-US", "zh-HK", "zh-TW", "zh-CN"] = Field(default="en-US")
    input_mode: str = Field(default="voice", max_length=24)
    audio_b64: str | None = Field(default=None, max_length=2_800_000)
    audio_mime: str = Field(default="audio/webm", max_length=64)


class ConceptSpeakRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    concept_id: str = Field(min_length=1, max_length=80)
    svc: str = Field(default="gcp", min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=200)
    concept_text: str = Field(min_length=1, max_length=1500)
    transcript: str = Field(min_length=1, max_length=ORAL_MAX_TRANSCRIPT_CHARS)
    language: Literal["en-US", "zh-HK", "zh-TW", "zh-CN"] = Field(default="en-US")
    input_mode: str = Field(default="voice", max_length=24)
    audio_b64: str | None = Field(default=None, max_length=2_800_000)
    audio_mime: str = Field(default="audio/webm", max_length=64)


def _resolve_oral_bank_epoch(backing_store: Any, get_runtime_settings: Callable[..., dict[str, Any]] | None = None) -> int:
    try:
        if get_runtime_settings is not None:
            settings = get_runtime_settings() or {}
        elif hasattr(backing_store, "get_platform_settings"):
            settings = backing_store.get_platform_settings() or {}
        else:
            settings = {}
        return max(1, int(settings.get("oral_bank_epoch") or 1))
    except Exception:
        return 1


def _find_quiz_completion_for_epoch(
    backing_store: Any,
    user_id: str,
    *,
    quiz_id: str,
    slot_id: str,
    epoch: int,
) -> dict[str, Any] | None:
    if not hasattr(backing_store, "get_quiz_completion"):
        return None
    try:
        rec = backing_store.get_quiz_completion(user_id, slot_id, epoch=epoch)
    except TypeError:
        rec = backing_store.get_quiz_completion(user_id, slot_id)
    if rec is None and quiz_id != slot_id:
        try:
            rec = backing_store.get_quiz_completion(user_id, quiz_id, epoch=epoch)
        except TypeError:
            rec = backing_store.get_quiz_completion(user_id, quiz_id)
    return rec


def build_oral_quiz_router(
    *,
    backing_store: Any,
    resolve_user_identity: Callable[..., dict[str, Any]],
    invalidate_grades_cache: Callable[[], None] | None = None,
    get_runtime_settings: Callable[..., dict[str, Any]] | None = None,
) -> APIRouter:
    router = APIRouter()

    @router.get("/api/oral-quiz")
    def get_oral_quiz(
        quiz_id: str | None = Query(default=None, max_length=80),
        scene_id: str = Query(default="cloudstarter", max_length=64),
        col: int = Query(default=0),
        row: int = Query(default=0),
        service: str | None = Query(default=None, max_length=64),
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        user_id = str(identity.get("uid") or "")
        epoch = _resolve_oral_bank_epoch(backing_store, get_runtime_settings)
        quiz: dict[str, Any] | None = None
        if quiz_id:
            quiz = get_oral_quiz_by_id(quiz_id)
            if quiz is None:
                raise HTTPException(status_code=404, detail=f"Unknown quiz_id: {quiz_id}")
            quiz = {**quiz, "slot_id": str(quiz.get("slot_id") or quiz["id"])}
        elif service:
            quiz = get_oral_quiz_for_service(service, scene_id=scene_id, oral_bank_epoch=epoch)
        else:
            quiz = get_oral_quiz_for_prop(scene_id, col, row, oral_bank_epoch=epoch)

        slot_id = str(quiz.get("slot_id") or quiz["id"])
        completion = _find_quiz_completion_for_epoch(
            backing_store,
            user_id,
            quiz_id=quiz["id"],
            slot_id=slot_id,
            epoch=epoch,
        )
        solved = bool(completion and completion.get("passed"))
        best_score = int((completion or {}).get("best_score") or 0)
        return {
            "quiz": public_oral_quiz_view(quiz, oral_bank_epoch=epoch),
            "solved": solved,
            "best_score": best_score,
            "oral_bank_epoch": epoch,
            "reference_answer": quiz["reference_answer"] if solved else None,
        }

    @router.get("/api/oral-quiz/progress")
    def get_oral_quiz_progress(
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        user_id = str(identity.get("uid") or "")
        epoch = _resolve_oral_bank_epoch(backing_store, get_runtime_settings)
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
        return {
            "user_id": user_id,
            "oral_bank_epoch": epoch,
            "total_available": len(ORAL_QUIZ_BANK),
            "solved_count": len(unique_passed),
            "solved_quizzes": completions,
        }

    @router.post("/api/oral-quiz/submit")
    def submit_oral_quiz(
        req: OralQuizSubmitRequest,
        response: Response,
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        # Strictly enforce VOICE-ONLY input (reject typed/pasted text submissions)
        if str(req.input_mode or "").strip().lower() != "voice":
            raise HTTPException(
                status_code=400,
                detail="Voice explanation is required (text typing/pasting is disabled).",
            )

        user_id = str(identity.get("uid") or "")
        email = str(identity.get("email") or user_id)
        epoch = _resolve_oral_bank_epoch(backing_store, get_runtime_settings)
        quiz = get_oral_quiz_by_id(req.quiz_id)
        if quiz is None:
            raise HTTPException(status_code=404, detail=f"Unknown quiz_id: {req.quiz_id}")
        slot_id = str(req.slot_id or quiz.get("slot_id") or quiz["id"]).strip()

        # Validate optional live audio recording & compute SHA-256 anti-sharing hash
        audio_sha256: str | None = None
        clean_audio_b64: str | None = None
        clean_audio_mime = "audio/webm"
        audio_byte_len = 0
        try:
            decoded_audio = decode_and_validate_audio(req.audio_b64, req.audio_mime)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        if decoded_audio is not None:
            audio_sha256, clean_audio_b64, clean_audio_mime, audio_byte_len = decoded_audio
            try:
                check_and_register_voice_hash(
                    backing_store,
                    audio_sha256=audio_sha256,
                    user_id=user_id,
                    email=email,
                    target_id=quiz["id"],
                    kind="oral",
                    byte_len=audio_byte_len,
                )
            except VoiceHashConflictError as vh_exc:
                raise HTTPException(status_code=409, detail=vh_exc.message) from vh_exc

        # Always enforce strong server-side rate limiting on every oral defense submission
        try:
            rate_limit_info = check_and_consume_oral_rate_limit(backing_store, user_id)
        except OralRateLimitExceededError as rl_exc:
            response.headers["Retry-After"] = str(rl_exc.retry_after_seconds)
            raise HTTPException(
                status_code=429,
                detail=rl_exc.message,
                headers={"Retry-After": str(rl_exc.retry_after_seconds)},
            ) from rl_exc

        try:
            graded = grade_oral_explanation(
                quiz,
                req.transcript,
                language=req.language,
                backing_store=backing_store,
                audio_b64=clean_audio_b64,
                audio_mime=clean_audio_mime,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        existing = _find_quiz_completion_for_epoch(
            backing_store,
            user_id,
            quiz_id=quiz["id"],
            slot_id=slot_id,
            epoch=epoch,
        )
        already_passed = bool(existing and existing.get("passed"))
        first_clear = bool(graded["passed"] and not already_passed)
        xp_awarded = int(quiz.get("xp_reward", 25)) if first_clear else 0
        balls_awarded = int(quiz.get("ball_reward", 2)) if first_clear else 0
        prev_best = int((existing or {}).get("best_score") or 0)
        best_score = max(prev_best, int(graded["score"]))
        now_iso = datetime.now(timezone.utc).isoformat()
        prompts = quiz.get("prompts") if isinstance(quiz.get("prompts"), dict) else {}
        question_prompt_snap = str(prompts.get(req.language) or quiz.get("question") or "").strip()[:1000]
        question_ver = int(quiz.get("version") or 1)
        gemini_usage = graded.get("gemini_usage") if isinstance(graded.get("gemini_usage"), dict) else None

        if gemini_usage is not None and hasattr(backing_store, "record_gemini_usage"):
            backing_store.record_gemini_usage(
                user_id,
                {
                    "email": email,
                    "quiz_id": quiz["id"],
                    "slot_id": slot_id,
                    "oral_bank_epoch": epoch,
                    "language": req.language,
                    "grader_mode": str(graded.get("grader_mode") or "gemini-cloud-function"),
                    **gemini_usage,
                    "recorded_at": now_iso,
                },
            )
            if invalidate_grades_cache is not None:
                invalidate_grades_cache()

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
                "email": email,
                "passed": bool(already_passed or graded["passed"]),
                "best_score": best_score,
                "last_score": int(graded["score"]),
                "transcript": str(req.transcript).strip()[:ORAL_MAX_TRANSCRIPT_CHARS],
                "audio_sha256": audio_sha256 or str((existing or {}).get("audio_sha256") or ""),
                "language": req.language,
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
            if invalidate_grades_cache is not None:
                invalidate_grades_cache()

        return {
            **graded,
            "slot_id": slot_id,
            "question_version": question_ver,
            "oral_bank_epoch": epoch,
            "first_clear": first_clear,
            "solved": bool(already_passed or graded["passed"]),
            "best_score": best_score,
            "xp_awarded": xp_awarded,
            "balls_awarded": balls_awarded,
            "audio_sha256": audio_sha256,
            "rate_limit": rate_limit_info,
        }

    @router.get("/api/concepts/progress")
    def get_concepts_progress(
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        user_id = str(identity.get("uid") or "")
        completions = (
            backing_store.list_concept_completions(user_id)
            if hasattr(backing_store, "list_concept_completions")
            else {}
        )
        spoken_passed = [
            cid for cid, rec in completions.items() if isinstance(rec, dict) and rec.get("passed")
        ]
        return {
            "user_id": user_id,
            "spoken_count": len(spoken_passed),
            "total_concepts": TOTAL_GCP_CONCEPTS,
            "spoken_concepts": completions,
        }

    @router.post("/api/concepts/speak")
    def submit_concept_speech(
        req: ConceptSpeakRequest,
        response: Response,
        identity: dict[str, Any] = Depends(resolve_user_identity),
    ) -> dict[str, Any]:
        if str(req.input_mode or "").strip().lower() != "voice":
            raise HTTPException(
                status_code=400,
                detail="Voice explanation is required (text typing/pasting is disabled).",
            )
        try:
            safe_concept_id = validate_concept_id(req.concept_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        user_id = str(identity.get("uid") or "")
        email = str(identity.get("email") or user_id)

        # Validate optional live audio recording & compute SHA-256 anti-sharing hash
        audio_sha256: str | None = None
        clean_audio_b64: str | None = None
        clean_audio_mime = "audio/webm"
        audio_byte_len = 0
        try:
            decoded_audio = decode_and_validate_audio(req.audio_b64, req.audio_mime)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        if decoded_audio is not None:
            audio_sha256, clean_audio_b64, clean_audio_mime, audio_byte_len = decoded_audio
            try:
                check_and_register_voice_hash(
                    backing_store,
                    audio_sha256=audio_sha256,
                    user_id=user_id,
                    email=email,
                    target_id=safe_concept_id,
                    kind="concept",
                    byte_len=audio_byte_len,
                )
            except VoiceHashConflictError as vh_exc:
                raise HTTPException(status_code=409, detail=vh_exc.message) from vh_exc

        # Enforce Server-Only 101 Concept Catalog (ignore client-tampered concept_text/title/svc)
        auth_concept = get_authoritative_concept(safe_concept_id, language=req.language)
        if auth_concept is not None:
            eff_svc = auth_concept["svc"]
            eff_title = auth_concept["title"]
            eff_concept_text = auth_concept["concept_text"]
        else:
            eff_svc = req.svc
            eff_title = req.title
            eff_concept_text = req.concept_text

        try:
            rate_limit_info = check_and_consume_oral_rate_limit(backing_store, user_id)
        except OralRateLimitExceededError as rl_exc:
            response.headers["Retry-After"] = str(rl_exc.retry_after_seconds)
            raise HTTPException(
                status_code=429,
                detail=rl_exc.message,
                headers={"Retry-After": str(rl_exc.retry_after_seconds)},
            ) from rl_exc

        try:
            graded = grade_concept_speech(
                concept_id=safe_concept_id,
                svc=eff_svc,
                title=eff_title,
                concept_text=eff_concept_text,
                transcript=req.transcript,
                language=req.language,
                backing_store=backing_store,
                audio_b64=clean_audio_b64,
                audio_mime=clean_audio_mime,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        existing = (
            backing_store.get_concept_completion(user_id, safe_concept_id)
            if hasattr(backing_store, "get_concept_completion")
            else None
        )
        already_passed = bool(existing and existing.get("passed"))
        first_clear = bool(graded["passed"] and not already_passed)
        concept_mark = CONCEPT_MARK_AWARD if (already_passed or graded["passed"]) else 0
        mark_awarded = CONCEPT_MARK_AWARD if first_clear else 0
        xp_awarded = CONCEPT_XP_AWARD if first_clear else 0
        prev_best = int((existing or {}).get("best_score") or 0)
        best_score = max(prev_best, int(graded["score"]))
        now_iso = datetime.now(timezone.utc).isoformat()
        gemini_usage = graded.get("gemini_usage") if isinstance(graded.get("gemini_usage"), dict) else None

        if gemini_usage is not None and hasattr(backing_store, "record_gemini_usage"):
            backing_store.record_gemini_usage(
                user_id,
                {
                    "email": email,
                    "concept_id": safe_concept_id,
                    "svc": eff_svc.strip()[:64],
                    "language": req.language,
                    "grader_mode": str(graded.get("grader_mode") or "gemini-decision-2"),
                    **gemini_usage,
                    "recorded_at": now_iso,
                },
            )
            if invalidate_grades_cache is not None:
                invalidate_grades_cache()

        if hasattr(backing_store, "save_concept_completion") and (graded["passed"] or existing is None):
            rec_payload = {
                "concept_id": safe_concept_id,
                "svc": eff_svc.strip()[:64],
                "title": eff_title.strip()[:200],
                "email": email,
                "passed": bool(already_passed or graded["passed"]),
                "concept_mark": concept_mark,
                "xp_awarded": int((existing or {}).get("xp_awarded") or xp_awarded),
                "best_score": best_score,
                "last_score": int(graded["score"]),
                "transcript": str(req.transcript).strip()[:ORAL_MAX_TRANSCRIPT_CHARS],
                "audio_sha256": audio_sha256 or str((existing or {}).get("audio_sha256") or ""),
                "language": req.language,
                "input_mode": "voice",
                "grader_mode": str(graded.get("grader_mode") or "read-aloud-rubric"),
                "gemini_model": str(gemini_usage.get("model") or "") if gemini_usage else str((existing or {}).get("gemini_model") or ""),
                "gemini_tokens": int(gemini_usage.get("total_tokens") or 0) if gemini_usage else int((existing or {}).get("gemini_tokens") or 0),
                "gemini_cost_usd": float(gemini_usage.get("estimated_cost_usd") or 0.0) if gemini_usage else float((existing or {}).get("gemini_cost_usd") or 0.0),
                "feedback": str(graded.get("feedback") or ""),
                "completed_at": (existing or {}).get("completed_at") or (now_iso if graded["passed"] else ""),
            }
            backing_store.save_concept_completion(user_id, safe_concept_id, rec_payload)
            if invalidate_grades_cache is not None:
                invalidate_grades_cache()

        return {
            **graded,
            "concept_id": safe_concept_id,
            "first_clear": first_clear,
            "spoken": bool(already_passed or graded["passed"]),
            "concept_mark": concept_mark,
            "mark_awarded": mark_awarded,
            "xp_awarded": xp_awarded,
            "best_score": best_score,
            "audio_sha256": audio_sha256,
            "rate_limit": rate_limit_info,
        }

    return router
