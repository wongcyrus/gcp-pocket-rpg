"""Unit tests for the shared zip-slip safe extractor (src/common/pack_zip.py)."""
from __future__ import annotations

from pathlib import Path
import sys
import zipfile

import pytest

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from src.common.pack_zip import safe_extract_zip


def test_safe_extract_zip_unpacks_valid_archive(tmp_path: Path) -> None:
    zpath = tmp_path / "ok.zip"
    with zipfile.ZipFile(zpath, "w") as zf:
        zf.writestr("tests/game01/001/metadata.json", '{"title": "ok"}')
    dest = tmp_path / "out"
    result = safe_extract_zip(zpath, dest)
    assert result == dest
    assert (dest / "tests" / "game01" / "001" / "metadata.json").read_text(encoding="utf-8") == '{"title": "ok"}'


def test_safe_extract_zip_blocks_traversal_and_absolute_paths(tmp_path: Path) -> None:
    zpath = tmp_path / "evil.zip"
    with zipfile.ZipFile(zpath, "w") as zf:
        zf.writestr("../../escape.txt", "bad")
    with pytest.raises(ValueError, match="Unsafe zip path"):
        safe_extract_zip(zpath, tmp_path / "out_evil")
