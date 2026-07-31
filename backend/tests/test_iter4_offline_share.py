"""Iter 4 — verify backend accepts client-generated (Node/JS) share tokens.

The frontend now encodes shares 100% offline. This test suite emulates the
JS encoder from /app/frontend/src/lib/share.ts (base64url-JSON with 'nms1:'
prefix, includes a 'ts' timestamp) and confirms:
- POST /api/share/import merges/replaces items into a target container
- Two client-encoded tokens for the same container are DIFFERENT (ts)
- Decoding via /api/share/decode round-trips the payload
"""
import base64
import json
import os
import time
import pytest
import requests

BASE_URL = (os.environ.get('EXPO_PUBLIC_BACKEND_URL') or
            'https://nms-item-locator.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"


@pytest.fixture
def s():
    return requests.Session()


def _client_encode(container: dict) -> str:
    """Mirror of frontend encodeShare() — base64url JSON with 'nms1:' prefix."""
    payload = {
        "v": 1,
        "ts": int(time.time() * 1000),  # ms — matches JS Date.now()
        "container": {
            "number": container["number"],
            "name": container["name"],
            "items": [{"name": i["name"], "tags": list(i.get("tags") or [])}
                      for i in container["items"]],
        },
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    return f"nms1:{b64}"


def _names(items):
    return [it['name'] for it in items]


# --- Client-encoded token is accepted by /share/decode --------------------
def test_client_encoded_decodes_on_server(s):
    container = {
        "number": 3,
        "name": "TEST_ClientShare",
        "items": [{"name": "TEST_alpha", "tags": ["x"]},
                  {"name": "TEST_beta", "tags": []}],
    }
    token = _client_encode(container)
    assert token.startswith("nms1:")
    r = s.post(f"{API}/share/decode", json={"data": token}, timeout=30)
    assert r.status_code == 200
    dec = r.json()["container"]
    assert dec["number"] == 3
    assert dec["name"] == "TEST_ClientShare"
    assert _names(dec["items"]) == ["TEST_alpha", "TEST_beta"]


# --- Two client-encoded tokens differ (embedded ts) -----------------------
def test_client_encoded_tokens_differ_between_calls(s):
    container = {"number": 0, "name": "C0", "items": [{"name": "Basalt", "tags": []}]}
    t1 = _client_encode(container)
    time.sleep(0.01)  # ensure ms tick
    t2 = _client_encode(container)
    assert t1 != t2, "tokens must differ due to embedded ts"
    assert t1.startswith("nms1:") and t2.startswith("nms1:")
    # both must still decode to the same payload
    for tok in (t1, t2):
        r = s.post(f"{API}/share/decode", json={"data": tok}, timeout=30)
        assert r.status_code == 200
        assert r.json()["container"]["number"] == 0


# --- POST /api/share/import merges client-encoded token into container 9 --
def test_client_encoded_token_import_merge_to_target9(s):
    marker = "TEST_ClientMerge_Marker"
    # cleanup any prior test state
    s.request("DELETE", f"{API}/containers/9/items", json={"item": marker}, timeout=30)
    try:
        container = {
            "number": 3,
            "name": "TEST_SourceForMerge",
            "items": [{"name": marker, "tags": ["merged"]}],
        }
        token = _client_encode(container)
        r = s.post(
            f"{API}/share/import",
            json={"data": token, "target_number": 9, "mode": "merge"},
            timeout=30,
        )
        assert r.status_code == 200, r.text
        items = r.json()["items"]
        assert marker in _names(items)
        merged = next(x for x in items if x["name"] == marker)
        assert merged["tags"] == ["merged"]
        # persistence check
        g = s.get(f"{API}/containers/9", timeout=30).json()
        assert marker in _names(g["items"])
    finally:
        s.request("DELETE", f"{API}/containers/9/items", json={"item": marker}, timeout=30)


# --- Also verify with target_number=8 (as specified in request) -----------
def test_client_encoded_token_import_merge_to_target8(s):
    marker = "TEST_ClientImportTarget8"
    s.request("DELETE", f"{API}/containers/8/items", json={"item": marker}, timeout=30)
    try:
        token = _client_encode({
            "number": 3,
            "name": "TEST_Src8",
            "items": [{"name": marker, "tags": ["t8"]}],
        })
        r = s.post(f"{API}/share/import",
                   json={"data": token, "target_number": 8, "mode": "merge"},
                   timeout=30)
        assert r.status_code == 200
        assert marker in _names(r.json()["items"])
    finally:
        s.request("DELETE", f"{API}/containers/8/items", json={"item": marker}, timeout=30)


# --- Invalid token still 400 ----------------------------------------------
def test_import_invalid_token_400(s):
    r = s.post(f"{API}/share/import",
               json={"data": "nms1:!!!not-base64!!!", "target_number": 9, "mode": "merge"},
               timeout=30)
    assert r.status_code == 400
