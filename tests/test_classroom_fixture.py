import json

import httpx
import pytest

from e2e_deployed_classroom import fixture_owner_label


def test_disposable_label_preserves_concurrent_edits_and_existing_ownership():
    lab, key, owner = "hk-lab-e2e-000001", "cloud-guardians-trainer", "t" + "a" * 32
    doc = {"name": "projects/123", "projectId": lab, "etag": "before", "labels": {"course": "one"}}

    def api(req):
        if req.method == "GET":
            assert req.url.path.endswith("/" + lab)
            return httpx.Response(200, json=doc)
        assert req.method == "PATCH" and req.url.path.endswith("/projects/123")
        assert req.url.params["updateMask"] == "labels"
        body = json.loads(req.content)
        assert body["etag"] == doc["etag"]
        doc["labels"] = body["labels"]
        return httpx.Response(200, json={"done": True})

    with httpx.Client(transport=httpx.MockTransport(api)) as http:
        with fixture_owner_label(http, {}, lab, owner):
            assert doc["labels"] == {"course": "one", key: owner}
            with pytest.raises(RuntimeError, match="overwrite"):
                with fixture_owner_label(http, {}, lab, "t" + "b" * 32):
                    pytest.fail("existing fixture label overwritten")
            doc["labels"]["term"] = "spring"
            doc["etag"] = "fresh"
    assert doc["labels"] == {"course": "one", "term": "spring"}


def test_disposable_label_releases_ownership_when_provider_merges_label_maps():
    lab, key = "hk-lab-e2e-000001", "cloud-guardians-trainer"
    doc = {"name": "projects/123", "projectId": lab, "etag": "test", "labels": {"purpose": "fixture"}}

    def api(req):
        if req.method == "GET":
            return httpx.Response(200, json=doc)
        body = json.loads(req.content)
        assert body["etag"] == doc["etag"]
        doc["labels"].update(body["labels"])
        return httpx.Response(200, json={"done": True})

    with httpx.Client(transport=httpx.MockTransport(api)) as http:
        for owner in ("t" + "a" * 32, "t" + "b" * 32):
            with fixture_owner_label(http, {}, lab, owner):
                assert doc["labels"][key] == owner
            assert doc["labels"] == {key: "", "purpose": "fixture"}
