"""Zero-dependency instructor CLI to export time-ranked grades, forensic trials, and Excel (.xlsx) workbooks.

Uses Python 3 stdlib + `gcloud auth print-access-token` (no pip dependencies required).
Supports Excel (.xlsx 3-sheet workbook), CSV, JSON, and Markdown exports per game
(game01, game02, game03, ...), overall cross-game summaries, per-task completion-time
rankings, and per-trial forensic logs pointing to GCS Pytest reports/logs.
"""
from __future__ import annotations

import argparse
from datetime import datetime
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

_REPO_ROOT = Path(__file__).resolve().parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from src.platform_api.grades import (  # noqa: E402
    DETAILED_COLUMNS,
    SUMMARY_COLUMNS,
    TRIAL_COLUMNS,
    build_grade_rows,
    build_trial_rows as _build_trial_rows_core,
    compute_error_signature,
    compute_player_level,
    compute_task_completion_ranks,
    compute_task_time_bonus,
    compute_trainer_rank,
    csv_safe_cell as _csv_safe,
    format_gradebook_xlsx,
    format_rows_csv,
    format_rows_json,
    format_trials_csv,
    format_trials_xlsx,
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
                    "full_marks": int(meta.get("full_marks") or meta.get("marks") or 20),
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


def build_trial_rows(
    *,
    users_by_uid: dict[str, dict[str, Any]],
    accounts: list[dict[str, Any]],
    trial_logs: list[dict[str, Any]],
    catalog: dict[str, dict[str, dict[str, Any]]] | None = None,
    game_filter: str = "",
    email_filter: str = "",
    outcome_filter: str = "",
    flagged_only: bool = False,
) -> list[dict[str, Any]]:
    """Build forensic per-trial rows (delegates to shared grades.py engine)."""
    return _build_trial_rows_core(
        users_by_uid=users_by_uid,
        accounts=accounts,
        trial_logs=trial_logs,
        catalog=catalog,
        game_filter=game_filter,
        outcome_filter=outcome_filter,
        search_filter=email_filter,
        flagged_only=flagged_only,
    )


def format_rows(
    rows: list[dict[str, Any]], *, fmt: str, detailed: bool = False, trials: bool = False
) -> str:
    """Serialize grade or trial rows to CSV, JSON, or Markdown table."""
    if fmt == "json":
        return format_rows_json(rows)
    if fmt == "csv":
        return format_trials_csv(rows) if trials else format_rows_csv(rows, detailed=detailed)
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
                "forensic_flags",
                "log_object",
                "report_object",
            )
        elif detailed:
            md_cols = (
                "trainer_email",
                "game",
                "task_id",
                "passed",
                "task_completion_rank",
                "mark",
                "task_time_bonus",
                "task_final_score",
                "hint_used",
                "trials_used",
                "solve_duration_sec",
                "anomaly_flags",
            )
        else:
            md_cols = (
                "game_rank",
                "trainer_email",
                "game",
                "player_level",
                "trainer_rank",
                "gcp_project_id",
                "caught_count",
                "total_tasks",
                "xp_earned",
                "time_bonus_marks",
                "final_ranked_score",
                "avg_task_rank",
                "passed_trials",
                "failed_trials",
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
    raise ValueError(f"Unsupported text format: {fmt}")


def _fetch_raw_snapshot(
    *,
    project_id: str,
    packs_dirs: list[Path] | None = None,
    token: str | None = None,
    http_json: Callable[..., tuple[int, Any]] = _default_http_json,
    trials_only: bool = False,
) -> dict[str, Any]:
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
    catalog = load_local_pack_catalog(packs_dirs or [])
    if trials_only:
        return {
            "users_by_uid": users_by_uid,
            "accounts": accounts,
            "trial_logs": trial_logs,
            "marks": [],
            "hints_used": [],
            "project_history": [],
            "catalog": catalog,
        }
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
    return {
        "users_by_uid": users_by_uid,
        "accounts": accounts,
        "trial_logs": trial_logs,
        "marks": marks,
        "hints_used": hints_used,
        "project_history": project_history,
        "catalog": catalog,
    }


def export_grades(
    *,
    project_id: str,
    game: str = "",
    email: str = "",
    overall: bool = False,
    detailed: bool = False,
    trials: bool = False,
    outcome: str = "",
    flagged_only: bool = False,
    time_bonus_weight: float = 0.25,
    include_empty: bool = True,
    packs_dirs: list[Path] | None = None,
    token: str | None = None,
    http_json: Callable[..., tuple[int, Any]] = _default_http_json,
) -> list[dict[str, Any]]:
    """Fetch Firestore + Identity Platform data and return aggregated grade or trial rows."""
    snap = _fetch_raw_snapshot(
        project_id=project_id,
        packs_dirs=packs_dirs,
        token=token,
        http_json=http_json,
        trials_only=trials,
    )
    if trials:
        return build_trial_rows(
            users_by_uid=snap["users_by_uid"],
            accounts=snap["accounts"],
            trial_logs=snap["trial_logs"],
            catalog=snap["catalog"],
            game_filter=game,
            email_filter=email,
            outcome_filter=outcome,
            flagged_only=flagged_only,
        )
    return build_grade_rows(
        users_by_uid=snap["users_by_uid"],
        accounts=snap["accounts"],
        marks=snap["marks"],
        hints_used=snap["hints_used"],
        project_history=snap["project_history"],
        trial_logs=snap["trial_logs"],
        catalog=snap["catalog"],
        game_filter=game,
        email_filter=email,
        overall=overall,
        detailed=detailed,
        include_empty=include_empty,
        time_bonus_weight=time_bonus_weight,
    )


def export_grades_xlsx(
    *,
    project_id: str,
    game: str = "",
    email: str = "",
    overall: bool = False,
    trials: bool = False,
    outcome: str = "",
    flagged_only: bool = False,
    time_bonus_weight: float = 0.25,
    include_empty: bool = True,
    packs_dirs: list[Path] | None = None,
    token: str | None = None,
    http_json: Callable[..., tuple[int, Any]] = _default_http_json,
) -> tuple[bytes, int]:
    """Fetch data once and build a native .xlsx Excel workbook (3-sheet gradebook or trials sheet)."""
    snap = _fetch_raw_snapshot(
        project_id=project_id,
        packs_dirs=packs_dirs,
        token=token,
        http_json=http_json,
        trials_only=trials,
    )
    trial_rows = build_trial_rows(
        users_by_uid=snap["users_by_uid"],
        accounts=snap["accounts"],
        trial_logs=snap["trial_logs"],
        catalog=snap["catalog"],
        game_filter=game,
        email_filter=email,
        outcome_filter=outcome,
        flagged_only=flagged_only,
    )
    if trials:
        return format_trials_xlsx(trial_rows), len(trial_rows)

    summary_rows = build_grade_rows(
        users_by_uid=snap["users_by_uid"],
        accounts=snap["accounts"],
        marks=snap["marks"],
        hints_used=snap["hints_used"],
        project_history=snap["project_history"],
        trial_logs=snap["trial_logs"],
        catalog=snap["catalog"],
        game_filter=game,
        email_filter=email,
        overall=overall,
        detailed=False,
        include_empty=include_empty,
        time_bonus_weight=time_bonus_weight,
    )
    detailed_rows = build_grade_rows(
        users_by_uid=snap["users_by_uid"],
        accounts=snap["accounts"],
        marks=snap["marks"],
        hints_used=snap["hints_used"],
        project_history=snap["project_history"],
        trial_logs=snap["trial_logs"],
        catalog=snap["catalog"],
        game_filter=game,
        email_filter=email,
        overall=False,
        detailed=True,
        include_empty=include_empty,
        time_bonus_weight=time_bonus_weight,
    )
    xlsx_bytes = format_gradebook_xlsx(
        summary_rows=summary_rows,
        detailed_rows=detailed_rows,
        trial_rows=trial_rows,
    )
    return xlsx_bytes, len(summary_rows)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Export completion-time ranked student grades, forensic trials, and multi-sheet "
            "Excel (.xlsx) workbooks from Firestore + Identity Platform (zero pip dependencies)."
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
        help="Export every individual student trial attempt (pass, fail, setup fail, skip) with forensic flags.",
    )
    parser.add_argument(
        "--outcome",
        default="",
        choices=("", "passed", "failed", "setup_failed", "ungraded", "skipped"),
        help="Optional outcome filter when --trials is set.",
    )
    parser.add_argument(
        "--flagged-only",
        action="store_true",
        help="When --trials is set, export only rows carrying forensic flags.",
    )
    parser.add_argument(
        "--time-bonus-weight",
        type=float,
        default=0.25,
        help="Max completion-time ranking bonus weight for 1st finisher per task (default: 0.25 = +25%%).",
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
        choices=("xlsx", "csv", "json", "markdown"),
        default="csv",
        help="Output format: xlsx (3-sheet Excel workbook), csv, json, or markdown (default: csv).",
    )
    parser.add_argument(
        "--output",
        default="",
        help="Output file path (required for --format xlsx; prints to stdout otherwise).",
    )
    args = parser.parse_args(argv)

    if not args.project_id:
        parser.error("--project-id (or GCP_HOST_PROJECT_ID) is required.")

    if args.format == "xlsx":
        out_path = Path(args.output or f"gcp_rpg_gradebook_{args.game or 'all'}.xlsx")
        xlsx_bytes, row_count = export_grades_xlsx(
            project_id=args.project_id,
            game=args.game,
            email=args.email,
            overall=args.overall,
            trials=args.trials,
            outcome=args.outcome,
            flagged_only=args.flagged_only,
            time_bonus_weight=args.time_bonus_weight,
            include_empty=not args.active_only,
            packs_dirs=[Path(p) for p in args.packs_dir],
        )
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(xlsx_bytes)
        print(
            f"Exported Excel workbook ({row_count} primary rows) to {out_path} "
            f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}]",
            file=sys.stderr,
        )
        return 0

    rows = export_grades(
        project_id=args.project_id,
        game=args.game,
        email=args.email,
        overall=args.overall,
        detailed=args.detailed,
        trials=args.trials,
        outcome=args.outcome,
        flagged_only=args.flagged_only,
        time_bonus_weight=args.time_bonus_weight,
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
