import os
import pytest
import requests

BASE_URL = (os.environ.get('EXPO_PUBLIC_BACKEND_URL') or 'https://nms-item-locator.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"


@pytest.fixture
def s():
    return requests.Session()


def _names(items):
    return [it['name'] for it in items]


# ---------- containers list / get ----------
def test_list_10(s):
    r = s.get(f"{API}/containers", timeout=30)
    assert r.status_code == 200
    d = r.json()
    assert len(d) == 10
    assert d[0]['number'] == 0 and d[9]['number'] == 9
    for c in d:
        assert 'items' in c
        for it in c['items']:
            assert 'name' in it and 'tags' in it and isinstance(it['tags'], list)


def test_migration_items_objects_c0(s):
    r = s.get(f"{API}/containers/0", timeout=30)
    assert r.status_code == 200
    d = r.json()
    assert d['number'] == 0
    assert d['items'][0]['name'] == 'Basalt'
    assert d['items'][0]['tags'] == []


def test_get_container_7(s):
    r = s.get(f"{API}/containers/7", timeout=30)
    assert r.status_code == 200
    d = r.json()
    assert d['number'] == 7
    assert 'Chromatic Metal' in _names(d['items'])


def test_get_container_404(s):
    r = s.get(f"{API}/containers/999", timeout=30)
    assert r.status_code == 404


# ---------- search ----------
def test_search_by_name(s):
    r = s.get(f"{API}/search", params={'q': 'chromatic'}, timeout=30)
    assert r.status_code == 200
    hits = r.json()
    assert any(h['item'] == 'Chromatic Metal' and h['container_number'] == 7 for h in hits)
    for h in hits:
        assert 'tags' in h and isinstance(h['tags'], list)


def test_search_empty(s):
    r = s.get(f"{API}/search", params={'q': ''}, timeout=30)
    assert r.status_code == 200 and r.json() == []


def test_search_no_results(s):
    r = s.get(f"{API}/search", params={'q': 'xyznonexistent'}, timeout=30)
    assert r.status_code == 200 and r.json() == []


def test_search_by_tag(s):
    # Add item with unique tag on c9, search by that tag
    item = "TEST_TagSearch"
    tag = "testfueltag"
    s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)
    r = s.post(f"{API}/containers/9/items", json={"item": item, "tags": [tag]}, timeout=30)
    assert r.status_code == 200
    try:
        r2 = s.get(f"{API}/search", params={'q': tag}, timeout=30)
        assert r2.status_code == 200
        hits = r2.json()
        assert any(h['item'] == item and tag in h['tags'] for h in hits)
    finally:
        s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)


# ---------- add / patch / remove items ----------
def test_add_item_with_tags_idempotent(s):
    item = "TEST_Widget"
    s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)
    r = s.post(f"{API}/containers/9/items", json={"item": item, "tags": ["a", "b"]}, timeout=30)
    assert r.status_code == 200
    names = _names(r.json()['items'])
    assert names.count(item) == 1
    added = next(x for x in r.json()['items'] if x['name'] == item)
    assert added['tags'] == ['a', 'b']

    # duplicate insert must not add again (idempotent by name lowercase)
    r2 = s.post(f"{API}/containers/9/items", json={"item": item.lower(), "tags": ["other"]}, timeout=30)
    assert r2.status_code == 200
    assert _names(r2.json()['items']).count(item) == 1

    # cleanup
    d = s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)
    assert d.status_code == 200
    assert item not in _names(d.json()['items'])


def test_patch_item_tags(s):
    item = "TEST_PatchIt"
    s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)
    s.post(f"{API}/containers/9/items", json={"item": item, "tags": ["old"]}, timeout=30)
    try:
        r = s.patch(f"{API}/containers/9/items", json={"item": item, "tags": ["new1", "new2"]}, timeout=30)
        assert r.status_code == 200
        it = next(x for x in r.json()['items'] if x['name'] == item)
        assert it['tags'] == ['new1', 'new2']
        # persistence check
        g = s.get(f"{API}/containers/9", timeout=30).json()
        it2 = next(x for x in g['items'] if x['name'] == item)
        assert it2['tags'] == ['new1', 'new2']
    finally:
        s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)


def test_patch_unknown_item_404(s):
    r = s.patch(f"{API}/containers/9/items", json={"item": "TEST_Nope_xyz", "tags": []}, timeout=30)
    assert r.status_code == 404


def test_add_empty_item_400(s):
    r = s.post(f"{API}/containers/9/items", json={"item": "   ", "tags": []}, timeout=30)
    assert r.status_code == 400


def test_add_item_404(s):
    r = s.post(f"{API}/containers/999/items", json={"item": "x", "tags": []}, timeout=30)
    assert r.status_code == 404


# ---------- PUT rename ----------
def test_put_rename(s):
    orig = s.get(f"{API}/containers/8", timeout=30).json()
    try:
        r = s.put(f"{API}/containers/8", json={"name": "TEST_Renamed"}, timeout=30)
        assert r.status_code == 200 and r.json()['name'] == "TEST_Renamed"
        # persistence check
        g = s.get(f"{API}/containers/8", timeout=30).json()
        assert g['name'] == "TEST_Renamed"
    finally:
        s.put(f"{API}/containers/8", json={"name": orig['name']}, timeout=30)


def test_put_empty_name_400(s):
    r = s.put(f"{API}/containers/8", json={"name": "   "}, timeout=30)
    assert r.status_code == 400


def test_put_no_fields_400(s):
    r = s.put(f"{API}/containers/8", json={}, timeout=30)
    assert r.status_code == 400


def test_put_404(s):
    r = s.put(f"{API}/containers/999", json={"name": "x"}, timeout=30)
    assert r.status_code == 404


# ---------- share (QR/base64) ----------
def test_share_encode_decode_roundtrip(s):
    r = s.get(f"{API}/share/0", timeout=30)
    assert r.status_code == 200
    body = r.json()
    assert 'data' in body and 'container' in body
    assert body['container']['number'] == 0
    # base64 payload (no prefix)
    d = s.post(f"{API}/share/decode", json={"data": body['data']}, timeout=30)
    assert d.status_code == 200
    dec = d.json()['container']
    assert dec['number'] == 0
    assert _names(dec['items']) == _names(body['container']['items'])

    # with nms1: prefix
    d2 = s.post(f"{API}/share/decode", json={"data": f"nms1:{body['data']}"}, timeout=30)
    assert d2.status_code == 200
    assert d2.json()['container']['number'] == 0


def test_share_decode_invalid_400(s):
    r = s.post(f"{API}/share/decode", json={"data": "!!!not-base64!!!"}, timeout=30)
    assert r.status_code == 400


def test_share_import_merge_and_replace(s):
    # prep source: put a marker item on c0 via share (from c8 encoded)
    # Use c9 as target; ensure clean
    marker = "TEST_ShareMarker"
    marker2 = "TEST_ShareMarker2"
    s.request("DELETE", f"{API}/containers/9/items", json={"item": marker}, timeout=30)
    s.request("DELETE", f"{API}/containers/9/items", json={"item": marker2}, timeout=30)
    # Add markers to c8 so share payload of c8 carries them
    s.post(f"{API}/containers/8/items", json={"item": marker, "tags": ["s"]}, timeout=30)
    s.post(f"{API}/containers/8/items", json={"item": marker2, "tags": []}, timeout=30)

    try:
        share = s.get(f"{API}/share/8", timeout=30).json()
        data = f"nms1:{share['data']}"

        # Pre-add marker on c9 to test merge dedup
        s.post(f"{API}/containers/9/items", json={"item": marker, "tags": ["kept"]}, timeout=30)
        pre = s.get(f"{API}/containers/9", timeout=30).json()
        pre_marker_tags = next(x for x in pre['items'] if x['name'] == marker)['tags']
        assert pre_marker_tags == ["kept"]

        # merge -> marker not re-added, marker2 added
        rm = s.post(f"{API}/share/import", json={"data": data, "target_number": 9, "mode": "merge"}, timeout=30)
        assert rm.status_code == 200
        items = rm.json()['items']
        assert _names(items).count(marker) == 1
        # existing marker tags preserved (not overwritten)
        assert next(x for x in items if x['name'] == marker)['tags'] == ["kept"]
        assert marker2 in _names(items)

        # replace -> c9 items now equal c8 items exactly
        rr = s.post(f"{API}/share/import", json={"data": data, "target_number": 9, "mode": "replace"}, timeout=30)
        assert rr.status_code == 200
        c8 = s.get(f"{API}/containers/8", timeout=30).json()
        assert _names(rr.json()['items']) == _names(c8['items'])
    finally:
        # cleanup: remove markers from both containers
        for n in (8, 9):
            for m in (marker, marker2):
                s.request("DELETE", f"{API}/containers/{n}/items", json={"item": m}, timeout=30)


# ---------- export / import ----------
def test_export_shape(s):
    r = s.get(f"{API}/export", timeout=30)
    assert r.status_code == 200
    d = r.json()
    assert d.get('version') == 1
    assert isinstance(d.get('containers'), list) and len(d['containers']) == 10
    assert all('items' in c for c in d['containers'])


def test_import_upsert(s):
    # snapshot c9
    orig = s.get(f"{API}/containers/9", timeout=30).json()
    payload = {
        "containers": [
            {"number": 9, "name": "TEST_Imported9",
             "items": [{"name": "TEST_ImpItem", "tags": ["x"]}]}
        ]
    }
    try:
        r = s.post(f"{API}/import", json=payload, timeout=30)
        assert r.status_code == 200
        lst = r.json()
        assert len(lst) == 10
        c9 = next(c for c in lst if c['number'] == 9)
        assert c9['name'] == "TEST_Imported9"
        assert _names(c9['items']) == ["TEST_ImpItem"]
    finally:
        # restore original c9
        s.post(f"{API}/import", json={"containers": [orig]}, timeout=30)
