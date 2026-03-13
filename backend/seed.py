"""
Seed script - populates the database with initial data.
Run: python seed.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from app.db.session import SessionLocal, engine
from app.db import models
from app.core.security import hash_password
from app.services.ticket import generate_ticket_id
from datetime import datetime, timedelta
import random

models.Base.metadata.create_all(bind=engine)
db = SessionLocal()

def seed():
    print("🌱 Seeding database...")

    # ── Departments ────────────────────────────────────────────────────────────
    dept_data = [
        {"name": "Roads", "icon": "🛣️", "description": "Road maintenance and infrastructure"},
        {"name": "Electricity", "icon": "⚡", "description": "Power supply and street lighting"},
        {"name": "Water", "icon": "💧", "description": "Water supply and sewage"},
        {"name": "Sanitation", "icon": "🗑️", "description": "Garbage collection and cleanliness"},
        {"name": "Police", "icon": "🚔", "description": "Law enforcement and public safety"},
        {"name": "Health", "icon": "🏥", "description": "Public health services"},
        {"name": "Education", "icon": "🎓", "description": "Schools and educational institutions"},
        {"name": "Other", "icon": "📋", "description": "Miscellaneous civic issues"},
    ]
    depts = {}
    for d in dept_data:
        existing = db.query(models.Department).filter(models.Department.name == d["name"]).first()
        if not existing:
            dept = models.Department(**d)
            db.add(dept)
            db.flush()
            depts[d["name"]] = dept
        else:
            depts[d["name"]] = existing
    db.commit()
    print(f"  ✓ {len(dept_data)} departments seeded")

    # ── Users ──────────────────────────────────────────────────────────────────
    users_data = [
        {"name": "Admin Sharma", "email": "admin@civicconnect.gov.in", "role": "admin", "phone": "9000000001"},
        {"name": "Arjun Mehta", "email": "citizen@civicconnect.gov.in", "role": "citizen", "phone": "9000000002"},
        {"name": "Priya Nair", "email": "citizen2@civicconnect.gov.in", "role": "citizen", "phone": "9000000003"},
        {"name": "Rajan Kumar", "email": "officer.roads@civicconnect.gov.in", "role": "officer", "phone": "9000000004"},
        {"name": "Priya Sharma", "email": "officer.elec@civicconnect.gov.in", "role": "officer", "phone": "9000000005"},
        {"name": "Mohan Das", "email": "officer.san@civicconnect.gov.in", "role": "officer", "phone": "9000000006"},
        {"name": "Inspector Nair", "email": "officer.police@civicconnect.gov.in", "role": "officer", "phone": "9000000007"},
        {"name": "Kavitha R", "email": "officer.water@civicconnect.gov.in", "role": "officer", "phone": "9000000008"},
    ]
    users = {}
    for u in users_data:
        existing = db.query(models.User).filter(models.User.email == u["email"]).first()
        if not existing:
            user = models.User(
                name=u["name"], email=u["email"],
                phone=u["phone"], role=u["role"],
                password_hash=hash_password("password123"),
            )
            db.add(user)
            db.flush()
            users[u["email"]] = user
        else:
            users[u["email"]] = existing
    db.commit()
    print(f"  ✓ {len(users_data)} users seeded")

    # ── Officers ───────────────────────────────────────────────────────────────
    officers_data = [
        {"email": "officer.roads@civicconnect.gov.in", "dept": "Roads", "badge": "BLR-ROD-042", "designation": "Junior Engineer"},
        {"email": "officer.elec@civicconnect.gov.in", "dept": "Electricity", "badge": "BLR-ELE-019", "designation": "Field Supervisor"},
        {"email": "officer.san@civicconnect.gov.in", "dept": "Sanitation", "badge": "BLR-SAN-007", "designation": "Ward Officer"},
        {"email": "officer.police@civicconnect.gov.in", "dept": "Police", "badge": "BLR-POL-115", "designation": "Sub Inspector"},
        {"email": "officer.water@civicconnect.gov.in", "dept": "Water", "badge": "BLR-WAT-033", "designation": "Engineer"},
    ]
    for o in officers_data:
        user = users.get(o["email"])
        dept = depts.get(o["dept"])
        if user and dept:
            existing = db.query(models.Officer).filter(models.Officer.user_id == user.id).first()
            if not existing:
                officer = models.Officer(
                    user_id=user.id, department_id=dept.id,
                    badge_number=o["badge"], designation=o["designation"],
                )
                db.add(officer)
    db.commit()
    print(f"  ✓ {len(officers_data)} officers seeded")

    # ── Sample Complaints ──────────────────────────────────────────────────────
    citizen = users.get("citizen@civicconnect.gov.in")
    complaints_data = [
        {"title": "Large pothole on MG Road near bus stop", "dept": "Roads", "priority": "high", "status": "in_progress",
         "desc": "Dangerous pothole causing accidents near central bus stop. Multiple two-wheelers affected.",
         "address": "MG Road, Bangalore", "lat": 12.9716, "lon": 77.5946},
        {"title": "Street light non-functional for 2 weeks", "dept": "Electricity", "priority": "medium", "status": "verified",
         "desc": "Street light at junction of 5th Cross and 12th Main non-functional, creating safety hazards.",
         "address": "Indiranagar, Bangalore", "lat": 12.9784, "lon": 77.6408},
        {"title": "Sewage overflow on residential street", "dept": "Water", "priority": "critical", "status": "submitted",
         "desc": "Raw sewage overflowing onto the road creating health hazards for residents.",
         "address": "JP Nagar, Bangalore", "lat": 12.9081, "lon": 77.5847},
        {"title": "Garbage not collected for 5 days", "dept": "Sanitation", "priority": "high", "status": "resolved",
         "desc": "Municipal garbage truck has not visited our area. Waste piling up attracting stray animals.",
         "address": "Whitefield, Bangalore", "lat": 12.9698, "lon": 77.7499},
        {"title": "Illegal parking blocking fire hydrant", "dept": "Police", "priority": "medium", "status": "closed",
         "desc": "Vehicles regularly parked blocking fire hydrants on Brigade Road.",
         "address": "Brigade Road, Bangalore", "lat": 12.9719, "lon": 77.6069},
        {"title": "Broken footpath tiles causing injuries", "dept": "Roads", "priority": "medium", "status": "in_progress",
         "desc": "Broken footpath tiles near the school have caused injuries to children and elderly pedestrians.",
         "address": "Koramangala, Bangalore", "lat": 12.9352, "lon": 77.6245},
    ]

    status_dates = {
        "submitted": 0, "verified": 1, "in_progress": 3, "resolved": 7, "closed": 10
    }

    for i, cd in enumerate(complaints_data):
        existing = db.query(models.Complaint).filter(models.Complaint.title == cd["title"]).first()
        if existing:
            continue
        dept = depts.get(cd["dept"])
        created = datetime.utcnow() - timedelta(days=10 - i)
        complaint = models.Complaint(
            ticket_id=generate_ticket_id(cd["dept"]),
            user_id=citizen.id if citizen else 2,
            department_id=dept.id if dept else None,
            title=cd["title"],
            description=cd["desc"],
            department=cd["dept"],
            priority=cd["priority"],
            status=cd["status"],
            address=cd["address"],
            latitude=cd["lat"],
            longitude=cd["lon"],
            upvotes=random.randint(5, 90),
            image_urls=[],
            created_at=created,
        )
        if cd["status"] == "resolved":
            complaint.resolved_at = created + timedelta(days=5)
        db.add(complaint)
        db.flush()

        # Add updates based on status
        status_flow = ["submitted", "verified", "in_progress", "resolved", "closed"]
        target_idx = status_flow.index(cd["status"])
        for j in range(target_idx + 1):
            s = status_flow[j]
            comments = {
                "submitted": "Complaint received and logged successfully.",
                "verified": "Field verification completed. Issue confirmed.",
                "in_progress": "Repair crew dispatched. Work to begin soon.",
                "resolved": "Issue has been resolved. Area restored.",
                "closed": "Complaint closed after verification.",
            }
            update = models.ComplaintUpdate(
                complaint_id=complaint.id,
                status=s,
                comment=comments[s],
                created_at=created + timedelta(days=status_dates.get(s, 0)),
            )
            db.add(update)

    db.commit()
    print(f"  ✓ {len(complaints_data)} sample complaints seeded")
    print("\n✅ Database seeded successfully!")
    print("\n📋 Demo Credentials:")
    print("  Admin:   admin@civicconnect.gov.in / password123")
    print("  Citizen: citizen@civicconnect.gov.in / password123")
    print("  Officer: officer.roads@civicconnect.gov.in / password123")

if __name__ == "__main__":
    try:
        seed()
    finally:
        db.close()
