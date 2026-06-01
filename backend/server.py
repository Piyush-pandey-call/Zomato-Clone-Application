"""Zomato Clone - FastAPI backend."""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import logging
from typing import List, Optional
from datetime import datetime, timezone

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, Query, UploadFile, File, WebSocket, WebSocketDisconnect, Header
from fastapi.responses import JSONResponse, Response as FastResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from models import (
    RegisterRequest, LoginRequest, RestaurantCreate, RestaurantUpdate,
    FoodItemCreate, FoodItemUpdate, CartItemReq, AddressCreate, OrderCreate,
    OrderStatusUpdate, ReviewCreate, CouponCreate, CheckoutSessionReq,
    DeliveryLocationUpdate, SupportMessage, ORDER_STATUSES, new_id, now_iso,
)
from auth_utils import (
    hash_password, verify_password, create_access_token, create_refresh_token,
    decode_token, set_auth_cookies, clear_auth_cookies, get_current_user,
    require_roles, get_optional_user, set_db,
)
from seed import run_all_seeds
from storage import init_storage, put_object, get_object, build_path
from ws_manager import manager
from notifications import send_email, order_email_html
import razorpay_utils

# Stripe
from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout, CheckoutSessionRequest,
)

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
set_db(db)

app = FastAPI(title="Zomato Clone API")
api = APIRouter(prefix="/api")


# ========== STATE MACHINE ==========
# Allowed forward transitions per order status. Cancellation from pending/accepted only.
ALLOWED_TRANSITIONS = {
    "pending": {"accepted", "cancelled"},
    "accepted": {"preparing", "cancelled"},
    "preparing": {"ready"},
    "ready": {"out_for_delivery"},
    "out_for_delivery": {"delivered"},
    "delivered": set(),
    "cancelled": set(),
}


def can_transition(current: str, new: str) -> bool:
    return new in ALLOWED_TRANSITIONS.get(current, set())


# Role-permitted transitions
ROLE_TRANSITIONS = {
    "restaurant_owner": {"accepted", "preparing", "ready", "cancelled"},
    "delivery_agent": {"out_for_delivery", "delivered"},
    "admin": set().union(*ALLOWED_TRANSITIONS.values()),
}


async def _notify_order_update(order: dict, status: str):
    """Push WebSocket + email after a status change."""
    payload = {
        "type": "order.status",
        "order_id": order["id"],
        "status": status,
        "at": now_iso(),
    }
    await manager.push_order(order["id"], payload)
    await manager.push_user(order["user_id"], payload)
    # Email
    customer = await db.users.find_one({"id": order["user_id"]})
    if customer:
        labels = {
            "accepted": ("Order accepted ✅", "Your order has been accepted by the restaurant and will be prepared shortly."),
            "preparing": ("Preparing your order 👨‍🍳", "The chefs are cooking up your meal right now."),
            "ready": ("Order ready 🥡", "Your food is packed and waiting for the rider."),
            "out_for_delivery": ("On the way 🛵", "Your order is out for delivery — almost there!"),
            "delivered": ("Delivered ✨", "Enjoy your meal! We'd love your feedback."),
            "cancelled": ("Order cancelled ❌", "Your order was cancelled. If you were charged, a refund will be processed."),
        }
        if status in labels:
            head, msg = labels[status]
            await send_email(customer["email"], f"{head} — Zomato Clone", order_email_html(order, head, msg))


# ========== AUTH ==========
@api.post("/auth/register")
async def register(payload: RegisterRequest, response: Response):
    email = payload.email.lower()
    if payload.role not in ("customer", "restaurant_owner", "delivery_agent"):
        raise HTTPException(400, "Invalid role")
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "Email already registered")
    user = {
        "id": new_id(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "name": payload.name,
        "phone": payload.phone,
        "role": payload.role,
        "avatar": None,
        "created_at": now_iso(),
    }
    await db.users.insert_one(user)
    access = create_access_token(user["id"], email, user["role"])
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    user.pop("password_hash", None)
    user.pop("_id", None)
    return {"user": user, "access_token": access}


@api.post("/auth/login")
async def login(payload: LoginRequest, response: Response):
    email = payload.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    access = create_access_token(user["id"], email, user["role"])
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    user.pop("password_hash", None)
    user.pop("_id", None)
    return {"user": user, "access_token": access}


@api.post("/auth/logout")
async def logout(response: Response):
    clear_auth_cookies(response)
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(401, "No refresh token")
    try:
        payload = decode_token(token)
        if payload.get("type") != "refresh":
            raise HTTPException(401, "Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]})
        if not user:
            raise HTTPException(401, "User not found")
        access = create_access_token(user["id"], user["email"], user["role"])
        set_auth_cookies(response, access, token)
        return {"access_token": access}
    except Exception:
        raise HTTPException(401, "Invalid refresh token")


# ========== RESTAURANTS ==========
@api.get("/restaurants")
async def list_restaurants(
    q: Optional[str] = None,
    cuisine: Optional[str] = None,
    city: Optional[str] = None,
    veg_only: Optional[bool] = None,
    min_rating: Optional[float] = None,
    sort: str = "rating",  # rating | delivery_time | cost
    limit: int = 50,
    skip: int = 0,
):
    query = {"is_approved": True}
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"cuisines": {"$regex": q, "$options": "i"}},
            {"city": {"$regex": q, "$options": "i"}},
        ]
    if cuisine:
        query["cuisines"] = {"$regex": cuisine, "$options": "i"}
    if city:
        query["city"] = {"$regex": city, "$options": "i"}
    if veg_only is not None:
        query["veg_only"] = veg_only
    if min_rating is not None:
        query["rating"] = {"$gte": min_rating}

    sort_field = {"rating": ("rating", -1), "delivery_time": ("delivery_time_min", 1),
                  "cost": ("cost_for_two", 1)}.get(sort, ("rating", -1))
    cursor = db.restaurants.find(query, {"_id": 0}).sort([sort_field]).skip(skip).limit(limit)
    items = await cursor.to_list(limit)
    total = await db.restaurants.count_documents(query)
    return {"items": items, "total": total}


@api.get("/restaurants/{rid}")
async def get_restaurant(rid: str):
    r = await db.restaurants.find_one({"id": rid}, {"_id": 0})
    if not r:
        raise HTTPException(404, "Restaurant not found")
    items = await db.food_items.find({"restaurant_id": rid}, {"_id": 0}).to_list(500)
    return {"restaurant": r, "menu": items}


@api.post("/restaurants")
async def create_restaurant(payload: RestaurantCreate,
                            user: dict = Depends(require_roles("restaurant_owner", "admin"))):
    doc = payload.model_dump()
    doc.update({
        "id": new_id(),
        "owner_id": user["id"],
        "rating": 0.0,
        "rating_count": 0,
        "is_open": True,
        "is_approved": user["role"] == "admin",  # owner needs approval
        "created_at": now_iso(),
    })
    await db.restaurants.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.patch("/restaurants/{rid}")
async def update_restaurant(rid: str, payload: RestaurantUpdate,
                            user: dict = Depends(require_roles("restaurant_owner", "admin"))):
    r = await db.restaurants.find_one({"id": rid})
    if not r:
        raise HTTPException(404, "Not found")
    if user["role"] != "admin" and r.get("owner_id") != user["id"]:
        raise HTTPException(403, "Not your restaurant")
    update = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    if update:
        await db.restaurants.update_one({"id": rid}, {"$set": update})
    updated = await db.restaurants.find_one({"id": rid}, {"_id": 0})
    return updated


@api.get("/owner/restaurants")
async def my_restaurants(user: dict = Depends(require_roles("restaurant_owner", "admin"))):
    q = {} if user["role"] == "admin" else {"owner_id": user["id"]}
    items = await db.restaurants.find(q, {"_id": 0}).to_list(200)
    return items


# ========== FOOD ITEMS ==========
@api.post("/food-items")
async def create_food_item(payload: FoodItemCreate,
                           user: dict = Depends(require_roles("restaurant_owner", "admin"))):
    r = await db.restaurants.find_one({"id": payload.restaurant_id})
    if not r:
        raise HTTPException(404, "Restaurant not found")
    if user["role"] != "admin" and r.get("owner_id") != user["id"]:
        raise HTTPException(403, "Not your restaurant")
    doc = payload.model_dump()
    doc.update({"id": new_id(), "created_at": now_iso()})
    await db.food_items.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.patch("/food-items/{fid}")
async def update_food_item(fid: str, payload: FoodItemUpdate,
                           user: dict = Depends(require_roles("restaurant_owner", "admin"))):
    item = await db.food_items.find_one({"id": fid})
    if not item:
        raise HTTPException(404, "Not found")
    r = await db.restaurants.find_one({"id": item["restaurant_id"]})
    if user["role"] != "admin" and r.get("owner_id") != user["id"]:
        raise HTTPException(403, "Forbidden")
    update = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    if update:
        await db.food_items.update_one({"id": fid}, {"$set": update})
    return await db.food_items.find_one({"id": fid}, {"_id": 0})


@api.delete("/food-items/{fid}")
async def delete_food_item(fid: str,
                           user: dict = Depends(require_roles("restaurant_owner", "admin"))):
    item = await db.food_items.find_one({"id": fid})
    if not item:
        raise HTTPException(404, "Not found")
    r = await db.restaurants.find_one({"id": item["restaurant_id"]})
    if user["role"] != "admin" and r.get("owner_id") != user["id"]:
        raise HTTPException(403, "Forbidden")
    await db.food_items.delete_one({"id": fid})
    return {"ok": True}


@api.get("/food-items/search")
async def search_food(q: str = "", limit: int = 30):
    cursor = db.food_items.find(
        {"name": {"$regex": q, "$options": "i"}}, {"_id": 0}
    ).limit(limit)
    return await cursor.to_list(limit)


# ========== CART ==========
async def _get_cart(user_id: str) -> dict:
    cart = await db.carts.find_one({"user_id": user_id}, {"_id": 0})
    if not cart:
        cart = {"user_id": user_id, "items": [], "restaurant_id": None, "updated_at": now_iso()}
        await db.carts.insert_one(cart.copy())
    return cart


@api.get("/cart")
async def get_cart(user: dict = Depends(get_current_user)):
    cart = await _get_cart(user["id"])
    enriched = []
    for it in cart.get("items", []):
        food = await db.food_items.find_one({"id": it["food_item_id"]}, {"_id": 0})
        if food:
            enriched.append({**it, "food": food})
    restaurant = None
    if cart.get("restaurant_id"):
        restaurant = await db.restaurants.find_one({"id": cart["restaurant_id"]}, {"_id": 0})
    subtotal = 0.0
    for it in cart.get("items", []):
        food = await db.food_items.find_one({"id": it["food_item_id"]})
        if food:
            subtotal += it["quantity"] * food["price"]
    return {"items": enriched, "restaurant": restaurant, "subtotal": round(subtotal, 2)}


@api.post("/cart/add")
async def add_to_cart(payload: CartItemReq, user: dict = Depends(get_current_user)):
    food = await db.food_items.find_one({"id": payload.food_item_id})
    if not food:
        raise HTTPException(404, "Food item not found")
    cart = await _get_cart(user["id"])
    items = cart.get("items", [])
    if cart.get("restaurant_id") and cart["restaurant_id"] != food["restaurant_id"]:
        # Replace cart
        items = []
    found = next((it for it in items if it["food_item_id"] == payload.food_item_id), None)
    if found:
        found["quantity"] += payload.quantity
    else:
        items.append({"food_item_id": payload.food_item_id, "quantity": payload.quantity})
    await db.carts.update_one(
        {"user_id": user["id"]},
        {"$set": {"items": items, "restaurant_id": food["restaurant_id"], "updated_at": now_iso()}},
        upsert=True,
    )
    return {"ok": True}


@api.post("/cart/update")
async def update_cart(payload: CartItemReq, user: dict = Depends(get_current_user)):
    cart = await _get_cart(user["id"])
    items = cart.get("items", [])
    items = [it for it in items if it["food_item_id"] != payload.food_item_id]
    if payload.quantity > 0:
        items.append({"food_item_id": payload.food_item_id, "quantity": payload.quantity})
    restaurant_id = cart.get("restaurant_id") if items else None
    await db.carts.update_one(
        {"user_id": user["id"]},
        {"$set": {"items": items, "restaurant_id": restaurant_id, "updated_at": now_iso()}},
    )
    return {"ok": True}


@api.delete("/cart")
async def clear_cart(user: dict = Depends(get_current_user)):
    await db.carts.update_one(
        {"user_id": user["id"]},
        {"$set": {"items": [], "restaurant_id": None, "updated_at": now_iso()}},
    )
    return {"ok": True}


# ========== ADDRESSES ==========
@api.get("/addresses")
async def list_addresses(user: dict = Depends(get_current_user)):
    items = await db.addresses.find({"user_id": user["id"]}, {"_id": 0}).to_list(50)
    return items


@api.post("/addresses")
async def create_address(payload: AddressCreate, user: dict = Depends(get_current_user)):
    if payload.is_default:
        await db.addresses.update_many({"user_id": user["id"]}, {"$set": {"is_default": False}})
    doc = payload.model_dump()
    doc.update({"id": new_id(), "user_id": user["id"], "created_at": now_iso()})
    await db.addresses.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/addresses/{aid}")
async def delete_address(aid: str, user: dict = Depends(get_current_user)):
    await db.addresses.delete_one({"id": aid, "user_id": user["id"]})
    return {"ok": True}


# ========== WISHLIST ==========
@api.get("/wishlist")
async def get_wishlist(user: dict = Depends(get_current_user)):
    ids = await db.wishlists.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    restaurant_ids = [w["restaurant_id"] for w in ids]
    restaurants = await db.restaurants.find({"id": {"$in": restaurant_ids}}, {"_id": 0}).to_list(200)
    return restaurants


@api.post("/wishlist/{rid}")
async def toggle_wishlist(rid: str, user: dict = Depends(get_current_user)):
    existing = await db.wishlists.find_one({"user_id": user["id"], "restaurant_id": rid})
    if existing:
        await db.wishlists.delete_one({"_id": existing["_id"]})
        return {"in_wishlist": False}
    await db.wishlists.insert_one({"id": new_id(), "user_id": user["id"],
                                   "restaurant_id": rid, "created_at": now_iso()})
    return {"in_wishlist": True}


# ========== COUPONS ==========
@api.get("/coupons")
async def list_coupons():
    return await db.coupons.find({"active": True}, {"_id": 0}).to_list(50)


@api.post("/coupons/apply")
async def apply_coupon(code: str, subtotal: float, user: dict = Depends(get_current_user)):
    c = await db.coupons.find_one({"code": code.upper(), "active": True}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Invalid coupon")
    if subtotal < c["min_order"]:
        raise HTTPException(400, f"Minimum order ₹{c['min_order']} required")
    if c["discount_type"] == "percent":
        discount = min(subtotal * c["discount_value"] / 100, c["max_discount"])
    else:
        discount = c["discount_value"]
    return {"discount": round(discount, 2), "coupon": c}


# ========== ORDERS ==========
def _calc_order(cart_items: list, food_map: dict, coupon=None, delivery_fee=40.0):
    subtotal = sum(it["quantity"] * food_map[it["food_item_id"]]["price"] for it in cart_items)
    taxes = round(subtotal * 0.05, 2)
    discount = 0
    if coupon:
        if coupon["discount_type"] == "percent":
            discount = min(subtotal * coupon["discount_value"] / 100, coupon["max_discount"])
        else:
            discount = coupon["discount_value"]
    total = round(subtotal + taxes + delivery_fee - discount, 2)
    return {"subtotal": round(subtotal, 2), "taxes": taxes,
            "delivery_fee": delivery_fee, "discount": round(discount, 2), "total": total}


@api.post("/orders")
async def create_order(payload: OrderCreate, user: dict = Depends(get_current_user)):
    cart = await _get_cart(user["id"])
    if not cart.get("items"):
        raise HTTPException(400, "Cart is empty")
    address = await db.addresses.find_one({"id": payload.address_id, "user_id": user["id"]}, {"_id": 0})
    if not address:
        raise HTTPException(400, "Invalid address")
    foods = await db.food_items.find(
        {"id": {"$in": [it["food_item_id"] for it in cart["items"]]}}, {"_id": 0}
    ).to_list(100)
    food_map = {f["id"]: f for f in foods}
    coupon = None
    if payload.coupon_code:
        coupon = await db.coupons.find_one({"code": payload.coupon_code.upper(), "active": True}, {"_id": 0})
    totals = _calc_order(cart["items"], food_map, coupon)
    if totals["subtotal"] < (coupon["min_order"] if coupon else 0):
        coupon = None
        totals = _calc_order(cart["items"], food_map, None)

    order_items = []
    for it in cart["items"]:
        f = food_map[it["food_item_id"]]
        order_items.append({
            "food_item_id": f["id"], "name": f["name"], "price": f["price"],
            "quantity": it["quantity"], "image": f.get("image"), "is_veg": f["is_veg"],
        })
    order = {
        "id": new_id(),
        "user_id": user["id"],
        "restaurant_id": cart["restaurant_id"],
        "items": order_items,
        "address": address,
        "status": "pending",
        "payment_method": payload.payment_method,
        "payment_status": "pending" if payload.payment_method == "stripe" else "cod_pending",
        "coupon_code": coupon["code"] if coupon else None,
        "subtotal": totals["subtotal"],
        "taxes": totals["taxes"],
        "delivery_fee": totals["delivery_fee"],
        "discount": totals["discount"],
        "total": totals["total"],
        "notes": payload.notes,
        "delivery_agent_id": None,
        "status_history": [{"status": "pending", "at": now_iso()}],
        "created_at": now_iso(),
    }
    await db.orders.insert_one(order)
    # clear cart
    await db.carts.update_one(
        {"user_id": user["id"]},
        {"$set": {"items": [], "restaurant_id": None, "updated_at": now_iso()}},
    )
    order.pop("_id", None)
    # Confirmation email + WS push (non-blocking)
    try:
        await send_email(user["email"], "Order placed — Zomato Clone",
                         order_email_html(order, "Order received 🍽️",
                                          "Thanks for ordering! We've notified the restaurant — you'll get an update soon."))
        await manager.push_user(user["id"], {"type": "order.created", "order_id": order["id"]})
    except Exception as e:
        logging.warning(f"post-create notify failed: {e}")
    return order


@api.get("/orders")
async def my_orders(user: dict = Depends(get_current_user)):
    items = await db.orders.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return items


@api.get("/orders/{oid}")
async def get_order(oid: str, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": oid}, {"_id": 0})
    if not order:
        raise HTTPException(404, "Not found")
    # Authorization
    if user["role"] == "admin":
        pass
    elif user["role"] == "customer" and order["user_id"] != user["id"]:
        raise HTTPException(403, "Forbidden")
    elif user["role"] == "restaurant_owner":
        r = await db.restaurants.find_one({"id": order["restaurant_id"]})
        if not r or r.get("owner_id") != user["id"]:
            raise HTTPException(403, "Forbidden")
    elif user["role"] == "delivery_agent":
        if order.get("delivery_agent_id") != user["id"]:
            raise HTTPException(403, "Forbidden")
    # enrich restaurant
    r = await db.restaurants.find_one({"id": order["restaurant_id"]}, {"_id": 0})
    order["restaurant"] = r
    return order


@api.get("/owner/orders")
async def owner_orders(user: dict = Depends(require_roles("restaurant_owner", "admin"))):
    if user["role"] == "admin":
        orders = await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    else:
        my_rest = await db.restaurants.find({"owner_id": user["id"]}).to_list(100)
        rids = [r["id"] for r in my_rest]
        orders = await db.orders.find({"restaurant_id": {"$in": rids}}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return orders


@api.patch("/orders/{oid}/status")
async def update_order_status(oid: str, payload: OrderStatusUpdate,
                              user: dict = Depends(require_roles("restaurant_owner", "delivery_agent", "admin"))):
    if payload.status not in ORDER_STATUSES:
        raise HTTPException(400, "Invalid status")
    order = await db.orders.find_one({"id": oid})
    if not order:
        raise HTTPException(404, "Not found")

    # Role can perform this transition?
    if payload.status not in ROLE_TRANSITIONS.get(user["role"], set()):
        raise HTTPException(403, f"Role {user['role']} cannot set status {payload.status}")

    # Authorization
    if user["role"] == "restaurant_owner":
        r = await db.restaurants.find_one({"id": order["restaurant_id"]})
        if not r or r.get("owner_id") != user["id"]:
            raise HTTPException(403, "Forbidden")
    if user["role"] == "delivery_agent" and order.get("delivery_agent_id") not in (user["id"], None):
        raise HTTPException(403, "Forbidden")

    # State machine (admins can override)
    current = order["status"]
    if user["role"] != "admin" and not can_transition(current, payload.status):
        raise HTTPException(400, f"Illegal transition: {current} → {payload.status}")

    history = order.get("status_history", [])
    history.append({"status": payload.status, "at": now_iso()})
    await db.orders.update_one(
        {"id": oid},
        {"$set": {"status": payload.status, "status_history": history}},
    )
    order["status"] = payload.status
    order["status_history"] = history
    await _notify_order_update(order, payload.status)
    return {"ok": True, "status": payload.status}


@api.post("/orders/{oid}/assign")
async def assign_delivery(oid: str, user: dict = Depends(require_roles("delivery_agent", "admin"))):
    order = await db.orders.find_one({"id": oid})
    if not order:
        raise HTTPException(404, "Not found")
    if order.get("delivery_agent_id"):
        raise HTTPException(400, "Already assigned")
    await db.orders.update_one({"id": oid}, {"$set": {"delivery_agent_id": user["id"]}})
    return {"ok": True}


@api.get("/delivery/available")
async def delivery_available(user: dict = Depends(require_roles("delivery_agent", "admin"))):
    """Orders ready for pickup, unassigned. (status='ready' only)"""
    orders = await db.orders.find(
        {"status": "ready", "delivery_agent_id": None},
        {"_id": 0},
    ).sort("created_at", -1).to_list(200)
    return orders


@api.get("/delivery/my-orders")
async def delivery_my_orders(user: dict = Depends(require_roles("delivery_agent", "admin"))):
    orders = await db.orders.find(
        {"delivery_agent_id": user["id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(200)
    return orders


# ========== REVIEWS ==========
@api.get("/restaurants/{rid}/reviews")
async def list_reviews(rid: str):
    return await db.reviews.find({"restaurant_id": rid}, {"_id": 0}).sort("created_at", -1).to_list(100)


@api.post("/reviews")
async def create_review(payload: ReviewCreate, user: dict = Depends(get_current_user)):
    # Eligibility: must have a delivered order at this restaurant
    delivered = await db.orders.find_one({
        "user_id": user["id"],
        "restaurant_id": payload.restaurant_id,
        "status": "delivered",
    })
    if not delivered:
        raise HTTPException(403, "You can only review restaurants you've ordered from and received.")
    # One review per (user, restaurant) — update if exists
    existing = await db.reviews.find_one({"user_id": user["id"], "restaurant_id": payload.restaurant_id})
    if existing:
        await db.reviews.update_one(
            {"id": existing["id"]},
            {"$set": {"rating": payload.rating, "comment": payload.comment,
                      "updated_at": now_iso()}},
        )
        doc = await db.reviews.find_one({"id": existing["id"]}, {"_id": 0})
    else:
        doc = payload.model_dump()
        doc.update({
            "id": new_id(),
            "user_id": user["id"],
            "user_name": user["name"],
            "created_at": now_iso(),
        })
        await db.reviews.insert_one(doc)
        doc.pop("_id", None)
    # Update rating aggregate
    reviews = await db.reviews.find({"restaurant_id": payload.restaurant_id}).to_list(2000)
    if reviews:
        avg = sum(r["rating"] for r in reviews) / len(reviews)
        await db.restaurants.update_one(
            {"id": payload.restaurant_id},
            {"$set": {"rating": round(avg, 1), "rating_count": len(reviews)}},
        )
    return doc


# ========== ADMIN ==========
@api.get("/admin/stats")
async def admin_stats(user: dict = Depends(require_roles("admin"))):
    users_count = await db.users.count_documents({})
    restaurants_count = await db.restaurants.count_documents({})
    orders_count = await db.orders.count_documents({})
    pending_restaurants = await db.restaurants.count_documents({"is_approved": False})
    revenue_pipeline = [{"$match": {"payment_status": {"$in": ["paid", "cod_pending"]}}},
                        {"$group": {"_id": None, "total": {"$sum": "$total"}}}]
    rev = await db.orders.aggregate(revenue_pipeline).to_list(1)
    revenue = rev[0]["total"] if rev else 0
    # orders by status
    status_counts = {}
    for s in ORDER_STATUSES:
        status_counts[s] = await db.orders.count_documents({"status": s})
    return {
        "users": users_count,
        "restaurants": restaurants_count,
        "orders": orders_count,
        "pending_approvals": pending_restaurants,
        "revenue": round(revenue, 2),
        "orders_by_status": status_counts,
    }


@api.get("/admin/users")
async def admin_users(user: dict = Depends(require_roles("admin"))):
    items = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)
    return items


@api.patch("/admin/users/{uid}/ban")
async def admin_ban_user(uid: str, banned: bool = True,
                          user: dict = Depends(require_roles("admin"))):
    await db.users.update_one({"id": uid}, {"$set": {"banned": banned}})
    return {"ok": True}


@api.get("/admin/restaurants")
async def admin_restaurants(user: dict = Depends(require_roles("admin"))):
    return await db.restaurants.find({}, {"_id": 0}).to_list(500)


@api.patch("/admin/restaurants/{rid}/approve")
async def admin_approve_restaurant(rid: str, approve: bool = True,
                                    user: dict = Depends(require_roles("admin"))):
    await db.restaurants.update_one({"id": rid}, {"$set": {"is_approved": approve}})
    return {"ok": True}


@api.get("/admin/orders")
async def admin_orders(user: dict = Depends(require_roles("admin"))):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


# ========== PAYMENTS (Stripe) ==========
@api.post("/payments/checkout")
async def create_checkout(payload: CheckoutSessionReq, request: Request,
                          user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": payload.order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(404, "Order not found")
    if order.get("payment_status") == "paid":
        raise HTTPException(400, "Already paid")

    api_key = os.environ["STRIPE_API_KEY"]
    host_url = str(request.base_url)
    webhook_url = f"{host_url}api/webhook/stripe"
    stripe = StripeCheckout(api_key=api_key, webhook_url=webhook_url)

    origin = payload.origin_url.rstrip("/")
    success_url = f"{origin}/payment/return?session_id={{CHECKOUT_SESSION_ID}}&order_id={order['id']}"
    cancel_url = f"{origin}/checkout?order_id={order['id']}"

    amount = float(order["total"])
    req = CheckoutSessionRequest(
        amount=amount,
        currency="inr",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={"order_id": order["id"], "user_id": user["id"]},
    )
    session = await stripe.create_checkout_session(req)

    await db.payment_transactions.insert_one({
        "id": new_id(),
        "session_id": session.session_id,
        "order_id": order["id"],
        "user_id": user["id"],
        "amount": amount,
        "currency": "inr",
        "metadata": {"order_id": order["id"], "user_id": user["id"]},
        "payment_status": "initiated",
        "status": "open",
        "created_at": now_iso(),
    })
    return {"url": session.url, "session_id": session.session_id}


@api.get("/payments/status/{session_id}")
async def payment_status(session_id: str, user: dict = Depends(get_current_user)):
    txn = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not txn:
        raise HTTPException(404, "Transaction not found")

    api_key = os.environ["STRIPE_API_KEY"]
    stripe = StripeCheckout(api_key=api_key, webhook_url="")
    status = await stripe.get_checkout_status(session_id)

    # Idempotent update
    if txn["payment_status"] != "paid" and status.payment_status == "paid":
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": "paid", "status": status.status, "updated_at": now_iso()}},
        )
        order = await db.orders.find_one({"id": txn["order_id"]})
        history = order.get("status_history", []) if order else []
        history.append({"status": "accepted", "at": now_iso()})
        await db.orders.update_one(
            {"id": txn["order_id"]},
            {"$set": {"payment_status": "paid", "status": "accepted", "status_history": history}},
        )
        if order:
            order["status"] = "accepted"
            order["status_history"] = history
            await _notify_order_update(order, "accepted")
    elif status.status == "expired":
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": "expired", "status": "expired"}},
        )

    return {
        "session_id": session_id,
        "status": status.status,
        "payment_status": status.payment_status,
        "amount_total": status.amount_total,
        "currency": status.currency,
        "order_id": txn["order_id"],
    }


@api.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    api_key = os.environ["STRIPE_API_KEY"]
    stripe = StripeCheckout(api_key=api_key, webhook_url="")
    try:
        event = await stripe.handle_webhook(body, request.headers.get("Stripe-Signature"))
        if event.payment_status == "paid":
            txn = await db.payment_transactions.find_one({"session_id": event.session_id})
            if txn and txn.get("payment_status") != "paid":
                await db.payment_transactions.update_one(
                    {"session_id": event.session_id},
                    {"$set": {"payment_status": "paid", "status": "complete"}},
                )
                await db.orders.update_one(
                    {"id": txn["order_id"]},
                    {"$set": {"payment_status": "paid", "status": "accepted"}},
                )
    except Exception as e:
        logging.exception(e)
    return {"received": True}


# ========== NOTIFICATIONS ==========
@api.get("/notifications")
async def list_notifications(user: dict = Depends(get_current_user)):
    items = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return items


# ========== SUPPORT BOT ==========
@api.post("/support/chat")
async def support_chat(payload: SupportMessage, user: dict = Depends(get_current_user)):
    msg = payload.message.lower()
    if "order" in msg and ("track" in msg or "where" in msg):
        reply = "You can track your order in real-time from the Orders page. If it's been more than the ETA, our team will reach out."
    elif "refund" in msg:
        reply = "Refunds are processed within 5-7 business days. Please share your order ID for investigation."
    elif "cancel" in msg:
        reply = "Orders can be cancelled within 2 minutes of placing them, before the restaurant accepts."
    elif "payment" in msg:
        reply = "We accept UPI, cards, net banking, and Cash on Delivery."
    else:
        reply = "Thanks for reaching out! Our team typically replies within 5 minutes. You can also browse our help center for instant answers."
    await db.support_messages.insert_one({
        "id": new_id(), "user_id": user["id"],
        "user_message": payload.message, "bot_reply": reply,
        "created_at": now_iso(),
    })
    return {"reply": reply}


# ========== PAYMENTS (Razorpay) ==========
@api.get("/payments/razorpay/config")
async def razorpay_config():
    return {
        "enabled": razorpay_utils.is_configured(),
        "key_id": os.environ.get("RAZORPAY_KEY_ID", "") if razorpay_utils.is_configured() else None,
    }


@api.post("/payments/razorpay/create-order")
async def razorpay_create_order(order_id: str, user: dict = Depends(get_current_user)):
    if not razorpay_utils.is_configured():
        raise HTTPException(503, "Razorpay not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.")
    order = await db.orders.find_one({"id": order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(404, "Order not found")
    if order.get("payment_status") == "paid":
        raise HTTPException(400, "Already paid")
    try:
        rzp_order = razorpay_utils.create_order(
            float(order["total"]),
            receipt=order["id"][:40],
            notes={"order_id": order["id"], "user_id": user["id"]},
        )
    except Exception as e:
        raise HTTPException(500, f"Razorpay error: {e}")
    await db.payment_transactions.insert_one({
        "id": new_id(),
        "provider": "razorpay",
        "session_id": rzp_order["id"],
        "order_id": order["id"],
        "user_id": user["id"],
        "amount": float(order["total"]),
        "currency": "INR",
        "metadata": {"order_id": order["id"]},
        "payment_status": "initiated",
        "status": "created",
        "created_at": now_iso(),
    })
    return {
        "razorpay_order_id": rzp_order["id"],
        "amount": rzp_order["amount"],
        "currency": rzp_order["currency"],
        "key_id": os.environ["RAZORPAY_KEY_ID"],
    }


@api.post("/payments/razorpay/verify")
async def razorpay_verify(razorpay_order_id: str, razorpay_payment_id: str,
                          razorpay_signature: str, user: dict = Depends(get_current_user)):
    ok = razorpay_utils.verify_payment_signature(razorpay_order_id, razorpay_payment_id, razorpay_signature)
    if not ok:
        raise HTTPException(400, "Invalid signature")
    txn = await db.payment_transactions.find_one({"session_id": razorpay_order_id})
    if not txn:
        raise HTTPException(404, "Transaction not found")
    if txn.get("payment_status") != "paid":
        await db.payment_transactions.update_one(
            {"session_id": razorpay_order_id},
            {"$set": {"payment_status": "paid", "status": "completed",
                      "razorpay_payment_id": razorpay_payment_id, "updated_at": now_iso()}},
        )
        order = await db.orders.find_one({"id": txn["order_id"]})
        history = order.get("status_history", [])
        history.append({"status": "accepted", "at": now_iso()})
        await db.orders.update_one(
            {"id": txn["order_id"]},
            {"$set": {"payment_status": "paid", "status": "accepted", "status_history": history}},
        )
        order["status"] = "accepted"
        order["status_history"] = history
        await _notify_order_update(order, "accepted")
    return {"ok": True, "order_id": txn["order_id"]}


# ========== UPLOADS ==========
@api.post("/uploads")
async def upload_file(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    if file.content_type not in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
        raise HTTPException(400, "Only image uploads allowed (jpg/png/webp/gif)")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "File too large (max 5MB)")
    try:
        path, content_type = build_path(user["id"], file.filename or "upload.png")
        result = put_object(path, data, file.content_type or content_type)
    except Exception as e:
        raise HTTPException(500, f"Upload failed: {e}")
    doc = {
        "id": new_id(),
        "user_id": user["id"],
        "storage_path": result["path"],
        "original_filename": file.filename,
        "content_type": file.content_type,
        "size": result.get("size", len(data)),
        "is_deleted": False,
        "created_at": now_iso(),
    }
    await db.files.insert_one(doc)
    public_url = f"/api/files/{result['path']}"
    return {"id": doc["id"], "path": result["path"], "url": public_url}


@api.get("/files/{path:path}")
async def serve_file(path: str):
    record = await db.files.find_one({"storage_path": path, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(404, "File not found")
    try:
        data, content_type = get_object(path)
    except Exception:
        raise HTTPException(404, "File not in storage")
    return FastResponse(content=data, media_type=record.get("content_type", content_type),
                       headers={"Cache-Control": "public, max-age=86400"})


# ========== WEBSOCKETS ==========
@app.websocket("/api/ws/user/{user_id}")
async def ws_user(websocket: WebSocket, user_id: str, token: str | None = None):
    """Subscribe to user-scoped events. Token can be passed as ?token=... since browsers can't set headers on WS."""
    # Verify token
    if not token:
        await websocket.close(code=1008)
        return
    try:
        payload = decode_token(token)
        if payload.get("sub") != user_id:
            await websocket.close(code=1008)
            return
    except Exception:
        await websocket.close(code=1008)
        return
    await manager.connect_user(user_id, websocket)
    try:
        while True:
            # Keep connection open; ignore client messages
            await websocket.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(websocket)


@app.websocket("/api/ws/order/{order_id}")
async def ws_order(websocket: WebSocket, order_id: str):
    """Anonymous order-scoped subscription (assumes order_id is unguessable UUID)."""
    await manager.connect_order(order_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(websocket)


# ========== ROOT ==========
@api.get("/")
async def root():
    return {"app": "Zomato Clone API", "status": "ok"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origin_regex=".*",
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.restaurants.create_index("city")
    await db.restaurants.create_index("cuisines")
    await db.food_items.create_index("restaurant_id")
    await db.orders.create_index("user_id")
    await db.orders.create_index("restaurant_id")
    await db.carts.create_index("user_id", unique=True)
    await run_all_seeds(db)
    try:
        init_storage()
    except Exception as e:
        logger.warning(f"Storage init skipped: {e}")
    logger.info("Startup complete: indexes + seed data + storage")


@app.on_event("shutdown")
async def shutdown():
    client.close()
