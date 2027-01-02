"""Server-Authoritative 101 GCP Architecture Concept Catalog (`en-US`, `zh-HK`, `zh-CN`, `zh-TW`).

Loaded from `concept_bank_data.json` (exported from `web-game/gcp-world-data.js` + `web-game/gcp-concept-i18n.js`).
Used by `POST /api/concepts/speak` to enforce server-authoritative `title`, `svc`, and localized `concept_text`
so client scripts cannot spoof `concept_text = transcript = "hello world"`.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

_DATA_PATH = Path(__file__).resolve().parent / "concept_bank_data.json"


def _load_concept_bank() -> dict[str, dict[str, Any]]:
    raw = json.loads(_DATA_PATH.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise RuntimeError("concept_bank_data.json must be a JSON object keyed by concept_id")
    return raw


CONCEPT_BANK: dict[str, dict[str, Any]] = _load_concept_bank()


def get_authoritative_concept(concept_id: str, language: str = "en-US") -> dict[str, str] | None:
    """Return authoritative server-side concept metadata and localized text for `concept_id`, or None if unknown."""
    entry = CONCEPT_BANK.get(str(concept_id or "").strip())
    if not isinstance(entry, dict):
        return None
    summaries = entry.get("summaries") or {}
    lang = str(language or "en-US").strip()
    concept_text = (
        summaries.get(lang)
        or (summaries.get("zh-CN") if lang == "zh-TW" else None)
        or summaries.get("en-US")
        or ""
    )
    return {
        "id": str(entry.get("id") or concept_id),
        "scene_id": str(entry.get("scene_id") or ""),
        "svc": str(entry.get("svc") or "gcp"),
        "title": str(entry.get("title") or concept_id),
        "concept_text": str(concept_text),
    }
