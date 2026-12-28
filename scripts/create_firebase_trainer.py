"""CLI helper for instructors to create trainer accounts in Identity Platform."""
from __future__ import annotations

import argparse
import getpass
import json
import os
from pathlib import Path
import secrets
import shutil
import string
import subprocess
import sys
import urllib.error
import urllib.request

_WEAK_PASSWORDS = (
    "password",
    "123456",
    "admin",
    "trainer",
    "default",
    "qwerty",
    "changeme",
    "welcome",
    "letmein",
)
_SPECIAL_CHARS = "!@#$%^&*-_=+"
_PASSWORD_ALPHABET = string.ascii_letters + string.digits + _SPECIAL_CHARS


def validate_password_strength(password: str, email: str = "") -> None:
    """Enforce strong password policy (>=12 chars, mixed classes, no weak/default words)."""
    if len(password) < 12:
        raise ValueError("Password must be at least 12 characters long")
    if not any(c.isupper() for c in password):
        raise ValueError("Password must include at least one uppercase letter")
    if not any(c.islower() for c in password):
        raise ValueError("Password must include at least one lowercase letter")
    if not any(c.isdigit() for c in password):
        raise ValueError("Password must include at least one digit")
    if not any(not c.isalnum() for c in password):
        raise ValueError("Password must include at least one special character")

    lowered = password.lower()
    for word in _WEAK_PASSWORDS:
        if word in lowered:
            raise ValueError(f"Password must not contain weak/default word {word!r}")

    local_part = email.split("@", 1)[0].strip().lower()
    if len(local_part) >= 3 and local_part in lowered:
        raise ValueError("Password must not contain the trainer email/username")


def generate_strong_password(length: int = 16) -> str:
    """Generate a cryptographically random 16+ char password passing strength policy."""
    if length < 12:
        raise ValueError("Generated password length must be >= 12")
    while True:
        required = [
            secrets.choice(string.ascii_uppercase),
            secrets.choice(string.ascii_lowercase),
            secrets.choice(string.digits),
            secrets.choice(_SPECIAL_CHARS),
        ]
        rest = [secrets.choice(_PASSWORD_ALPHABET) for _ in range(length - len(required))]
        chars = required + rest
        secrets.SystemRandom().shuffle(chars)
        candidate = "".join(chars)
        try:
            validate_password_strength(candidate)
            return candidate
        except ValueError:
            continue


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


def create_trainer_account(
    *,
    project_id: str,
    email: str,
    password: str,
    display_name: str = "",
    token: str | None = None,
) -> dict:
    """Create an email/password account via Identity Toolkit Admin REST API."""
    validate_password_strength(password, email=email)
    auth_token = token or _get_access_token()
    url = f"https://identitytoolkit.googleapis.com/v1/projects/{project_id}/accounts"
    payload = {
        "email": email.strip().lower(),
        "password": password,
        "emailVerified": True,
    }
    if display_name.strip():
        payload["displayName"] = display_name.strip()

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {auth_token}",
            "X-Goog-User-Project": project_id,
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"Identity Toolkit API failed ({exc.code}): {detail}") from exc


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Create a trainer account in GCP Identity Platform (when public signup is disabled)."
    )
    parser.add_argument(
        "--project-id",
        default=os.getenv("GCP_HOST_PROJECT_ID", ""),
        help="Host GCP project ID.",
    )
    parser.add_argument("--email", required=True, help="Trainer email address.")
    parser.add_argument("--display-name", default="", help="Optional trainer display name.")
    parser.add_argument(
        "--generate-password",
        action="store_true",
        help="Generate a strong 16-char random password instead of prompting.",
    )
    parser.add_argument(
        "--output-file",
        default="",
        help="Optional gitignored file path to write generated credentials.",
    )
    args = parser.parse_args(argv)

    if not args.project_id:
        parser.error("--project-id (or GCP_HOST_PROJECT_ID) is required.")

    if args.generate_password:
        password = generate_strong_password(16)
    else:
        pw1 = getpass.getpass("Trainer password (>=12 chars, mixed classes): ")
        pw2 = getpass.getpass("Confirm trainer password: ")
        if pw1 != pw2:
            parser.error("Passwords do not match.")
        password = pw1

    try:
        validate_password_strength(password, email=args.email)
    except ValueError as exc:
        parser.error(str(exc))

    res = create_trainer_account(
        project_id=args.project_id,
        email=args.email,
        password=password,
        display_name=args.display_name,
    )
    if args.generate_password:
        if args.output_file:
            out_path = Path(args.output_file)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_text(
                f"email={res.get('email', args.email)}\npassword={password}\n",
                encoding="utf-8",
            )
            print(f"Wrote generated credentials to {out_path}", file=sys.stderr)
        else:
            print(f"Generated strong password for {args.email}: {password}", file=sys.stderr)

    print(f"Created trainer account uid={res.get('localId', '')} email={res.get('email', args.email)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
