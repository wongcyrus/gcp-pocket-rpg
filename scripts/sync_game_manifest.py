"""Generate or incrementally update `game_manifest.json` inside a GCP task pack directory.

Appends newly discovered tasks without altering existing pinned `pokemon_id`,
`power_tier`, or `starter_rank` mappings, ensuring tasks can be added to a pack
repository without changing or breaking the game engine.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

# Cloud Guardian power tiers ordered by difficulty & evolution stage.
TIER_POKEMON_POOLS: dict[int, tuple[int, ...]] = {
    0: (10, 16, 19, 175, 13, 129, 172, 194, 41, 183),
    1: (1, 4, 7, 25, 37, 52, 54, 58, 63, 74, 81, 92, 133, 152, 155, 158, 252, 255, 258),
    2: (2, 5, 8, 17, 42, 64, 67, 75, 93, 148, 153, 156, 159, 180, 247, 253, 256, 259, 281, 305),
    3: (26, 82, 112, 123, 125, 126, 134, 135, 136, 181, 196, 197, 212, 282, 306, 330),
    4: (3, 6, 9, 18, 34, 65, 68, 76, 94, 130, 131, 143, 149, 154, 157, 160, 248, 254, 257, 260, 373, 376),
    5: (144, 145, 146, 150, 151, 249, 250, 251, 380, 381, 382, 383, 384, 385, 386),
}

REGION_BY_SERVICE: dict[str, str] = {
    "pubsub": "Pub/Sub Forest",
    "vpc": "VPC Route",
    "run": "Cloud Run Tower",
    "monitoring": "Monitoring Peak",
    "bigquery": "BigQuery Cavern",
    "storage": "Bucket Bay",
    "firestore": "Firestore Ruins",
    "secretmanager": "Secret Vault",
}


def _fnv1a_32(text: str) -> int:
    h = 2166136261
    for ch in text:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def _pick_primary_service(services: list[str]) -> str:
    cleaned = [str(s).lower() for s in (services or ["gcp"]) if str(s).strip()] or ["gcp"]
    non_generic = [s for s in cleaned if s not in {"project", "iam"}]
    mapped = next((s for s in non_generic if s in REGION_BY_SERVICE), None)
    if mapped is None:
        mapped = next((s for s in cleaned if s in REGION_BY_SERVICE), None)
    return mapped or (non_generic[0] if non_generic else cleaned[0])


def derive_power_tier(difficulty: str, task_type: str) -> int:
    diff = str(difficulty or "beginner").lower()
    ttype = str(task_type or "create").lower()
    if diff == "advanced":
        return 4 if ttype == "create" else 5
    if diff == "intermediate":
        return 3 if ttype == "create" else 4
    if ttype == "debug":
        return 3
    if ttype == "modify":
        return 2
    return 1


def _pick_pokemon_id(task_id: str, primary_svc: str, tier: int, used_ids: set[int]) -> int:
    pool = TIER_POKEMON_POOLS.get(tier, TIER_POKEMON_POOLS[1])
    h = _fnv1a_32(f"{task_id}:{primary_svc}")
    start = h % len(pool)
    for offset in range(len(pool)):
        cand = pool[(start + offset) % len(pool)]
        if cand not in used_ids:
            return cand
    for offset in range(386):
        cand = ((h + offset) % 386) + 1
        if cand not in used_ids:
            return cand
    return pool[start]


def sync_manifest(
    pack_dir: Path,
    *,
    starter_tasks: list[str] | None = None,
    write: bool = True,
) -> dict[str, Any]:
    """Load or create `<pack_dir>/game_manifest.json`, preserving all existing task entries."""
    manifest_path = pack_dir / "game_manifest.json"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    else:
        manifest = {
            "schema_version": 1,
            "game": pack_dir.name,
            "description": (
                "Static task-to-CloudMon mapping owned by this task pack. "
                "Pinning pokemon_id, power_tier, starter_rank, and realm here keeps existing "
                "CloudMon stable whenever new tasks are added."
            ),
            "tasks": {},
        }

    tasks_map: dict[str, dict[str, Any]] = dict(manifest.get("tasks") or {})
    starter_order = list(starter_tasks or [])
    used_ids: set[int] = {
        int(entry["pokemon_id"])
        for entry in tasks_map.values()
        if isinstance(entry, dict) and isinstance(entry.get("pokemon_id"), int)
    }

    added = 0
    for task_dir in sorted(pack_dir.iterdir()):
        meta_path = task_dir / "metadata.json"
        if not task_dir.is_dir() or not meta_path.exists():
            continue
        tid = task_dir.name
        if tid in tasks_map:
            continue
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        primary_svc = _pick_primary_service(list(meta.get("services") or ["gcp"]))
        realm = str(meta.get("realm") or REGION_BY_SERVICE.get(primary_svc, "Cloudlands"))
        if tid in starter_order:
            starter_rank = starter_order.index(tid)
            power_tier = 0
        elif isinstance(meta.get("power_tier"), int):
            power_tier = max(0, min(5, int(meta["power_tier"])))
            starter_rank = (
                int(meta["starter_rank"])
                if isinstance(meta.get("starter_rank"), int)
                else (99 if power_tier > 0 else 5)
            )
        else:
            power_tier = derive_power_tier(
                str(meta.get("difficulty") or "beginner"),
                str(meta.get("task_type") or "create"),
            )
            starter_rank = 99

        if isinstance(meta.get("pokemon_id"), int) and 1 <= int(meta["pokemon_id"]) <= 386:
            pokemon_id = int(meta["pokemon_id"])
        else:
            pokemon_id = _pick_pokemon_id(tid, primary_svc, power_tier, used_ids)
        used_ids.add(pokemon_id)

        entry: dict[str, Any] = {
            "pokemon_id": pokemon_id,
            "power_tier": power_tier,
            "realm": realm,
        }
        if starter_rank < 99:
            entry["starter_rank"] = starter_rank
        tasks_map[tid] = entry
        added += 1

    # Preserve sorted key order for clean git diffs
    manifest["schema_version"] = int(manifest.get("schema_version") or 1)
    manifest["game"] = str(manifest.get("game") or pack_dir.name)
    manifest["tasks"] = {k: tasks_map[k] for k in sorted(tasks_map)}

    if write:
        manifest_path.write_text(
            json.dumps(manifest, indent=2, sort_keys=False) + "\n",
            encoding="utf-8",
        )
    return {"manifest": manifest, "added": added, "total": len(manifest["tasks"])}


def validate_manifest(pack_dir: Path) -> list[str]:
    """Validate `game_manifest.json` against tasks in `pack_dir`; returns list of issues."""
    manifest_path = pack_dir / "game_manifest.json"
    if not manifest_path.exists():
        return [f"Missing {manifest_path}"]
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    issues: list[str] = []
    if data.get("schema_version") != 1:
        issues.append(f"Unsupported schema_version: {data.get('schema_version')!r}")
    tasks = data.get("tasks")
    if not isinstance(tasks, dict):
        return issues + ["'tasks' must be a JSON object"]

    seen_pokemon: dict[int, str] = {}
    disk_tasks = {
        d.name for d in pack_dir.iterdir() if d.is_dir() and (d / "metadata.json").exists()
    }
    for tid in sorted(disk_tasks):
        if tid not in tasks:
            issues.append(f"Task '{tid}' is missing from game_manifest.json")

    for tid, entry in tasks.items():
        if not isinstance(entry, dict):
            issues.append(f"Entry for '{tid}' must be an object")
            continue
        pid = entry.get("pokemon_id")
        if not isinstance(pid, int) or not (1 <= pid <= 386):
            issues.append(f"Task '{tid}' has invalid pokemon_id: {pid!r}")
        elif pid in seen_pokemon:
            issues.append(
                f"Duplicate pokemon_id {pid} shared by '{seen_pokemon[pid]}' and '{tid}'"
            )
        else:
            seen_pokemon[pid] = tid
        tier = entry.get("power_tier")
        if not isinstance(tier, int) or not (0 <= tier <= 5):
            issues.append(f"Task '{tid}' has invalid power_tier: {tier!r}")
        if "starter_rank" in entry:
            sr = entry["starter_rank"]
            if not isinstance(sr, int) or sr < 0:
                issues.append(f"Task '{tid}' has invalid starter_rank: {sr!r}")
    return issues


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Sync or validate static game_manifest.json in a GCP task pack directory."
    )
    parser.add_argument(
        "--pack-dir",
        required=True,
        help="Path to the task pack folder (e.g. e:/working/gcp-game-rule-sample/tests/sample).",
    )
    parser.add_argument(
        "--starters",
        default="",
        help="Optional comma-separated ordered task IDs to pin as Tier 0 starter_rank 0..N.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Validate existing game_manifest.json without modifying files.",
    )
    args = parser.parse_args(argv)
    pack_dir = Path(args.pack_dir).resolve()
    if not pack_dir.is_dir():
        parser.error(f"Pack directory does not exist: {pack_dir}")

    if args.check:
        issues = validate_manifest(pack_dir)
        if issues:
            for item in issues:
                print(f"ERROR: {item}")
            return 1
        print(f"OK: {pack_dir / 'game_manifest.json'} is valid with zero issues.")
        return 0

    starters = [s.strip() for s in args.starters.split(",") if s.strip()]
    res = sync_manifest(pack_dir, starter_tasks=starters, write=True)
    issues = validate_manifest(pack_dir)
    if issues:
        for item in issues:
            print(f"WARNING: {item}")
    print(
        f"Synced {pack_dir / 'game_manifest.json'}: added={res['added']} total={res['total']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
