"""Unit & API tests for Voice-Only Speak-Once GCP Concept Flashcard Grading & Real Marks."""
from __future__ import annotations

import io
import zipfile

from fastapi.testclient import TestClient
import pytest

from src.platform_api.app import create_app
from src.platform_api.concept_speech import (
    CONCEPT_MARK_AWARD,
    CONCEPT_XP_AWARD,
    TOTAL_GCP_CONCEPTS,
    call_vertex_gemini_decision_concept_grader,
    compute_read_aloud_coverage,
    grade_concept_speech,
)
from src.platform_api.oral_bank import (
    _GLOBAL_MINUTE_BUCKETS,
    clear_gemini_price_cache,
)
from src.platform_api.store import MemoryStore


@pytest.fixture(autouse=True)
def _local_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("ADMIN_UIDS", "admin-local")
    monkeypatch.setattr("src.platform_api.oral_bank.ORAL_RATE_LIMIT_COOLDOWN_SEC", 0)
    monkeypatch.setattr("src.platform_api.oral_bank.ORAL_RATE_LIMIT_PER_MIN", 60)
    monkeypatch.setattr("src.platform_api.oral_bank.ORAL_RATE_LIMIT_PER_HOUR", 500)
    monkeypatch.setattr("src.platform_api.oral_bank.ORAL_RATE_LIMIT_PER_DAY", 1000)
    monkeypatch.setattr("src.platform_api.oral_bank.ORAL_RATE_LIMIT_GLOBAL_PER_MIN", 500)
    monkeypatch.delenv("GCP_HOST_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_CLOUD_PROJECT", raising=False)
    _GLOBAL_MINUTE_BUCKETS.clear()
    clear_gemini_price_cache()


def test_stage1_read_aloud_coverage_fast_pass() -> None:
    cov = compute_read_aloud_coverage(
        svc="run",
        title="Cloud Run Serverless Containers",
        concept_text="Cloud Run executes stateless containers automatically and scales down to zero when idle.",
        transcript="Cloud Run executes stateless containers automatically and scales to zero when idle",
    )
    assert cov["passed"] is True
    assert cov["coverage"] >= 0.45
    assert cov["score"] >= 45

    res = grade_concept_speech(
        concept_id="concept-cloud-run",
        svc="run",
        title="Cloud Run Serverless Containers",
        concept_text="Cloud Run executes stateless containers automatically and scales down to zero when idle.",
        transcript="Cloud Run executes stateless containers automatically and scales to zero when idle",
        language="en-US",
    )
    assert res["passed"] is True
    assert res["grader_mode"] == "read-aloud-rubric"
    assert res["gemini_usage"] is None


def test_stage1_cjk_cantonese_and_mandarin_read_aloud_fast_pass() -> None:
    zh_hk_text = "一個 Anycast IP 會經 Google 全球網絡，將 HTTP(S) 流量自動路由去最近而且健康嘅區域後端。"
    cov_hk = compute_read_aloud_coverage(
        svc="loadbalancing",
        title="Global External Application Load Balancer",
        concept_text=zh_hk_text,
        transcript="一個 Anycast IP 會經 Google 全球網絡將 HTTP 流量自動路由去最近而且健康嘅區域後端",
    )
    assert cov_hk["passed"] is True
    assert cov_hk["coverage"] >= 0.45

    res_hk = grade_concept_speech(
        concept_id="cloudstarter-item-2",
        svc="loadbalancing",
        title="Global External Application Load Balancer",
        concept_text=zh_hk_text,
        transcript="一個 Anycast IP 會經 Google 全球網絡將 HTTP 流量自動路由去最近而且健康嘅區域後端",
        language="zh-HK",
    )
    assert res_hk["passed"] is True
    assert res_hk["grader_mode"] == "read-aloud-rubric"
    assert res_hk["gemini_usage"] is None

    zh_cn_text = "单一 Anycast IP 会通过 Google 全球网络，将 HTTP(S) 流量自动路由至最近且健康的区域后端。"
    res_cn = grade_concept_speech(
        concept_id="cloudstarter-item-2",
        svc="loadbalancing",
        title="Global External Application Load Balancer",
        concept_text=zh_cn_text,
        transcript="单一 Anycast IP 会通过 Google 全球网络将 HTTP 流量自动路由至最近且健康的区域后端",
        language="zh-CN",
    )
    assert res_cn["passed"] is True
    assert res_cn["grader_mode"] == "read-aloud-rubric"
    assert res_cn["gemini_usage"] is None
    assert "已验证" in res_cn["feedback"] and "实分" in res_cn["feedback"]
    assert "驗證" not in res_cn["feedback"] and "實分" not in res_cn["feedback"]
    assert "已驗證" in res_hk["feedback"] and "實分" in res_hk["feedback"]
    assert "验证" not in res_hk["feedback"] and "实分" not in res_hk["feedback"]

    zh_tw_text = "單一 Anycast IP 會透過 Google 全球網路，將 HTTP(S) 流量自動路由至最近且健康的區域後端。"
    res_tw = grade_concept_speech(
        concept_id="cloudstarter-item-2",
        svc="loadbalancing",
        title="Global External Application Load Balancer",
        concept_text=zh_tw_text,
        transcript="單一 Anycast IP 會透過 Google 全球網路將 HTTP 流量自動路由至最近且健康的區域後端",
        language="zh-TW",
    )
    assert res_tw["passed"] is True
    assert res_tw["grader_mode"] == "read-aloud-rubric"
    assert res_tw["gemini_usage"] is None

    # Paraphrase in Cantonese with low overlap should NOT false-pass Stage 1 and should fall back to Stage 2
    called_stage2 = {"count": 0}

    def _fake_decision(**kwargs):
        called_stage2["count"] += 1
        return {
            "concept_id": kwargs["concept_id"],
            "score": 85,
            "passed": True,
            "noul": 0.85,
            "grader_mode": "gemini-decision-2",
            "feedback": "ok",
            "gemini_usage": None,
            "_decision_validated": True,
        }

    res_para = grade_concept_speech(
        concept_id="cloudstarter-item-2",
        svc="loadbalancing",
        title="Global External Application Load Balancer",
        concept_text=zh_hk_text,
        transcript="用單一網址幫我將網頁請求送去最就近正常運作嘅伺服器",
        language="zh-HK",
        decision_grader=_fake_decision,
    )
    assert called_stage2["count"] == 1
    assert res_para["passed"] is True
    assert res_para["grader_mode"] == "gemini-decision-2"


def test_stage2_gemini_decision_noul_pass_and_usage(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ORAL_GEMINI_INPUT_RATE_PER_1M", "0.10")
    monkeypatch.setenv("ORAL_GEMINI_OUTPUT_RATE_PER_1M", "0.0")
    captured: dict = {}

    def _fake_http_post(url: str, headers: dict, json: dict, timeout: float) -> dict:
        captured["url"] = url
        captured["payload"] = json
        return {
            "answers": {
                "concept_understood": {
                    "noul": 0.91,
                }
            },
            "usage": {
                "total_input_tokens": 350,
                "total_output_tokens": 0,
                "total_tokens": 350,
            },
        }

    res = call_vertex_gemini_decision_concept_grader(
        concept_id="concept-cloud-armor",
        svc="armor",
        title="Cloud Armor Edge WAF",
        concept_text="Blocks Layer-7 DDoS and SQLi attacks at Google edge before traffic reaches backends.",
        transcript="Cloud Armor 可以喺邊緣幫負載平衡器擋住 DDoS 同 SQL 注入攻擊",
        language="zh-HK",
        http_post=_fake_http_post,
    )
    assert res is not None
    assert res["passed"] is True
    assert res["score"] == 91
    assert res["grader_mode"] == "gemini-decision-2"
    assert captured["payload"]["model"] == "gemini-decision-2"
    assert captured["payload"]["questions"]["concept_understood"]["type"] == "noul"
    assert res["gemini_usage"]["total_tokens"] == 350
    assert res["gemini_usage"]["output_tokens"] == 0
    assert res["gemini_usage"]["estimated_cost_usd"] == pytest.approx(0.000035, abs=1e-8)


def test_stage2_gemini_decision_noul_below_threshold_fails() -> None:
    def _fake_http_post(url: str, headers: dict, json: dict, timeout: float) -> dict:
        return {
            "answers": {"concept_understood": {"noul": 0.42}},
            "usage": {"total_input_tokens": 200, "total_output_tokens": 0, "total_tokens": 200},
        }

    res = call_vertex_gemini_decision_concept_grader(
        concept_id="concept-cloud-armor",
        svc="armor",
        title="Cloud Armor Edge WAF",
        concept_text="Blocks Layer-7 DDoS and SQLi attacks at Google edge.",
        transcript="我今日食咗叉燒飯好好味",
        language="zh-HK",
        http_post=_fake_http_post,
    )
    assert res is not None
    assert res["passed"] is False
    assert res["score"] == 42


def test_api_concepts_speak_voice_only_progress_and_admin_exports(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)

    student_headers = {"X-Dev-User": "student1@hkiit.edu.hk"}
    admin_headers = {"X-Dev-User": "admin-local"}

    # 1. Reject typed / non-voice input
    r_bad_mode = client.post(
        "/api/concepts/speak",
        headers=student_headers,
        json={
            "concept_id": "gcp-run-01",
            "svc": "run",
            "title": "Cloud Run",
            "concept_text": "Serverless container platform that scales to zero.",
            "transcript": "Cloud Run serverless container platform that scales to zero",
            "language": "en-US",
            "input_mode": "typed",
        },
    )
    assert r_bad_mode.status_code == 400

    # 2. Reject extra forbidden fields
    r_extra = client.post(
        "/api/concepts/speak",
        headers=student_headers,
        json={
            "concept_id": "gcp-run-01",
            "svc": "run",
            "title": "Cloud Run",
            "concept_text": "Serverless container platform that scales to zero.",
            "transcript": "Cloud Run serverless container platform that scales to zero",
            "language": "en-US",
            "input_mode": "voice",
            "bonus_cheat": 999,
        },
    )
    assert r_extra.status_code == 422

    # 3. Reject invalid concept_id
    r_bad_id = client.post(
        "/api/concepts/speak",
        headers=student_headers,
        json={
            "concept_id": "../evil/path",
            "svc": "run",
            "title": "Cloud Run",
            "concept_text": "Serverless container platform.",
            "transcript": "Cloud Run serverless container platform",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_bad_id.status_code == 400

    # 4. Stage 1 fast-pass awards +1 real mark and +5 XP on first clear
    r_pass = client.post(
        "/api/concepts/speak",
        headers=student_headers,
        json={
            "concept_id": "gcp-run-01",
            "svc": "run",
            "title": "Cloud Run",
            "concept_text": "Serverless container platform that scales down to zero when idle.",
            "transcript": "Cloud Run is a serverless container platform that scales down to zero when idle",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_pass.status_code == 200
    body = r_pass.json()
    assert body["passed"] is True
    assert body["spoken"] is True
    assert body["first_clear"] is True
    assert body["concept_mark"] == CONCEPT_MARK_AWARD
    assert body["mark_awarded"] == CONCEPT_MARK_AWARD
    assert body["xp_awarded"] == CONCEPT_XP_AWARD
    assert body["grader_mode"] == "read-aloud-rubric"

    # 5. Speaking same concept a second time does not double-award mark/XP
    r_repeat = client.post(
        "/api/concepts/speak",
        headers=student_headers,
        json={
            "concept_id": "gcp-run-01",
            "svc": "run",
            "title": "Cloud Run",
            "concept_text": "Serverless container platform that scales down to zero when idle.",
            "transcript": "Cloud Run is a serverless container platform that scales down to zero when idle",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_repeat.status_code == 200
    rep = r_repeat.json()
    assert rep["passed"] is True
    assert rep["first_clear"] is False
    assert rep["mark_awarded"] == 0
    assert rep["xp_awarded"] == 0
    assert rep["concept_mark"] == 1

    # 6. Stage 2 Cantonese paraphrase via mocked gemini-decision-2 records gemini_usage
    monkeypatch.setenv("ORAL_GEMINI_INPUT_RATE_PER_1M", "0.10")
    monkeypatch.setenv("ORAL_GEMINI_OUTPUT_RATE_PER_1M", "0.0")
    monkeypatch.setattr(
        "src.platform_api.concept_speech.call_vertex_gemini_decision_concept_grader",
        lambda **kwargs: {
            "concept_id": kwargs["concept_id"],
            "score": 88,
            "passed": True,
            "noul": 0.88,
            "grader_mode": "gemini-decision-2",
            "feedback": "已驗證口語講解！",
            "gemini_usage": {
                "model": "gemini-decision-2",
                "location": "global",
                "input_tokens": 300,
                "output_tokens": 0,
                "thoughts_tokens": 0,
                "cache_read_tokens": 0,
                "total_tokens": 300,
                "estimated_cost_usd": 0.00003,
                "pricing_source": "env-override",
                "pricing_fetched_at": "2027-01-02T00:00:00+00:00",
            },
            "_decision_validated": True,
        },
    )
    r_yue = client.post(
        "/api/concepts/speak",
        headers=student_headers,
        json={
            "concept_id": "gcp-armor-02",
            "svc": "armor",
            "title": "Cloud Armor",
            "concept_text": "Edge WAF protecting external load balancers against DDoS and SQL injection.",
            "transcript": "呢個服務係幫外部負載平衡器擋住網絡攻擊同埋 SQL 注入",
            "language": "zh-HK",
            "input_mode": "voice",
        },
    )
    assert r_yue.status_code == 200
    yue_body = r_yue.json()
    assert yue_body["passed"] is True
    assert yue_body["grader_mode"] == "gemini-decision-2"
    assert yue_body["first_clear"] is True
    assert yue_body["xp_awarded"] == 5

    # 7. Progress endpoint reports 2 / 101
    r_prog = client.get("/api/concepts/progress", headers=student_headers)
    assert r_prog.status_code == 200
    prog = r_prog.json()
    assert prog["spoken_count"] == 2
    assert prog["total_concepts"] == TOTAL_GCP_CONCEPTS
    assert "gcp-run-01" in prog["spoken_concepts"]
    assert "gcp-armor-02" in prog["spoken_concepts"]

    # 8. Admin overview, grades, concept-marks (JSON/CSV/XLSX), and gradebook XLSX worksheet
    r_ov = client.get("/api/admin/overview?refresh=true", headers=admin_headers)
    assert r_ov.status_code == 200
    assert r_ov.json()["counts"]["total_concepts_spoken"] == 2
    assert r_ov.json()["counts"]["total_gemini_calls"] == 1

    r_grades = client.get("/api/admin/grades?overall=true&refresh=true", headers=admin_headers)
    assert r_grades.status_code == 200
    student_row = next(r for r in r_grades.json()["rows"] if r["user_id"] == "student1@hkiit.edu.hk")
    assert student_row["concepts_spoken_count"] == 2
    assert student_row["concepts_marks"] == 2

    r_cm = client.get("/api/admin/concept-marks?refresh=true", headers=admin_headers)
    assert r_cm.status_code == 200
    assert r_cm.json()["count"] == 2
    assert r_cm.json()["total_marks"] == 2

    r_cm_csv = client.get("/api/admin/concept-marks?format=csv&refresh=true", headers=admin_headers)
    assert r_cm_csv.status_code == 200
    assert "concept_id" in r_cm_csv.text
    assert "gcp-run-01" in r_cm_csv.text

    r_gb_xlsx = client.get("/api/admin/grades?overall=true&format=xlsx&refresh=true", headers=admin_headers)
    assert r_gb_xlsx.status_code == 200
    with zipfile.ZipFile(io.BytesIO(r_gb_xlsx.content)) as zf:
        wb_xml = zf.read("xl/workbook.xml").decode("utf-8")
        assert "GCP Concepts Spoken" in wb_xml

    # 9. Full admin mark reset clears concept_completions
    r_reset = client.post(
        "/api/admin/students/student1@hkiit.edu.hk/reset-marks",
        headers=admin_headers,
        json={"confirm": "RESET"},
    )
    assert r_reset.status_code == 200
    r_prog_after = client.get("/api/concepts/progress", headers=student_headers)
    assert r_prog_after.json()["spoken_count"] == 0


def test_server_side_101_concept_bank_ignores_spoofed_client_concept_text() -> None:
    from src.platform_api.concept_bank import CONCEPT_BANK, get_authoritative_concept

    assert len(CONCEPT_BANK) == 101
    auth = get_authoritative_concept("cloudstarter-item-1", "en-US")
    assert auth is not None
    assert "cloud dns" in auth["title"].lower()
    assert "anycast" in auth["concept_text"].lower()

    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)
    headers = {"X-Dev-User": "cheater@hkiit.edu.hk"}

    # Attacker sends concept_text == transcript == "hello world foo bar baz" for a real 101 concept ID
    r_spoof = client.post(
        "/api/concepts/speak",
        headers=headers,
        json={
            "concept_id": "cloudstarter-item-1",
            "svc": "fake",
            "title": "hello world",
            "concept_text": "hello world foo bar baz qux",
            "transcript": "hello world foo bar baz qux",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_spoof.status_code == 200
    body = r_spoof.json()
    assert body["passed"] is False
    assert body["concept_mark"] == 0
    assert body["score"] < 45

    # Legitimate student reading the real Cloud DNS concept passes and stores authoritative svc/title
    r_real = client.post(
        "/api/concepts/speak",
        headers={"X-Dev-User": "legit@hkiit.edu.hk"},
        json={
            "concept_id": "cloudstarter-item-1",
            "svc": "spoofed_svc",
            "title": "spoofed title",
            "concept_text": "completely ignored client text",
            "transcript": "Cloud DNS serves authoritative DNS records from global anycast edge locations with 100% SLA availability",
            "language": "en-US",
            "input_mode": "voice",
        },
    )
    assert r_real.status_code == 200
    assert r_real.json()["passed"] is True
    saved = store.get_concept_completion("legit@hkiit.edu.hk", "cloudstarter-item-1")
    assert saved is not None
    assert saved["svc"] == "dns"
    assert saved["title"] == auth["title"]


def test_concept_speech_audio_hash_anti_sharing_and_multimodal_block() -> None:
    import base64

    store = MemoryStore()
    app = create_app(store=store)
    client = TestClient(app)

    raw_audio = b"CONCEPT_AUDIO_CLIP_" * 140
    audio_b64 = base64.b64encode(raw_audio).decode("ascii")

    r1 = client.post(
        "/api/concepts/speak",
        headers={"X-Dev-User": "student1@hkiit.edu.hk"},
        json={
            "concept_id": "cloudstarter-item-1",
            "svc": "dns",
            "title": "Cloud DNS Anycast Routing",
            "concept_text": "ignored",
            "transcript": "Cloud DNS serves authoritative DNS records from global anycast edge locations with 100% SLA availability",
            "language": "en-US",
            "input_mode": "voice",
            "audio_b64": audio_b64,
            "audio_mime": "audio/webm",
        },
    )
    assert r1.status_code == 200
    assert r1.json()["audio_sha256"] is not None

    # Another student submitting the same audio clip -> 409 Conflict
    r2 = client.post(
        "/api/concepts/speak",
        headers={"X-Dev-User": "student2@hkiit.edu.hk"},
        json={
            "concept_id": "cloudstarter-item-1",
            "svc": "dns",
            "title": "Cloud DNS Anycast Routing",
            "concept_text": "ignored",
            "transcript": "Cloud DNS serves authoritative DNS records from global anycast edge locations with 100% SLA availability",
            "language": "en-US",
            "input_mode": "voice",
            "audio_b64": audio_b64,
            "audio_mime": "audio/webm",
        },
    )
    assert r2.status_code == 409

    # Verify multimodal audio block sent to gemini-decision-2 concept grader
    captured: dict = {}

    def _fake_post(url: str, headers: dict, json: dict, timeout: float) -> dict:
        captured["payload"] = json
        return {
            "answers": {"concept_understood": {"noul": 0.9}},
            "usage": {"total_input_tokens": 250, "total_output_tokens": 0, "total_tokens": 250},
        }

    res = call_vertex_gemini_decision_concept_grader(
        concept_id="cloudstarter-item-1",
        svc="dns",
        title="Cloud DNS Anycast Routing",
        concept_text="Cloud DNS serves authoritative DNS records from global anycast edge locations.",
        transcript="Cloud DNS provides global anycast DNS routing.",
        language="en-US",
        http_post=_fake_post,
        audio_b64=audio_b64,
        audio_mime="audio/webm",
    )
    assert res is not None and res["passed"] is True
    assert isinstance(captured["payload"]["input"], list)
    assert captured["payload"]["input"][1] == {
        "type": "audio",
        "data": audio_b64,
        "mime_type": "audio/webm",
    }

