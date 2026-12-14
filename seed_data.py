import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'loopcycle.settings')
django.setup()

from users.models import User
from listings.models import Listing, DisposalCenter

# 1. Create demo users
users_data = [
    {"email": "rohan.eng@college.edu", "name": "Rohan Sharma", "uid": "demo_rohan", "trust": 15},
    {"email": "ananya.tech@college.edu", "name": "Ananya Sen", "uid": "demo_ananya", "trust": 30},
    {"email": "vikram.design@college.edu", "name": "Vikram Rao", "uid": "demo_vikram", "trust": 50},
    {"email": "priya.patel@college.edu", "name": "Priya Patel", "uid": "demo_priya", "trust": 25},
]

created_users = {}
for u in users_data:
    user, _ = User.objects.get_or_create(
        email=u["email"],
        defaults={"name": u["name"], "firebase_uid": u["uid"], "trust_score": u["trust"], "is_verified": True}
    )
    created_users[u["name"]] = user

# 2. Create zero-money Circular Exchange barter listings
demo_listings = [
    {
        "seller": created_users["Rohan Sharma"],
        "title": "Engineering Mathematics (Vol 1 & 2)",
        "description": "Semester 1 textbooks in great condition with neat margin notes.",
        "category": "books",
        "condition": "good",
        "looking_for": "Data Structures & Algorithms textbook or scientific calculator",
    },
    {
        "seller": created_users["Ananya Sen"],
        "title": "USB-C Multiport Hub & Braided Cable",
        "description": "4-in-1 USB-C hub (HDMI + 3x USB-A) and 1.5m braided charging cable.",
        "category": "electronics_accessories",
        "condition": "like_new",
        "looking_for": "Wired earphones or laptop stand",
    },
    {
        "seller": created_users["Vikram Rao"],
        "title": "Desk Organizer & Drawing Set",
        "description": "Bamboo desk organizer with unused fineliner pens and geometry kit.",
        "category": "stationery",
        "condition": "like_new",
        "looking_for": "Sketchbooks or acrylic paint set",
    },
    {
        "seller": created_users["Priya Patel"],
        "title": "Stainless Steel Electric Kettle (1.2L)",
        "description": "Works well, minor lid hinge looseness. Great for hostel tea/coffee.",
        "category": "household",
        "condition": "needs_minor_repair",
        "looking_for": "Study lamp or indoor plant pots",
    },
]

for item in demo_listings:
    Listing.objects.get_or_create(
        title=item["title"],
        seller=item["seller"],
        defaults=item
    )

# 3. Create authorized Disposal & E-Waste Collection Centers
disposal_centers = [
    {
        "name": "Karo Sambhav E-Waste Collection Hub",
        "city": "Bengaluru",
        "address": "Indiranagar 100ft Road, Bengaluru, Karnataka",
        "contact": "+91-80-45678901",
        "accepted_items": ["Laptops", "Mobiles", "Cables", "Appliances"],
        "center_type": "Authorized E-Waste Recycler (CPCB Registered)",
    },
    {
        "name": "Saahas Zero Waste Center",
        "city": "Bengaluru",
        "address": "Electronic City Phase 1, Bengaluru, Karnataka",
        "contact": "+91-80-23456789",
        "accepted_items": ["Electronics", "Batteries", "Plastic casing"],
        "center_type": "Community E-Waste Drop Point",
    },
    {
        "name": "Eco-Birdd Recycling Facility",
        "city": "Delhi NCR",
        "address": "Okhla Industrial Area Phase II, New Delhi",
        "contact": "+91-11-26987123",
        "accepted_items": ["Computers", "Printers", "Monitors", "Circuit Boards"],
        "center_type": "CPCB Authorized Dismantler",
    },
    {
        "name": "Green Gene Enviro Protection",
        "city": "Mumbai",
        "address": "MIDC Andheri East, Mumbai, Maharashtra",
        "contact": "+91-22-28345670",
        "accepted_items": ["All Electronics", "Home Appliances"],
        "center_type": "Authorized E-Waste Collection Facility",
    },
    {
        "name": "Mahindra MSTC Recycling (RVSF)",
        "city": "Pune",
        "address": "Chakan MIDC Industrial Area, Pune, Maharashtra",
        "contact": "+91-20-66778899",
        "accepted_items": ["Two-wheelers", "Vehicles", "Metal Parts"],
        "center_type": "Registered Vehicle Scrapping Facility (RVSF)",
    },
]

for center in disposal_centers:
    DisposalCenter.objects.get_or_create(
        name=center["name"],
        city=center["city"],
        defaults=center
    )

print("SUCCESS: 4 Demo Users, 4 Zero-Money Barter Listings, and 5 Disposal Centers seeded!")
