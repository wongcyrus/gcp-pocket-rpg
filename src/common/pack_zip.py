"""Safe zip extraction helper shared by platform-api and grader-worker."""
from __future__ import annotations

from pathlib import Path
import zipfile


def safe_extract_zip(zip_path: Path, dest_dir: Path) -> Path:
    """Extract a zip archive into dest_dir while blocking zip-slip path traversal."""
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_resolved = dest_dir.resolve()
    with zipfile.ZipFile(zip_path, "r") as zf:
        for info in zf.infolist():
            target = (dest_dir / info.filename).resolve()
            if not target.is_relative_to(dest_resolved):
                raise ValueError(f"Unsafe zip path: {info.filename}")
        zf.extractall(dest_dir)
    return dest_dir
