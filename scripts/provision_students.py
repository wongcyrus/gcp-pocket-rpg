"""Zero-PII classroom student account provisioning via GCP Identity Platform REST API."""
from __future__ import annotations

import argparse
import csv
import os
from pathlib import Path
import secrets
import string
from typing import Any

_PASSWORD_ALPHABET = string.ascii_letters + string.digits + "!@#$%^&*"


def generate_password(length: int = 16) -> str:
    """Generate a cryptographically random password meeting Identity Platform policy."""
    if length < 12:
        raise ValueError("Password length must be >= 12")
    required = [
        secrets.choice(string.ascii_uppercase),
        secrets.choice(string.ascii_lowercase),
        secrets.choice(string.digits),
        secrets.choice("!@#$%^&*"),
    ]
    rest = [secrets.choice(_PASSWORD_ALPHABET) for _ in range(length - len(required))]
    chars = required + rest
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)


def build_student_records(
    count: int,
    *,
    prefix: str = "student",
    domain: str = "student.invalid",
    start: int = 1,
    password_length: int = 16,
) -> list[dict[str, str]]:
    """Build zero-PII student records (e.g. student001@student.invalid)."""
    records: list[dict[str, str]] = []
    for idx in range(start, start + count):
        student_id = f"{prefix}{idx:03d}"
        records.append(
            {
                "student_id": student_id,
                "email": f"{student_id}@{domain}",
                "password": generate_password(password_length),
            }
        )
    return records


def provision_accounts(
    project_id: str,
    records: list[dict[str, str]],
    *,
    session: Any | None = None,
    dry_run: bool = False,
) -> list[dict[str, str]]:
    """Create Identity Platform email/password accounts via Identity Toolkit REST API."""
    if not dry_run and session is None:
        import google.auth
        from google.auth.transport.requests import AuthorizedSession

        credentials, _ = google.auth.default(
            scopes=[
                "https://www.googleapis.com/auth/identitytoolkit",
                "https://www.googleapis.com/auth/cloud-platform",
            ]
        )
        session = AuthorizedSession(credentials)

    endpoint = f"https://identitytoolkit.googleapis.com/v1/projects/{project_id}/accounts"
    results: list[dict[str, str]] = []
    for rec in records:
        if dry_run:
            results.append({**rec, "uid": f"dryrun-{rec['student_id']}", "status": "dry_run"})
            continue

        resp = session.post(
            endpoint,
            json={
                "email": rec["email"],
                "password": rec["password"],
                "displayName": rec["student_id"],
                "emailVerified": True,
            },
            timeout=15,
        )
        if resp.status_code < 400:
            uid = str(resp.json().get("localId", ""))
            results.append({**rec, "uid": uid, "status": "created"})
        else:
            detail = resp.text[:200]
            status = "already_exists" if "EMAIL_EXISTS" in detail else f"error:{resp.status_code}"
            results.append({**rec, "uid": "", "status": status})
    return results


def export_csv(results: list[dict[str, str]], output_path: Path) -> None:
    """Write provisioned student credentials to a local CSV file."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = ["student_id", "email", "password", "uid", "status"]
    with output_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        for row in results:
            writer.writerow({k: row.get(k, "") for k in fieldnames})


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Provision zero-PII student accounts in GCP Identity Platform."
    )
    parser.add_argument(
        "--project-id",
        default=os.getenv("GCP_HOST_PROJECT_ID", ""),
        help="Host GCP project ID with Identity Platform enabled.",
    )
    parser.add_argument("--count", type=int, default=10, help="Number of student accounts.")
    parser.add_argument("--start", type=int, default=1, help="Starting student index.")
    parser.add_argument("--prefix", default="student", help="Username prefix.")
    parser.add_argument("--domain", default="student.invalid", help="Synthetic email domain.")
    parser.add_argument(
        "--output",
        default="students_credentials.csv",
        help="Output CSV path for generated credentials.",
    )
    parser.add_argument("--dry-run", action="store_true", help="Generate CSV without API calls.")
    args = parser.parse_args(argv)

    if not args.dry_run and not args.project_id:
        parser.error("--project-id (or GCP_HOST_PROJECT_ID) is required unless --dry-run is set.")

    records = build_student_records(
        args.count, prefix=args.prefix, domain=args.domain, start=args.start
    )
    results = provision_accounts(args.project_id or "dry-run", records, dry_run=args.dry_run)
    out_path = Path(args.output)
    export_csv(results, out_path)
    print(f"Provisioned {len(results)} student records -> {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
