"""Iteration 2 backend tests: state machine, role transitions, delivery available, review eligibility,
image uploads, Razorpay config, WebSocket auth + push events."""
import asyncio
import io
import os
import struct
import uuid
import zlib
import json
import pytest
import requests
import websockets

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"
WS_BASE = BASE_URL.replace("https://", "wss://").replace("http://", "ws://")

ADMIN = ("admin@zomatoclone.com", "Admin@123")
OWNER = ("owner@zomatoclone.com", "Owner@123")
RIDER = ("rider@zomatoclone.com", "Rider@123")
CUSTOMER = ("user@zomatoclone.com", "User@123")


def _h(token):
    return {"Authorization": f"Bearer {token}"}


def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    return d["access_token"], d["user"]


def _make_png_bytes() -> bytes:
    """Build a tiny valid 1x1 PNG."""
    sig = b"\x89PNG\r\n\x1a\n"
    def chunk(t, data):
        return struct.pack(">I", len(data)) + t + data + struct.pack(">I", zlib.crc32(t + data) & 0xffffffff)
    ihdr = chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
    raw = b"\x00\xff\x00\x00"  # filter byte + RGB pixel
    idat = chunk(b"IDAT", zlib.compress(raw))
    iend = chunk(b"IEND", b"")
    return sig + ihdr + idat + iend


# -------- Helper: place + advance an order so customer has a delivered order --------
def _place_and_deliver_order():
    cust_token, cust = _login(*CUSTOMER)
    # Clear cart
    requests.delete(f"{API}/cart", headers=_h(cust_token), timeout=30)
    rests = requests.get(f"{API}/restaurants", timeout=30).json()["items"]
    # find restaurant owned by owner@zomatoclone.com to make state-machine work via owner
    owner_token, owner_user = _login(*OWNER)
    owner_rests = requests.get(f"{API}/owner/restaurants", headers=_h(owner_token), timeout=30).json()
    owner_rids = {r["id"] for r in owner_rests}
    target = next((r for r in rests if r["id"] in owner_rids), rests[0])
    rid = target["id"]
    menu = requests.get(f"{API}/restaurants/{rid}", timeout=30).json()["menu"]
    requests.post(f"{API}/cart/add", headers=_h(cust_token),
                  json={"food_item_id": menu[0]["id"], "quantity": 1}, timeout=30)
    # ensure address
    addrs = requests.get(f"{API}/addresses", headers=_h(cust_token), timeout=30).json()
    if addrs:
        aid = addrs[0]["id"]
    else:
        addr = requests.post(f"{API}/addresses", headers=_h(cust_token), json={
            "label": "Home", "line1": "123 MG", "city": "BLR", "state": "KA",
            "pincode": "560001", "phone": "9999999999", "is_default": True,
        }, timeout=30).json()
        aid = addr["id"]
    order = requests.post(f"{API}/orders", headers=_h(cust_token),
                          json={"address_id": aid, "payment_method": "cod"}, timeout=30).json()
    oid = order["id"]
    # decide who can advance: owner if owns, else admin
    advance_token = owner_token if rid in owner_rids else _login(*ADMIN)[0]
    for s in ["accepted", "preparing", "ready"]:
        r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(advance_token),
                           json={"status": s}, timeout=30)
        assert r.status_code == 200, f"{s}: {r.text}"
    # rider assign + deliver
    rider_token, _ = _login(*RIDER)
    requests.post(f"{API}/orders/{oid}/assign", headers=_h(rider_token), timeout=30)
    for s in ["out_for_delivery", "delivered"]:
        requests.patch(f"{API}/orders/{oid}/status", headers=_h(rider_token),
                       json={"status": s}, timeout=30)
    return {
        "order_id": oid, "restaurant_id": rid, "cust_token": cust_token,
        "owner_token": owner_token, "rider_token": rider_token, "cust_user": cust,
    }


# ===== State Machine =====
class TestStateMachine:
    def test_illegal_transition_pending_to_delivered_by_owner(self):
        cust_token, _ = _login(*CUSTOMER)
        requests.delete(f"{API}/cart", headers=_h(cust_token), timeout=30)
        owner_token, _ = _login(*OWNER)
        owner_rests = requests.get(f"{API}/owner/restaurants", headers=_h(owner_token), timeout=30).json()
        rid = owner_rests[0]["id"]
        menu = requests.get(f"{API}/restaurants/{rid}", timeout=30).json()["menu"]
        requests.post(f"{API}/cart/add", headers=_h(cust_token),
                      json={"food_item_id": menu[0]["id"], "quantity": 1}, timeout=30)
        addrs = requests.get(f"{API}/addresses", headers=_h(cust_token), timeout=30).json()
        aid = addrs[0]["id"] if addrs else requests.post(f"{API}/addresses", headers=_h(cust_token), json={
            "label": "H", "line1": "x", "city": "BLR", "state": "KA", "pincode": "560001",
            "phone": "9999999999", "is_default": True}, timeout=30).json()["id"]
        order = requests.post(f"{API}/orders", headers=_h(cust_token),
                              json={"address_id": aid, "payment_method": "cod"}, timeout=30).json()
        oid = order["id"]
        # owner attempt: pending->delivered: 'delivered' isn't in owner role transitions -> 403
        # owner attempt: pending->ready -> illegal transition -> 400
        r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(owner_token),
                           json={"status": "ready"}, timeout=30)
        assert r.status_code == 400, f"expected 400 for illegal transition got {r.status_code}: {r.text}"
        # cleanup: advance properly
        for s in ["accepted", "cancelled"]:
            requests.patch(f"{API}/orders/{oid}/status", headers=_h(owner_token),
                           json={"status": s}, timeout=30)

    def test_customer_cannot_change_status(self):
        cust_token, _ = _login(*CUSTOMER)
        orders = requests.get(f"{API}/orders", headers=_h(cust_token), timeout=30).json()
        if not orders:
            pytest.skip("no order to test")
        oid = orders[0]["id"]
        r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(cust_token),
                           json={"status": "accepted"}, timeout=30)
        assert r.status_code == 403

    def test_role_owner_cannot_set_delivered(self):
        owner_token, _ = _login(*OWNER)
        # any of owner's orders
        oorders = requests.get(f"{API}/owner/orders", headers=_h(owner_token), timeout=30).json()
        if not oorders:
            pytest.skip("no owner orders")
        oid = oorders[0]["id"]
        r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(owner_token),
                           json={"status": "delivered"}, timeout=30)
        assert r.status_code == 403, f"owner should not set delivered: {r.status_code} {r.text}"

    def test_role_rider_cannot_set_accepted(self):
        rider_token, _ = _login(*RIDER)
        # need any order id; use customer's
        cust_token, _ = _login(*CUSTOMER)
        orders = requests.get(f"{API}/orders", headers=_h(cust_token), timeout=30).json()
        if not orders:
            pytest.skip("no orders")
        oid = orders[0]["id"]
        r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(rider_token),
                           json={"status": "accepted"}, timeout=30)
        assert r.status_code == 403


# ===== Delivery available filter =====
class TestDeliveryAvailableFilter:
    def test_only_ready_orders_returned(self):
        token, _ = _login(*RIDER)
        r = requests.get(f"{API}/delivery/available", headers=_h(token), timeout=30)
        assert r.status_code == 200
        for o in r.json():
            assert o["status"] == "ready", f"got status={o['status']} in available list"
            assert o.get("delivery_agent_id") in (None, "")


# ===== Review Eligibility =====
class TestReviewEligibility:
    def test_403_when_no_delivered_order(self):
        # register new TEST_ user with no orders
        suffix = uuid.uuid4().hex[:8]
        email = f"TEST_rev_{suffix}@example.com"
        reg = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "Test@123", "name": "RevTester", "role": "customer",
        }, timeout=30).json()
        token = reg["access_token"]
        rid = requests.get(f"{API}/restaurants", timeout=30).json()["items"][0]["id"]
        r = requests.post(f"{API}/reviews", headers=_h(token), json={
            "restaurant_id": rid, "order_id": "x", "rating": 5, "comment": "spam",
        }, timeout=30)
        assert r.status_code == 403, f"expected 403, got {r.status_code}: {r.text}"

    def test_review_allowed_after_delivery_and_updates_on_repeat(self):
        ctx = _place_and_deliver_order()
        token = ctx["cust_token"]; rid = ctx["restaurant_id"]; oid = ctx["order_id"]
        r1 = requests.post(f"{API}/reviews", headers=_h(token), json={
            "restaurant_id": rid, "order_id": oid, "rating": 4, "comment": "Good"}, timeout=30)
        assert r1.status_code == 200, r1.text
        rev1 = r1.json(); rid1 = rev1["id"]
        # second review for same restaurant should update existing
        r2 = requests.post(f"{API}/reviews", headers=_h(token), json={
            "restaurant_id": rid, "order_id": oid, "rating": 5, "comment": "Excellent!"}, timeout=30)
        assert r2.status_code == 200, r2.text
        rev2 = r2.json()
        assert rev2["id"] == rid1, "should update existing review, not create duplicate"
        assert rev2["rating"] == 5
        # list and ensure only one review by this user for that restaurant
        listing = requests.get(f"{API}/restaurants/{rid}/reviews", timeout=30).json()
        mine = [rev for rev in listing if rev.get("user_id") == ctx["cust_user"]["id"]]
        assert len(mine) == 1


# ===== Image upload =====
class TestUploads:
    def test_upload_image_and_fetch(self):
        token, _ = _login(*CUSTOMER)
        png = _make_png_bytes()
        files = {"file": ("test.png", png, "image/png")}
        r = requests.post(f"{API}/uploads", headers=_h(token), files=files, timeout=60)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "id" in d and "path" in d and "url" in d
        # fetch via URL
        fetch_url = f"{BASE_URL}{d['url']}"
        r2 = requests.get(fetch_url, timeout=60)
        assert r2.status_code == 200, r2.text
        assert r2.headers.get("Content-Type", "").startswith("image/")
        assert len(r2.content) == len(png)

    def test_upload_non_image_rejected(self):
        token, _ = _login(*CUSTOMER)
        files = {"file": ("test.txt", b"hello world", "text/plain")}
        r = requests.post(f"{API}/uploads", headers=_h(token), files=files, timeout=30)
        assert r.status_code == 400


# ===== Razorpay =====
class TestRazorpay:
    def test_config_disabled(self):
        r = requests.get(f"{API}/payments/razorpay/config", timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert d["enabled"] is False

    def test_create_order_503(self):
        token, _ = _login(*CUSTOMER)
        orders = requests.get(f"{API}/orders", headers=_h(token), timeout=30).json()
        if not orders:
            pytest.skip("need an order")
        oid = orders[0]["id"]
        r = requests.post(f"{API}/payments/razorpay/create-order", headers=_h(token),
                          params={"order_id": oid}, timeout=30)
        assert r.status_code == 503, f"expected 503, got {r.status_code}: {r.text}"


# ===== WebSockets =====
class TestWebSockets:
    @pytest.mark.asyncio
    async def test_ws_order_anonymous_accepts(self):
        # need an order_id
        token, _ = _login(*CUSTOMER)
        orders = requests.get(f"{API}/orders", headers=_h(token), timeout=30).json()
        assert orders, "need at least one order"
        oid = orders[0]["id"]
        url = f"{WS_BASE}/api/ws/order/{oid}"
        async with websockets.connect(url, open_timeout=15) as ws:
            assert ws.state.name == "OPEN"

    @pytest.mark.asyncio
    async def test_ws_user_requires_token(self):
        token, user = _login(*CUSTOMER)
        # No token -> rejected with 1008
        url_no = f"{WS_BASE}/api/ws/user/{user['id']}"
        with pytest.raises(Exception):
            async with websockets.connect(url_no, open_timeout=15) as ws:
                # server closes immediately
                await ws.recv()

        # Wrong sub: use customer token but specify a different user_id
        url_wrong = f"{WS_BASE}/api/ws/user/not-my-id?token={token}"
        with pytest.raises(Exception):
            async with websockets.connect(url_wrong, open_timeout=15) as ws:
                await ws.recv()

        # Correct: should accept
        url_ok = f"{WS_BASE}/api/ws/user/{user['id']}?token={token}"
        async with websockets.connect(url_ok, open_timeout=15) as ws:
            assert ws.state.name == "OPEN"

    @pytest.mark.asyncio
    async def test_ws_push_on_order_create_and_status(self):
        token, user = _login(*CUSTOMER)
        # Clear cart and prep
        requests.delete(f"{API}/cart", headers=_h(token), timeout=30)
        owner_token, _ = _login(*OWNER)
        owner_rests = requests.get(f"{API}/owner/restaurants", headers=_h(owner_token), timeout=30).json()
        rid = owner_rests[0]["id"]
        menu = requests.get(f"{API}/restaurants/{rid}", timeout=30).json()["menu"]
        requests.post(f"{API}/cart/add", headers=_h(token),
                      json={"food_item_id": menu[0]["id"], "quantity": 1}, timeout=30)
        addrs = requests.get(f"{API}/addresses", headers=_h(token), timeout=30).json()
        aid = addrs[0]["id"]

        user_ws_url = f"{WS_BASE}/api/ws/user/{user['id']}?token={token}"
        async with websockets.connect(user_ws_url, open_timeout=15) as user_ws:
            # Place order (sync) — will fire push to user
            order_resp = requests.post(f"{API}/orders", headers=_h(token),
                                       json={"address_id": aid, "payment_method": "cod"}, timeout=30)
            assert order_resp.status_code == 200, order_resp.text
            oid = order_resp.json()["id"]

            # Wait for order.created event
            evt = json.loads(await asyncio.wait_for(user_ws.recv(), timeout=10))
            assert evt["type"] == "order.created", f"unexpected event: {evt}"
            assert evt["order_id"] == oid

            # Subscribe to order channel and trigger status change
            order_ws_url = f"{WS_BASE}/api/ws/order/{oid}"
            async with websockets.connect(order_ws_url, open_timeout=15) as order_ws:
                r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(owner_token),
                                   json={"status": "accepted"}, timeout=30)
                assert r.status_code == 200, r.text
                # Both channels should receive order.status event
                evt_u = json.loads(await asyncio.wait_for(user_ws.recv(), timeout=10))
                evt_o = json.loads(await asyncio.wait_for(order_ws.recv(), timeout=10))
                for e in (evt_u, evt_o):
                    assert e["type"] == "order.status"
                    assert e["status"] == "accepted"
                    assert e["order_id"] == oid
