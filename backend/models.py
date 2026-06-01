"""Pydantic models for Zomato clone."""
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
import uuid


def new_id() -> str:
    return str(uuid.uuid4())


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------- Auth ----------
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str
    phone: Optional[str] = None
    role: str = "customer"  # customer | restaurant_owner | delivery_agent


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    id: str
    email: str
    name: str
    phone: Optional[str] = None
    role: str
    avatar: Optional[str] = None
    created_at: str


# ---------- Restaurant ----------
class RestaurantCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    cuisines: List[str] = []
    address: str
    city: str
    cost_for_two: int = 500
    logo: Optional[str] = None
    banner: Optional[str] = None
    images: List[str] = []
    veg_only: bool = False
    delivery_time_min: int = 30


class RestaurantUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    cuisines: Optional[List[str]] = None
    address: Optional[str] = None
    city: Optional[str] = None
    cost_for_two: Optional[int] = None
    logo: Optional[str] = None
    banner: Optional[str] = None
    images: Optional[List[str]] = None
    veg_only: Optional[bool] = None
    delivery_time_min: Optional[int] = None
    is_open: Optional[bool] = None


# ---------- Food Item ----------
class FoodItemCreate(BaseModel):
    restaurant_id: str
    name: str
    description: Optional[str] = ""
    price: float
    category: str = "Main Course"
    image: Optional[str] = None
    is_veg: bool = True
    available: bool = True
    spicy_level: int = 0


class FoodItemUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    category: Optional[str] = None
    image: Optional[str] = None
    is_veg: Optional[bool] = None
    available: Optional[bool] = None
    spicy_level: Optional[int] = None


# ---------- Cart ----------
class CartItemReq(BaseModel):
    food_item_id: str
    quantity: int = 1


# ---------- Address ----------
class AddressCreate(BaseModel):
    label: str = "Home"  # Home | Work | Other
    line1: str
    line2: Optional[str] = ""
    city: str
    pincode: str
    phone: str
    is_default: bool = False


# ---------- Order ----------
class OrderCreate(BaseModel):
    address_id: str
    payment_method: str = "cod"  # cod | stripe
    coupon_code: Optional[str] = None
    notes: Optional[str] = ""


class OrderStatusUpdate(BaseModel):
    status: str  # pending|accepted|preparing|ready|out_for_delivery|delivered|cancelled


# ---------- Review ----------
class ReviewCreate(BaseModel):
    restaurant_id: str
    order_id: Optional[str] = None
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = ""


# ---------- Coupon ----------
class CouponCreate(BaseModel):
    code: str
    description: str = ""
    discount_type: str = "percent"  # percent | flat
    discount_value: float
    min_order: float = 0
    max_discount: float = 1000
    expires_at: Optional[str] = None
    active: bool = True


# ---------- Payment ----------
class CheckoutSessionReq(BaseModel):
    order_id: str
    origin_url: str


# ---------- Delivery ----------
class DeliveryLocationUpdate(BaseModel):
    order_id: str
    lat: float
    lng: float


# ---------- Support ----------
class SupportMessage(BaseModel):
    message: str


ORDER_STATUSES = [
    "pending", "accepted", "preparing", "ready",
    "out_for_delivery", "delivered", "cancelled"
]
