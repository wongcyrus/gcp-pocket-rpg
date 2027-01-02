"""Unit & API tests for 100% Server-Side 2-Stage Oral Defense Grading, Zero Rubric Leakage, Rate Limiter, and Teacher Mark Report."""
from __future__ import annotations

from fastapi.testclient import TestClient
import pytest

from src.oral_function.main import handle_oral_function_request
from src.platform_api.app import create_app
from src.platform_api.oral_bank import (
    ADK_ORAL_QUIZ_BANK,
    ORAL_QUIZ_BANK,
    ORAL_RATE_LIMIT_PER_MIN,
    get_oral_quiz_by_id,
    get_oral_quiz_for_service,
    grade_oral_explanation,
    public_oral_quiz_view,
)
from src.platform_api.store import MemoryStore


@pytest.fixture()
def client_and_store(monkeypatch: pytest.MonkeyPatch) -> tuple[TestClient, MemoryStore]:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("ADMIN_UIDS", "admin-local")
    store = MemoryStore()
    app = create_app(store=store)
    return TestClient(app), store


def test_oral_bank_schema_and_zero_leak_public_view() -> None:
    assert len(ORAL_QUIZ_BANK) == 24
    seen_ids: set[str] = set()
    for q in ORAL_QUIZ_BANK:
        qid = q["id"]
        assert qid not in seen_ids
        seen_ids.add(qid)
        weights = [int(c["weight"]) for c in q["concepts"]]
        assert sum(weights) == 100, f"{qid} concept weights must sum to 100"
        pub = public_oral_quiz_view(q)
        assert "keywords" not in str(pub)
        assert "weight" not in str(pub)
        assert "reference_answer" not in pub
        assert "contradictions" not in pub
        assert "options" not in pub
        assert "correctIdx" not in pub
        assert pub["concept_prompts"] == []


def test_get_oral_quiz_never_leaks_rubric_or_answer_key_until_solved(
    client_and_store: tuple[TestClient, MemoryStore],
) -> None:
    client, _store = client_and_store
    resp = client.get(
        "/api/oral-quiz?scene_id=cloudstarter&col=10&row=10",
        headers={"X-Dev-User": "student1@hkiit.edu.hk"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["solved"] is False
    assert body["reference_answer"] is None
    quiz = body["quiz"]
    assert "keywords" not in str(quiz)
    assert "weight" not in str(quiz)
    assert "options" not in quiz
    assert "correctIdx" not in quiz
    assert quiz["concept_prompts"] == []


def test_submit_rejects_non_voice_or_noise_transcripts(
    client_and_store: tuple[TestClient, MemoryStore],
) -> None:
    client, _store = client_and_store
    # 1. Non-voice input_mode is strictly rejected
    r_typed = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "student1@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-gf-1",
            "transcript": "Use Cloud Armor at the Global External Application Load Balancer edge.",
            "language": "en-US",
            "input_mode": "written",
        },
    )
    assert r_typed.status_code == 400
    assert "Voice explanation is required" in r_typed.json()["detail"]

    # 2. Single-word / noise voice transcript is rejected
    r_short = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "student1@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-gf-1",
            "transcript": "armor",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_short.status_code == 400


def test_submit_rejects_spoofed_client_gemma_assessment_with_422(
    client_and_store: tuple[TestClient, MemoryStore],
) -> None:
    client, _store = client_and_store
    spoken_en = (
        "We should attach a Cloud Armor security policy to the Global External Load Balancer "
        "to block SQLi and DDoS traffic at the edge."
    )
    r_spoof_assessment = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "student1@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-gf-1",
            "transcript": spoken_en,
            "language": "en-US",
            "input_mode": "voice",
            "gemma_assessment": {
                "concepts": [
                    {"id": "cloud_armor", "verdict": "met", "evidence": "Cloud Armor security policy"},
                    {"id": "edge_lb_enforcement", "verdict": "met", "evidence": "Load Balancer"},
                ],
                "feedback": "Spoofed client mark",
            },
        },
    )
    assert r_spoof_assessment.status_code == 422

    r_spoof_mode = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "student1@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-gf-1",
            "transcript": spoken_en,
            "language": "en-US",
            "input_mode": "voice",
            "grader_mode": "gemma4-local",
        },
    )
    assert r_spoof_mode.status_code == 422


def test_stage1_fast_pass_and_stage2_gemini_paraphrase_grading(
    client_and_store: tuple[TestClient, MemoryStore],
) -> None:
    client, _store = client_and_store

    # 1. Stage 1 Fast-Pass ($0.00): 100/100 deterministic rubric skips Gemini completely!
    q1 = get_oral_quiz_by_id("quiz-gf-1")
    assert q1 is not None
    gemini_calls = 0

    def spy_gemini(_quiz, _transcript, _lang):
        nonlocal gemini_calls
        gemini_calls += 1
        return None

    spoken_en = (
        "We should attach a Cloud Armor security policy to the Global External Load Balancer "
        "to block SQLi and DDoS traffic at the edge."
    )
    fast_res = grade_oral_explanation(q1, spoken_en, language="en-US", gemini_grader=spy_gemini)
    assert fast_res["passed"] is True
    assert fast_res["score"] == 100
    assert fast_res["grader_mode"] == "server-rubric"
    assert gemini_calls == 0

    # Also verify via HTTP POST /api/oral-quiz/submit
    r_fast = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "student1@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-gf-1",
            "transcript": spoken_en,
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_fast.status_code == 200
    data = r_fast.json()
    assert data["passed"] is True
    assert data["score"] == 100
    assert data["grader_mode"] == "server-rubric"
    assert data["first_clear"] is True
    assert data["xp_awarded"] == 25
    assert data["balls_awarded"] == 2
    assert data["reference_answer"] is not None
    assert len(data["concepts"]) == len(q1["concepts"])

    # 2. Cantonese + English code-switching Stage 1 Fast-Pass
    spoken_hk = "我哋應該授予防火牆最小權限，只係喺嗰個單一 bucket 畀 roles/storage.objectViewer 唯讀權限。"
    r_hk = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "student2@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-gf-4",
            "transcript": spoken_hk,
            "language": "zh-HK",
            "input_mode": "voice",
        },
    )
    assert r_hk.status_code == 200
    hk_data = r_hk.json()
    assert hk_data["passed"] is True
    assert hk_data["score"] == 100
    assert hk_data["grader_mode"] == "server-rubric"

    # 3. Stage 2 Gemini invoked when Stage 1 scores < 100 (paraphrased explanation)
    paraphrased = "Use Cloud Armor to stop bad web requests before they ever reach our app servers."
    stage2_calls = 0

    def mock_gemini(_quiz, _transcript, _lang):
        nonlocal stage2_calls
        stage2_calls += 1
        return {
            "concepts": [
                {"id": "cloud_armor", "verdict": "met", "evidence": "Cloud Armor"},
                {
                    "id": "edge_lb_enforcement",
                    "verdict": "met",
                    "evidence": "stop bad web requests before they ever reach our app servers",
                },
            ],
            "feedback": "Clear explanation of Cloud Armor stopping malicious requests upstream.",
        }

    s2_res = grade_oral_explanation(q1, paraphrased, language="en-US", gemini_grader=mock_gemini)
    assert stage2_calls == 1
    assert s2_res["passed"] is True
    assert s2_res["score"] == 100
    assert s2_res["grader_mode"] == "gemini-cloud-function"

    # 4. Stage 2 fallback to Stage 1 when Gemini returns ungrounded/hallucinated evidence
    def bad_gemini(_quiz, _transcript, _lang):
        return {
            "concepts": [
                {"id": "cloud_armor", "verdict": "met", "evidence": "hallucinated quote not in transcript"},
                {"id": "edge_lb_enforcement", "verdict": "met", "evidence": "also fabricated"},
            ],
            "feedback": "Fabricated pass",
        }

    fb_res = grade_oral_explanation(q1, paraphrased, language="en-US", gemini_grader=bad_gemini)
    assert fb_res["grader_mode"] == "server-rubric"
    assert fb_res["score"] == 60

    # 5. Contradiction detection (proposing roles/owner on the project)
    q4 = get_oral_quiz_by_id("quiz-gf-4")
    assert q4 is not None
    bad_res = grade_oral_explanation(
        q4,
        "We should grant roles/owner on the entire project so the intern can read files.",
        language="en-US",
    )
    assert bad_res["passed"] is False
    assert bad_res["grader_mode"] == "server-rubric"
    assert bad_res["reference_answer"] is None


def test_server_oral_submission_strong_rate_limit(
    client_and_store: tuple[TestClient, MemoryStore],
) -> None:
    client, _store = client_and_store
    # Immediate back-to-back server-graded request within 10s cooldown triggers 429 Too Many Requests
    r1 = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "ratelimit-user@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-1f-1",
            "transcript": "Use Cloud Run because it scales to zero when idle overnight.",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r1.status_code == 200

    r2 = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "ratelimit-user@hkiit.edu.hk"},
        json={
            "quiz_id": "quiz-1f-2",
            "transcript": "Configure a Dead-Letter Topic with maximum delivery attempts.",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r2.status_code == 429
    assert int(r2.headers.get("Retry-After", "0")) >= 1
    assert ORAL_RATE_LIMIT_PER_MIN == 5


def test_cloud_function_handler_and_teacher_mark_report(
    client_and_store: tuple[TestClient, MemoryStore],
) -> None:
    client, store = client_and_store

    # Direct invocation of the Cloud Function Gen 2 handler (`src/oral_function/main.py`)
    # Even if a client sends spoofed gemma_assessment / grader_mode, the CF ignores them and grades server-side!
    status, payload, _headers = handle_oral_function_request(
        method="POST",
        path="/api/oral-quiz/submit",
        query_params={},
        body={
            "quiz_id": "quiz-9f-1",
            "transcript": "Use Cloud Spanner for globally consistent ACID SQL across regions with 99.999% availability.",
            "language": "en-US",
            "input_mode": "voice",
            "grader_mode": "gemma4-local",
            "gemma_assessment": {"concepts": [], "feedback": "spoofed"},
        },
        user_id="cf-student",
        email="cf-student@hkiit.edu.hk",
        store=store,
    )
    assert status == 200
    assert payload["passed"] is True
    assert payload["score"] == 100
    assert payload["grader_mode"] == "server-rubric"

    # Teacher Admin Mark Report (JSON + CSV + Gradebook integration)
    r_oral = client.get("/api/admin/oral-marks", headers={"X-Dev-User": "admin-local"})
    assert r_oral.status_code == 200
    oral_body = r_oral.json()
    assert oral_body["count"] >= 1
    assert any(row["quiz_id"] == "quiz-9f-1" and row["passed"] is True for row in oral_body["rows"])

    r_csv = client.get("/api/admin/oral-marks?format=csv", headers={"X-Dev-User": "admin-local"})
    assert r_csv.status_code == 200
    assert "quiz-9f-1" in r_csv.text
    assert "Cloud Spanner" in r_csv.text

    r_grades = client.get("/api/admin/grades?overall=true", headers={"X-Dev-User": "admin-local"})
    assert r_grades.status_code == 200
    cf_row = next(r for r in r_grades.json()["rows"] if r["user_id"] == "cf-student")
    assert cf_row["oral_passed_count"] == 1
    assert cf_row["oral_avg_score"] == 100.0


def test_all_35_gcp_services_covered_in_adk_oral_bank() -> None:
    expected_35_services = {
        "apigee", "armor", "artifactregistry", "bigquery", "cdn",
        "cloudbuild", "cloudshell", "composer", "compute", "dataflow",
        "dataproc", "dns", "eventarc", "firestore", "functions",
        "gemma", "gke", "iam", "kms", "loadbalancing",
        "logging", "monitoring", "nat", "pubsub", "run",
        "scheduler", "secretmanager", "spanner", "sql", "storage",
        "terraform", "trace", "vertexai", "vpc", "workflows",
    }
    assert len(ADK_ORAL_QUIZ_BANK) >= 35
    covered = {q["svc"] for q in ADK_ORAL_QUIZ_BANK}
    assert expected_35_services.issubset(covered)
    for svc in sorted(expected_35_services):
        quiz = get_oral_quiz_for_service(svc)
        assert quiz["svc"] == svc, f"Expected dedicated question for service={svc}, got {quiz['svc']}"
        assert sum(int(c["weight"]) for c in quiz["concepts"]) == 100
        pub = public_oral_quiz_view(quiz)
        assert "keywords" not in str(pub)
        assert "reference_answer" not in pub
        assert set(pub.get("prompts", {}).keys()) >= {"en-US", "zh-HK", "zh-TW"}


def test_oral_bank_epoch_renewal_archives_prior_round_and_rotates_kiosks(
    client_and_store: tuple[TestClient, MemoryStore],
) -> None:
    client, _store = client_and_store

    # 1. Round 1 (default epoch=1): student solves a kiosk on cloudstarter
    r_get1 = client.get(
        "/api/oral-quiz?scene_id=cloudstarter&col=10&row=10",
        headers={"X-Dev-User": "epoch-student@hkiit.edu.hk"},
    )
    assert r_get1.status_code == 200
    q1 = r_get1.json()["quiz"]
    assert r_get1.json()["oral_bank_epoch"] == 1
    slot_id = q1["slot_id"]

    # Pass Round 1 using the matching reference concepts via server-side 2-stage grader
    full_q1 = get_oral_quiz_by_id(q1["id"])
    assert full_q1 is not None
    r_sub1 = client.post(
        "/api/oral-quiz/submit",
        headers={"X-Dev-User": "epoch-student@hkiit.edu.hk"},
        json={
            "quiz_id": q1["id"],
            "slot_id": slot_id,
            "transcript": full_q1["reference_answer"],
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_sub1.status_code == 200
    assert r_sub1.json()["passed"] is True
    assert r_sub1.json()["oral_bank_epoch"] == 1

    # 2. Instructor bumps oral_bank_epoch to 2 in /api/admin/config
    r_cfg = client.put(
        "/api/admin/config",
        headers={"X-Dev-User": "admin-local"},
        json={"oral_bank_epoch": 2},
    )
    assert r_cfg.status_code == 200
    assert r_cfg.json()["oral_bank_epoch"] == 2

    # 3. Same kiosk now serves the rotated ADK question as fresh (solved=False) for Round 2
    r_get2 = client.get(
        "/api/oral-quiz?scene_id=cloudstarter&col=10&row=10",
        headers={"X-Dev-User": "epoch-student@hkiit.edu.hk"},
    )
    assert r_get2.status_code == 200
    body2 = r_get2.json()
    assert body2["oral_bank_epoch"] == 2
    assert body2["solved"] is False
    assert body2["quiz"]["slot_id"] == slot_id
    assert body2["quiz"]["id"] != q1["id"]

    # 4. Teacher Admin Mark Report still preserves Round 1 snapshot (with question_prompt) and filters by epoch
    r_marks_all = client.get("/api/admin/oral-marks", headers={"X-Dev-User": "admin-local"})
    assert r_marks_all.status_code == 200
    assert r_marks_all.json()["oral_bank_epoch"] == 2
    r1_rows = [r for r in r_marks_all.json()["rows"] if r["user_id"] == "epoch-student@hkiit.edu.hk"]
    assert len(r1_rows) == 1
    assert r1_rows[0]["oral_bank_epoch"] == 1
    assert r1_rows[0]["slot_id"] == slot_id
    assert r1_rows[0]["question_prompt"] != ""

    r_marks_e2 = client.get("/api/admin/oral-marks?epoch=2", headers={"X-Dev-User": "admin-local"})
    assert r_marks_e2.status_code == 200
    assert all(r["oral_bank_epoch"] == 2 for r in r_marks_e2.json()["rows"])


