"""Static contract & safety tests for src/workflows/grader_workflow.yaml."""
from __future__ import annotations

from pathlib import Path
import sys

import yaml

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from src.grader_worker.app import PhaseResult
from src.platform_api.app import MissionCallbackRequest, MissionCompleteRequest


def _load_workflow() -> dict:
    wf_path = _ROOT / "src" / "workflows" / "grader_workflow.yaml"
    assert wf_path.exists(), f"Missing workflow file: {wf_path}"
    data = yaml.safe_load(wf_path.read_text(encoding="utf-8"))
    assert isinstance(data, dict) and "main" in data
    return data


def _step_map(steps_list: list[dict]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for item in steps_list:
        for k, v in item.items():
            out[k] = v
    return out


def test_grader_workflow_yaml_structure_and_cleanup_guarantees() -> None:
    wf = _load_workflow()
    steps = _step_map(wf["main"]["steps"])

    # Required top-level lifecycle steps
    for required in (
        "init_vars",
        "create_callback",
        "maybe_register_callback",
        "run_with_cleanup",
        "run_cleanup_safely",
        "maybe_report_complete",
        "return_result",
    ):
        assert required in steps, f"Missing required workflow step: {required}"

    # Main grading body must be wrapped in try/except so errors always flow to cleanup
    assert "try" in steps["run_with_cleanup"] and "except" in steps["run_with_cleanup"]
    # Cleanup itself must be wrapped in its own try/except so maybe_report_complete always runs
    assert "try" in steps["run_cleanup_safely"] and "except" in steps["run_cleanup_safely"]

    # Skip handling must exist inside run_with_cleanup
    inner = _step_map(steps["run_with_cleanup"]["try"]["steps"])
    assert "check_skip_action" in inner
    assert "phase_setup" in inner
    assert "phase_ready" in inner
    assert "await_student_submit" in inner
    assert "phase_check" in inner
    assert "maybe_retry_check" in inner


def test_ungraded_check_bypasses_student_retries_and_reaches_completion() -> None:
    steps = _step_map(_load_workflow()["main"]["steps"])
    inner = _step_map(steps["run_with_cleanup"]["try"]["steps"])
    no_checks, failed = inner["check_failed_phase"]["switch"]
    assert no_checks["condition"] == "${check_res.body.exit_code == 5}"
    assert _step_map(no_checks["assign"])["failed_phase"] == "no_checks"
    assert _step_map(failed["assign"])["failed_phase"] == "check"
    retry = inner["maybe_retry_check"]["switch"][0]
    assert 'failed_phase == "check"' in retry["condition"]
    assert retry["next"] == "await_student_submit"
    reset = _step_map(retry["steps"][-1]["clear_previous_failure"]["assign"])
    assert not reset["failed_phase"] and not reset["failure_detail"]
    complete = _step_map(steps["maybe_report_complete"]["switch"][0]["steps"])
    assert complete["report_complete"]["args"]["body"]["failed_phase"] == "${failed_phase}"


def test_grader_workflow_forwards_report_and_log_objects_matching_api_models() -> None:
    raw = (_ROOT / "src" / "workflows" / "grader_workflow.yaml").read_text(encoding="utf-8")
    wf = _load_workflow()
    steps = _step_map(wf["main"]["steps"])

    # Every field forwarded from PhaseResult must exist on the Pydantic model
    phase_fields = set(PhaseResult.model_fields.keys())
    assert "report_object" in phase_fields
    assert "log_object" in phase_fields
    assert 'best_log: ${default(map.get(check_res.body, "log_object"), null)}' in raw
    assert 'best_report: ${default(map.get(check_res.body, "report_object"), null)}' in raw

    # Retry callback body must only send keys accepted by MissionCallbackRequest
    inner = _step_map(steps["run_with_cleanup"]["try"]["steps"])
    retry_switch = inner["maybe_retry_check"]["switch"][0]["steps"]
    retry_map = _step_map(retry_switch)
    post_retry = _step_map(retry_map["register_retry_callback"]["switch"][0]["steps"])
    cb_body = post_retry["post_retry_callback"]["args"]["body"]
    cb_model_fields = set(MissionCallbackRequest.model_fields.keys())
    assert set(cb_body.keys()).issubset(cb_model_fields)
    assert "report_object" in cb_body and "log_object" in cb_body

    # Completion body must only send keys accepted by MissionCompleteRequest
    complete_steps = _step_map(steps["maybe_report_complete"]["switch"][0]["steps"])
    comp_body = complete_steps["report_complete"]["args"]["body"]
    comp_model_fields = set(MissionCompleteRequest.model_fields.keys())
    assert set(comp_body.keys()).issubset(comp_model_fields)
    assert "report_object" in comp_body and "log_object" in comp_body
    assert "cleanup_passed" in comp_body
