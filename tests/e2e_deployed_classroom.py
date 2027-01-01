"""Opt-in Hong Kong DEV smoke test. Never run during a class.

Run with --project gcp-pocket-hk-xxxxxxxx. Creates and removes three disposable
Firebase users. Optionally exercises the actual GCS practical in a separately
provisioned, empty hk-lab-e2e-* project with grader IAM already configured.
No tokens, invite codes, passwords, signed URLs or chat transcripts are printed.
"""
from __future__ import annotations

import argparse
import asyncio
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, contextmanager
import json
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time

import httpx
from websockets.sync.client import connect

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.create_firebase_trainer import _get_access_token, generate_strong_password
from scripts.reset_trainer import reset_trainer
from campus_load import exercise


def checked(response, operation):
    if not response.is_success:
        raise RuntimeError(f"{operation} returned HTTP {response.status_code}")
    return response


def receive(ws, kind, timeout=12):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        frame = json.loads(ws.recv(timeout=max(0.01, deadline - time.monotonic())))
        if frame["type"] == kind:
            return frame
        if frame["type"] == "chat_error":
            raise RuntimeError(f"Room rejected {kind}")
    raise TimeoutError(kind)


def send(ws, kind, **fields):
    ws.send(json.dumps({"type": kind, **fields}))


def cleanup_fixture_data(http, admin_headers, uid, presence_only):
    project = admin_headers["X-Goog-User-Project"]
    docs = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents"
    lock = http.get(f"{docs}/active_locks/{uid}", headers=admin_headers)
    if lock.status_code != 404:
        checked(lock, "check fixture lab lock")
        raise RuntimeError("Fixture still has a lab in progress; its grading records were preserved")
    # Only called for a UID just created by this run. Release its test lab for repeat runs.
    if not presence_only:
        reset_trainer(project_id=project, uid=uid, clear_project_history=True,
                      token=admin_headers["Authorization"].removeprefix("Bearer "))
    for collection in ("trainer_profiles", "rate_limits"):
        result = http.delete(f"{docs}/{collection}/{uid}", headers=admin_headers)
        if result.status_code != 404:
            checked(result, "delete fixture metadata")


def account(http, admin_api, admin_headers, key, origin, instructor, cleanup, *, presence_only=False):
    password = generate_strong_password()
    email = f"campus-e2e-{secrets.token_hex(8)}@example.invalid"
    user = checked(http.post(admin_api + "/accounts", headers=admin_headers, json={
        "email": email, "emailVerified": True, "password": password,
    }), "create fixture user").json()
    uid = user["localId"]
    cleanup.callback(lambda: checked(http.post(admin_api + "/accounts:delete",
                     headers=admin_headers, json={"localId": uid}), "delete fixture user"))
    cleanup.callback(cleanup_fixture_data, http, admin_headers, uid, presence_only)
    if instructor:
        checked(http.post(admin_api + "/accounts:update", headers=admin_headers, json={
            "localId": uid, "customAttributes": json.dumps({"admin": True}),
        }), "set fixture instructor claim")
    login = checked(http.post(
        "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword",
        params={"key": key}, headers={"Referer": origin + "/"}, json={
            "email": email, "password": password, "returnSecureToken": True,
        }), "Firebase sign-in").json()
    return {"Authorization": "Bearer " + login["idToken"], "Origin": origin}, {"email": email, "password": password}


def classroom(http, api, origin, room, instructor, pupils, browser_users, load_users=()):
    def call(path, headers, **body):
        return checked(http.post(api + path, headers=headers, json=body), path).json()

    status = checked(http.get(api + "/api/multiplayer/status"), "room policy").json()
    if status["open"]:
        raise RuntimeError("Refusing to interrupt an existing class")
    marks = api + "/api/marks"
    before = checked(http.get(marks, headers=pupils[0]), "starting marks").json()
    opened = checked(http.post(api + "/api/admin/multiplayer/open", headers=instructor, json={"minutes": 10}), "open fixture class")
    tag = opened.headers["etag"]
    try:
        with ExitStack() as sockets:
            clients = []
            for headers, avatar, game in zip([*pupils, instructor], ["rose", "emerald", "indigo"],
                                             ["game01", "game01", "game02"], strict=True):
                # The disposable user's trainer_profiles document is removed during fixture cleanup.
                confirm = checked(http.put(api + "/api/trainer/appearance", headers=headers,
                                          json={"avatar": avatar}), "confirm fixture appearance")
                assert confirm.json() == {"avatar": avatar}
                ticket = call("/api/multiplayer/join?game=" + game, headers)["ticket"]
                ws = sockets.enter_context(connect(room, origin=origin, open_timeout=30, close_timeout=3))
                send(ws, "join", ticket=ticket)
                assert receive(ws, "ready")["game"] == game
                clients.append(ws)
            a, b, spectator = clients
            for col, ws in enumerate(clients):
                send(ws, "move", floor="cloudstarter", col=col + 39, row=37, dir="right", moving=False)
            deadline = time.monotonic() + 15
            while True:
                peers = receive(a, "peers", max(0.01, deadline - time.monotonic()))["peers"]
                assert all(p["avatar"] == "emerald" for p in peers)
                if len(peers) == 1:
                    break
            assert receive(spectator, "peers")["peers"] == []
            send(a, "chat_invite")
            code = receive(a, "chat_code")["code"]
            send(b, "chat_redeem", code=code)
            receive(a, "chat_request")
            send(a, "chat_accept")
            receive(a, "chat_connected")
            receive(b, "chat_connected")
            text = "Ready for the lab?"
            send(a, "chat_send", text=text)
            assert receive(b, "chat_message")["text"] == text
            end = time.monotonic() + 1.5
            while time.monotonic() < end:
                try:
                    frame = json.loads(spectator.recv(timeout=max(0.01, end - time.monotonic())))
                except TimeoutError:
                    break
                assert frame["type"] not in {"chat_message", "chat_code", "chat_request"}
            send(b, "move", floor="cloudstarter", col=40, row=30, dir="up", moving=False)
            receive(a, "chat_closed")
            assert receive(a, "peers")["peers"] == []
        assert checked(http.get(marks, headers=pupils[0]), "ending marks").json() == before
        if browser_users:
            subprocess.run(
                ["node", str(Path(__file__).with_name("e2e_live_chat.mjs"))],
                input=json.dumps({"origin": origin, "users": browser_users}),
                text=True, check=True, timeout=210,
            )
        if load_users:
            assert checked(http.get(api + "/api/multiplayer/status"), "confirm fixture window").headers.get("etag") == tag
            stats = asyncio.run(exercise(api, room, origin, load_users))
            assert checked(http.get(marks, headers=pupils[0]), "post-load marks").json() == before
            print("PASS deployed room load:", json.dumps(stats), flush=True)
    finally:
        current = checked(http.get(api + "/api/multiplayer/status"), "check fixture ownership")
        if current.headers.get("etag") == tag:
            call("/api/admin/multiplayer/close", instructor)
        elif current.json()["open"]:
            raise RuntimeError("Class window changed; not closing another instructor's class")
    print("PASS: Firebase sign-in, authenticated movement, code pairing, private chat and unchanged marks")


@contextmanager
def fixture_owner_label(http, admin_headers, lab, label):
    key = "cloud-guardians-trainer"
    if not re.fullmatch(r"hk-lab-e2e-[a-z0-9]{6,16}", lab) or not re.fullmatch(r"t[a-f0-9]{32}", label):
        raise ValueError("Expected a disposable test lab and a trainer ownership label")
    base = "https://cloudresourcemanager.googleapis.com/v3/"

    def project():
        data = checked(http.get(base + "projects/" + lab, headers=admin_headers), "read fixture labels").json()
        if data.get("projectId") != lab or not re.fullmatch(r"projects/\d+", data["name"]) or not data.get("etag"):
            raise RuntimeError("Unexpected fixture project metadata")
        return data

    def update(data, labels):
        operation = checked(http.patch(base + data["name"], params={"updateMask": "labels"},
                            headers=admin_headers, json={"etag": data["etag"], "labels": labels}), "update fixture label").json()
        deadline = time.monotonic() + 90
        while not operation.get("done"):
            if time.monotonic() >= deadline:
                raise TimeoutError("Fixture label operation did not finish")
            time.sleep(1)
            operation = checked(http.get(base + operation["name"], headers=admin_headers), "wait for fixture label").json()
        if operation.get("error"):
            raise RuntimeError("Fixture label update failed")

    data = project()
    original = data.get("labels") or {}
    if original.get(key):
        raise RuntimeError("Refusing to overwrite an existing lab ownership label")
    update(data, {**original, key: label})
    try:
        yield
    finally:
        data = project()
        if data.get("labels", {}).get(key) == label:
            restore = {k: v for k, v in data["labels"].items() if k != key}
            if key in original:
                restore[key] = original[key]
            update(data, restore)
            data = project()
            if data.get("labels", {}).get(key) == label:
                # Resource Manager may merge maps. Clear only our ownership value, not all labels.
                update(data, {**data["labels"], key: ""})
                if project().get("labels", {}).get(key) == label:
                    raise RuntimeError("Disposable lab still has this run's ownership label")


def practical(http, api, headers, admin_headers, lab):
    game, task = "game01", "188_gcs_baseline_beginner"
    def get(route, **params):
        return checked(http.get(api + route, headers=headers, params=params), route).json()

    def post(route, **payload):
        return checked(http.post(api + route, headers=headers, json=payload), route).json()

    with fixture_owner_label(http, admin_headers, lab, get("/api/gcpaccount/status")["ownership_label"]["cloud-guardians-trainer"]):
        post("/api/gcpaccount", project_id=lab, region="asia-east2")
    spawn = next(x for x in get("/api/overworld/spawns", game=game)["spawns"] if x["task_id"] == task)
    session = post("/api/mission/start", game=game, task_id=task,
                   encounter_token=spawn["encounter_token"])["session"]
    def wait_for(status):
        until = time.monotonic() + 600
        while time.monotonic() < until:
            current = get("/api/mission/status/" + session["session_id"])["session"]
            if current["status"] == status:
                return current
            if current["status"] in {"failed", "escaped", "skipped"} or current.get("check_failed"):
                raise RuntimeError(f"Grading failed at {current.get('failed_phase') or current['status']}")
            time.sleep(5)
        raise TimeoutError(f"Grader did not reach {status}")

    ready = wait_for("ready")
    bucket = ready["session_json"]["bucket_name"]
    assert re.fullmatch(r"gcp-game-[a-z0-9-]+", bucket)
    created = checked(http.post("https://storage.googleapis.com/storage/v1/b", params={"project": lab},
                      headers=admin_headers, json={
                          "name": bucket, "location": "ASIA-EAST2", "storageClass": "STANDARD",
                          "iamConfiguration": {"uniformBucketLevelAccess": {"enabled": True},
                                               "publicAccessPrevention": "enforced"},
                      }), "create practical bucket").json()
    try:
        post("/api/mission/submit", session_id=session["session_id"])
        caught = wait_for("caught")
        assert get("/api/marks")["total_marks"] > 0
        assert caught["cleanup_passed"] and caught.get("report_url")
        report = checked(http.get(caught["report_url"]), "fetch signed grader report")
        assert "<html" in report.text[:2048].lower(), "Expected the HTML grading report"
        print("PASS: real GCS practical, server check, cleanup, assessed marks and signed report")
    finally:
        # Never force-delete objects; remove only the empty fixture we created.
        result = http.delete("https://storage.googleapis.com/storage/v1/b/" + bucket,
                             headers=admin_headers, params={"ifMetagenerationMatch": created["metageneration"]})
        if result.status_code not in (204, 404):
            raise RuntimeError(f"Check test bucket cleanup: HTTP {result.status_code}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--lab-project")
    parser.add_argument("--browser", action="store_true", help="Also exercise two real browser sessions.")
    parser.add_argument("--load-students", type=int, default=0, help="8–100 simultaneous disposable students; opt-in, closed class only.")
    args = parser.parse_args()
    if not re.fullmatch(r"gcp-pocket-hk-[0-9a-f]{8}", args.project):
        parser.error("only an isolated HK dev host may be tested")
    if args.lab_project and not re.fullmatch(r"hk-lab-e2e-[a-z0-9]{6,16}", args.lab_project):
        parser.error("use a dedicated throwaway grading project")
    if args.load_students and not 8 <= args.load_students <= 100:
        parser.error("--load-students must be 8–100")
    origin = f"https://{args.project}-web.web.app"
    admin_api = f"https://identitytoolkit.googleapis.com/v1/projects/{args.project}"
    admin_headers = {"Authorization": "Bearer " + _get_access_token(), "X-Goog-User-Project": args.project}
    with httpx.Client(timeout=90) as http, ExitStack() as cleanup:
        config = checked(http.get(origin + "/config.js"), "load deployed config").text
        api = re.search(r'POCKET_RPG_API_BASE = "(https://[a-z0-9.-]+\.run\.app)"', config)[1]
        room = re.search(r'POCKET_RPG_ROOM_URL = "(wss://[a-z0-9.-]+\.run\.app/room)"', config)[1]
        html = checked(http.get(origin), "load classroom page")
        assert room.removesuffix("/room") in html.headers["Content-Security-Policy"]
        auth = checked(http.get(api + "/api/auth/config"), "load sign-in config").json()
        assert auth["auth_domain"] == f"{args.project}.firebaseapp.com" and auth["auth_mode"] == "firebase"
        if auth.get("exam_mode") or checked(http.get(api + "/api/multiplayer/status"), "room policy").json()["open"]:
            raise RuntimeError("Refusing to test during an exam or active class")
        users = [account(http, admin_api, admin_headers, auth["api_key"], origin, i == 0, cleanup)
                 for i in range(3)]
        headers = [u[0] for u in users]
        games = checked(http.get(api + "/api/games", headers=headers[1]), "list enabled games").json()["games"]
        if not {"game01", "game02"}.issubset({game["game"] for game in games}):
            raise RuntimeError("Both fixture game packs must be enabled; no instructor settings changed")
        load_users = headers[1:].copy() if args.load_students else []
        with ThreadPoolExecutor(max_workers=4) as pool:
            for start in range(2, args.load_students, 4):
                futures = [pool.submit(account, http, admin_api, admin_headers, auth["api_key"], origin, False,
                                       cleanup.enter_context(ExitStack()), presence_only=True)
                           for _ in range(start, min(start + 4, args.load_students))]
                load_users.extend(f.result()[0] for f in futures)
        classroom(http, api, origin, room, headers[0], headers[1:],
                  [u[1] for u in users[1:]] if args.browser else [], load_users)
        if args.lab_project:
            practical(http, api, headers[1], admin_headers, args.lab_project)


if __name__ == "__main__":
    main()
