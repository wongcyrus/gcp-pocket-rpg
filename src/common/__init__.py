"""Shared utilities used by both platform-api and grader-worker."""
import os

DEFAULT_REGION = os.getenv("GCP_HOST_REGION", "").strip() or "asia-east2"
PROJECT_OWNER_LABEL = "cloud-guardians-trainer"
