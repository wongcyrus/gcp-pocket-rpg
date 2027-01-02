"""CLI helper for instructors/demos to reset a trainer's Firestore state (unlink GCP project & clear progress).

Uses Python 3 stdlib + `gcloud auth print-access-token` (zero third-party dependencies).
By default this preserves the trainer's Identity Platform login so they can immediately
sign in again and walk through Step 1 (Connect GCP Project via Cloud Shell) from scratch.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

_PROGRESS_COLLECTIONS: tuple[str, ...] = (
    "marks",
    "sessions",
    "hints_used",
    "discovered",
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


def _http_json(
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
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, (json.loads(raw) if raw.strip() else {})
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = body
        return exc.code, parsed


def lookup_trainer_uid(*, project_id: str, email: str, token: str) -> str:
    """Resolve a trainer's Firebase / Identity Platform UID from their email."""
    url = f"https://identitytoolkit.googleapis.com/v1/projects/{project_id}/accounts:lookup"
    status, data = _http_json(
        url,
        token=token,
        project_id=project_id,
        method="POST",
        payload={"email": [email.strip().lower()]},
    )
    if status != 200 or not isinstance(data, dict):
        raise RuntimeError(f"Identity Toolkit lookup failed ({status}): {data}")
    users = data.get("users") or []
    if not users:
        raise LookupError(f"Trainer account not found in Identity Platform: {email}")
    uid = str(users[0].get("localId") or "").strip()
    if not uid:
        raise RuntimeError(f"Missing localId in Identity Toolkit lookup response for {email}")
    return uid


def delete_auth_account(*, project_id: str, uid: str, token: str) -> None:
    """Delete a trainer's Identity Platform user record (only when --delete-auth is passed)."""
    url = f"https://identitytoolkit.googleapis.com/v1/projects/{project_id}/accounts:delete"
    status, data = _http_json(
        url,
        token=token,
        project_id=project_id,
        method="POST",
        payload={"localId": uid},
    )
    if status != 200:
        raise RuntimeError(f"Identity Toolkit delete failed ({status}): {data}")


def _list_collection_doc_names(
    *,
    project_id: str,
    collection_id: str,
    uid: str,
    token: str,
    field_path: str = "user_id",
) -> list[str]:
    base = f"https://firestore.googleapis.com/v1/projects/{project_id}/databases/(default)/documents"
    query = {
        "structuredQuery": {
            "from": [{"collectionId": collection_id}],
            "where": {
                "fieldFilter": {
                    "field": {"fieldPath": field_path},
                    "op": "EQUAL",
                    "value": {"stringValue": uid},
                }
            },
        }
    }
    status, data = _http_json(
        f"{base}:runQuery",
        token=token,
        project_id=project_id,
        method="POST",
        payload=query,
    )
    if status != 200 or not isinstance(data, list):
        raise RuntimeError(f"Firestore query on {collection_id} failed ({status}): {data}")
    names: list[str] = []
    for row in data:
        if isinstance(row, dict) and isinstance(row.get("document"), dict):
            name = str(row["document"].get("name") or "").strip()
            if name:
                names.append(name)
    return names


def _delete_firestore_doc(*, doc_name: str, project_id: str, token: str) -> bool:
    safe_path = urllib.parse.quote(doc_name, safe="/:()-_")
    url = f"https://firestore.googleapis.com/v1/{safe_path}"
    status, data = _http_json(url, token=token, project_id=project_id, method="DELETE")
    if status == 404:
        return False
    if status != 200:
        raise RuntimeError(f"Firestore delete failed for {doc_name} ({status}): {data}")
    return True


def reset_trainer(
    *,
    project_id: str,
    email: str = "",
    uid: str = "",
    keep_account: bool = False,
    clear_project_history: bool = False,
    delete_auth: bool = False,
    dry_run: bool = False,
    token: str | None = None,
) -> dict[str, Any]:
    """Reset a trainer's Firestore state (and optionally Identity Platform account).

    Preserves permanent `project_history` records by default so other trainers cannot
    reuse historical projects; pass `clear_project_history=True` only to release demo projects.
    """
    auth_token = token or _get_access_token()
    resolved_uid = uid.strip() or lookup_trainer_uid(
        project_id=project_id, email=email, token=auth_token
    )

    base = f"https://firestore.googleapis.com/v1/projects/{project_id}/databases/(default)/documents"
    summary: dict[str, Any] = {
        "uid": resolved_uid,
        "email": email.strip().lower(),
        "dry_run": dry_run,
        "deleted": {
            "accounts": 0,
            "marks": 0,
            "sessions": 0,
            "hints_used": 0,
            "discovered": 0,
            "project_history": 0,
        },
        "auth_deleted": False,
    }

    if not keep_account:
        for col_name in ("accounts", "trainer_profiles"):
            doc_name = f"projects/{project_id}/databases/(default)/documents/{col_name}/{resolved_uid}"
            status, _ = _http_json(
                f"{base}/{col_name}/{urllib.parse.quote(resolved_uid, safe='')}",
                token=auth_token,
                project_id=project_id,
                method="GET",
            )
            if status == 200:
                if not dry_run:
                    _delete_firestore_doc(
                        doc_name=doc_name, project_id=project_id, token=auth_token
                    )
                if col_name == "accounts":
                    summary["deleted"]["accounts"] = 1
            elif status != 404:
                raise RuntimeError(f"Firestore GET {col_name}/{resolved_uid} failed ({status})")

    for col in _PROGRESS_COLLECTIONS:
        doc_names = _list_collection_doc_names(
            project_id=project_id, collection_id=col, uid=resolved_uid, token=auth_token
        )
        for doc_name in doc_names:
            if not dry_run:
                _delete_firestore_doc(doc_name=doc_name, project_id=project_id, token=auth_token)
            summary["deleted"][col] += 1

    if clear_project_history:
        hist_docs = _list_collection_doc_names(
            project_id=project_id,
            collection_id="project_history",
            uid=resolved_uid,
            token=auth_token,
            field_path="owner_user_id",
        )
        for doc_name in hist_docs:
            if not dry_run:
                _delete_firestore_doc(doc_name=doc_name, project_id=project_id, token=auth_token)
            summary["deleted"]["project_history"] += 1

    if delete_auth:
        if not dry_run:
            delete_auth_account(project_id=project_id, uid=resolved_uid, token=auth_token)
        summary["auth_deleted"] = True

    return summary


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Reset a trainer's Firestore state (unlink GCP project & clear progress) "
            "while preserving their Identity Platform login by default."
        )
    )
    parser.add_argument(
        "--project-id",
        default=os.getenv("GCP_HOST_PROJECT_ID", ""),
        help="Host GCP project ID.",
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--email", help="Trainer email address.")
    group.add_argument("--uid", help="Trainer Firebase/Identity Platform UID.")
    parser.add_argument(
        "--keep-account",
        action="store_true",
        help="Keep the linked GCP project binding in Firestore (only clear progress).",
    )
    parser.add_argument(
        "--clear-project-history",
        action="store_true",
        help="Also release this trainer's permanent project_history entries (off by default to prevent cross-student reuse).",
    )
    parser.add_argument(
        "--delete-auth",
        action="store_true",
        help="Also delete the trainer's Identity Platform auth user (off by default).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview what would be deleted without modifying Firestore or Identity Platform.",
    )
    args = parser.parse_args(argv)

    if not args.project_id:
        parser.error("--project-id (or GCP_HOST_PROJECT_ID) is required.")

    summary = reset_trainer(
        project_id=args.project_id,
        email=args.email or "",
        uid=args.uid or "",
        keep_account=args.keep_account,
        clear_project_history=args.clear_project_history,
        delete_auth=args.delete_auth,
        dry_run=args.dry_run,
    )
    mode = "DRY-RUN" if summary["dry_run"] else "RESET COMPLETE"
    deleted = summary["deleted"]
    print(
        f"[{mode}] uid={summary['uid']} email={summary['email'] or '(by-uid)'} "
        f"accounts={deleted['accounts']} marks={deleted['marks']} "
        f"sessions={deleted['sessions']} hints_used={deleted['hints_used']} "
        f"discovered={deleted['discovered']} project_history={deleted['project_history']} "
        f"auth_deleted={summary['auth_deleted']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
