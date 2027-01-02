"""Shared gradebook aggregation, completion-time ranking, forensic analysis, and CSV-safe export helpers."""
from __future__ import annotations

import csv
from datetime import datetime
import hashlib
import io
import json
import math
import re
from typing import Any, Sequence
from xml.sax.saxutils import escape as _xml_escape
import zipfile

SUMMARY_COLUMNS: tuple[str, ...] = (
    "game_rank",
    "trainer_email",
    "user_id",
    "game",
    "player_level",
    "trainer_rank",
    "gcp_project_id",
    "historical_projects",
    "caught_count",
    "total_tasks",
    "completion_pct",
    "xp_earned",
    "max_xp",
    "time_bonus_marks",
    "final_ranked_score",
    "first_to_complete_count",
    "avg_task_rank",
    "score_pct",
    "first_try_aces",
    "total_trials",
    "passed_trials",
    "failed_trials",
    "pass_rate_pct",
    "hints_used",
    "oral_passed_count",
    "oral_avg_score",
    "concepts_spoken_count",
    "concepts_marks",
    "arcade_passed_count",
    "gemini_calls",
    "gemini_tokens",
    "gemini_cost_usd",
    "avg_solve_sec",
    "anomaly_count",
    "anomaly_flags",
    "first_completed_at",
    "last_completed_at",
)

ORAL_MARK_COLUMNS: tuple[str, ...] = (
    "completed_at",
    "oral_bank_epoch",
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "slot_id",
    "quiz_id",
    "question_version",
    "title",
    "domain",
    "svc",
    "passed",
    "best_score",
    "last_score",
    "language",
    "grader_mode",
    "gemini_model",
    "gemini_tokens",
    "gemini_cost_usd",
    "question_prompt",
    "transcript",
    "feedback",
)

CONCEPT_MARK_COLUMNS: tuple[str, ...] = (
    "completed_at",
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "concept_id",
    "svc",
    "title",
    "passed",
    "concept_mark",
    "xp_awarded",
    "best_score",
    "last_score",
    "language",
    "grader_mode",
    "gemini_model",
    "gemini_tokens",
    "gemini_cost_usd",
    "transcript",
    "feedback",
)

ARCADE_MARK_COLUMNS: tuple[str, ...] = (
    "completed_at",
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "game_id",
    "title",
    "passed",
    "arcade_mark",
    "best_rank",
    "best_score",
    "last_rank",
    "last_score",
    "plays",
)

GEMINI_SPEND_COLUMNS: tuple[str, ...] = (
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "gemini_calls",
    "input_tokens",
    "output_tokens",
    "thoughts_tokens",
    "cache_read_tokens",
    "total_tokens",
    "estimated_cost_usd",
    "pricing_source",
    "pricing_fetched_at",
    "last_call_at",
    "models_used",
)

DETAILED_COLUMNS: tuple[str, ...] = (
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "game",
    "task_id",
    "difficulty",
    "passed",
    "task_completion_rank",
    "task_total_passers",
    "mark",
    "full_marks",
    "task_time_bonus",
    "task_final_score",
    "hint_used",
    "trials_used",
    "solve_duration_sec",
    "anomaly_flags",
    "completed_at",
    "report_object",
)

TRIAL_COLUMNS: tuple[str, ...] = (
    "recorded_at",
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "game",
    "task_id",
    "difficulty",
    "session_id",
    "trial_number",
    "outcome",
    "passed",
    "phase",
    "mark_awarded",
    "full_marks",
    "hint_used",
    "solve_duration_sec",
    "since_prev_trial_sec",
    "brief_copy_count",
    "brief_copy_chars",
    "tab_switches",
    "focus_away_sec",
    "console_link_clicks",
    "ai_tutor_asks",
    "client_ip_hash",
    "user_agent",
    "error_signature",
    "forensic_flags",
    "error_summary",
    "log_object",
    "report_object",
)

_UUID_OR_HEX_RE = re.compile(r"\b[0-9a-f]{8,}\b", re.IGNORECASE)
_GCP_ID_RE = re.compile(r"\b(gcp-game-[a-z0-9-]+|sess-[a-z0-9-]+|projects/[a-z0-9-]+)\b", re.IGNORECASE)
_NUM_RE = re.compile(r"\b\d{3,}\b")


def compute_error_signature(error_text: str) -> str:
    """Return a short normalized SHA-256 fingerprint of a failure log (ignoring random IDs/seeds)."""
    raw = str(error_text or "").strip()
    if not raw:
        return ""
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    key_lines = [
        ln
        for ln in lines
        if any(
            tok in ln
            for tok in (
                "AssertionError",
                "NotFound",
                "Forbidden",
                "PermissionDenied",
                "BadRequest",
                "InvalidArgument",
                "AlreadyExists",
                "Error:",
                "FAILED ",
                "E       ",
            )
        )
    ]
    focus = "\n".join((key_lines or lines[-5:])[:8])
    norm = _GCP_ID_RE.sub("<ID>", focus)
    norm = _UUID_OR_HEX_RE.sub("<HEX>", norm)
    norm = _NUM_RE.sub("<N>", norm)
    norm = re.sub(r"\s+", " ", norm).strip().lower()
    if not norm:
        return ""
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()[:12]


def compute_player_level(xp_earned: int) -> int:
    """Compute RPG trainer level from total earned XP (Lv.1 base, +1 level per 20 XP)."""
    return 1 + max(0, int(xp_earned)) // 20


def compute_trainer_rank(*, player_level: int, caught_count: int, total_tasks: int) -> str:
    """Return human-readable RPG trainer rank badge."""
    if total_tasks > 0 and caught_count >= total_tasks:
        return "Cloud Champion"
    if player_level >= 20:
        return "Cloud Master"
    if player_level >= 12:
        return "Cloud Architect"
    if player_level >= 5:
        return "Cloud Builder"
    if caught_count >= 1:
        return "Cloud Explorer"
    return "Rookie"


def csv_safe_cell(value: Any) -> Any:
    """Prevent spreadsheet formula injection when exporting CSV cells."""
    if isinstance(value, str) and value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


def _parse_iso_ts(raw: Any) -> float | None:
    s = str(raw or "").strip()
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()
    except Exception:
        return None


def compute_task_completion_ranks(
    marks: list[dict[str, Any]],
) -> dict[tuple[str, str, str], tuple[int, int]]:
    """Rank every passing (user_id, game, task_id) by earliest completed_at timestamp.

    Returns mapping: (user_id, game, task_id) -> (rank_1_based, total_passers_for_task).
    """
    best_pass_by_user_task: dict[tuple[str, str, str], str] = {}
    for m in marks:
        if not m.get("passed"):
            continue
        uid = str(m.get("user_id") or "").strip()
        game = str(m.get("game") or "").strip()
        tid = str(m.get("task_id") or "").strip()
        if not (uid and game and tid):
            continue
        ts = str(m.get("completed_at") or m.get("updated_at") or "9999-12-31T23:59:59+00:00")
        key = (uid, game, tid)
        if key not in best_pass_by_user_task or ts < best_pass_by_user_task[key]:
            best_pass_by_user_task[key] = ts

    by_task: dict[tuple[str, str], list[tuple[str, str]]] = {}
    for (uid, game, tid), ts in best_pass_by_user_task.items():
        by_task.setdefault((game, tid), []).append((ts, uid))

    ranks: dict[tuple[str, str, str], tuple[int, int]] = {}
    for (game, tid), entries in by_task.items():
        entries.sort(key=lambda pair: (pair[0], pair[1]))
        total = len(entries)
        for idx, (_ts, uid) in enumerate(entries, start=1):
            ranks[(uid, game, tid)] = (idx, total)
    return ranks


def compute_task_time_bonus(
    *, base_mark: int, rank: int | None, total_passers: int, time_bonus_weight: float
) -> float:
    """Linear speed-order bonus: 1st finisher gets +100% of weight, last gets 0%."""
    if not base_mark or not rank or total_passers <= 0 or time_bonus_weight <= 0:
        return 0.0
    if total_passers == 1:
        pct = 1.0
    else:
        pct = max(0.0, (total_passers - rank) / float(total_passers - 1))
    return round(float(base_mark) * float(time_bonus_weight) * pct, 2)


def _aggregate_row(
    *,
    email: str,
    uid: str,
    game: str,
    current_proj: str,
    hist_str: str,
    marks_list: list[dict[str, Any]],
    hints_count: int,
    total_tasks: int,
    max_xp: int,
    trial_logs_list: list[dict[str, Any]] | None = None,
    oral_completions_list: list[dict[str, Any]] | None = None,
    concept_completions_list: list[dict[str, Any]] | None = None,
    arcade_completions_list: list[dict[str, Any]] | None = None,
    gemini_usage_list: list[dict[str, Any]] | None = None,
    task_ranks: dict[tuple[str, str, str], tuple[int, int]] | None = None,
    time_bonus_weight: float = 0.25,
) -> dict[str, Any]:
    by_task: dict[tuple[str, str], dict[str, Any]] = {}
    for m in marks_list:
        key = (str(m.get("game") or game), str(m.get("task_id") or ""))
        prev = by_task.get(key)
        if prev is None or int(m.get("mark") or 0) >= int(prev.get("mark") or 0):
            by_task[key] = m

    deduped = list(by_task.values())
    passed_recs = [m for m in deduped if m.get("passed")]
    caught_count = len(passed_recs)
    xp_earned = sum(int(m.get("mark") or 0) for m in deduped)
    first_try_aces = sum(1 for m in passed_recs if int(m.get("trials_used") or 0) == 1)

    ranks_lookup = task_ranks or {}
    task_rank_vals: list[int] = []
    first_to_complete = 0
    time_bonus_total = 0.0
    for m in passed_recs:
        g_id = str(m.get("game") or game)
        tid = str(m.get("task_id") or "")
        r_info = ranks_lookup.get((uid, g_id, tid))
        if r_info:
            r_num, r_tot = r_info
            task_rank_vals.append(r_num)
            if r_num == 1:
                first_to_complete += 1
            time_bonus_total += compute_task_time_bonus(
                base_mark=int(m.get("mark") or 0),
                rank=r_num,
                total_passers=r_tot,
                time_bonus_weight=time_bonus_weight,
            )
    time_bonus_total = round(time_bonus_total, 2)
    final_ranked_score = round(float(xp_earned) + time_bonus_total, 2)
    avg_task_rank: Any = (
        round(sum(task_rank_vals) / len(task_rank_vals), 2) if task_rank_vals else ""
    )

    tlogs = list(trial_logs_list or [])
    check_logs = [t for t in tlogs if str(t.get("outcome") or "") in {"passed", "failed"}]
    passed_trials = sum(1 for t in check_logs if t.get("passed"))
    failed_trials = sum(1 for t in check_logs if not t.get("passed"))
    total_trials = passed_trials + failed_trials
    if total_trials == 0 and deduped:
        total_trials = sum(int(m.get("trials_used") or 0) for m in deduped)
        passed_trials = caught_count
        failed_trials = max(0, total_trials - passed_trials)
    pass_rate_pct: Any = (
        round((passed_trials / total_trials) * 100.0, 1) if total_trials > 0 else ""
    )

    solve_secs = [
        float(m["solve_duration_sec"])
        for m in passed_recs
        if m.get("solve_duration_sec") is not None
    ]
    avg_solve_sec: Any = round(sum(solve_secs) / len(solve_secs), 1) if solve_secs else ""

    anomalies: list[str] = []
    for m in deduped:
        for flag in m.get("anomaly_flags") or []:
            s = str(flag).strip()
            if s:
                anomalies.append(f"{m.get('task_id')}:{s}")

    pass_timestamps = [
        str(m.get("completed_at") or m.get("updated_at") or "").strip()
        for m in passed_recs
        if m.get("completed_at") or m.get("updated_at")
    ]
    all_timestamps = pass_timestamps + [
        str(t.get("recorded_at") or "").strip()
        for t in tlogs
        if t.get("recorded_at")
    ]
    first_completed = min(pass_timestamps) if pass_timestamps else ""
    last_completed = max(pass_timestamps) if pass_timestamps else (max(all_timestamps) if all_timestamps else "")

    player_level = compute_player_level(xp_earned)
    rank = compute_trainer_rank(
        player_level=player_level,
        caught_count=caught_count,
        total_tasks=total_tasks,
    )
    completion_pct: Any = (
        round((caught_count / total_tasks) * 100.0, 1) if total_tasks > 0 else ""
    )
    score_pct: Any = round((xp_earned / max_xp) * 100.0, 1) if max_xp > 0 else ""

    oral_list = list(oral_completions_list or [])
    oral_passed = [o for o in oral_list if o.get("passed")]
    oral_passed_count = len(oral_passed)
    oral_scores = [int(o.get("best_score") or o.get("last_score") or 0) for o in oral_list]
    oral_avg_score: Any = round(sum(oral_scores) / len(oral_scores), 1) if oral_scores else ""

    concept_list = list(concept_completions_list or [])
    concept_passed = [c for c in concept_list if c.get("passed")]
    concepts_spoken_count = len(concept_passed)
    concepts_marks = sum(int(c.get("concept_mark") or 1) for c in concept_passed)

    arcade_list = list(arcade_completions_list or [])
    arcade_passed_ids = {
        str(a.get("game_id") or "").strip()
        for a in arcade_list
        if a.get("passed") and str(a.get("game_id") or "").strip()
    }
    arcade_passed_count = len(arcade_passed_ids)

    gem_list = list(gemini_usage_list or [])
    gemini_calls = len(gem_list)
    gemini_tokens = sum(int(g.get("total_tokens") or 0) for g in gem_list)
    gemini_cost_usd = round(sum(float(g.get("estimated_cost_usd") or 0.0) for g in gem_list), 8)

    return {
        "game_rank": "",
        "trainer_email": email,
        "user_id": uid,
        "game": game,
        "player_level": player_level,
        "trainer_rank": rank,
        "gcp_project_id": current_proj,
        "historical_projects": hist_str,
        "caught_count": caught_count,
        "total_tasks": total_tasks if total_tasks > 0 else "",
        "completion_pct": completion_pct,
        "xp_earned": xp_earned,
        "max_xp": max_xp if max_xp > 0 else "",
        "time_bonus_marks": time_bonus_total,
        "final_ranked_score": final_ranked_score,
        "first_to_complete_count": first_to_complete,
        "avg_task_rank": avg_task_rank,
        "score_pct": score_pct,
        "first_try_aces": first_try_aces,
        "total_trials": total_trials,
        "passed_trials": passed_trials,
        "failed_trials": failed_trials,
        "pass_rate_pct": pass_rate_pct,
        "hints_used": hints_count,
        "oral_passed_count": oral_passed_count,
        "oral_avg_score": oral_avg_score,
        "concepts_spoken_count": concepts_spoken_count,
        "concepts_marks": concepts_marks,
        "arcade_passed_count": arcade_passed_count,
        "gemini_calls": gemini_calls,
        "gemini_tokens": gemini_tokens,
        "gemini_cost_usd": gemini_cost_usd,
        "avg_solve_sec": avg_solve_sec,
        "anomaly_count": len(anomalies),
        "anomaly_flags": ";".join(anomalies),
        "first_completed_at": first_completed,
        "last_completed_at": last_completed,
    }


def build_grade_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    marks: list[dict[str, Any]],
    hints_used: list[dict[str, Any]],
    project_history: list[dict[str, Any]],
    trial_logs: list[dict[str, Any]] | None = None,
    quiz_completions: list[dict[str, Any]] | None = None,
    concept_completions: list[dict[str, Any]] | None = None,
    arcade_completions: list[dict[str, Any]] | None = None,
    gemini_usage: list[dict[str, Any]] | None = None,
    catalog: dict[str, dict[str, dict[str, Any]]] | None = None,
    game_filter: str = "",
    email_filter: str = "",
    overall: bool = False,
    detailed: bool = False,
    include_empty: bool = True,
    time_bonus_weight: float = 0.25,
) -> list[dict[str, Any]]:
    """Aggregate trainer records into time-ranked summary, overall, or detailed per-task rows."""
    pack_catalog = catalog or {}
    task_ranks = compute_task_completion_ranks(marks)
    safe_weight = max(0.0, min(1.0, float(time_bonus_weight)))

    acct_by_uid: dict[str, dict[str, Any]] = {}
    for a in accounts:
        uid = str(a.get("user_id") or a.get("_doc_id") or "").strip()
        if uid:
            acct_by_uid[uid] = a

    hist_by_uid: dict[str, list[str]] = {}
    for h in project_history:
        uid = str(h.get("owner_user_id") or "").strip()
        pid = str(h.get("project_id") or h.get("_doc_id") or "").strip()
        if uid and pid:
            hist_by_uid.setdefault(uid, [])
            if pid not in hist_by_uid[uid]:
                hist_by_uid[uid].append(pid)

    hints_by_uid_game: dict[tuple[str, str], set[str]] = {}
    for h in hints_used:
        uid = str(h.get("user_id") or "").strip()
        game = str(h.get("game") or "").strip()
        tid = str(h.get("task_id") or "").strip()
        if uid and game and tid:
            hints_by_uid_game.setdefault((uid, game), set()).add(tid)

    trials_by_uid_game: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for t in trial_logs or []:
        uid = str(t.get("user_id") or "").strip()
        game = str(t.get("game") or "").strip()
        if uid and game:
            trials_by_uid_game.setdefault((uid, game), []).append(t)

    oral_by_uid: dict[str, list[dict[str, Any]]] = {}
    for qc in quiz_completions or []:
        uid = str(qc.get("user_id") or "").strip()
        if uid:
            oral_by_uid.setdefault(uid, []).append(qc)

    concept_by_uid: dict[str, list[dict[str, Any]]] = {}
    for cc in concept_completions or []:
        uid = str(cc.get("user_id") or "").strip()
        if uid:
            concept_by_uid.setdefault(uid, []).append(cc)

    arcade_by_uid: dict[str, list[dict[str, Any]]] = {}
    for ac in arcade_completions or []:
        uid = str(ac.get("user_id") or "").strip()
        if uid:
            arcade_by_uid.setdefault(uid, []).append(ac)

    gemini_by_uid: dict[str, list[dict[str, Any]]] = {}
    for gu in gemini_usage or []:
        uid = str(gu.get("user_id") or "").strip()
        if uid:
            gemini_by_uid.setdefault(uid, []).append(gu)

    all_uids: set[str] = set(acct_by_uid.keys()) | set(hist_by_uid.keys())
    if include_empty:
        all_uids |= set(users_by_uid.keys())
    for m in marks:
        uid = str(m.get("user_id") or "").strip()
        if uid:
            all_uids.add(uid)
    for uid, _g in hints_by_uid_game:
        all_uids.add(uid)
    for uid, _g in trials_by_uid_game:
        all_uids.add(uid)
    for uid in oral_by_uid:
        all_uids.add(uid)
    for uid in concept_by_uid:
        all_uids.add(uid)
    for uid in arcade_by_uid:
        all_uids.add(uid)
    for uid in gemini_by_uid:
        all_uids.add(uid)

    email_sub = email_filter.strip().lower()
    g_filter = game_filter.strip()

    def _uid_email(uid: str) -> str:
        rec = users_by_uid.get(uid) or {}
        em = str(rec.get("email") or "").strip().lower()
        if em:
            return em
        return str((acct_by_uid.get(uid) or {}).get("email") or "").strip().lower()

    def _matches_email(uid: str) -> bool:
        if not email_sub:
            return True
        em = _uid_email(uid)
        proj = str((acct_by_uid.get(uid) or {}).get("project_id") or "").lower()
        return email_sub in em or email_sub in uid.lower() or email_sub in proj

    filtered_uids = sorted(
        (u for u in all_uids if _matches_email(u)),
        key=lambda u: (_uid_email(u) or "zzz", u),
    )

    if detailed:
        rows: list[dict[str, Any]] = []
        for m in marks:
            uid = str(m.get("user_id") or "").strip()
            game = str(m.get("game") or "").strip()
            tid = str(m.get("task_id") or "").strip()
            if not uid or not _matches_email(uid):
                continue
            if g_filter and game != g_filter:
                continue
            acct = acct_by_uid.get(uid) or {}
            task_meta = (pack_catalog.get(game) or {}).get(tid) or {}
            anomalies = [str(f) for f in (m.get("anomaly_flags") or []) if f]
            r_info = task_ranks.get((uid, game, tid))
            r_num = r_info[0] if r_info else ""
            r_tot = r_info[1] if r_info else ""
            base_mark = int(m.get("mark") or 0)
            bonus = (
                compute_task_time_bonus(
                    base_mark=base_mark,
                    rank=r_info[0],
                    total_passers=r_info[1],
                    time_bonus_weight=safe_weight,
                )
                if r_info and m.get("passed")
                else 0.0
            )
            rows.append(
                {
                    "trainer_email": _uid_email(uid) or "(unknown)",
                    "user_id": uid,
                    "gcp_project_id": str(acct.get("project_id") or ""),
                    "game": game,
                    "task_id": tid,
                    "difficulty": str(task_meta.get("difficulty") or ""),
                    "passed": bool(m.get("passed")),
                    "task_completion_rank": r_num,
                    "task_total_passers": r_tot,
                    "mark": base_mark,
                    "full_marks": int(m.get("full_marks") or task_meta.get("full_marks") or 20),
                    "task_time_bonus": bonus,
                    "task_final_score": round(float(base_mark) + bonus, 2),
                    "hint_used": bool(m.get("hint_used")),
                    "trials_used": int(m.get("trials_used") or 0),
                    "solve_duration_sec": (
                        round(float(m["solve_duration_sec"]), 2)
                        if m.get("solve_duration_sec") is not None
                        else ""
                    ),
                    "anomaly_flags": ";".join(anomalies),
                    "completed_at": str(m.get("completed_at") or m.get("updated_at") or ""),
                    "report_object": str(m.get("report_object") or ""),
                }
            )
        rows.sort(
            key=lambda r: (
                r["game"],
                r["task_id"],
                int(r["task_completion_rank"]) if r["task_completion_rank"] != "" else 999999,
                r["trainer_email"],
            )
        )
        return rows

    marks_by_uid_game: dict[tuple[str, str], list[dict[str, Any]]] = {}
    observed_games: set[str] = set(pack_catalog.keys())
    for m in marks:
        uid = str(m.get("user_id") or "").strip()
        game = str(m.get("game") or "").strip()
        if not uid or not game:
            continue
        if g_filter and game != g_filter:
            continue
        observed_games.add(game)
        marks_by_uid_game.setdefault((uid, game), []).append(m)

    target_games = [g_filter] if g_filter else sorted(observed_games)
    summary_rows: list[dict[str, Any]] = []

    for uid in filtered_uids:
        email = _uid_email(uid) or "(unknown)"
        acct = acct_by_uid.get(uid) or {}
        current_proj = str(acct.get("project_id") or "")
        hist_projects = sorted(
            set(hist_by_uid.get(uid) or []) | ({current_proj} if current_proj else set())
        )
        hist_str = ";".join(hist_projects)

        if overall:
            user_marks: list[dict[str, Any]] = []
            user_trials: list[dict[str, Any]] = []
            user_hints: set[tuple[str, str]] = set()
            for g in target_games:
                user_marks.extend(marks_by_uid_game.get((uid, g), []))
                user_trials.extend(trials_by_uid_game.get((uid, g), []))
                for tid in hints_by_uid_game.get((uid, g), set()):
                    user_hints.add((g, tid))
            for m in user_marks:
                if m.get("hint_used"):
                    user_hints.add((str(m.get("game") or ""), str(m.get("task_id") or "")))
            total_tasks = sum(len(pack_catalog.get(g) or {}) for g in target_games)
            max_xp = sum(
                sum(int(t.get("full_marks") or 20) for t in (pack_catalog.get(g) or {}).values())
                for g in target_games
            )
            row = _aggregate_row(
                email=email,
                uid=uid,
                game="ALL",
                current_proj=current_proj,
                hist_str=hist_str,
                marks_list=user_marks,
                hints_count=len(user_hints),
                total_tasks=total_tasks,
                max_xp=max_xp,
                trial_logs_list=user_trials,
                oral_completions_list=oral_by_uid.get(uid, []),
                concept_completions_list=concept_by_uid.get(uid, []),
                arcade_completions_list=arcade_by_uid.get(uid, []),
                gemini_usage_list=gemini_by_uid.get(uid, []),
                task_ranks=task_ranks,
                time_bonus_weight=safe_weight,
            )
            if (
                include_empty
                or row["caught_count"] > 0
                or row["xp_earned"] > 0
                or row["total_trials"] > 0
                or row["hints_used"] > 0
                or row["oral_passed_count"] > 0
                or row["concepts_spoken_count"] > 0
                or row["arcade_passed_count"] > 0
                or row["gemini_calls"] > 0
                or current_proj
            ):
                summary_rows.append(row)
        else:
            games_for_user = (
                [g_filter]
                if g_filter
                else sorted(
                    {g for (u, g) in marks_by_uid_game.keys() if u == uid}
                    | {g for (u, g) in hints_by_uid_game.keys() if u == uid}
                    | {g for (u, g) in trials_by_uid_game.keys() if u == uid}
                )
            )
            if not games_for_user:
                if not include_empty:
                    continue
                games_for_user = [target_games[0]] if target_games else ["(none)"]
            for g in games_for_user:
                g_marks = marks_by_uid_game.get((uid, g), [])
                g_trials = trials_by_uid_game.get((uid, g), [])
                g_hints = set(hints_by_uid_game.get((uid, g), set()))
                for m in g_marks:
                    if m.get("hint_used") and m.get("task_id"):
                        g_hints.add(str(m["task_id"]))
                pack_tasks = pack_catalog.get(g) or {}
                total_tasks = len(pack_tasks)
                max_xp = sum(int(t.get("full_marks") or 20) for t in pack_tasks.values())
                summary_rows.append(
                    _aggregate_row(
                        email=email,
                        uid=uid,
                        game=g,
                        current_proj=current_proj,
                        hist_str=hist_str,
                        marks_list=g_marks,
                        hints_count=len(g_hints),
                        total_tasks=total_tasks,
                        max_xp=max_xp,
                        trial_logs_list=g_trials,
                        oral_completions_list=oral_by_uid.get(uid, []),
                        concept_completions_list=concept_by_uid.get(uid, []),
                        arcade_completions_list=arcade_by_uid.get(uid, []),
                        gemini_usage_list=gemini_by_uid.get(uid, []),
                        task_ranks=task_ranks,
                        time_bonus_weight=safe_weight,
                    )
                )

    # Sort & assign leaderboard `game_rank` per game:
    # 1) higher final_ranked_score, 2) higher caught_count, 3) EARLIER last_completed_at (first to finish wins ties!), 4) fewer failed trials
    summary_rows.sort(
        key=lambda r: (
            r["game"],
            -float(r["final_ranked_score"]),
            -int(r["caught_count"]),
            str(r["last_completed_at"] or "9999-12-31T23:59:59+00:00"),
            int(r["failed_trials"]),
            r["trainer_email"],
        )
    )
    rank_counters: dict[str, int] = {}
    for r in summary_rows:
        g_key = str(r["game"])
        if int(r["caught_count"]) > 0 or float(r["final_ranked_score"]) > 0:
            rank_counters[g_key] = rank_counters.get(g_key, 0) + 1
            r["game_rank"] = rank_counters[g_key]
        else:
            r["game_rank"] = ""
    return summary_rows


def _ultra_fast_threshold(difficulty: str) -> float:
    d = str(difficulty or "beginner").lower()
    if d == "advanced":
        return 40.0
    if d == "intermediate":
        return 25.0
    return 15.0


def build_trial_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    trial_logs: list[dict[str, Any]],
    catalog: dict[str, dict[str, dict[str, Any]]] | None = None,
    game_filter: str = "",
    outcome_filter: str = "",
    search_filter: str = "",
    user_id_filter: str = "",
    flagged_only: bool = False,
) -> list[dict[str, Any]]:
    """Build chronologically sorted per-trial forensic rows with cross-student collusion/AI flags."""
    pack_catalog = catalog or {}
    acct_by_uid = {
        str(a.get("user_id") or a.get("_doc_id") or "").strip(): a
        for a in accounts
        if str(a.get("user_id") or a.get("_doc_id") or "").strip()
    }

    # Pre-normalize ALL trial records first so cross-student cohort analysis works even when filtered!
    all_normalized: list[dict[str, Any]] = []
    for idx, t in enumerate(trial_logs):
        uid = str(t.get("user_id") or "").strip()
        game = str(t.get("game") or "").strip()
        tid = str(t.get("task_id") or "").strip()
        outcome = str(t.get("outcome") or ("passed" if t.get("passed") else "failed")).strip().lower()
        ts_num = _parse_iso_ts(t.get("recorded_at"))
        task_meta = (pack_catalog.get(game) or {}).get(tid) or {}
        difficulty = str(t.get("difficulty") or task_meta.get("difficulty") or "beginner").lower()
        tel = t.get("telemetry") if isinstance(t.get("telemetry"), dict) else {}
        err_sum = str(t.get("error_summary") or "")
        err_sig = str(t.get("error_signature") or compute_error_signature(err_sum))
        ip_hash = str(t.get("client_ip_hash") or "")
        ua = str(t.get("user_agent") or "")
        all_normalized.append(
            {
                "_idx": idx,
                "_ts": ts_num,
                "raw": t,
                "uid": uid,
                "game": game,
                "task_id": tid,
                "difficulty": difficulty,
                "outcome": outcome,
                "passed": bool(t.get("passed")),
                "error_signature": err_sig,
                "error_summary": err_sum[:240],
                "ip_hash": ip_hash,
                "user_agent": ua,
                "telemetry": tel,
                "flags": list(dict.fromkeys(str(f) for f in (t.get("anomaly_flags") or []) if f)),
            }
        )

    # 1. Per-trial AI / behavior flags
    for item in all_normalized:
        t = item["raw"]
        tel = item["telemetry"]
        solve_sec = t.get("solve_duration_sec")
        brief_copy_chars = int(tel.get("brief_copy_chars") or 0)
        brief_copy_count = int(tel.get("brief_copy_count") or 0)
        console_clicks = int(tel.get("console_link_clicks") or 0)

        if item["passed"] and solve_sec is not None:
            if float(solve_sec) < _ultra_fast_threshold(item["difficulty"]):
                if "ultra_fast_solve" not in item["flags"]:
                    item["flags"].append("ultra_fast_solve")
            if brief_copy_chars >= 250:
                if "brief_copied_full" not in item["flags"]:
                    item["flags"].append("brief_copied_full")
            if console_clicks == 0 and brief_copy_count > 0 and float(solve_sec) < 45.0:
                if "zero_console_quick_pass" not in item["flags"]:
                    item["flags"].append("zero_console_quick_pass")

    # 2. Cross-student cohort forensic correlation (peer copying / shared device)
    # 2a. burst_peer_pass: >=2 distinct students pass the same (game, task_id) within 60s
    by_task_pass: dict[tuple[str, str], list[dict[str, Any]]] = {}
    by_task_err: dict[tuple[str, str, str], list[dict[str, Any]]] = {}
    by_device: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for item in all_normalized:
        if item["_ts"] is None or not item["uid"]:
            continue
        if item["outcome"] == "passed":
            by_task_pass.setdefault((item["game"], item["task_id"]), []).append(item)
        if item["outcome"] == "failed" and item["error_signature"]:
            by_task_err.setdefault(
                (item["game"], item["task_id"], item["error_signature"]), []
            ).append(item)
        if item["ip_hash"] and item["user_agent"]:
            by_device.setdefault((item["ip_hash"], item["user_agent"]), []).append(item)

    def _mark_window_peers(groups: dict[Any, list[dict[str, Any]]], window_sec: float, flag_name: str) -> None:
        for group in groups.values():
            if len(group) < 2:
                continue
            group.sort(key=lambda x: float(x["_ts"]))
            for i in range(len(group)):
                for j in range(i + 1, len(group)):
                    if float(group[j]["_ts"]) - float(group[i]["_ts"]) > window_sec:
                        break
                    if group[i]["uid"] != group[j]["uid"]:
                        if flag_name not in group[i]["flags"]:
                            group[i]["flags"].append(flag_name)
                        if flag_name not in group[j]["flags"]:
                            group[j]["flags"].append(flag_name)

    _mark_window_peers(by_task_pass, 60.0, "burst_peer_pass")
    _mark_window_peers(by_task_err, 120.0, "shared_error_signature")
    _mark_window_peers(by_device, 300.0, "same_device_fingerprint")

    # Filter & serialize
    g_filter = game_filter.strip()
    o_filter = outcome_filter.strip().lower()
    s_filter = search_filter.strip().lower()
    u_filter = user_id_filter.strip()

    rows: list[dict[str, Any]] = []
    for item in all_normalized:
        t = item["raw"]
        uid = item["uid"]
        game = item["game"]
        outcome = item["outcome"]
        if u_filter and uid != u_filter:
            continue
        if g_filter and game != g_filter:
            continue
        if o_filter and outcome != o_filter:
            continue
        if flagged_only and not item["flags"]:
            continue

        prof = users_by_uid.get(uid) or {}
        acct = acct_by_uid.get(uid) or {}
        email = str(prof.get("email") or acct.get("email") or "").strip().lower() or "(unknown)"
        proj = str(t.get("target_project_id") or acct.get("project_id") or "")
        tid = item["task_id"]
        flags_str = ";".join(item["flags"])
        if s_filter:
            haystack = " ".join(
                (email, uid, proj, game, tid, item["error_summary"], flags_str, item["error_signature"])
            ).lower()
            if s_filter not in haystack:
                continue

        tel = item["telemetry"]
        rows.append(
            {
                "trial_id": str(t.get("trial_id") or ""),
                "recorded_at": str(t.get("recorded_at") or ""),
                "trainer_email": email,
                "user_id": uid,
                "gcp_project_id": proj,
                "game": game,
                "task_id": tid,
                "difficulty": item["difficulty"],
                "session_id": str(t.get("session_id") or ""),
                "trial_number": int(t.get("trial_number") or 0),
                "outcome": outcome,
                "passed": item["passed"],
                "phase": str(t.get("phase") or "check"),
                "mark_awarded": int(t.get("mark_awarded") or 0),
                "full_marks": int(t.get("full_marks") or 20),
                "hint_used": bool(t.get("hint_used")),
                "solve_duration_sec": (
                    round(float(t["solve_duration_sec"]), 2)
                    if t.get("solve_duration_sec") is not None
                    else ""
                ),
                "since_prev_trial_sec": (
                    round(float(t["since_prev_trial_sec"]), 2)
                    if t.get("since_prev_trial_sec") is not None
                    else ""
                ),
                "brief_copy_count": int(tel.get("brief_copy_count") or 0),
                "brief_copy_chars": int(tel.get("brief_copy_chars") or 0),
                "tab_switches": int(tel.get("tab_switches") or 0),
                "focus_away_sec": round(float(tel.get("focus_away_sec") or 0.0), 1),
                "console_link_clicks": int(tel.get("console_link_clicks") or 0),
                "ai_tutor_asks": int(tel.get("ai_tutor_asks") or 0),
                "client_ip_hash": item["ip_hash"],
                "user_agent": item["user_agent"],
                "error_signature": item["error_signature"],
                "forensic_flags": flags_str,
                "anomaly_flags": flags_str,
                "error_summary": item["error_summary"],
                "log_object": str(t.get("log_object") or ""),
                "report_object": str(t.get("report_object") or ""),
            }
        )
    rows.sort(key=lambda r: str(r.get("recorded_at") or ""), reverse=True)
    return rows


def format_rows_csv(rows: list[dict[str, Any]], *, detailed: bool = False) -> str:
    """Serialize grade rows to spreadsheet-safe UTF-8 CSV."""
    columns = DETAILED_COLUMNS if detailed else SUMMARY_COLUMNS
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(columns), extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: csv_safe_cell(row.get(k, "")) for k in columns})
    return buf.getvalue()


def format_trials_csv(rows: list[dict[str, Any]]) -> str:
    """Serialize forensic trial log rows to spreadsheet-safe UTF-8 CSV."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(TRIAL_COLUMNS), extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: csv_safe_cell(row.get(k, "")) for k in TRIAL_COLUMNS})
    return buf.getvalue()


def format_rows_json(rows: list[dict[str, Any]]) -> str:
    return json.dumps(rows, indent=2, sort_keys=False) + "\n"


_INVALID_XML_CTRL_RE = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]")
_INVALID_SHEET_NAME_RE = re.compile(r"[:\\/?*\[\]]")


def _xlsx_col_letter(col_idx: int) -> str:
    """Convert 1-based column index to Excel column letters (1->A, 27->AA)."""
    out: list[str] = []
    n = int(col_idx)
    while n > 0:
        n, rem = divmod(n - 1, 26)
        out.append(chr(65 + rem))
    return "".join(reversed(out))


def _sanitize_xlsx_text(value: Any) -> str:
    s = str(csv_safe_cell(str(value)))
    s = _INVALID_XML_CTRL_RE.sub("", s)
    if len(s) > 32000:
        s = s[:31997] + "..."
    return s


def _sanitize_sheet_name(name: str, fallback: str) -> str:
    cleaned = _INVALID_SHEET_NAME_RE.sub(" ", str(name or "")).strip()[:31]
    return cleaned or fallback


def _build_sheet_xml(
    columns: Sequence[str],
    rows: list[dict[str, Any]],
    *,
    tab_selected: bool = False,
) -> str:
    cols_list = list(columns)
    num_cols = max(1, len(cols_list))
    widths: list[int] = [min(46, max(12, len(str(c)) + 3)) for c in cols_list]

    row_xml_parts: list[str] = []
    # Header row (style s="1": bold white on Google Blue)
    hdr_cells: list[str] = []
    for c_idx, col_name in enumerate(cols_list, start=1):
        ref = f"{_xlsx_col_letter(c_idx)}1"
        txt = _xml_escape(_sanitize_xlsx_text(col_name))
        hdr_cells.append(f'<c r="{ref}" t="inlineStr" s="1"><is><t>{txt}</t></is></c>')
    row_xml_parts.append(f'<row r="1">{"".join(hdr_cells)}</row>')

    # Data rows
    for r_idx, row in enumerate(rows, start=2):
        cells: list[str] = []
        for c_idx, col_name in enumerate(cols_list, start=1):
            val = row.get(col_name, "")
            if val is None or val == "":
                continue
            ref = f"{_xlsx_col_letter(c_idx)}{r_idx}"
            if isinstance(val, bool):
                cells.append(f'<c r="{ref}" t="b"><v>{1 if val else 0}</v></c>')
                widths[c_idx - 1] = max(widths[c_idx - 1], 8)
            elif isinstance(val, (int, float)) and math.isfinite(float(val)):
                num_str = str(val)
                cells.append(f'<c r="{ref}" t="n"><v>{num_str}</v></c>')
                widths[c_idx - 1] = min(46, max(widths[c_idx - 1], len(num_str) + 3))
            else:
                safe_txt = _sanitize_xlsx_text(val)
                widths[c_idx - 1] = min(46, max(widths[c_idx - 1], min(44, len(safe_txt) + 2)))
                escaped = _xml_escape(safe_txt)
                cells.append(
                    f'<c r="{ref}" t="inlineStr"><is><t xml:space="preserve">{escaped}</t></is></c>'
                )
        row_xml_parts.append(f'<row r="{r_idx}">{"".join(cells)}</row>')

    cols_xml = (
        "<cols>"
        + "".join(
            f'<col min="{i}" max="{i}" width="{w}" customWidth="1"/>'
            for i, w in enumerate(widths, start=1)
        )
        + "</cols>"
        if cols_list
        else ""
    )
    last_col = _xlsx_col_letter(num_cols)
    last_row = max(1, len(rows) + 1)
    sel_attr = ' tabSelected="1"' if tab_selected else ""
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<sheetViews><sheetView{sel_attr} workbookViewId="0">'
        '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'
        "</sheetView></sheetViews>"
        f"{cols_xml}"
        f'<sheetData>{"".join(row_xml_parts)}</sheetData>'
        f'<autoFilter ref="A1:{last_col}{last_row}"/>'
        "</worksheet>"
    )


def build_xlsx_workbook(
    sheets: Sequence[tuple[str, Sequence[str], list[dict[str, Any]]]],
) -> bytes:
    """Build a standards-compliant multi-sheet OOXML .xlsx workbook with zero external dependencies."""
    if not sheets:
        sheets = [("Sheet1", ("info",), [])]

    used_names: set[str] = set()
    normalized: list[tuple[str, Sequence[str], list[dict[str, Any]]]] = []
    for idx, (raw_name, cols, rows) in enumerate(sheets, start=1):
        base = _sanitize_sheet_name(raw_name, f"Sheet{idx}")
        name = base
        suffix = 2
        while name.lower() in used_names:
            tail = f"_{suffix}"
            name = f"{base[: 31 - len(tail)]}{tail}"
            suffix += 1
        used_names.add(name.lower())
        normalized.append((name, cols, rows))

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        ct_overrides = "".join(
            f'<Override PartName="/xl/worksheets/sheet{i}.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            for i in range(1, len(normalized) + 1)
        )
        content_types = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            '<Override PartName="/xl/styles.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            f"{ct_overrides}"
            "</Types>"
        )
        zf.writestr("[Content_Types].xml", content_types)

        root_rels = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
            'Target="xl/workbook.xml"/>'
            "</Relationships>"
        )
        zf.writestr("_rels/.rels", root_rels)

        sheet_entries = "".join(
            f'<sheet name="{_xml_escape(name)}" sheetId="{i}" r:id="rId{i}"/>'
            for i, (name, _c, _r) in enumerate(normalized, start=1)
        )
        workbook_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            f"<sheets>{sheet_entries}</sheets>"
            "</workbook>"
        )
        zf.writestr("xl/workbook.xml", workbook_xml)

        wb_rels_entries = "".join(
            f'<Relationship Id="rId{i}" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
            f'Target="worksheets/sheet{i}.xml"/>'
            for i in range(1, len(normalized) + 1)
        )
        style_rid = f"rId{len(normalized) + 1}"
        wb_rels = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            f"{wb_rels_entries}"
            f'<Relationship Id="{style_rid}" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" '
            'Target="styles.xml"/>'
            "</Relationships>"
        )
        zf.writestr("xl/_rels/workbook.xml.rels", wb_rels)

        styles_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            '<fonts count="2">'
            '<font><sz val="11"/><name val="Calibri"/></font>'
            '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
            "</fonts>"
            '<fills count="3">'
            '<fill><patternFill patternType="none"/></fill>'
            '<fill><patternFill patternType="gray125"/></fill>'
            '<fill><patternFill patternType="solid"><fgColor rgb="FF1A73E8"/><bgColor indexed="64"/></patternFill></fill>'
            "</fills>"
            '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            '<cellXfs count="2">'
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
            "</cellXfs>"
            "</styleSheet>"
        )
        zf.writestr("xl/styles.xml", styles_xml)

        for i, (_name, cols, rows) in enumerate(normalized, start=1):
            zf.writestr(
                f"xl/worksheets/sheet{i}.xml",
                _build_sheet_xml(cols, rows, tab_selected=(i == 1)),
            )

    return buf.getvalue()


def build_oral_mark_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    quiz_completions: list[dict[str, Any]],
    search_filter: str = "",
    passed_only: bool = False,
    epoch_filter: int | None = None,
) -> list[dict[str, Any]]:
    """Build chronologically sorted rows of student Oral Defense submissions for the Teacher Mark Report."""
    acct_by_uid = {
        str(a.get("user_id") or a.get("_doc_id") or "").strip(): a
        for a in accounts
        if str(a.get("user_id") or a.get("_doc_id") or "").strip()
    }
    s_filter = search_filter.strip().lower()
    safe_epoch = int(epoch_filter) if epoch_filter is not None and int(epoch_filter) > 0 else None
    rows: list[dict[str, Any]] = []
    for qc in quiz_completions or []:
        uid = str(qc.get("user_id") or "").strip()
        if not uid:
            continue
        rec_epoch = max(1, int(qc.get("oral_bank_epoch") or 1))
        if safe_epoch is not None and rec_epoch != safe_epoch:
            continue
        passed = bool(qc.get("passed"))
        if passed_only and not passed:
            continue
        prof = users_by_uid.get(uid) or {}
        acct = acct_by_uid.get(uid) or {}
        email = (
            str(qc.get("email") or prof.get("email") or acct.get("email") or "").strip().lower()
            or "(unknown)"
        )
        proj = str(acct.get("project_id") or "")
        qid = str(qc.get("quiz_id") or "")
        slot_id = str(qc.get("slot_id") or qid)
        q_ver = max(1, int(qc.get("question_version") or 1))
        q_prompt = str(qc.get("question_prompt") or "")
        title = str(qc.get("title") or qid)
        domain = str(qc.get("domain") or "")
        svc = str(qc.get("svc") or "")
        transcript = str(qc.get("transcript") or "")
        feedback = str(qc.get("feedback") or "")
        grader_mode = str(qc.get("grader_mode") or "gemini-cloud-function")
        lang = str(qc.get("language") or "en-US")
        if s_filter:
            haystack = " ".join(
                (email, uid, proj, slot_id, qid, title, domain, svc, q_prompt, transcript, grader_mode)
            ).lower()
            if s_filter not in haystack:
                continue
        rows.append(
            {
                "completed_at": str(qc.get("completed_at") or qc.get("updated_at") or ""),
                "oral_bank_epoch": rec_epoch,
                "trainer_email": email,
                "user_id": uid,
                "gcp_project_id": proj,
                "slot_id": slot_id,
                "quiz_id": qid,
                "question_version": q_ver,
                "title": title,
                "domain": domain,
                "svc": svc,
                "passed": passed,
                "best_score": int(qc.get("best_score") or qc.get("last_score") or 0),
                "last_score": int(qc.get("last_score") or qc.get("best_score") or 0),
                "language": lang,
                "grader_mode": grader_mode,
                "gemini_model": str(qc.get("gemini_model") or ""),
                "gemini_tokens": int(qc.get("gemini_tokens") or 0),
                "gemini_cost_usd": round(float(qc.get("gemini_cost_usd") or 0.0), 8),
                "question_prompt": q_prompt,
                "transcript": transcript,
                "feedback": feedback,
            }
        )
    rows.sort(key=lambda r: (str(r.get("completed_at") or ""), r.get("trainer_email") or ""), reverse=True)
    return rows


def build_gemini_spend_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    gemini_usage: list[dict[str, Any]],
    search_filter: str = "",
) -> list[dict[str, Any]]:
    """Aggregate immutable Vertex AI Gemini token/cost ledger per student, sorted by highest USD spend."""
    acct_by_uid = {
        str(a.get("user_id") or a.get("_doc_id") or "").strip(): a
        for a in accounts
        if str(a.get("user_id") or a.get("_doc_id") or "").strip()
    }
    by_uid: dict[str, dict[str, Any]] = {}
    for rec in gemini_usage or []:
        uid = str(rec.get("user_id") or "").strip()
        if not uid:
            continue
        prof = users_by_uid.get(uid) or {}
        acct = acct_by_uid.get(uid) or {}
        email = (
            str(rec.get("email") or prof.get("email") or acct.get("email") or "").strip().lower()
            or "(unknown)"
        )
        proj = str(acct.get("project_id") or "")
        slot = by_uid.get(uid)
        if slot is None:
            slot = {
                "trainer_email": email,
                "user_id": uid,
                "gcp_project_id": proj,
                "gemini_calls": 0,
                "input_tokens": 0,
                "output_tokens": 0,
                "thoughts_tokens": 0,
                "cache_read_tokens": 0,
                "total_tokens": 0,
                "estimated_cost_usd": 0.0,
                "pricing_source": "",
                "pricing_fetched_at": "",
                "last_call_at": "",
                "_models": set(),
                "_sources": set(),
            }
            by_uid[uid] = slot
        slot["gemini_calls"] += 1
        slot["input_tokens"] += int(rec.get("input_tokens") or 0)
        slot["output_tokens"] += int(rec.get("output_tokens") or 0)
        slot["thoughts_tokens"] += int(rec.get("thoughts_tokens") or 0)
        slot["cache_read_tokens"] += int(rec.get("cache_read_tokens") or 0)
        slot["total_tokens"] += int(rec.get("total_tokens") or 0)
        if rec.get("estimated_cost_usd") is not None:
            slot["estimated_cost_usd"] += float(rec.get("estimated_cost_usd") or 0.0)
        ts = str(rec.get("recorded_at") or "").strip()
        if ts and ts > slot["last_call_at"]:
            slot["last_call_at"] = ts
        p_src = str(rec.get("pricing_source") or "").strip()
        if p_src:
            slot["_sources"].add(p_src)
        p_at = str(rec.get("pricing_fetched_at") or "").strip()
        if p_at and p_at > slot["pricing_fetched_at"]:
            slot["pricing_fetched_at"] = p_at
        model = str(rec.get("model") or "").strip()
        if model:
            slot["_models"].add(model)

    s_filter = search_filter.strip().lower()
    rows: list[dict[str, Any]] = []
    for slot in by_uid.values():
        models_str = ";".join(sorted(slot.pop("_models")))
        sources_str = ";".join(sorted(slot.pop("_sources")))
        slot["models_used"] = models_str
        slot["pricing_source"] = sources_str
        slot["estimated_cost_usd"] = round(float(slot["estimated_cost_usd"]), 8)
        if s_filter:
            haystack = " ".join(
                (slot["trainer_email"], slot["user_id"], slot["gcp_project_id"], models_str)
            ).lower()
            if s_filter not in haystack:
                continue
        rows.append(slot)

    rows.sort(
        key=lambda r: (
            -float(r["estimated_cost_usd"]),
            -int(r["total_tokens"]),
            -int(r["gemini_calls"]),
            str(r["trainer_email"]),
        )
    )
    return rows


def format_gemini_spend_csv(rows: list[dict[str, Any]]) -> str:
    """Serialize per-student Gemini spend rows to spreadsheet-safe UTF-8 CSV."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(GEMINI_SPEND_COLUMNS), extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: csv_safe_cell(row.get(k, "")) for k in GEMINI_SPEND_COLUMNS})
    return buf.getvalue()


def format_gemini_spend_xlsx(rows: list[dict[str, Any]]) -> bytes:
    """Create a single-sheet Excel workbook of per-student Gemini spend."""
    return build_xlsx_workbook([("Gemini Spend", GEMINI_SPEND_COLUMNS, rows)])


def format_oral_marks_csv(rows: list[dict[str, Any]]) -> str:
    """Serialize Oral Defense mark rows to spreadsheet-safe UTF-8 CSV."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(ORAL_MARK_COLUMNS), extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: csv_safe_cell(row.get(k, "")) for k in ORAL_MARK_COLUMNS})
    return buf.getvalue()


def build_concept_mark_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    concept_completions: list[dict[str, Any]],
    search_filter: str = "",
    passed_only: bool = False,
) -> list[dict[str, Any]]:
    """Build chronologically sorted rows of student GCP Concept Speak-Once completions."""
    acct_by_uid = {
        str(a.get("user_id") or a.get("_doc_id") or "").strip(): a
        for a in accounts
        if str(a.get("user_id") or a.get("_doc_id") or "").strip()
    }
    s_filter = search_filter.strip().lower()
    rows: list[dict[str, Any]] = []
    for cc in concept_completions or []:
        uid = str(cc.get("user_id") or "").strip()
        if not uid:
            continue
        passed = bool(cc.get("passed"))
        if passed_only and not passed:
            continue
        prof = users_by_uid.get(uid) or {}
        acct = acct_by_uid.get(uid) or {}
        email = (
            str(cc.get("email") or prof.get("email") or acct.get("email") or "").strip().lower()
            or "(unknown)"
        )
        proj = str(acct.get("project_id") or "")
        cid = str(cc.get("concept_id") or "")
        svc = str(cc.get("svc") or "")
        title = str(cc.get("title") or cid)
        transcript = str(cc.get("transcript") or "")
        feedback = str(cc.get("feedback") or "")
        grader_mode = str(cc.get("grader_mode") or "read-aloud-rubric")
        lang = str(cc.get("language") or "en-US")
        if s_filter:
            haystack = " ".join((email, uid, proj, cid, svc, title, transcript, grader_mode)).lower()
            if s_filter not in haystack:
                continue
        rows.append(
            {
                "completed_at": str(cc.get("completed_at") or cc.get("updated_at") or ""),
                "trainer_email": email,
                "user_id": uid,
                "gcp_project_id": proj,
                "concept_id": cid,
                "svc": svc,
                "title": title,
                "passed": passed,
                "concept_mark": int(cc.get("concept_mark") or (1 if passed else 0)),
                "xp_awarded": int(cc.get("xp_awarded") or (5 if passed else 0)),
                "best_score": int(cc.get("best_score") or cc.get("last_score") or 0),
                "last_score": int(cc.get("last_score") or cc.get("best_score") or 0),
                "language": lang,
                "grader_mode": grader_mode,
                "gemini_model": str(cc.get("gemini_model") or ""),
                "gemini_tokens": int(cc.get("gemini_tokens") or 0),
                "gemini_cost_usd": round(float(cc.get("gemini_cost_usd") or 0.0), 8),
                "transcript": transcript,
                "feedback": feedback,
            }
        )
    rows.sort(key=lambda r: (str(r.get("completed_at") or ""), r.get("trainer_email") or ""), reverse=True)
    return rows


def format_concept_marks_csv(rows: list[dict[str, Any]]) -> str:
    """Serialize GCP Concept Speak-Once mark rows to spreadsheet-safe UTF-8 CSV."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(CONCEPT_MARK_COLUMNS), extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: csv_safe_cell(row.get(k, "")) for k in CONCEPT_MARK_COLUMNS})
    return buf.getvalue()


def format_concept_marks_xlsx(concept_rows: list[dict[str, Any]]) -> bytes:
    """Create a single-sheet Excel workbook of GCP Concept Speak-Once marks."""
    return build_xlsx_workbook([("GCP Concepts Spoken", CONCEPT_MARK_COLUMNS, concept_rows)])


def build_arcade_mark_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    arcade_completions: list[dict[str, Any]],
    search_filter: str = "",
    passed_only: bool = False,
) -> list[dict[str, Any]]:
    """Build chronologically sorted rows of student Graded GCP Arcade Mini-Game marks."""
    acct_by_uid = {
        str(a.get("user_id") or a.get("_doc_id") or "").strip(): a
        for a in accounts
        if str(a.get("user_id") or a.get("_doc_id") or "").strip()
    }
    s_filter = search_filter.strip().lower()
    rows: list[dict[str, Any]] = []
    for ac in arcade_completions or []:
        uid = str(ac.get("user_id") or "").strip()
        if not uid:
            continue
        passed = bool(ac.get("passed"))
        if passed_only and not passed:
            continue
        prof = users_by_uid.get(uid) or {}
        acct = acct_by_uid.get(uid) or {}
        email = (
            str(ac.get("email") or prof.get("email") or acct.get("email") or "").strip().lower()
            or "(unknown)"
        )
        proj = str(acct.get("project_id") or "")
        gid = str(ac.get("game_id") or "")
        title = str(ac.get("title") or gid)
        best_rank = str(ac.get("best_rank") or ac.get("last_rank") or "")
        last_rank = str(ac.get("last_rank") or best_rank)
        if s_filter:
            haystack = " ".join((email, uid, proj, gid, title, best_rank)).lower()
            if s_filter not in haystack:
                continue
        rows.append(
            {
                "completed_at": str(ac.get("completed_at") or ac.get("updated_at") or ""),
                "trainer_email": email,
                "user_id": uid,
                "gcp_project_id": proj,
                "game_id": gid,
                "title": title,
                "passed": passed,
                "arcade_mark": int(ac.get("arcade_mark") or (1 if passed else 0)),
                "best_rank": best_rank,
                "best_score": int(ac.get("best_score") or ac.get("last_score") or 0),
                "last_rank": last_rank,
                "last_score": int(ac.get("last_score") or ac.get("best_score") or 0),
                "plays": int(ac.get("plays") or 1),
            }
        )
    rows.sort(key=lambda r: (str(r.get("completed_at") or ""), r.get("trainer_email") or ""), reverse=True)
    return rows


def format_arcade_marks_csv(rows: list[dict[str, Any]]) -> str:
    """Serialize GCP Arcade Mini-Game mark rows to spreadsheet-safe UTF-8 CSV."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(ARCADE_MARK_COLUMNS), extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: csv_safe_cell(row.get(k, "")) for k in ARCADE_MARK_COLUMNS})
    return buf.getvalue()


def format_arcade_marks_xlsx(arcade_rows: list[dict[str, Any]]) -> bytes:
    """Create a single-sheet Excel workbook of Graded GCP Arcade Mini-Game marks."""
    return build_xlsx_workbook([("GCP Arcade Marks", ARCADE_MARK_COLUMNS, arcade_rows)])


def format_gradebook_xlsx(
    *,
    summary_rows: list[dict[str, Any]],
    detailed_rows: list[dict[str, Any]],
    trial_rows: list[dict[str, Any]],
    oral_rows: list[dict[str, Any]] | None = None,
    concept_rows: list[dict[str, Any]] | None = None,
    arcade_rows: list[dict[str, Any]] | None = None,
    gemini_spend_rows: list[dict[str, Any]] | None = None,
) -> bytes:
    """Create a multi-sheet Excel workbook: Final Grades, Per-Task Marks, Oral Defense Marks, GCP Concepts Spoken, GCP Arcade Marks, Gemini Spend, and All Trials."""
    sheets: list[tuple[str, Sequence[str], list[dict[str, Any]]]] = [
        ("Final Grades", SUMMARY_COLUMNS, summary_rows),
        ("Per-Task Marks", DETAILED_COLUMNS, detailed_rows),
    ]
    if oral_rows:
        sheets.append(("Oral Defense Marks", ORAL_MARK_COLUMNS, list(oral_rows)))
    if concept_rows:
        sheets.append(("GCP Concepts Spoken", CONCEPT_MARK_COLUMNS, list(concept_rows)))
    if arcade_rows:
        sheets.append(("GCP Arcade Marks", ARCADE_MARK_COLUMNS, list(arcade_rows)))
    if gemini_spend_rows:
        sheets.append(("Gemini Spend", GEMINI_SPEND_COLUMNS, list(gemini_spend_rows)))
    sheets.append(("All Trials & Forensics", TRIAL_COLUMNS, trial_rows))
    return build_xlsx_workbook(sheets)


def format_oral_marks_xlsx(oral_rows: list[dict[str, Any]]) -> bytes:
    """Create a single-sheet Excel workbook of Oral Defense marks."""
    return build_xlsx_workbook([("Oral Defense Marks", ORAL_MARK_COLUMNS, oral_rows)])


def format_trials_xlsx(trial_rows: list[dict[str, Any]]) -> bytes:
    """Create a single-sheet Excel workbook of forensic trial attempts."""
    return build_xlsx_workbook([("All Trials & Forensics", TRIAL_COLUMNS, trial_rows)])
