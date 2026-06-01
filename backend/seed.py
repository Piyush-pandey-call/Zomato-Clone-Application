"""Seed demo data: restaurants, food items, coupons, demo users."""
import os
from datetime import datetime, timezone
from auth_utils import hash_password
from models import new_id, now_iso


SAMPLE_RESTAURANTS = [
    {
        "name": "Spice Symphony",
        "description": "Authentic North Indian cuisine with a modern twist",
        "cuisines": ["North Indian", "Mughlai", "Biryani"],
        "address": "MG Road, Bangalore", "city": "Bangalore",
        "cost_for_two": 800, "veg_only": False, "delivery_time_min": 35,
        "rating": 4.4, "rating_count": 1280,
        "logo": "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400",
        "banner": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200",
        "images": [
            "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800",
            "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800",
        ],
        "items": [
            {"name": "Butter Chicken", "price": 380, "is_veg": False, "category": "Main Course",
             "description": "Creamy tomato gravy with tender chicken",
             "image": "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600"},
            {"name": "Paneer Tikka Masala", "price": 320, "is_veg": True, "category": "Main Course",
             "description": "Char-grilled paneer in spiced tomato gravy",
             "image": "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=600"},
            {"name": "Hyderabadi Biryani", "price": 420, "is_veg": False, "category": "Biryani",
             "description": "Fragrant basmati layered with marinated chicken",
             "image": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600"},
            {"name": "Garlic Naan", "price": 80, "is_veg": True, "category": "Breads",
             "description": "Soft naan brushed with garlic butter",
             "image": "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600"},
        ],
    },
    {
        "name": "Pasta Republic",
        "description": "Hand-crafted Italian pasta and wood-fired pizzas",
        "cuisines": ["Italian", "Pizza", "Pasta"],
        "address": "Indiranagar, Bangalore", "city": "Bangalore",
        "cost_for_two": 1200, "veg_only": False, "delivery_time_min": 40,
        "rating": 4.6, "rating_count": 980,
        "logo": "https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=400",
        "banner": "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200",
        "images": [
            "https://images.unsplash.com/photo-1528137871618-79d2761e3fd5?w=800",
            "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800",
        ],
        "items": [
            {"name": "Margherita Pizza", "price": 380, "is_veg": True, "category": "Pizza",
             "description": "Classic mozzarella, basil, and San Marzano tomatoes",
             "image": "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600"},
            {"name": "Spaghetti Carbonara", "price": 420, "is_veg": False, "category": "Pasta",
             "description": "Egg, guanciale, pecorino, black pepper",
             "image": "https://images.unsplash.com/photo-1612874742237-6526221588e3?w=600"},
            {"name": "Pesto Penne", "price": 380, "is_veg": True, "category": "Pasta",
             "description": "Basil pesto with pine nuts and parmesan",
             "image": "https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=600"},
            {"name": "Tiramisu", "price": 220, "is_veg": True, "category": "Desserts",
             "description": "Mascarpone, espresso, cocoa",
             "image": "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=600"},
        ],
    },
    {
        "name": "Sushi Sora",
        "description": "Premium Japanese sushi and ramen",
        "cuisines": ["Japanese", "Sushi", "Asian"],
        "address": "Koramangala, Bangalore", "city": "Bangalore",
        "cost_for_two": 1500, "veg_only": False, "delivery_time_min": 45,
        "rating": 4.7, "rating_count": 640,
        "logo": "https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=400",
        "banner": "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=1200",
        "images": [
            "https://images.unsplash.com/photo-1611143669185-af224c5e3252?w=800",
        ],
        "items": [
            {"name": "Salmon Nigiri (6 pcs)", "price": 580, "is_veg": False, "category": "Sushi",
             "description": "Fresh Atlantic salmon over seasoned rice",
             "image": "https://images.unsplash.com/photo-1583623025817-d180a2221d0a?w=600"},
            {"name": "Veg Tempura Roll", "price": 420, "is_veg": True, "category": "Rolls",
             "description": "Tempura veggies, avocado, cucumber",
             "image": "https://images.unsplash.com/photo-1617196034796-73dfa7b1fd56?w=600"},
            {"name": "Tonkotsu Ramen", "price": 520, "is_veg": False, "category": "Ramen",
             "description": "Rich pork broth, chashu, soft egg, scallions",
             "image": "https://images.unsplash.com/photo-1591814468924-caf88d1232e1?w=600"},
        ],
    },
    {
        "name": "Burger Bazaar",
        "description": "Smash burgers, loaded fries and shakes",
        "cuisines": ["American", "Burgers", "Fast Food"],
        "address": "HSR Layout, Bangalore", "city": "Bangalore",
        "cost_for_two": 600, "veg_only": False, "delivery_time_min": 25,
        "rating": 4.3, "rating_count": 2100,
        "logo": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400",
        "banner": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1200",
        "images": [
            "https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=800",
        ],
        "items": [
            {"name": "Classic Cheeseburger", "price": 280, "is_veg": False, "category": "Burgers",
             "description": "Beef patty, cheddar, lettuce, tomato",
             "image": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600"},
            {"name": "Crispy Paneer Burger", "price": 240, "is_veg": True, "category": "Burgers",
             "description": "Crispy paneer, slaw, sriracha mayo",
             "image": "https://images.unsplash.com/photo-1550317138-10000687a72b?w=600"},
            {"name": "Loaded Fries", "price": 220, "is_veg": True, "category": "Sides",
             "description": "Cheese, jalapeños, scallions",
             "image": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600"},
            {"name": "Oreo Shake", "price": 180, "is_veg": True, "category": "Beverages",
             "description": "Thick milkshake with crushed Oreos",
             "image": "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=600"},
        ],
    },
    {
        "name": "Green Bowl",
        "description": "Healthy bowls, salads and cold-pressed juices",
        "cuisines": ["Healthy", "Salads", "Continental"],
        "address": "Whitefield, Bangalore", "city": "Bangalore",
        "cost_for_two": 700, "veg_only": True, "delivery_time_min": 30,
        "rating": 4.5, "rating_count": 540,
        "logo": "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=400",
        "banner": "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1200",
        "images": [
            "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800",
        ],
        "items": [
            {"name": "Buddha Bowl", "price": 380, "is_veg": True, "category": "Bowls",
             "description": "Quinoa, chickpeas, avocado, hummus",
             "image": "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600"},
            {"name": "Caesar Salad", "price": 320, "is_veg": True, "category": "Salads",
             "description": "Romaine, parmesan, croutons, caesar dressing",
             "image": "https://images.unsplash.com/photo-1546793665-c74683f339c1?w=600"},
            {"name": "Cold Pressed Green Juice", "price": 180, "is_veg": True, "category": "Beverages",
             "description": "Spinach, apple, cucumber, ginger",
             "image": "https://images.unsplash.com/photo-1622597467836-f3285f2131b8?w=600"},
        ],
    },
    {
        "name": "Taco Fiesta",
        "description": "Authentic Mexican street food",
        "cuisines": ["Mexican", "Tacos"],
        "address": "Brigade Road, Bangalore", "city": "Bangalore",
        "cost_for_two": 800, "veg_only": False, "delivery_time_min": 35,
        "rating": 4.2, "rating_count": 720,
        "logo": "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=400",
        "banner": "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?w=1200",
        "images": [],
        "items": [
            {"name": "Chicken Tacos (3 pcs)", "price": 320, "is_veg": False, "category": "Tacos",
             "description": "Grilled chicken, salsa verde, cilantro",
             "image": "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=600"},
            {"name": "Veg Quesadilla", "price": 280, "is_veg": True, "category": "Mains",
             "description": "Bell peppers, beans, melted cheese",
             "image": "https://images.unsplash.com/photo-1618040996337-11ff5b8b2c40?w=600"},
            {"name": "Nachos Supreme", "price": 260, "is_veg": True, "category": "Sides",
             "description": "Nachos, cheese sauce, jalapeños, salsa",
             "image": "https://images.unsplash.com/photo-1582169296194-e4d644c48063?w=600"},
        ],
    },
]


async def seed_admin(db):
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@zomatoclone.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "id": new_id(),
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Platform Admin",
            "phone": None,
            "role": "admin",
            "avatar": None,
            "created_at": now_iso(),
        })


async def seed_demo_users(db):
    """Seed test accounts for each role."""
    demos = [
        ("owner@zomatoclone.com", "Owner@123", "Restaurant Owner", "restaurant_owner"),
        ("rider@zomatoclone.com", "Rider@123", "Delivery Rider", "delivery_agent"),
        ("user@zomatoclone.com", "User@123", "Demo Customer", "customer"),
    ]
    for email, pwd, name, role in demos:
        if not await db.users.find_one({"email": email}):
            await db.users.insert_one({
                "id": new_id(),
                "email": email,
                "password_hash": hash_password(pwd),
                "name": name,
                "phone": None,
                "role": role,
                "avatar": None,
                "created_at": now_iso(),
            })


async def seed_restaurants(db):
    count = await db.restaurants.count_documents({})
    if count > 0:
        return
    owner = await db.users.find_one({"email": "owner@zomatoclone.com"})
    owner_id = owner["id"] if owner else None
    for r in SAMPLE_RESTAURANTS:
        rid = new_id()
        doc = {
            "id": rid,
            "owner_id": owner_id,
            "name": r["name"],
            "description": r["description"],
            "cuisines": r["cuisines"],
            "address": r["address"],
            "city": r["city"],
            "cost_for_two": r["cost_for_two"],
            "logo": r.get("logo"),
            "banner": r.get("banner"),
            "images": r.get("images", []),
            "veg_only": r["veg_only"],
            "delivery_time_min": r["delivery_time_min"],
            "rating": r.get("rating", 4.0),
            "rating_count": r.get("rating_count", 0),
            "is_open": True,
            "is_approved": True,
            "created_at": now_iso(),
        }
        await db.restaurants.insert_one(doc)
        for it in r["items"]:
            await db.food_items.insert_one({
                "id": new_id(),
                "restaurant_id": rid,
                "name": it["name"],
                "description": it.get("description", ""),
                "price": float(it["price"]),
                "category": it.get("category", "Main Course"),
                "image": it.get("image"),
                "is_veg": it["is_veg"],
                "available": True,
                "spicy_level": 0,
                "created_at": now_iso(),
            })


async def seed_coupons(db):
    if await db.coupons.count_documents({}) > 0:
        return
    coupons = [
        {"code": "WELCOME50", "description": "50% off up to ₹150 on first order",
         "discount_type": "percent", "discount_value": 50, "min_order": 199, "max_discount": 150},
        {"code": "FLAT100", "description": "Flat ₹100 off on orders above ₹499",
         "discount_type": "flat", "discount_value": 100, "min_order": 499, "max_discount": 100},
        {"code": "SUPERSAVE", "description": "20% off on orders above ₹299",
         "discount_type": "percent", "discount_value": 20, "min_order": 299, "max_discount": 200},
    ]
    for c in coupons:
        await db.coupons.insert_one({
            "id": new_id(),
            "code": c["code"],
            "description": c["description"],
            "discount_type": c["discount_type"],
            "discount_value": c["discount_value"],
            "min_order": c["min_order"],
            "max_discount": c["max_discount"],
            "expires_at": None,
            "active": True,
            "created_at": now_iso(),
        })


async def run_all_seeds(db):
    await seed_admin(db)
    await seed_demo_users(db)
    await seed_restaurants(db)
    await seed_coupons(db)
