"""Razorpay payment helpers. Silent no-op when keys missing."""
import os
import hmac
import hashlib
import logging

logger = logging.getLogger(__name__)

try:
    import razorpay  # type: ignore
except ImportError:
    razorpay = None


def is_configured() -> bool:
    return bool(os.environ.get("RAZORPAY_KEY_ID")) and bool(os.environ.get("RAZORPAY_KEY_SECRET")) and razorpay is not None


def get_client():
    if not is_configured():
        return None
    return razorpay.Client(auth=(
        os.environ["RAZORPAY_KEY_ID"],
        os.environ["RAZORPAY_KEY_SECRET"],
    ))


def create_order(amount_inr: float, receipt: str, notes: dict | None = None) -> dict:
    client = get_client()
    if not client:
        raise RuntimeError("Razorpay not configured")
    return client.order.create({
        "amount": int(round(amount_inr * 100)),  # paise
        "currency": "INR",
        "receipt": receipt[:40],
        "payment_capture": 1,
        "notes": notes or {},
    })


def verify_payment_signature(razorpay_order_id: str, razorpay_payment_id: str, razorpay_signature: str) -> bool:
    secret = os.environ.get("RAZORPAY_KEY_SECRET")
    if not secret:
        return False
    body = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, razorpay_signature)
