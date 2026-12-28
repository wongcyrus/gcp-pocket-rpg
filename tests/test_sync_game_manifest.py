"""Unit tests for scripts/sync_game_manifest.py and manifest-driven catalog loading."""
from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from scripts.sync_game_manifest import sync_manifest, validate_manifest
from src.platform_api.app import create_app
from src.platform_api.store import MemoryStore


def _write_task(pack_dir: Path, task_id: str, meta: dict) -> None:
    tdir = pack_dir / task_id
    tdir.mkdir(parents=True, exist_ok=True)
    (tdir / "metadata.json").write_text(json.dumps(meta), encoding="utf-8")


def test_sync_manifest_preserves_existing_pins_and_assigns_unique_pokemon(
    tmp_path: Path,
) -> None:
    pack = tmp_path / "sample"
    _write_task(pack, "01_bucket_101", {"title": "Bucket 101", "difficulty": "beginner", "task_type": "create", "services": ["project", "storage"]})
    _write_task(pack, "02_pubsub_create", {"title": "Pub/Sub Create", "difficulty": "beginner", "task_type": "create", "services": ["project", "pubsub"]})
    _write_task(pack, "03_run_debug", {"title": "Cloud Run Debug", "difficulty": "beginner", "task_type": "debug", "services": ["iam", "project", "run"]})

    res1 = sync_manifest(pack, starter_tasks=["01_bucket_101"], write=True)
    assert res1["added"] == 3
    assert res1["total"] == 3
    assert validate_manifest(pack) == []

    # Pin snapshot before adding a brand-new task
    before = json.loads((pack / "game_manifest.json").read_text(encoding="utf-8"))["tasks"]
    assert before["01_bucket_101"]["power_tier"] == 0
    assert before["01_bucket_101"]["starter_rank"] == 0
    assert before["01_bucket_101"]["realm"] == "Bucket Bay"
    assert before["02_pubsub_create"]["power_tier"] == 1
    assert before["03_run_debug"]["power_tier"] == 3

    # Add a 4th task -> existing 3 entries MUST remain byte-for-byte identical, new task gets unique pokemon_id
    _write_task(pack, "04_adv_boss", {"title": "Advanced Boss", "difficulty": "advanced", "task_type": "debug", "services": ["project", "vpc"]})
    res2 = sync_manifest(pack, write=True)
    assert res2["added"] == 1
    assert res2["total"] == 4
    assert validate_manifest(pack) == []

    after = json.loads((pack / "game_manifest.json").read_text(encoding="utf-8"))["tasks"]
    for tid in ("01_bucket_101", "02_pubsub_create", "03_run_debug"):
        assert after[tid] == before[tid]
    assert after["04_adv_boss"]["power_tier"] == 5
    pids = [entry["pokemon_id"] for entry in after.values()]
    assert len(pids) == len(set(pids))


def test_platform_api_reads_manifest_without_hardcoded_task_ids(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pack = tmp_path / "custompack"
    _write_task(pack, "custom_starter_xyz", {"title": "Custom 101", "difficulty": "beginner", "task_type": "create", "services": ["project", "storage"]})
    _write_task(pack, "custom_normal_abc", {"title": "Custom Normal", "difficulty": "beginner", "task_type": "create", "services": ["project", "logging"]})
    (pack / "game_manifest.json").write_text(
        json.dumps(
            {
                "schema_version": 1,
                "game": "custompack",
                "tasks": {
                    "custom_starter_xyz": {
                        "pokemon_id": 10,
                        "power_tier": 0,
                        "starter_rank": 0,
                        "realm": "Bucket Bay",
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    monkeypatch.setenv("AUTH_MODE", "local")
    monkeypatch.setenv("ALLOW_INSECURE_LOCAL_AUTH", "1")
    monkeypatch.setenv("LOCAL_PACKS_ROOT", str(tmp_path))

    app = create_app(store=MemoryStore(), workflow_starter=lambda _s: None)
    client = TestClient(app)

    sp = client.get("/api/overworld/spawns?game=custompack&scene=cloudstarter")
    assert sp.status_code == 200
    spawns = sp.json()["spawns"]
    # Manifest-pinned starter task from Bucket Bay is promoted to #1 in CloudStarter Town with zero hardcoding
    assert spawns[0]["task_id"] == "custom_starter_xyz"
    assert spawns[0]["pokemon_id"] == 10
    assert spawns[0]["power_tier"] == 0
    assert spawns[0]["starter_rank"] == 0
    # Unlisted task still works seamlessly via deterministic fallback
    assert spawns[1]["task_id"] == "custom_normal_abc"
    assert spawns[1]["power_tier"] == 1
    assert spawns[1]["starter_rank"] == 99
