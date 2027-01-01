"""Bounded classroom workload for the opt-in deployed fixture, not a public endpoint benchmark."""
import asyncio
import gzip
import json
import math
import time

import httpx
from websockets.asyncio.client import connect


LOOKS = ("rose", "emerald", "indigo", "cyan")
ROUNDS = 8


def pose(i, wave=0):
    indoor = i % 4 >= 2
    return {"type": "move", "floor": "cloudstarter", "room": "r34_4" if indoor else "common",
            "col": 39 + (i // 4) % 5, "row": (20 if indoor else 34) + i // 20 + wave % 2,
            "dir": "down" if wave % 2 else "up", "moving": bool(wave % 2),
            "in_lab": wave > 0 and wave % 4 == 0}


def p95_ms(values):
    return round(1000 * sorted(values)[math.ceil(0.95 * len(values)) - 1])


async def exercise(api, room, origin, users):
    count = len(users)
    if not 8 <= count <= 100:
        raise ValueError("Expected 8–100 disposable students")
    sockets, joins, arrivals = {}, [], []
    views = [{} for _ in users]
    limits = asyncio.Semaphore(4)
    stats = {"frames": 0, "payload_bytes": 0, "gzip_frames": 0, "delta_frames": 0}

    async with httpx.AsyncClient(timeout=25) as http:
        async def join(i):
            async with limits:
                start = time.monotonic()
                game = "game02" if i % 2 else "game01"
                headers = users[i]
                avatar = LOOKS[i % 4]
                r = await http.put(api + "/api/trainer/appearance", headers=headers, json={"avatar": avatar})
                assert r.raise_for_status().json()["avatar"] == avatar
                r = await http.post(api + "/api/multiplayer/join", params={"game": game}, headers=headers)
                ticket = r.raise_for_status().json()["ticket"]
                ws = sockets[i] = await connect(room, origin=origin, compression=None, open_timeout=20, close_timeout=2)
                await ws.send(json.dumps({"type": "join", "ticket": ticket}))
                ready = json.loads(await asyncio.wait_for(ws.recv(), timeout=15))
                assert ready["type"] == "ready" and ready["game"] == game and ready["presence_sync"] == 1
                if i % 3:  # Mix full JSON, delta JSON, and gzip-capable connections.
                    await ws.send(json.dumps({"type": "presence_sync", "gzip": i % 3 == 2}))
                joins.append(time.monotonic() - start)

        async def observe(i, wave, start):
            view, ws = views[i], sockets[i]
            target = pose(i, wave)
            cohort = [pose(j, wave) for j in range(i % 4, count, 4) if j != i]
            def distance(p):
                return (p["col"] - target["col"]) ** 2 + (p["row"] - target["row"]) ** 2
            nearest = sorted(map(distance, cohort))[:8]
            while True:
                raw = await ws.recv()
                stats["frames"] += 1
                stats["payload_bytes"] += len(raw if isinstance(raw, bytes) else raw.encode())
                if isinstance(raw, bytes):
                    assert i % 3 == 2
                    stats["gzip_frames"] += 1
                    raw = gzip.decompress(raw)
                frame = json.loads(raw)
                if frame["type"] == "peers":
                    view.clear()
                    view.update((p["id"], p) for p in frame["peers"])
                    assert len(view) == len(frame["peers"])
                else:
                    assert frame["type"] == "peer_delta" and i % 3
                    stats["delta_frames"] += 1
                    for key in frame.get("drop", []):
                        del view[key]
                    for change in frame.get("set", []):
                        view.setdefault(change["id"], {}).update(change)
                assert len(view) <= 8
                assert all(p["floor"] == target["floor"] and p["room"] == target["room"]
                           and p["avatar"] == LOOKS[i % 4] for p in view.values()), "Peer outside expected game/room"
                if (sorted(map(distance, view.values())) == nearest and
                    all(all(p[key] == target[key] for key in ("dir", "moving", "in_lab")) for p in view.values())):
                    if wave:
                        arrivals.append(time.monotonic() - start)
                    return

        try:
            async with asyncio.timeout(85), asyncio.TaskGroup() as group:
                for i in range(count):
                    group.create_task(join(i))
            for wave in range(ROUNDS + 1):
                start = time.monotonic()
                async with asyncio.timeout(12):
                    await asyncio.gather(*(ws.send(json.dumps(pose(i, wave))) for i, ws in sockets.items()))
                    async with asyncio.TaskGroup() as group:
                        for i in range(count):
                            group.create_task(observe(i, wave, start))
                if wave < ROUNDS:
                    await asyncio.sleep(max(0, start + 2 - time.monotonic()))
        finally:
            await asyncio.gather(*(ws.close() for ws in sockets.values()), return_exceptions=True)
    return {"simultaneous_students": count, "game_room_groups": 4, "movement_waves": ROUNDS,
            "admission_p95_ms": p95_ms(joins), "view_convergence_p95_ms": p95_ms(arrivals),
            "view_convergence_max_ms": round(1000 * max(arrivals)), **stats}
