# Zomato Clone — PRD

## Original Problem Statement
Build a complete production-ready Zomato Clone (food delivery platform) with premium Zomato-like UI, multi-role authentication (customer / restaurant owner / delivery agent / admin), restaurant management, ordering, payments, delivery tracking and admin panel.

## Tech Stack (adapted to platform)
- **Backend**: FastAPI + Python + MongoDB (Motor async)
- **Frontend**: React 19 + Tailwind + Shadcn UI + Recharts
- **Auth**: JWT (Bearer tokens, custom email/password, multi-role)
- **Payments**: Stripe Checkout (test mode via `emergentintegrations`)
- **Realtime**: Polling (every 5–6s for tracking & delivery dashboards)

## Personas
- **Customer**: browses, searches, adds to cart, places orders, tracks live, reviews.
- **Restaurant Owner**: manages restaurants, menu items, accepts/progresses orders.
- **Delivery Agent (Rider)**: picks up ready orders, marks delivered, sees earnings.
- **Admin**: stats dashboard, approves restaurants, bans users, monitors orders.

## What's Implemented (Iteration 1 — 2026-06-01)
### Backend (`/app/backend`)
- Auth: register, login, refresh, logout, /me — all 4 roles. Bearer token + httpOnly cookie. Admin and 3 demo users auto-seeded.
- Restaurants: list (with search/filter/sort), detail (+menu), CRUD for owners, approval flow.
- Food items: CRUD, search.
- Cart: per-user single-restaurant cart, add/update/clear.
- Addresses: CRUD with default flag.
- Wishlist: toggle add/remove.
- Coupons: list, apply (validates min_order, computes discount).
- Orders: create with totals, list, detail (RBAC-aware), status updates by owner/rider, assign rider.
- Reviews: post + auto-update restaurant rating.
- Admin: stats (counts, revenue, by-status), users list + ban, restaurant approval, orders feed.
- Delivery: available pickups, my-orders.
- Stripe: create checkout session, polling status endpoint, webhook handler, `payment_transactions` collection.
- Support bot: keyword-based reply.
- Seed data: 6 restaurants, 25+ menu items, 4 demo accounts, 3 coupons (WELCOME50, FLAT100, SUPERSAVE).

### Frontend (`/app/frontend/src`)
- **Pages**: Home (hero+collections+top rated+CTA), Restaurants (search/filter/sort), Restaurant Detail (menu by category, reviews, about), Cart, Checkout (address + payment + coupon), Payment Return (poll Stripe), Orders, OrderTracking (live timeline + review form), Profile, Wishlist, Login, Register, OwnerDashboard (orders/menu/restaurants tabs), DeliveryDashboard (available/mine), AdminDashboard (stats + charts + approvals + users + restaurants + orders), 404.
- **Components**: Header (with role-aware menu), Footer, RestaurantCard, FoodItemCard (with add/inc/dec), VegIndicator, ProtectedRoute, SupportChat floating widget.
- **Contexts**: Auth, Cart, Theme (light/dark toggle).
- **Design system**: Outfit + Manrope fonts, Zomato red `#E23744`, Swiss/utility archetype per design guidelines.

### Test Status
- **Backend**: 31/31 pytest tests pass (auth, restaurants, cart, orders, admin, payments, reviews, RBAC). Report: `/app/test_reports/iteration_1.json`.
- **Frontend**: visually verified, restaurants load, hero renders, no console errors.

## Demo Credentials (`/app/memory/test_credentials.md`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@zomatoclone.com | Admin@123 |
| Owner | owner@zomatoclone.com | Owner@123 |
| Rider | rider@zomatoclone.com | Rider@123 |
| Customer | user@zomatoclone.com | User@123 |

## Prioritized Backlog (Next Iterations)
### P0 (next sprint)
- Real-time updates via WebSocket (currently polling).
- Order status state-machine enforcement on backend.
- Restrict /api/delivery/available to status='ready' only.
- Review eligibility check (must have delivered order at that restaurant).

### P1
- Image uploads via object storage (currently URL-based).
- Email notifications (order confirmation, status updates) via Resend/SendGrid.
- Google OAuth alternative login.
- Razorpay payment gateway in addition to Stripe.
- Rate limiting / brute-force lockout on /api/auth/login.

### P2
- OTP-based phone verification.
- Forgot/reset password flow.
- Refund flow.
- Live map for delivery tracking.
- Promo banners + scheduled offers.
- Internationalization (i18n).
- Split server.py into routers per domain for maintainability.

## Code-Review Notes (from testing agent)
- N+1 query in /api/cart — batch food lookups.
- Status history overwrite bug in payment webhook (single-entry replace).
- JWT secret in plaintext .env — rotate before prod.
