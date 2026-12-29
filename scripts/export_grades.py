"""Zero-dependency instructor CLI to export player grades, XP, and levels from Firestore + Identity Platform.

Uses Python 3 stdlib + `gcloud auth print-access-token` (no pip dependencies required).
Supports CSV, JSON, and Markdown exports per game (game01, game02, game03, ...),
overall cross-game summaries, and per-task detailed audit logs.
"""
from __future__ import annotations

import argparse
import csv
from datetime import datetime
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from typing import Any, Callable
import urllib.error
import urllib.parse
import urllib.request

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


def _get_access_token() -> str:
    env_token = os.getenv("CLOUDSDK_AUTH_ACCESS_TOKEN", "").strip()
    if env_token:
        return env_token
    gcloud_exe = shutil.which("gcloud") or shutil.which("gcloud.cmd") or "gcloud"
    proc = subprocess.run(
        [gcloud_exe, "auth", "print-access-token"],
        capture_output=True,
        text=True,
        check=True,
    )
    token = proc.stdout.strip()
    if not token:
        raise RuntimeError("Empty access token from gcloud auth print-access-token")
    return token


def _default_http_json(
    url: str,
    *,
    token: str,
    project_id: str,
    method: str = "GET",
    payload: dict[str, Any] | None = None,
) -> tuple[int, Any]:
    headers = {
        "Authorization": f"Bearer {token}",
        "X-Goog-User-Project": project_id,
        "Content-Type": "application/json",
    }
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, (json.loads(raw) if raw.strip() else {})
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = body
        return exc.code, parsed


def decode_firestore_value(val: dict[str, Any]) -> Any:
    """Convert a Firestore REST API typed Value object into a plain Python value."""
    if not isinstance(val, dict):
        return val
    if "stringValue" in val:
        return str(val["stringValue"])
    if "integerValue" in val:
        try:
            return int(val["integerValue"])
        except (TypeError, ValueError):
            return 0
    if "doubleValue" in val:
        try:
            return float(val["doubleValue"])
        except (TypeError, ValueError):
            return 0.0
    if "booleanValue" in val:
        return bool(val["booleanValue"])
    if "nullValue" in val:
        return None
    if "timestampValue" in val:
        return str(val["timestampValue"])
    if "arrayValue" in val:
        raw_vals = (val.get("arrayValue") or {}).get("values") or []
        return [decode_firestore_value(item) for item in raw_vals]
    if "mapValue" in val:
        fields = (val.get("mapValue") or {}).get("fields") or {}
        return {k: decode_firestore_value(v) for k, v in fields.items()}
    return None


def decode_firestore_doc(doc: dict[str, Any]) -> dict[str, Any]:
    """Decode a Firestore REST document into a plain dict with `_doc_id`."""
    fields = doc.get("fields") or {}
    out = {k: decode_firestore_value(v) for k, v in fields.items()}
    name = str(doc.get("name") or "")
    if name:
        out["_doc_id"] = name.rsplit("/", 1)[-1]
    return out


def list_firestore_collection(
    *,
    project_id: str,
    collection_id: str,
    token: str,
    http_json: Callable[..., tuple[int, Any]] = _default_http_json,
) -> list[dict[str, Any]]:
    """List and decode all documents in a Firestore collection with pagination."""
    base = (
        f"https://firestore.googleapis.com/v1/projects/{project_id}"
        f"/databases/(default)/documents/{urllib.parse.quote(collection_id, safe='')}"
    )
    docs: list[dict[str, Any]] = []
    page_token = ""
    while True:
        params: dict[str, str] = {"pageSize": "300"}
        if page_token:
            params["pageToken"] = page_token
        url = f"{base}?{urllib.parse.urlencode(params)}"
        status, data = http_json(url, token=token, project_id=project_id, method="GET")
        if status == 404:
            return []
        if status != 200 or not isinstance(data, dict):
            raise RuntimeError(f"Firestore list {collection_id} failed ({status}): {data}")
        for raw_doc in data.get("documents") or []:
            if isinstance(raw_doc, dict):
                docs.append(decode_firestore_doc(raw_doc))
        page_token = str(data.get("nextPageToken") or "").strip()
        if not page_token:
            break
    return docs


def list_identity_users(
    *,
    project_id: str,
    token: str,
    http_json: Callable[..., tuple[int, Any]] = _default_http_json,
) -> dict[str, dict[str, Any]]:
    """Fetch Identity Platform / Firebase Auth users mapped by UID (`localId`)."""
    base = f"https://identitytoolkit.googleapis.com/v1/projects/{project_id}/accounts:batchGet"
    users_by_uid: dict[str, dict[str, Any]] = {}
    page_token = ""
    while True:
        params: dict[str, str] = {"maxResults": "500"}
        if page_token:
            params["nextPageToken"] = page_token
        url = f"{base}?{urllib.parse.urlencode(params)}"
        status, data = http_json(url, token=token, project_id=project_id, method="GET")
        if status in {403, 404}:
            print(
                f"Warning: Identity Platform user lookup returned {status}; falling back to UIDs.",
                file=sys.stderr,
            )
            return users_by_uid
        if status != 200 or not isinstance(data, dict):
            raise RuntimeError(f"Identity Platform accounts:batchGet failed ({status}): {data}")
        for u in data.get("users") or []:
            uid = str(u.get("localId") or "").strip()
            if not uid:
                continue
            users_by_uid[uid] = {
                "user_id": uid,
                "email": str(u.get("email") or "").strip().lower(),
                "display_name": str(u.get("displayName") or "").strip(),
                "disabled": bool(u.get("disabled")),
            }
        page_token = str(data.get("nextPageToken") or "").strip()
        if not page_token:
            break
    return users_by_uid


def load_local_pack_catalog(packs_dirs: list[Path]) -> dict[str, dict[str, dict[str, Any]]]:
    """Scan local game pack folders (`game01`, `game02`, ...) for task counts, max XP & difficulties."""
    catalog: dict[str, dict[str, dict[str, Any]]] = {}
    for root in packs_dirs:
        if not root.is_dir():
            continue
        # Allow passing either a parent dir containing game01/game02 OR a single pack dir directly
        candidates = [root] if (root / "game_manifest.json").exists() else sorted(root.iterdir())
        for game_dir in candidates:
            if not game_dir.is_dir():
                continue
            tasks_meta: dict[str, dict[str, Any]] = {}
            for task_dir in sorted(game_dir.iterdir()):
                meta_path = task_dir / "metadata.json"
                if not task_dir.is_dir() or not meta_path.exists():
                    continue
                try:
                    meta = json.loads(meta_path.read_text(encoding="utf-8"))
                except Exception:
                    continue
                tasks_meta[task_dir.name] = {
                    "task_id": task_dir.name,
                    "difficulty": str(meta.get("difficulty") or "beginner").lower(),
                    "full_marks": int(meta.get("full_marks") or 20),
                }
            if tasks_meta:
                game_id = game_dir.name
                manifest_path = game_dir / "game_manifest.json"
                if manifest_path.exists():
                    try:
                        m = json.loads(manifest_path.read_text(encoding="utf-8"))
                        if isinstance(m.get("game"), str) and m["game"].strip():
                            game_id = m["game"].strip()
                    except Exception:
                        pass
                catalog[game_id] = tasks_meta
    return catalog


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


def _csv_safe(value: Any) -> Any:
    """Prevent spreadsheet formula injection when exporting CSV cells."""
    if isinstance(value, str) and value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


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
    """Aggregate raw Firestore + Identity Platform records into gradebook rows."""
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
        return str(rec.get("email") or "").strip().lower()

    def _matches_email(uid: str) -> bool:
        if not email_sub:
            return True
        em = _uid_email(uid)
        return email_sub in em or email_sub in uid.lower()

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
        rows.sort(
            key=lambda r: (
                r["trainer_email"],
                r["game"],
                r["task_id"],
            )
        )
        return rows

    # Group marks by (uid, game)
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

    if g_filter:
        target_games = [g_filter]
    else:
        target_games = sorted(observed_games)

    summary_rows: list[dict[str, Any]] = []

    for uid in filtered_uids:
        email = _uid_email(uid) or "(unknown)"
        acct = acct_by_uid.get(uid) or {}
        current_proj = str(acct.get("project_id") or "")
        hist_projects = sorted(set(hist_by_uid.get(uid) or []) | ({current_proj} if current_proj else set()))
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
                row = _aggregate_row(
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
                summary_rows.append(row)

    summary_rows.sort(
        key=lambda r: (
            r["game"],
            -int(r["xp_earned"]),
            -int(r["caught_count"]),
            r["trainer_email"],
        )
    )
    return summary_rows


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
    # Deduplicate marks by (game, task_id) keeping highest XP / passed record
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


def build_trial_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    trial_logs: list[dict[str, Any]],
    game_filter: str = "",
    email_filter: str = "",
    outcome_filter: str = "",
) -> list[dict[str, Any]]:
    acct_by_uid = {
        str(a.get("user_id") or a.get("_doc_id") or "").strip(): a
        for a in accounts
        if str(a.get("user_id") or a.get("_doc_id") or "").strip()
    }
    g_filter = game_filter.strip()
    e_filter = email_filter.strip().lower()
    o_filter = outcome_filter.strip().lower()
    rows: list[dict[str, Any]] = []
    for t in trial_logs:
        uid = str(t.get("user_id") or "").strip()
        game = str(t.get("game") or "").strip()
        outcome = str(t.get("outcome") or ("passed" if t.get("passed") else "failed")).strip().lower()
        if g_filter and game != g_filter:
            continue
        if o_filter and outcome != o_filter:
            continue
        em = str((users_by_uid.get(uid) or {}).get("email") or "").strip().lower() or "(unknown)"
        if e_filter and e_filter not in em and e_filter not in uid.lower():
            continue
        acct = acct_by_uid.get(uid) or {}
        rows.append(
            {
                "recorded_at": str(t.get("recorded_at") or ""),
                "trainer_email": em,
                "user_id": uid,
                "gcp_project_id": str(t.get("target_project_id") or acct.get("project_id") or ""),
                "game": game,
                "task_id": str(t.get("task_id") or ""),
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
                "anomaly_flags": ";".join(str(f) for f in (t.get("anomaly_flags") or []) if f),
                "error_summary": str(t.get("error_summary") or ""),
                "report_object": str(t.get("report_object") or ""),
            }
        )
    rows.sort(key=lambda r: str(r.get("recorded_at") or ""), reverse=True)
    return rows


def format_rows(
    rows: list[dict[str, Any]], *, fmt: str, detailed: bool = False, trials: bool = False
) -> str:
    """Serialize grade or trial rows to CSV, JSON, or Markdown table."""
    columns = TRIAL_COLUMNS if trials else (DETAILED_COLUMNS if detailed else SUMMARY_COLUMNS)
    if fmt == "json":
        return json.dumps(rows, indent=2, sort_keys=False) + "\n"
    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.DictWriter(buf, fieldnames=list(columns), extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({k: _csv_safe(row.get(k, "")) for k in columns})
        return buf.getvalue()
    if fmt == "markdown":
        if trials:
            md_cols = (
                "recorded_at",
                "trainer_email",
                "game",
                "task_id",
                "trial_number",
                "outcome",
                "mark_awarded",
                "solve_duration_sec",
                "report_object",
            )
        elif detailed:
            md_cols = (
                "trainer_email",
                "game",
                "task_id",
                "passed",
                "mark",
                "full_marks",
                "hint_used",
                "trials_used",
                "solve_duration_sec",
                "anomaly_flags",
            )
        else:
            md_cols = (
                "trainer_email",
                "game",
                "player_level",
                "trainer_rank",
                "gcp_project_id",
                "caught_count",
                "total_tasks",
                "xp_earned",
                "passed_trials",
                "failed_trials",
                "first_try_aces",
                "hints_used",
                "anomaly_count",
            )
        header = "| " + " | ".join(md_cols) + " |"
        sep = "| " + " | ".join("---" for _ in md_cols) + " |"
        lines = [header, sep]
        for row in rows:
            cells = [str(row.get(c, "")).replace("|", "\\|") for c in md_cols]
            lines.append("| " + " | ".join(cells) + " |")
        return "\n".join(lines) + "\n"
    raise ValueError(f"Unsupported format: {fmt}")


def export_grades(
    *,
    project_id: str,
    game: str = "",
    email: str = "",
    overall: bool = False,
    detailed: bool = False,
    trials: bool = False,
    outcome: str = "",
    include_empty: bool = True,
    packs_dirs: list[Path] | None = None,
    token: str | None = None,
    http_json: Callable[..., tuple[int, Any]] = _default_http_json,
) -> list[dict[str, Any]]:
    """Fetch Firestore + Identity Platform data and return aggregated grade or trial rows."""
    auth_token = token or _get_access_token()
    users_by_uid = list_identity_users(
        project_id=project_id, token=auth_token, http_json=http_json
    )
    accounts = list_firestore_collection(
        project_id=project_id, collection_id="accounts", token=auth_token, http_json=http_json
    )
    trial_logs = list_firestore_collection(
        project_id=project_id, collection_id="trial_logs", token=auth_token, http_json=http_json
    )
    if trials:
        return build_trial_rows(
            users_by_uid=users_by_uid,
            accounts=accounts,
            trial_logs=trial_logs,
            game_filter=game,
            email_filter=email,
            outcome_filter=outcome,
        )
    marks = list_firestore_collection(
        project_id=project_id, collection_id="marks", token=auth_token, http_json=http_json
    )
    hints_used = list_firestore_collection(
        project_id=project_id, collection_id="hints_used", token=auth_token, http_json=http_json
    )
    project_history = list_firestore_collection(
        project_id=project_id,
        collection_id="project_history",
        token=auth_token,
        http_json=http_json,
    )
    catalog = load_local_pack_catalog(packs_dirs or [])
    return build_grade_rows(
        users_by_uid=users_by_uid,
        accounts=accounts,
        marks=marks,
        hints_used=hints_used,
        project_history=project_history,
        trial_logs=trial_logs,
        catalog=catalog,
        game_filter=game,
        email_filter=email,
        overall=overall,
        detailed=detailed,
        include_empty=include_empty,
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Export student grades, XP, player levels, hints, and anomaly flags "
            "from Firestore + Identity Platform (zero pip dependencies)."
        )
    )
    parser.add_argument(
        "--project-id",
        "--project",
        dest="project_id",
        default=os.getenv("GCP_HOST_PROJECT_ID", ""),
        help="Host GCP project ID.",
    )
    parser.add_argument(
        "--game",
        default="",
        help="Filter to a specific game pack (e.g. game01, game02, game03).",
    )
    parser.add_argument(
        "--email",
        default="",
        help="Filter trainers whose email or UID contains this substring.",
    )
    parser.add_argument(
        "--overall",
        action="store_true",
        help="Aggregate each trainer across all games into one overall row (game=ALL).",
    )
    parser.add_argument(
        "--detailed",
        action="store_true",
        help="Export one row per (trainer, game, task_id) instead of summary totals.",
    )
    parser.add_argument(
        "--trials",
        action="store_true",
        help="Export every individual student trial attempt (both passed and failed, plus setup failures and skips).",
    )
    parser.add_argument(
        "--outcome",
        default="",
        choices=("", "passed", "failed", "setup_failed", "skipped"),
        help="Optional outcome filter when --trials is set.",
    )
    parser.add_argument(
        "--active-only",
        action="store_true",
        help="Omit registered trainers who have no marks, hints, or linked GCP project yet.",
    )
    parser.add_argument(
        "--packs-dir",
        action="append",
        default=[],
        help="Optional local task pack root(s) to compute total_tasks, max_xp, and completion_pct.",
    )
    parser.add_argument(
        "--format",
        choices=("csv", "json", "markdown"),
        default="csv",
        help="Output format (default: csv).",
    )
    parser.add_argument(
        "--output",
        default="",
        help="Output file path (prints to stdout when omitted).",
    )
    args = parser.parse_args(argv)

    if not args.project_id:
        parser.error("--project-id (or GCP_HOST_PROJECT_ID) is required.")

    rows = export_grades(
        project_id=args.project_id,
        game=args.game,
        email=args.email,
        overall=args.overall,
        detailed=args.detailed,
        trials=args.trials,
        outcome=args.outcome,
        include_empty=not args.active_only,
        packs_dirs=[Path(p) for p in args.packs_dir],
    )
    rendered = format_rows(rows, fmt=args.format, detailed=args.detailed, trials=args.trials)
    if args.output:
        out_path = Path(args.output)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(rendered, encoding="utf-8")
        print(
            f"Exported {len(rows)} rows ({args.format}) to {out_path} "
            f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}]",
            file=sys.stderr,
        )
    else:
        sys.stdout.write(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
