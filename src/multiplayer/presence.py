"""Encode only public, nearby trainer presence. Each gzip frame is independent."""
import gzip
import json


def _record(entry):
    id_, pos, avatar, name = entry
    return {"id": id_, "floor": pos.floor, "room": pos.room, "col": pos.col, "row": pos.row, "dir": pos.dir,
            "moving": pos.moving, "in_lab": pos.in_lab, "avatar": avatar, "name": name}


def _json(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"))


def encode_presence(previous, current, *, deltas, gzip_ok):
    text = None
    compare_full = True
    if (deltas and previous and current and previous[0][1].floor == current[0][1].floor
            and previous[0][1].room == current[0][1].room):
        old = {entry[0]: entry for entry in previous}
        updates = []
        for entry in current:
            before = old.pop(entry[0], None)
            if before == entry:
                continue
            record = _record(entry)
            if before is not None:
                prior = _record(before)
                record = {"id": entry[0], **{k: v for k, v in record.items() if prior[k] != v}}
            updates.append(record)
        if not updates and not old:
            return None  # Same peers; only their distance ordering changed.
        delta = {"type": "peer_delta"}
        if updates:
            delta["set"] = updates
        if old:
            delta["drop"] = list(old)
        text = _json(delta)
        compare_full = len(updates) + len(old) >= len(current)
    if compare_full:
        full = _json({"type": "peers", "peers": [_record(entry) for entry in current]})
        if text is None or len(full) <= len(text):
            text = full
    if gzip_ok:
        raw = text.encode("utf-8")
        if len(raw) >= 512:
            packed = gzip.compress(raw, compresslevel=1, mtime=0)
            if len(packed) + 32 < len(raw):
                return packed
    return text
