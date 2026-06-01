"""Resend email notifications. Silent no-op when RESEND_API_KEY missing."""
import os
import asyncio
import logging

logger = logging.getLogger(__name__)

try:
    import resend  # type: ignore
except ImportError:
    resend = None


def _enabled() -> bool:
    return bool(os.environ.get("RESEND_API_KEY")) and resend is not None


async def send_email(to: str, subject: str, html: str) -> bool:
    if not _enabled():
        logger.info(f"[email skipped — RESEND_API_KEY missing] to={to} subject={subject}")
        return False
    resend.api_key = os.environ["RESEND_API_KEY"]
    sender = os.environ.get("SENDER_EMAIL", "onboarding@resend.dev")
    try:
        await asyncio.to_thread(resend.Emails.send, {
            "from": sender, "to": [to], "subject": subject, "html": html,
        })
        return True
    except Exception as e:
        logger.error(f"Email send failed: {e}")
        return False


def order_email_html(order: dict, headline: str, message: str) -> str:
    items_html = "".join([
        f'<tr><td style="padding:8px 0;color:#1c1c1c">{it["quantity"]} × {it["name"]}</td>'
        f'<td style="padding:8px 0;text-align:right;color:#1c1c1c">₹{int(it["price"] * it["quantity"])}</td></tr>'
        for it in order.get("items", [])
    ])
    return f"""
    <table style="font-family:Manrope,Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff">
      <tr><td style="background:#E23744;color:#fff;padding:24px;text-align:center">
        <h1 style="margin:0;font-size:24px">{headline}</h1>
      </td></tr>
      <tr><td style="padding:24px;color:#1c1c1c">
        <p style="margin:0 0 16px 0">{message}</p>
        <p style="margin:0 0 8px 0;color:#6B7280;font-size:12px;text-transform:uppercase;letter-spacing:0.1em">Order #{order["id"][:8]}</p>
        <table style="width:100%;border-collapse:collapse">{items_html}
          <tr><td colspan="2" style="border-top:1px dashed #E5E7EB;padding-top:12px"></td></tr>
          <tr><td style="padding:4px 0;color:#6B7280">Subtotal</td><td style="text-align:right">₹{int(order["subtotal"])}</td></tr>
          <tr><td style="padding:4px 0;color:#6B7280">Delivery</td><td style="text-align:right">₹{int(order["delivery_fee"])}</td></tr>
          <tr><td style="padding:4px 0;color:#6B7280">Taxes</td><td style="text-align:right">₹{int(order["taxes"])}</td></tr>
          <tr><td style="padding:8px 0;font-weight:bold;border-top:1px dashed #E5E7EB">Total</td><td style="text-align:right;font-weight:bold;border-top:1px dashed #E5E7EB">₹{int(order["total"])}</td></tr>
        </table>
      </td></tr>
      <tr><td style="background:#F8F8F8;padding:16px;text-align:center;color:#6B7280;font-size:12px">
        Zomato Clone — built for demo purposes.
      </td></tr>
    </table>
    """
