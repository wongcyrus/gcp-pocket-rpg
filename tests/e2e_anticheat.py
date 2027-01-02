"""Live End-to-End Verification Suite for 4-Layer Anti-Cheat Hardening.

Verifies all 4 anti-cheat layers end-to-end against FastAPI + MemoryStore + live
Vertex AI Decisions API (`gemini-decision-2`), including a real live multimodal
`gemini-decision-2` call with synthesized WAV audio bytes (`audio_b64` + `audio_mime`):

  - Layer 1: Voice SHA-256 hash + live `gemini-decision-2` audio submission,
             cross-student replay (`409 Conflict` + `shared_audio_hash` audit log),
             and same-student cross-quiz/cross-concept reuse (`409 Conflict`).
  - Layer 2: Server-only 101 concept catalog overrides spoofed client `concept_text`
             on `POST /api/concepts/speak`.
  - Layer 3: Signed single-use arcade `run_token` (`POST /api/arcade/start` ->
             `POST /api/arcade/complete`) rejects missing/forged tokens (`400`),
             rejects `< min_duration_sec` (`400`), accepts valid timed run (`200`),
             and rejects replayed nonce (`409`).
  - Layer 4: Per-student rolling 24h Gemini spend >= `$0.05` triggers `429 Too Many Requests`
             on both `/api/oral-quiz/submit` and `/api/concepts/speak`.
  - Optional Live Cloud Run Smoke Check (when `PLATFORM_API_URL` env var is set):
             verifies `GET /health` (`200`) and unauthenticated POST endpoints (`401`).

Environment Variables (never hardcode GCP project IDs or Cloud Run URLs):
  - `GCP_HOST_PROJECT_ID` (or `GOOGLE_CLOUD_PROJECT`): GCP project for live Vertex AI calls.
    If unset (and `--project` is not passed), live Vertex AI checks are skipped cleanly.
  - `ORAL_GEMINI_LOCATION`: Vertex AI location (default: `global`).
  - `PLATFORM_API_URL`: Optional deployed Cloud Run base URL for live HTTP smoke checks.

Usage:
    python tests/e2e_anticheat.py
    GCP_HOST_PROJECT_ID=<your-project> python tests/e2e_anticheat.py
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import io
import json
import math
import os
from pathlib import Path
import struct
import sys
import time
from typing import Any
from unittest.mock import patch
import wave

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(REPO_ROOT / "src") not in sys.path:
    sys.path.insert(0, str(REPO_ROOT / "src"))

from fastapi.testclient import TestClient  # noqa: E402

from src.platform_api import oral_bank  # noqa: E402
from src.platform_api.app import create_app  # noqa: E402
from src.platform_api.concept_bank import CONCEPT_BANK  # noqa: E402
from src.platform_api.store import MemoryStore  # noqa: E402


def synthesize_wav_bytes(duration_sec: float = 1.0, sample_rate: int = 16000, freq_hz: float = 440.0) -> bytes:
    """Synthesize a valid 16-bit mono PCM WAV audio clip (~32 KB for 1.0s at 16 kHz)."""
    buf = io.BytesIO()
    n_frames = int(duration_sec * sample_rate)
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(n_frames):
            t = i / float(sample_rate)
            # Gentle amplitude-modulated tone so it is non-silent valid PCM audio
            val = int(12000 * math.sin(2.0 * math.pi * freq_hz * t) * (0.6 + 0.4 * math.sin(2.0 * math.pi * 3.0 * t)))
            frames.extend(struct.pack("<h", val))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


def _build_local_client(store: MemoryStore) -> TestClient:
    os.environ["AUTH_MODE"] = "local"
    os.environ["ALLOW_INSECURE_LOCAL_AUTH"] = "1"
    app = create_app(store=store)
    return TestClient(app)


def run_layer1_voice_sha256_and_live_audio(
    project_id: str,
    location: str,
) -> list[dict[str, Any]]:
    """Layer 1: Live gemini-decision-2 call with real synthesized WAV audio + SHA-256 anti-sharing."""
    results: list[dict[str, Any]] = []
    if not project_id:
        results.append(
            {
                "layer": "Layer 1",
                "check": "Live gemini-decision-2 audio grading + SHA-256",
                "status": "SKIP",
                "http_status": None,
                "latency_ms": 0.0,
                "cost_usd": None,
                "detail": "Set GCP_HOST_PROJECT_ID or pass --project to run live Vertex AI audio E2E.",
            }
        )
        return results

    os.environ["GCP_HOST_PROJECT_ID"] = project_id
    os.environ["ORAL_GEMINI_MODEL"] = "gemini-decision-2"
    os.environ["ORAL_GEMINI_LOCATION"] = location

    # Warm up live Cloud Billing Catalog pricing cache so Layer 1 latency measures the API call
    oral_bank.resolve_gemini_model_rates("gemini-decision-2", location)

    store = MemoryStore()
    client = _build_local_client(store)

    wav_bytes = synthesize_wav_bytes(duration_sec=1.0, sample_rate=16000, freq_hz=440.0)
    audio_b64 = base64.b64encode(wav_bytes).decode("ascii")
    expected_sha256 = hashlib.sha256(wav_bytes).hexdigest()

    # Paraphrased answer for quiz-gf-4 that avoids deterministic Stage 1 exact-keyword fast-pass
    # so it exercises live Vertex AI Decisions API (`gemini-decision-2`) with real audio bytes.
    paraphrased_answer = (
        "Assign the storage object viewer read-only permission exclusively on that "
        "target Cloud Storage container rather than across the whole project."
    )

    with patch.object(oral_bank, "ORAL_RATE_LIMIT_COOLDOWN_SEC", 0):
        # 1a. Student A submits live synthesized WAV audio -> live gemini-decision-2 grades & saves SHA-256
        t0 = time.perf_counter()
        r1 = client.post(
            "/api/oral-quiz/submit",
            headers={"X-Dev-User": "e2e-student-a@hkiit.edu.hk"},
            json={
                "quiz_id": "quiz-gf-4",
                "transcript": paraphrased_answer,
                "language": "en-US",
                "input_mode": "voice",
                "audio_b64": audio_b64,
                "audio_mime": "audio/wav",
            },
        )
        lat1 = round((time.perf_counter() - t0) * 1000.0, 1)
        body1 = r1.json()
        usage1 = body1.get("gemini_usage") or {}
        vh_rec = store.get_voice_hash(expected_sha256)
        comp_rec = store.get_quiz_completion("e2e-student-a@hkiit.edu.hk", "quiz-gf-4")

        ok1 = (
            r1.status_code == 200
            and body1.get("passed") is True
            and body1.get("grader_mode") in ("gemini-decision-2", "gemini-cloud-function")
            and usage1.get("model") == "gemini-decision-2"
            and usage1.get("output_tokens") == 0
            and body1.get("audio_sha256") == expected_sha256
            and isinstance(vh_rec, dict)
            and vh_rec.get("user_id") == "e2e-student-a@hkiit.edu.hk"
            and isinstance(comp_rec, dict)
            and comp_rec.get("audio_sha256") == expected_sha256
        )
        results.append(
            {
                "layer": "Layer 1",
                "check": "1a. Live gemini-decision-2 w/ synthesized WAV audio + SHA-256 saved",
                "status": "PASS" if ok1 else "FAIL",
                "http_status": r1.status_code,
                "latency_ms": lat1,
                "cost_usd": usage1.get("estimated_cost_usd"),
                "detail": (
                    f"mode={body1.get('grader_mode')}, model={usage1.get('model')}, "
                    f"tokens={usage1.get('input_tokens')}/{usage1.get('output_tokens')}, "
                    f"score={body1.get('score')}, bytes={len(wav_bytes)}, sha256={expected_sha256[:12]}..."
                ),
            }
        )

        # 1b. Student B submits identical WAV bytes -> 409 Conflict + shared_audio_hash audit log
        t0 = time.perf_counter()
        r2 = client.post(
            "/api/oral-quiz/submit",
            headers={"X-Dev-User": "e2e-student-b@hkiit.edu.hk"},
            json={
                "quiz_id": "quiz-gf-4",
                "transcript": paraphrased_answer,
                "language": "en-US",
                "input_mode": "voice",
                "audio_b64": audio_b64,
                "audio_mime": "audio/wav",
            },
        )
        lat2 = round((time.perf_counter() - t0) * 1000.0, 1)
        audits = store.list_admin_audit()
        audit_hit = any(
            a.get("action") == "shared_audio_hash"
            and a.get("audio_sha256") == expected_sha256
            and a.get("user_id") == "e2e-student-b@hkiit.edu.hk"
            for a in audits
        )
        ok2 = r2.status_code == 409 and audit_hit
        results.append(
            {
                "layer": "Layer 1",
                "check": "1b. Student B identical audio -> 409 + shared_audio_hash audit",
                "status": "PASS" if ok2 else "FAIL",
                "http_status": r2.status_code,
                "latency_ms": lat2,
                "cost_usd": 0.0,
                "detail": f"audit_logged={audit_hit}, detail={r2.json().get('detail', '')[:70]}",
            }
        )

        # 1c. Student A reuses identical WAV bytes on a second quiz (quiz-gf-2) -> 409 Conflict
        t0 = time.perf_counter()
        r3 = client.post(
            "/api/oral-quiz/submit",
            headers={"X-Dev-User": "e2e-student-a@hkiit.edu.hk"},
            json={
                "quiz_id": "quiz-gf-2",
                "transcript": "Enable Cloud CDN on a Load Balancer to cache static assets at global edge PoPs.",
                "language": "en-US",
                "input_mode": "voice",
                "audio_b64": audio_b64,
                "audio_mime": "audio/wav",
            },
        )
        lat3 = round((time.perf_counter() - t0) * 1000.0, 1)
        ok3 = r3.status_code == 409 and "reused audio" in str(r3.json().get("detail", "")).lower()
        results.append(
            {
                "layer": "Layer 1",
                "check": "1c. Student A reuses audio on second quiz -> 409 Conflict",
                "status": "PASS" if ok3 else "FAIL",
                "http_status": r3.status_code,
                "latency_ms": lat3,
                "cost_usd": 0.0,
                "detail": str(r3.json().get("detail", ""))[:80],
            }
        )

    return results


def run_layer2_server_only_concept_catalog(project_id: str, location: str) -> list[dict[str, Any]]:
    """Layer 2: Server-side 101 concept catalog overrides spoofed client concept_text."""
    results: list[dict[str, Any]] = []
    if project_id:
        os.environ["GCP_HOST_PROJECT_ID"] = project_id
        os.environ["ORAL_GEMINI_MODEL"] = "gemini-decision-2"
        os.environ["ORAL_GEMINI_LOCATION"] = location

    store = MemoryStore()
    client = _build_local_client(store)

    # Verify catalog has all 101 concepts
    catalog_count = len(CONCEPT_BANK)
    sample_id = next(iter(CONCEPT_BANK.keys()))
    sample_entry = CONCEPT_BANK[sample_id]

    with patch.object(oral_bank, "ORAL_RATE_LIMIT_COOLDOWN_SEC", 0):
        # 2a. Spoofed client concept_text matching spoofed transcript -> server overrides and rejects
        t0 = time.perf_counter()
        r_spoof = client.post(
            "/api/concepts/speak",
            headers={"X-Dev-User": "e2e-spoof@hkiit.edu.hk"},
            json={
                "concept_id": sample_id,
                "svc": "fake_svc",
                "title": "Fake Title",
                "concept_text": "hello world banana mango pineapple kiwi",
                "transcript": "hello world banana mango pineapple kiwi",
                "language": "en-US",
                "input_mode": "voice",
            },
        )
        lat_spoof = round((time.perf_counter() - t0) * 1000.0, 1)
        body_spoof = r_spoof.json()
        usage_spoof = body_spoof.get("gemini_usage") or {}
        ok_spoof = (
            catalog_count == 101
            and r_spoof.status_code == 200
            and body_spoof.get("passed") is False
            and body_spoof.get("mark_awarded") == 0
        )
        results.append(
            {
                "layer": "Layer 2",
                "check": "2a. Spoofed concept_text overridden by 101 server catalog -> rejected",
                "status": "PASS" if ok_spoof else "FAIL",
                "http_status": r_spoof.status_code,
                "latency_ms": lat_spoof,
                "cost_usd": usage_spoof.get("estimated_cost_usd", 0.0),
                "detail": (
                    f"catalog={catalog_count}, concept={sample_id}, passed={body_spoof.get('passed')}, "
                    f"score={body_spoof.get('score')}, mode={body_spoof.get('grader_mode')}"
                ),
            }
        )

        # 2b. Legitimate read-aloud of authoritative concept_text -> passes at $0.00 Stage 1
        real_text = str((sample_entry.get("summaries") or {}).get("en-US") or "")
        t0 = time.perf_counter()
        r_legit = client.post(
            "/api/concepts/speak",
            headers={"X-Dev-User": "e2e-spoof@hkiit.edu.hk"},
            json={
                "concept_id": sample_id,
                "svc": "fake_svc",
                "title": "Fake Title",
                "concept_text": "still spoofed by client",
                "transcript": f"{sample_entry.get('title', '')}. {real_text}",
                "language": "en-US",
                "input_mode": "voice",
            },
        )
        lat_legit = round((time.perf_counter() - t0) * 1000.0, 1)
        body_legit = r_legit.json()
        ok_legit = (
            r_legit.status_code == 200
            and body_legit.get("passed") is True
            and body_legit.get("mark_awarded") == 1
        )
        results.append(
            {
                "layer": "Layer 2",
                "check": "2b. Legitimate spoken concept passes against server catalog",
                "status": "PASS" if ok_legit else "FAIL",
                "http_status": r_legit.status_code,
                "latency_ms": lat_legit,
                "cost_usd": 0.0,
                "detail": f"concept={sample_id}, passed={body_legit.get('passed')}, score={body_legit.get('score')}",
            }
        )

    return results


def run_layer3_arcade_signed_run_token() -> list[dict[str, Any]]:
    """Layer 3: Signed single-use arcade run_token + min_duration_sec + replay protection."""
    results: list[dict[str, Any]] = []
    store = MemoryStore()

    # Build a dedicated FastAPI app with arcade router using auth_mode="firebase" so
    # missing run_token enforcement is exercised exactly as in production Cloud Run.
    from fastapi import FastAPI
    from src.platform_api.routes.arcade import build_arcade_router

    def _firebase_identity() -> dict[str, Any]:
        return {
            "uid": "e2e-arcade-student@hkiit.edu.hk",
            "email": "e2e-arcade-student@hkiit.edu.hk",
            "auth_mode": "firebase",
        }

    mini_app = FastAPI()
    mini_app.include_router(
        build_arcade_router(backing_store=store, resolve_user_identity=_firebase_identity)
    )
    client = TestClient(mini_app)

    # 3a. Missing run_token -> 400
    t0 = time.perf_counter()
    r_missing = client.post(
        "/api/arcade/complete",
        json={"game_id": "iam_inspector", "score": 950, "rank": "S"},
    )
    lat = round((time.perf_counter() - t0) * 1000.0, 1)
    results.append(
        {
            "layer": "Layer 3",
            "check": "3a. Missing run_token rejected",
            "status": "PASS" if r_missing.status_code == 400 else "FAIL",
            "http_status": r_missing.status_code,
            "latency_ms": lat,
            "cost_usd": 0.0,
            "detail": str(r_missing.json().get("detail", ""))[:80],
        }
    )

    # 3b. Forged run_token -> 400
    t0 = time.perf_counter()
    r_forged = client.post(
        "/api/arcade/complete",
        json={
            "game_id": "iam_inspector",
            "score": 950,
            "rank": "S",
            "run_token": "eyJ1IjoiZmFrZSJ9.forged_signature",
        },
    )
    lat = round((time.perf_counter() - t0) * 1000.0, 1)
    results.append(
        {
            "layer": "Layer 3",
            "check": "3b. Forged run_token rejected",
            "status": "PASS" if r_forged.status_code == 400 else "FAIL",
            "http_status": r_forged.status_code,
            "latency_ms": lat,
            "cost_usd": 0.0,
            "detail": str(r_forged.json().get("detail", ""))[:80],
        }
    )

    # 3c. Start -> immediate complete (< min_duration_sec) -> 400
    r_start = client.post("/api/arcade/start", json={"game_id": "iam_inspector"})
    start_body = r_start.json()
    run_token = start_body.get("run_token", "")
    min_dur = int(start_body.get("min_duration_sec") or 10)

    t0 = time.perf_counter()
    r_fast = client.post(
        "/api/arcade/complete",
        json={"game_id": "iam_inspector", "score": 950, "rank": "S", "run_token": run_token},
    )
    lat = round((time.perf_counter() - t0) * 1000.0, 1)
    ok_fast = r_start.status_code == 200 and r_fast.status_code == 400 and "too quickly" in str(r_fast.json().get("detail", "")).lower()
    results.append(
        {
            "layer": "Layer 3",
            "check": f"3c. Speed-hack (< {min_dur}s min_duration_sec) rejected",
            "status": "PASS" if ok_fast else "FAIL",
            "http_status": r_fast.status_code,
            "latency_ms": lat,
            "cost_usd": 0.0,
            "detail": str(r_fast.json().get("detail", ""))[:80],
        }
    )

    # 3d. Valid timed run (>= min_duration_sec) -> 200 OK
    future_ts = float(start_body.get("started_at") or time.time()) + min_dur + 2.0
    t0 = time.perf_counter()
    with patch("src.platform_api.routes.arcade.time.time", return_value=future_ts):
        r_valid = client.post(
            "/api/arcade/complete",
            json={"game_id": "iam_inspector", "score": 950, "rank": "S", "run_token": run_token},
        )
    lat = round((time.perf_counter() - t0) * 1000.0, 1)
    valid_body = r_valid.json()
    ok_valid = r_valid.status_code == 200 and valid_body.get("passed") is True and valid_body.get("mark_awarded") == 1
    results.append(
        {
            "layer": "Layer 3",
            "check": "3d. Valid timed arcade run accepted",
            "status": "PASS" if ok_valid else "FAIL",
            "http_status": r_valid.status_code,
            "latency_ms": lat,
            "cost_usd": 0.0,
            "detail": f"passed={valid_body.get('passed')}, rank={valid_body.get('rank')}, mark_awarded={valid_body.get('mark_awarded')}",
        }
    )

    # 3e. Replay same run_token (single-use nonce) -> 409 Conflict
    t0 = time.perf_counter()
    with patch("src.platform_api.routes.arcade.time.time", return_value=future_ts + 5.0):
        r_replay = client.post(
            "/api/arcade/complete",
            json={"game_id": "iam_inspector", "score": 950, "rank": "S", "run_token": run_token},
        )
    lat = round((time.perf_counter() - t0) * 1000.0, 1)
    ok_replay = r_replay.status_code == 409 and "already been used" in str(r_replay.json().get("detail", "")).lower()
    results.append(
        {
            "layer": "Layer 3",
            "check": "3e. Replayed arcade run_token nonce rejected",
            "status": "PASS" if ok_replay else "FAIL",
            "http_status": r_replay.status_code,
            "latency_ms": lat,
            "cost_usd": 0.0,
            "detail": str(r_replay.json().get("detail", ""))[:80],
        }
    )

    return results


def run_layer4_daily_gemini_spend_cap() -> list[dict[str, Any]]:
    """Layer 4: Per-student rolling 24h Gemini spend >= $0.05 triggers 429 Too Many Requests."""
    results: list[dict[str, Any]] = []
    store = MemoryStore()
    client = _build_local_client(store)

    uid = "e2e-budget-cap@hkiit.edu.hk"
    store.record_gemini_usage(
        uid,
        {
            "email": uid,
            "model": "gemini-decision-2",
            "total_tokens": 500_000,
            "estimated_cost_usd": 0.05,
        },
    )

    with patch.object(oral_bank, "ORAL_RATE_LIMIT_COOLDOWN_SEC", 0):
        # 4a. Oral quiz submit blocked with 429
        t0 = time.perf_counter()
        r_oral = client.post(
            "/api/oral-quiz/submit",
            headers={"X-Dev-User": uid},
            json={
                "quiz_id": "quiz-gf-1",
                "transcript": "Use Cloud Armor security policy at the Load Balancer edge.",
                "language": "en-US",
                "input_mode": "voice",
            },
        )
        lat_oral = round((time.perf_counter() - t0) * 1000.0, 1)
        ok_oral = (
            r_oral.status_code == 429
            and "daily ai grading budget" in str(r_oral.json().get("detail", "")).lower()
            and bool(r_oral.headers.get("retry-after"))
        )
        results.append(
            {
                "layer": "Layer 4",
                "check": "4a. >= $0.05/24h spend triggers 429 on /api/oral-quiz/submit",
                "status": "PASS" if ok_oral else "FAIL",
                "http_status": r_oral.status_code,
                "latency_ms": lat_oral,
                "cost_usd": 0.0,
                "detail": f"Retry-After={r_oral.headers.get('retry-after')}, detail={str(r_oral.json().get('detail', ''))[:60]}",
            }
        )

        # 4b. Concept speak blocked with 429
        sample_id = next(iter(CONCEPT_BANK.keys()))
        t0 = time.perf_counter()
        r_concept = client.post(
            "/api/concepts/speak",
            headers={"X-Dev-User": uid},
            json={
                "concept_id": sample_id,
                "svc": "gcp",
                "title": "Test",
                "concept_text": "Test concept text.",
                "transcript": "Test concept text.",
                "language": "en-US",
                "input_mode": "voice",
            },
        )
        lat_concept = round((time.perf_counter() - t0) * 1000.0, 1)
        ok_concept = (
            r_concept.status_code == 429
            and "daily ai grading budget" in str(r_concept.json().get("detail", "")).lower()
        )
        results.append(
            {
                "layer": "Layer 4",
                "check": "4b. >= $0.05/24h spend triggers 429 on /api/concepts/speak",
                "status": "PASS" if ok_concept else "FAIL",
                "http_status": r_concept.status_code,
                "latency_ms": lat_concept,
                "cost_usd": 0.0,
                "detail": str(r_concept.json().get("detail", ""))[:80],
            }
        )

    return results


def run_optional_cloud_run_smoke(base_url: str) -> list[dict[str, Any]]:
    """Optional live Cloud Run HTTP smoke checks when PLATFORM_API_URL is provided."""
    results: list[dict[str, Any]] = []
    clean_base = base_url.strip().rstrip("/")
    if not clean_base:
        return results

    import httpx

    checks = [
        ("GET", "/health", None, 200),
        ("POST", "/api/arcade/start", {"game_id": "iam_inspector"}, 401),
        ("POST", "/api/arcade/complete", {"game_id": "iam_inspector", "score": 100, "rank": "A"}, 401),
        ("POST", "/api/concepts/speak", {"concept_id": "c-1", "title": "t", "concept_text": "x", "transcript": "x"}, 401),
        ("POST", "/api/oral-quiz/submit", {"quiz_id": "quiz-gf-4", "transcript": "x"}, 401),
    ]
    for method, path, payload, expected_code in checks:
        t0 = time.perf_counter()
        if method == "GET":
            resp = httpx.get(f"{clean_base}{path}", timeout=20.0)
        else:
            resp = httpx.post(f"{clean_base}{path}", json=payload, timeout=20.0)
        lat = round((time.perf_counter() - t0) * 1000.0, 1)
        results.append(
            {
                "layer": "Cloud Run",
                "check": f"{method} {path} -> {expected_code}",
                "status": "PASS" if resp.status_code == expected_code else "FAIL",
                "http_status": resp.status_code,
                "latency_ms": lat,
                "cost_usd": 0.0,
                "detail": resp.text[:80],
            }
        )
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Live E2E verification for 4-layer anti-cheat hardening")
    parser.add_argument(
        "--project",
        default=os.getenv("GCP_HOST_PROJECT_ID") or os.getenv("GOOGLE_CLOUD_PROJECT") or "",
        help="GCP project ID for live Vertex AI gemini-decision-2 calls (from GCP_HOST_PROJECT_ID env var)",
    )
    parser.add_argument(
        "--location",
        default=os.getenv("ORAL_GEMINI_LOCATION", "global"),
        help="Vertex AI location (default: global)",
    )
    parser.add_argument(
        "--api-url",
        default=os.getenv("PLATFORM_API_URL", ""),
        help="Optional deployed Cloud Run platform-api URL for live HTTP smoke checks",
    )
    parser.add_argument("--json-out", default="", help="Optional path to write JSON results")
    args = parser.parse_args()

    all_results: list[dict[str, Any]] = []
    all_results.extend(run_layer1_voice_sha256_and_live_audio(args.project, args.location))
    all_results.extend(run_layer2_server_only_concept_catalog(args.project, args.location))
    all_results.extend(run_layer3_arcade_signed_run_token())
    all_results.extend(run_layer4_daily_gemini_spend_cap())
    all_results.extend(run_optional_cloud_run_smoke(args.api_url))

    print("\n| Layer | Check | HTTP | Latency | Cost (USD) | Status | Detail |")
    print("| :--- | :--- | :---: | ---: | ---: | :---: | :--- |")
    failures: list[dict[str, Any]] = []
    for r in all_results:
        http_s = str(r["http_status"]) if r["http_status"] is not None else "-"
        cost = r.get("cost_usd")
        cost_s = f"${cost:.7f}" if isinstance(cost, (int, float)) else "-"
        print(
            f"| {r['layer']} | {r['check']} | {http_s} | {r['latency_ms']:.1f} ms | "
            f"{cost_s} | **{r['status']}** | {r['detail']} |"
        )
        if r["status"] == "FAIL":
            failures.append(r)

    if args.json_out:
        Path(args.json_out).write_text(json.dumps(all_results, ensure_ascii=False, indent=2), encoding="utf-8")

    passed = sum(1 for r in all_results if r["status"] == "PASS")
    skipped = sum(1 for r in all_results if r["status"] == "SKIP")
    print(f"\nSUMMARY: {passed} PASS, {len(failures)} FAIL, {skipped} SKIP (total {len(all_results)})")
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
