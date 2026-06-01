"""Comprehensive backend tests for Zomato Clone."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://zomato-clone-pro.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = ("admin@zomatoclone.com", "Admin@123")
OWNER = ("owner@zomatoclone.com", "Owner@123")
RIDER = ("rider@zomatoclone.com", "Rider@123")
CUSTOMER = ("user@zomatoclone.com", "User@123")


def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=30)
    assert r.status_code == 200, f"Login failed for {email}: {r.status_code} {r.text}"
    data = r.json()
    assert "access_token" in data and "user" in data
    return data["access_token"], data["user"]


def _h(token):
    return {"Authorization": f"Bearer {token}"}


# ===== Auth =====
class TestAuth:
    def test_login_all_demo_accounts(self):
        for email, pwd in [ADMIN, OWNER, RIDER, CUSTOMER]:
            token, user = _login(email, pwd)
            assert user["email"] == email
            assert isinstance(token, str) and len(token) > 10

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": "no@x.com", "password": "wrong"}, timeout=30)
        assert r.status_code == 401

    def test_me_with_bearer(self):
        token, user = _login(*CUSTOMER)
        r = requests.get(f"{API}/auth/me", headers=_h(token), timeout=30)
        assert r.status_code == 200
        assert r.json()["email"] == CUSTOMER[0]

    def test_me_without_token(self):
        r = requests.get(f"{API}/auth/me", timeout=30)
        assert r.status_code in (401, 403)

    def test_register_and_login(self):
        suffix = uuid.uuid4().hex[:8]
        email = f"TEST_{suffix}@example.com"
        r = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "Test@123", "name": "Test User",
            "phone": "9999999999", "role": "customer",
        }, timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["user"]["email"] == email.lower()
        assert "access_token" in d
        # duplicate
        r2 = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "Test@123", "name": "x", "role": "customer",
        }, timeout=30)
        assert r2.status_code == 400


# ===== Restaurants =====
class TestRestaurants:
    def test_list_public(self):
        r = requests.get(f"{API}/restaurants", timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "total" in d
        assert d["total"] >= 6, f"Expected >=6 seeded restaurants, got {d['total']}"
        assert len(d["items"]) >= 6

    def test_get_restaurant_with_menu(self):
        r = requests.get(f"{API}/restaurants", timeout=30)
        rid = r.json()["items"][0]["id"]
        d = requests.get(f"{API}/restaurants/{rid}", timeout=30).json()
        assert "restaurant" in d and "menu" in d
        assert d["restaurant"]["id"] == rid
        assert isinstance(d["menu"], list)
        assert len(d["menu"]) > 0, "Seeded restaurant should have menu items"

    def test_search_biryani(self):
        r = requests.get(f"{API}/restaurants", params={"q": "biryani"}, timeout=30)
        assert r.status_code == 200
        items = r.json()["items"]
        # Either restaurant name/cuisine matches biryani; allow 0 only if not seeded
        if items:
            assert any("biryani" in (it.get("name", "") + " " + " ".join(it.get("cuisines", []))).lower() for it in items)

    def test_get_invalid_restaurant_404(self):
        r = requests.get(f"{API}/restaurants/nonexistent", timeout=30)
        assert r.status_code == 404


# ===== Cart / Address / Coupon / Order =====
@pytest.fixture(scope="module")
def customer_ctx():
    token, user = _login(*CUSTOMER)
    # clear cart
    requests.delete(f"{API}/cart", headers=_h(token), timeout=30)
    return {"token": token, "user": user}


@pytest.fixture(scope="module")
def seeded_restaurant():
    items = requests.get(f"{API}/restaurants", timeout=30).json()["items"]
    rid = items[0]["id"]
    menu = requests.get(f"{API}/restaurants/{rid}", timeout=30).json()["menu"]
    return {"rid": rid, "menu": menu}


class TestCustomerFlow:
    def test_cart_add(self, customer_ctx, seeded_restaurant):
        token = customer_ctx["token"]
        # add 2 items
        for it in seeded_restaurant["menu"][:2]:
            r = requests.post(f"{API}/cart/add", headers=_h(token),
                              json={"food_item_id": it["id"], "quantity": 2}, timeout=30)
            assert r.status_code == 200, r.text

    def test_cart_get_subtotal(self, customer_ctx, seeded_restaurant):
        token = customer_ctx["token"]
        r = requests.get(f"{API}/cart", headers=_h(token), timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "subtotal" in d
        assert len(d["items"]) >= 1
        expected = sum(it["food"]["price"] * it["quantity"] for it in d["items"])
        assert round(d["subtotal"], 2) == round(expected, 2)
        assert d["restaurant"] is not None

    def test_cart_update(self, customer_ctx, seeded_restaurant):
        token = customer_ctx["token"]
        fid = seeded_restaurant["menu"][0]["id"]
        r = requests.post(f"{API}/cart/update", headers=_h(token),
                          json={"food_item_id": fid, "quantity": 3}, timeout=30)
        assert r.status_code == 200
        cart = requests.get(f"{API}/cart", headers=_h(token), timeout=30).json()
        found = next((it for it in cart["items"] if it["food_item_id"] == fid), None)
        assert found and found["quantity"] == 3

    def test_create_address(self, customer_ctx):
        token = customer_ctx["token"]
        r = requests.post(f"{API}/addresses", headers=_h(token), json={
            "label": "Home", "line1": "123 MG Road", "line2": "Near Park",
            "city": "Bangalore", "state": "KA", "pincode": "560001",
            "phone": "9999999999", "is_default": True,
        }, timeout=30)
        assert r.status_code == 200, r.text
        aid = r.json()["id"]
        listing = requests.get(f"{API}/addresses", headers=_h(token), timeout=30).json()
        assert any(a["id"] == aid for a in listing)
        customer_ctx["address_id"] = aid

    def test_coupon_apply_welcome50(self, customer_ctx):
        token = customer_ctx["token"]
        r = requests.post(f"{API}/coupons/apply", headers=_h(token),
                          params={"code": "WELCOME50", "subtotal": 500}, timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "discount" in d and "coupon" in d
        # 50% of 500 = 250, capped at 150
        assert d["discount"] == 150

    def test_coupon_min_order_fail(self, customer_ctx):
        token = customer_ctx["token"]
        r = requests.post(f"{API}/coupons/apply", headers=_h(token),
                          params={"code": "WELCOME50", "subtotal": 50}, timeout=30)
        assert r.status_code == 400

    def test_create_order_cod(self, customer_ctx):
        token = customer_ctx["token"]
        aid = customer_ctx.get("address_id")
        assert aid
        r = requests.post(f"{API}/orders", headers=_h(token), json={
            "address_id": aid, "payment_method": "cod", "notes": "ring bell",
        }, timeout=30)
        assert r.status_code == 200, r.text
        order = r.json()
        assert order["status"] == "pending"
        assert order["payment_method"] == "cod"
        assert order["total"] > 0
        customer_ctx["order_id"] = order["id"]
        customer_ctx["restaurant_id"] = order["restaurant_id"]

    def test_get_my_orders(self, customer_ctx):
        token = customer_ctx["token"]
        r = requests.get(f"{API}/orders", headers=_h(token), timeout=30)
        assert r.status_code == 200
        orders = r.json()
        assert any(o["id"] == customer_ctx["order_id"] for o in orders)

    def test_get_order_detail(self, customer_ctx):
        token = customer_ctx["token"]
        oid = customer_ctx["order_id"]
        r = requests.get(f"{API}/orders/{oid}", headers=_h(token), timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert d["id"] == oid
        assert "restaurant" in d


# ===== Owner flow =====
class TestOwnerFlow:
    def test_owner_403_on_admin(self):
        token, _ = _login(*OWNER)
        r = requests.get(f"{API}/admin/stats", headers=_h(token), timeout=30)
        assert r.status_code == 403

    def test_customer_403_on_owner(self):
        token, _ = _login(*CUSTOMER)
        r = requests.get(f"{API}/owner/orders", headers=_h(token), timeout=30)
        assert r.status_code == 403

    def test_owner_orders_and_advance_status(self, customer_ctx):
        # Owner of seeded restaurant must match order's restaurant. Find owner of customer order's restaurant.
        cust_token = customer_ctx["token"]
        oid = customer_ctx["order_id"]
        rid = customer_ctx["restaurant_id"]
        # Login owner
        owner_token, _ = _login(*OWNER)
        # Check if owner owns the restaurant; admin can also do it
        owner_rests = requests.get(f"{API}/owner/restaurants", headers=_h(owner_token), timeout=30).json()
        owner_rids = [r["id"] for r in owner_rests]
        if rid not in owner_rids:
            # Use admin to advance status since the order's restaurant may belong to a different seeded owner
            admin_token, _ = _login(*ADMIN)
            tok = admin_token
        else:
            tok = owner_token
        for status in ["accepted", "preparing", "ready"]:
            r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(tok),
                               json={"status": status}, timeout=30)
            assert r.status_code == 200, f"{status}: {r.text}"
        # verify
        order = requests.get(f"{API}/orders/{oid}", headers=_h(cust_token), timeout=30).json()
        assert order["status"] == "ready"
        customer_ctx["advanced_to_ready"] = True


# ===== Delivery flow =====
class TestDeliveryFlow:
    def test_rider_available(self, customer_ctx):
        token, _ = _login(*RIDER)
        r = requests.get(f"{API}/delivery/available", headers=_h(token), timeout=30)
        assert r.status_code == 200
        orders = r.json()
        # our order should be there since status=ready and unassigned
        oid = customer_ctx["order_id"]
        assert any(o["id"] == oid for o in orders), "order not in available list"

    def test_rider_assign_and_deliver(self, customer_ctx):
        token, _ = _login(*RIDER)
        oid = customer_ctx["order_id"]
        r = requests.post(f"{API}/orders/{oid}/assign", headers=_h(token), timeout=30)
        assert r.status_code == 200, r.text
        for s in ["out_for_delivery", "delivered"]:
            r = requests.patch(f"{API}/orders/{oid}/status", headers=_h(token),
                               json={"status": s}, timeout=30)
            assert r.status_code == 200, f"{s}: {r.text}"
        # verify
        cust_token = customer_ctx["token"]
        order = requests.get(f"{API}/orders/{oid}", headers=_h(cust_token), timeout=30).json()
        assert order["status"] == "delivered"


# ===== Admin flow =====
class TestAdminFlow:
    def test_admin_stats(self):
        token, _ = _login(*ADMIN)
        r = requests.get(f"{API}/admin/stats", headers=_h(token), timeout=30)
        assert r.status_code == 200
        d = r.json()
        for k in ("users", "restaurants", "orders", "pending_approvals", "revenue", "orders_by_status"):
            assert k in d
        assert d["users"] >= 4
        assert d["restaurants"] >= 6

    def test_admin_users(self):
        token, _ = _login(*ADMIN)
        r = requests.get(f"{API}/admin/users", headers=_h(token), timeout=30)
        assert r.status_code == 200
        users = r.json()
        assert len(users) >= 4
        # password hash should not leak
        assert all("password_hash" not in u for u in users)

    def test_admin_restaurants_and_approve(self):
        token, _ = _login(*ADMIN)
        r = requests.get(f"{API}/admin/restaurants", headers=_h(token), timeout=30)
        assert r.status_code == 200
        rests = r.json()
        assert len(rests) >= 6
        rid = rests[0]["id"]
        r2 = requests.patch(f"{API}/admin/restaurants/{rid}/approve",
                            headers=_h(token), params={"approve": "true"}, timeout=30)
        assert r2.status_code == 200


# ===== Reviews =====
class TestReviews:
    def test_post_and_list_review(self, customer_ctx):
        token = customer_ctx["token"]
        rid = customer_ctx["restaurant_id"]
        r = requests.post(f"{API}/reviews", headers=_h(token), json={
            "restaurant_id": rid, "order_id": customer_ctx["order_id"],
            "rating": 5, "comment": "Awesome!",
        }, timeout=30)
        assert r.status_code == 200, r.text
        # list
        r2 = requests.get(f"{API}/restaurants/{rid}/reviews", timeout=30)
        assert r2.status_code == 200
        reviews = r2.json()
        assert any(rev["comment"] == "Awesome!" for rev in reviews)


# ===== Wishlist =====
class TestWishlist:
    def test_toggle_wishlist(self):
        token, _ = _login(*CUSTOMER)
        rid = requests.get(f"{API}/restaurants", timeout=30).json()["items"][0]["id"]
        r1 = requests.post(f"{API}/wishlist/{rid}", headers=_h(token), timeout=30)
        assert r1.status_code == 200
        s1 = r1.json()["in_wishlist"]
        r2 = requests.post(f"{API}/wishlist/{rid}", headers=_h(token), timeout=30)
        assert r2.status_code == 200
        assert r2.json()["in_wishlist"] != s1


# ===== Stripe checkout =====
class TestStripe:
    def test_checkout_session(self, customer_ctx):
        # Need an unpaid order. Create a fresh one.
        token = customer_ctx["token"]
        # Add an item to cart again
        menu = requests.get(f"{API}/restaurants",
                            timeout=30).json()["items"][0]
        rid = menu["id"]
        menu_items = requests.get(f"{API}/restaurants/{rid}", timeout=30).json()["menu"]
        # clear cart first
        requests.delete(f"{API}/cart", headers=_h(token), timeout=30)
        requests.post(f"{API}/cart/add", headers=_h(token),
                      json={"food_item_id": menu_items[0]["id"], "quantity": 1}, timeout=30)
        aid = customer_ctx["address_id"]
        order = requests.post(f"{API}/orders", headers=_h(token), json={
            "address_id": aid, "payment_method": "stripe",
        }, timeout=30).json()
        oid = order["id"]
        r = requests.post(f"{API}/payments/checkout", headers=_h(token),
                          json={"order_id": oid,
                                "origin_url": "https://zomato-clone-pro.preview.emergentagent.com"},
                          timeout=60)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "url" in d and "session_id" in d
        assert d["url"].startswith("https://checkout.stripe.com")


# ===== Support chat =====
class TestSupport:
    def test_chat_track(self):
        token, _ = _login(*CUSTOMER)
        r = requests.post(f"{API}/support/chat", headers=_h(token),
                          json={"message": "where is my order?"}, timeout=30)
        assert r.status_code == 200
        assert "track" in r.json()["reply"].lower()

    def test_chat_refund(self):
        token, _ = _login(*CUSTOMER)
        r = requests.post(f"{API}/support/chat", headers=_h(token),
                          json={"message": "I need a refund"}, timeout=30)
        assert r.status_code == 200
        assert "refund" in r.json()["reply"].lower()
