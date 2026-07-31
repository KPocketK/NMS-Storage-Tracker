"""Iteration 3 tests: V3 seed data + admin reseed + entitlements (owner unlock,
claim, revoke) for NMS Storage Tracker."""
import os
import uuid
import pytest
import requests

BASE_URL = (os.environ.get('EXPO_PUBLIC_BACKEND_URL') or 'https://nms-item-locator.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"
OWNER_CODE = os.environ.get("OWNER_UNLOCK_CODE", "NMS-STARBORN-2026")


@pytest.fixture
def s():
    return requests.Session()


@pytest.fixture(scope="module", autouse=True)
def _ensure_clean_v3_seed():
    """Reseed to canonical V3 before this module runs so DB state from other
    test modules (e.g. share/import replace on c9) doesn't leak into V3 asserts."""
    try:
        requests.post(f"{API}/admin/reseed", json={"code": OWNER_CODE}, timeout=30)
    except Exception:
        pass
    yield


def _names(items):
    return [it['name'] for it in items]


# ---------- V3 seed data ----------
class TestV3Seed:
    def test_list_10(self, s):
        r = s.get(f"{API}/containers", timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert len(d) == 10
        assert [c['number'] for c in d] == list(range(10))

    def test_c0_basic_construction(self, s):
        r = s.get(f"{API}/containers/0", timeout=30)
        d = r.json()
        assert d['name'] == "Basic Construction & Terrestrial"
        names = _names(d['items'])
        assert "Basalt" in names
        assert "Activated Emeril" in names

    def test_c6_ammunition_scrap_combat(self, s):
        r = s.get(f"{API}/containers/6", timeout=30)
        d = r.json()
        assert d['name'] == "Ammunition, Scrap & Combat"
        assert "Sac Venom" in _names(d['items'])

    def test_c7_advanced_industry_alloys(self, s):
        r = s.get(f"{API}/containers/7", timeout=30)
        d = r.json()
        assert d['name'] == "Advanced Industry (Alloys)"
        assert "Chromatic Metal" in _names(d['items'])
        # V3: c7 has 28 items
        assert len(d['items']) == 28

    def test_c8_upgrades_expansions(self, s):
        r = s.get(f"{API}/containers/8", timeout=30)
        d = r.json()
        assert d['name'] == "Upgrades & Expansions"
        assert "Cargo Bulkhead (Expansão de Cargueiro)" in _names(d['items'])

    def test_c9_special_temporary(self, s):
        r = s.get(f"{API}/containers/9", timeout=30)
        d = r.json()
        names = _names(d['items'])
        assert "Carbon" in names
        assert "Antimatter Housing" in names


# ---------- Admin reseed ----------
class TestAdminReseed:
    def test_reseed_wrong_code_403(self, s):
        r = s.post(f"{API}/admin/reseed", json={"code": "wrong"}, timeout=30)
        assert r.status_code == 403

    def test_reseed_correct_code_ok(self, s):
        # Dirty c9 with a TEST_ item
        marker = "TEST_ReseedMarker"
        s.request("DELETE", f"{API}/containers/9/items", json={"item": marker}, timeout=30)
        s.post(f"{API}/containers/9/items", json={"item": marker, "tags": []}, timeout=30)
        # confirm dirty
        pre = s.get(f"{API}/containers/9", timeout=30).json()
        assert marker in _names(pre['items'])

        r = s.post(f"{API}/admin/reseed", json={"code": OWNER_CODE}, timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert body.get("ok") is True
        assert body.get("containers") == 10

        # After reseed c9 must be reset to V3 canonical items
        after = s.get(f"{API}/containers/9", timeout=30).json()
        assert marker not in _names(after['items'])
        assert "Carbon" in _names(after['items'])
        assert "Antimatter Housing" in _names(after['items'])

        # Also verify V3 c7 count restored
        c7 = s.get(f"{API}/containers/7", timeout=30).json()
        assert len(c7['items']) == 28


# ---------- Entitlements ----------
class TestEntitlements:
    def _dev(self):
        return f"TEST_dev_{uuid.uuid4().hex[:10]}"

    def test_status_unknown_device_false(self, s):
        dev = self._dev()
        r = s.get(f"{API}/entitlements/status/{dev}", timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert d['device_id'] == dev
        assert d['premium'] is False

    def test_owner_unlock_wrong_code_403(self, s):
        dev = self._dev()
        r = s.post(f"{API}/entitlements/owner-unlock",
                   json={"device_id": dev, "code": "WRONG"}, timeout=30)
        assert r.status_code == 403

    def test_owner_unlock_correct_code_and_status(self, s):
        dev = self._dev()
        try:
            r = s.post(f"{API}/entitlements/owner-unlock",
                       json={"device_id": dev, "code": OWNER_CODE}, timeout=30)
            assert r.status_code == 200
            d = r.json()
            assert d['premium'] is True
            assert d['kind'] == "owner"
            assert d['since']

            # persistence via GET
            g = s.get(f"{API}/entitlements/status/{dev}", timeout=30).json()
            assert g['premium'] is True and g['kind'] == "owner"
        finally:
            s.delete(f"{API}/entitlements/{dev}", params={"code": OWNER_CODE}, timeout=30)

    def test_claim_subscription(self, s):
        dev = self._dev()
        try:
            r = s.post(f"{API}/entitlements/claim", json={
                "device_id": dev, "product_id": "premium_monthly",
                "kind": "subscription", "purchase_token": "TEST_tok_sub",
            }, timeout=30)
            assert r.status_code == 200
            d = r.json()
            assert d['premium'] is True and d['kind'] == "subscription"
            g = s.get(f"{API}/entitlements/status/{dev}", timeout=30).json()
            assert g['premium'] is True and g['kind'] == "subscription"
        finally:
            s.delete(f"{API}/entitlements/{dev}", params={"code": OWNER_CODE}, timeout=30)

    def test_claim_lifetime(self, s):
        dev = self._dev()
        try:
            r = s.post(f"{API}/entitlements/claim", json={
                "device_id": dev, "product_id": "premium_lifetime",
                "kind": "lifetime", "purchase_token": "TEST_tok_life",
            }, timeout=30)
            assert r.status_code == 200
            assert r.json()['kind'] == "lifetime"
            g = s.get(f"{API}/entitlements/status/{dev}", timeout=30).json()
            assert g['premium'] is True and g['kind'] == "lifetime"
        finally:
            s.delete(f"{API}/entitlements/{dev}", params={"code": OWNER_CODE}, timeout=30)

    def test_revoke_wrong_code_403(self, s):
        dev = self._dev()
        s.post(f"{API}/entitlements/owner-unlock",
               json={"device_id": dev, "code": OWNER_CODE}, timeout=30)
        try:
            r = s.delete(f"{API}/entitlements/{dev}", params={"code": "wrong"}, timeout=30)
            assert r.status_code == 403
            g = s.get(f"{API}/entitlements/status/{dev}", timeout=30).json()
            assert g['premium'] is True
        finally:
            s.delete(f"{API}/entitlements/{dev}", params={"code": OWNER_CODE}, timeout=30)

    def test_revoke_correct_code_ok(self, s):
        dev = self._dev()
        s.post(f"{API}/entitlements/owner-unlock",
               json={"device_id": dev, "code": OWNER_CODE}, timeout=30)
        r = s.delete(f"{API}/entitlements/{dev}", params={"code": OWNER_CODE}, timeout=30)
        assert r.status_code == 200
        assert r.json().get("ok") is True
        g = s.get(f"{API}/entitlements/status/{dev}", timeout=30).json()
        assert g['premium'] is False
