"""Shared gradebook aggregation, player level computation, and CSV-safe export helpers."""
from __future__ import annotations

import csv
import io
import json
from typing import Any

SUMMARY_COLUMNS: tuple[str, ...] = (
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
    "score_pct",
    "first_try_aces",
    "total_trials",
    "passed_trials",
    "failed_trials",
    "pass_rate_pct",
    "hints_used",
    "avg_solve_sec",
    "anomaly_count",
    "anomaly_flags",
    "last_completed_at",
)

TRIAL_COLUMNS: tuple[str, ...] = (
    "recorded_at",
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "game",
    "task_id",
    "session_id",
    "trial_number",
    "outcome",
    "passed",
    "phase",
    "mark_awarded",
    "full_marks",
    "hint_used",
    "solve_duration_sec",
    "anomaly_flags",
    "error_summary",
    "report_object",
)

DETAILED_COLUMNS: tuple[str, ...] = (
    "trainer_email",
    "user_id",
    "gcp_project_id",
    "game",
    "task_id",
    "difficulty",
    "passed",
    "mark",
    "full_marks",
    "hint_used",
    "trials_used",
    "solve_duration_sec",
    "anomaly_flags",
    "completed_at",
    "report_object",
)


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

    tlogs = list(trial_logs_list or [])
    check_logs = [t for t in tlogs if str(t.get("outcome") or "") in {"passed", "failed"}]
    passed_trials = sum(1 for t in check_logs if t.get("passed"))
    failed_trials = sum(1 for t in check_logs if not t.get("passed"))
    total_trials = passed_trials + failed_trials
    # Fallback when historical marks predate trial_logs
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

    timestamps = [
        str(m.get("completed_at") or m.get("updated_at") or "").strip()
        for m in deduped
        if m.get("completed_at") or m.get("updated_at")
    ] + [
        str(t.get("recorded_at") or "").strip()
        for t in tlogs
        if t.get("recorded_at")
    ]
    last_completed = max(timestamps) if timestamps else ""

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

    return {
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
        "score_pct": score_pct,
        "first_try_aces": first_try_aces,
        "total_trials": total_trials,
        "passed_trials": passed_trials,
        "failed_trials": failed_trials,
        "pass_rate_pct": pass_rate_pct,
        "hints_used": hints_count,
        "avg_solve_sec": avg_solve_sec,
        "anomaly_count": len(anomalies),
        "anomaly_flags": ";".join(anomalies),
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
    catalog: dict[str, dict[str, dict[str, Any]]] | None = None,
    game_filter: str = "",
    email_filter: str = "",
    overall: bool = False,
    detailed: bool = False,
    include_empty: bool = True,
) -> list[dict[str, Any]]:
    """Aggregate trainer records into summary, overall, or detailed per-task gradebook rows."""
    pack_catalog = catalog or {}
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

    email_sub = email_filter.strip().lower()
    g_filter = game_filter.strip()

    def _uid_email(uid: str) -> str:
        rec = users_by_uid.get(uid) or {}
        em = str(rec.get("email") or "").strip().lower()
        if em:
            return em
        acct_em = str((acct_by_uid.get(uid) or {}).get("email") or "").strip().lower()
        return acct_em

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
            rows.append(
                {
                    "trainer_email": _uid_email(uid) or "(unknown)",
                    "user_id": uid,
                    "gcp_project_id": str(acct.get("project_id") or ""),
                    "game": game,
                    "task_id": tid,
                    "difficulty": str(task_meta.get("difficulty") or ""),
                    "passed": bool(m.get("passed")),
                    "mark": int(m.get("mark") or 0),
                    "full_marks": int(m.get("full_marks") or task_meta.get("full_marks") or 20),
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
        rows.sort(key=lambda r: (r["trainer_email"], r["game"], r["task_id"]))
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
            )
            if (
                include_empty
                or row["caught_count"] > 0
                or row["xp_earned"] > 0
                or row["total_trials"] > 0
                or row["hints_used"] > 0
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
                    )
                )

    summary_rows.sort(
        key=lambda r: (
            r["game"],
            -int(r["xp_earned"]),
            -int(r["caught_count"]),
            r["trainer_email"],
        )
    )
    return summary_rows


def build_trial_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    trial_logs: list[dict[str, Any]],
    game_filter: str = "",
    outcome_filter: str = "",
    search_filter: str = "",
    user_id_filter: str = "",
) -> list[dict[str, Any]]:
    """Build chronologically sorted per-trial audit rows (every pass, fail, setup_failed, skip)."""
    acct_by_uid = {
        str(a.get("user_id") or a.get("_doc_id") or "").strip(): a
        for a in accounts
        if str(a.get("user_id") or a.get("_doc_id") or "").strip()
    }
    g_filter = game_filter.strip()
    o_filter = outcome_filter.strip().lower()
    s_filter = search_filter.strip().lower()
    u_filter = user_id_filter.strip()

    rows: list[dict[str, Any]] = []
    for t in trial_logs:
        uid = str(t.get("user_id") or "").strip()
        game = str(t.get("game") or "").strip()
        outcome = str(t.get("outcome") or ("passed" if t.get("passed") else "failed")).strip().lower()
        if u_filter and uid != u_filter:
            continue
        if g_filter and game != g_filter:
            continue
        if o_filter and outcome != o_filter:
            continue

        prof = users_by_uid.get(uid) or {}
        acct = acct_by_uid.get(uid) or {}
        email = str(prof.get("email") or acct.get("email") or "").strip().lower() or "(unknown)"
        proj = str(t.get("target_project_id") or acct.get("project_id") or "")
        tid = str(t.get("task_id") or "")
        err_sum = str(t.get("error_summary") or "")
        if s_filter:
            haystack = " ".join((email, uid, proj, game, tid, err_sum)).lower()
            if s_filter not in haystack:
                continue

        anomalies = [str(f) for f in (t.get("anomaly_flags") or []) if f]
        rows.append(
            {
                "trial_id": str(t.get("trial_id") or ""),
                "recorded_at": str(t.get("recorded_at") or ""),
                "trainer_email": email,
                "user_id": uid,
                "gcp_project_id": proj,
                "game": game,
                "task_id": tid,
                "session_id": str(t.get("session_id") or ""),
                "trial_number": int(t.get("trial_number") or 0),
                "outcome": outcome,
                "passed": bool(t.get("passed")),
                "phase": str(t.get("phase") or "check"),
                "mark_awarded": int(t.get("mark_awarded") or 0),
                "full_marks": int(t.get("full_marks") or 20),
                "hint_used": bool(t.get("hint_used")),
                "solve_duration_sec": (
                    round(float(t["solve_duration_sec"]), 2)
                    if t.get("solve_duration_sec") is not None
                    else ""
                ),
                "anomaly_flags": ";".join(anomalies),
                "error_summary": err_sum,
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
    """Serialize trial log rows to spreadsheet-safe UTF-8 CSV."""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(TRIAL_COLUMNS), extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: csv_safe_cell(row.get(k, "")) for k in TRIAL_COLUMNS})
    return buf.getvalue()


def format_rows_json(rows: list[dict[str, Any]]) -> str:
    return json.dumps(rows, indent=2, sort_keys=False) + "\n"
