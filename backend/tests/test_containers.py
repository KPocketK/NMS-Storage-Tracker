import os
import pytest
import requests

BASE_URL = os.environ['EXPO_PUBLIC_BACKEND_URL'].rstrip('/') if os.environ.get('EXPO_PUBLIC_BACKEND_URL') else 'https://nms-item-locator.preview.emergentagent.com'
API = f"{BASE_URL}/api"


@pytest.fixture
def s():
    return requests.Session()


# containers list
def test_list_10(s):
    r = s.get(f"{API}/containers", timeout=30)
    assert r.status_code == 200
    d = r.json()
    assert len(d) == 10
    assert d[0]['number'] == 0 and d[9]['number'] == 9
    assert all('items' in c for c in d)


def test_get_container_6(s):
    r = s.get(f"{API}/containers/6", timeout=30)
    assert r.status_code == 200
    d = r.json()
    assert d['number'] == 6
    assert 'Chromatic Metal' in d['items']


def test_get_container_404(s):
    r = s.get(f"{API}/containers/999", timeout=30)
    assert r.status_code == 404


# search
def test_search_chromatic(s):
    r = s.get(f"{API}/search", params={'q': 'chromatic'}, timeout=30)
    assert r.status_code == 200
    hits = r.json()
    assert any(h['item'] == 'Chromatic Metal' and h['container_number'] == 6 for h in hits)


def test_search_empty(s):
    r = s.get(f"{API}/search", params={'q': ''}, timeout=30)
    assert r.status_code == 200
    assert r.json() == []


def test_search_no_results(s):
    r = s.get(f"{API}/search", params={'q': 'xyznonexistent'}, timeout=30)
    assert r.status_code == 200
    assert r.json() == []


# add/remove items - use container 9 (empty)
def test_add_remove_item_c9(s):
    item = "TEST_Widget"
    # cleanup pre
    s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)

    r = s.post(f"{API}/containers/9/items", json={"item": item}, timeout=30)
    assert r.status_code == 200
    assert item in r.json()['items']

    # idempotent addToSet
    r2 = s.post(f"{API}/containers/9/items", json={"item": item}, timeout=30)
    assert r2.status_code == 200
    assert r2.json()['items'].count(item) == 1

    # GET verify persistence
    g = s.get(f"{API}/containers/9", timeout=30)
    assert item in g.json()['items']

    # DELETE
    d = s.request("DELETE", f"{API}/containers/9/items", json={"item": item}, timeout=30)
    assert d.status_code == 200
    assert item not in d.json()['items']

    # verify gone
    g2 = s.get(f"{API}/containers/9", timeout=30)
    assert item not in g2.json()['items']


def test_add_empty_item_400(s):
    r = s.post(f"{API}/containers/9/items", json={"item": "   "}, timeout=30)
    assert r.status_code == 400


def test_add_item_404(s):
    r = s.post(f"{API}/containers/999/items", json={"item": "x"}, timeout=30)
    assert r.status_code == 404


# PUT update
def test_put_update(s):
    # get original
    orig = s.get(f"{API}/containers/8", timeout=30).json()
    r = s.put(f"{API}/containers/8", json={"name": "TEST_Renamed"}, timeout=30)
    assert r.status_code == 200
    assert r.json()['name'] == "TEST_Renamed"
    # restore
    s.put(f"{API}/containers/8", json={"name": orig['name']}, timeout=30)


def test_put_no_fields_400(s):
    r = s.put(f"{API}/containers/8", json={}, timeout=30)
    assert r.status_code == 400


def test_put_404(s):
    r = s.put(f"{API}/containers/999", json={"name": "x"}, timeout=30)
    assert r.status_code == 404
