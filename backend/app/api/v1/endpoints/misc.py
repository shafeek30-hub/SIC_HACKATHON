from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, desc
from typing import List
from datetime import datetime, timedelta

from app.db.session import get_db
from app.db.models import Department, Officer, User, Complaint, Notification
from app.schemas.schemas import (
    DepartmentCreate, DepartmentOut,
    OfficerCreate, OfficerOut,
    NotificationOut, AnalyticsResponse, ChatMessage, ChatResponse,
    UserOut
)
from app.core.security import get_current_user, get_current_admin, hash_password
from app.services.ai_classifier import classify_complaint, chat_with_ai

dept_router = APIRouter()
officer_router = APIRouter()
analytics_router = APIRouter()
notif_router = APIRouter()
ai_router = APIRouter()
users_router = APIRouter()


# ── Departments ────────────────────────────────────────────────────────────────
@dept_router.get("/", response_model=List[DepartmentOut])
def list_departments(db: Session = Depends(get_db)):
    return db.query(Department).filter(Department.is_active == True).all()


@dept_router.post("/", response_model=DepartmentOut, status_code=201)
def create_department(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    existing = db.query(Department).filter(Department.name == payload.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Department already exists")
    dept = Department(**payload.dict())
    db.add(dept)
    db.commit()
    db.refresh(dept)
    return dept


@dept_router.delete("/{dept_id}")
def delete_department(
    dept_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    dept.is_active = False
    db.commit()
    return {"message": "Department deactivated"}


# ── Officers ───────────────────────────────────────────────────────────────────
@officer_router.get("/", response_model=List[OfficerOut])
def list_officers(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    return (
        db.query(Officer)
        .options(joinedload(Officer.user), joinedload(Officer.department))
        .all()
    )


@officer_router.post("/", response_model=OfficerOut, status_code=201)
def create_officer(
    payload: OfficerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    dept = db.query(Department).filter(Department.id == payload.department_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    existing = db.query(Officer).filter(Officer.user_id == payload.user_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="User is already an officer")

    user.role = "officer"
    officer = Officer(**payload.dict())
    db.add(officer)
    db.commit()
    db.refresh(officer)
    return (
        db.query(Officer)
        .options(joinedload(Officer.user), joinedload(Officer.department))
        .filter(Officer.id == officer.id)
        .first()
    )


@officer_router.get("/{officer_id}", response_model=OfficerOut)
def get_officer(
    officer_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    officer = (
        db.query(Officer)
        .options(joinedload(Officer.user), joinedload(Officer.department))
        .filter(Officer.id == officer_id)
        .first()
    )
    if not officer:
        raise HTTPException(status_code=404, detail="Officer not found")
    return officer


# ── Analytics ──────────────────────────────────────────────────────────────────
@analytics_router.get("/", response_model=AnalyticsResponse)
def get_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    total = db.query(func.count(Complaint.id)).scalar()

    def count_status(s):
        return db.query(func.count(Complaint.id)).filter(Complaint.status == s).scalar()

    def count_priority(p):
        return db.query(func.count(Complaint.id)).filter(Complaint.priority == p).scalar()

    resolved = count_status("resolved") + count_status("closed")
    resolution_rate = round((resolved / total * 100) if total > 0 else 0, 1)

    # Avg resolution days
    resolved_complaints = (
        db.query(Complaint)
        .filter(Complaint.resolved_at != None)
        .all()
    )
    avg_days = None
    if resolved_complaints:
        days_list = [
            (c.resolved_at - c.created_at).total_seconds() / 86400
            for c in resolved_complaints
        ]
        avg_days = round(sum(days_list) / len(days_list), 1)

    # By department
    dept_stats = (
        db.query(Complaint.department, func.count(Complaint.id))
        .group_by(Complaint.department)
        .all()
    )
    by_dept = [{"department": d or "Other", "count": c} for d, c in dept_stats]

    # Recent trend (last 7 days)
    trend = []
    for i in range(6, -1, -1):
        day = datetime.utcnow().date() - timedelta(days=i)
        cnt = (
            db.query(func.count(Complaint.id))
            .filter(func.date(Complaint.created_at) == day)
            .scalar()
        )
        trend.append({"date": str(day), "count": cnt})

    return AnalyticsResponse(
        total_complaints=total,
        submitted=count_status("submitted"),
        verified=count_status("verified"),
        in_progress=count_status("in_progress"),
        resolved=count_status("resolved"),
        closed=count_status("closed"),
        critical=count_priority("critical"),
        high=count_priority("high"),
        medium=count_priority("medium"),
        low=count_priority("low"),
        resolution_rate=resolution_rate,
        avg_resolution_days=avg_days,
        by_department=by_dept,
        recent_trend=trend,
    )


# ── Notifications ──────────────────────────────────────────────────────────────
@notif_router.get("/", response_model=List[NotificationOut])
def list_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(desc(Notification.created_at))
        .limit(50)
        .all()
    )


@notif_router.patch("/{notif_id}/read")
def mark_read(
    notif_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notif = db.query(Notification).filter(
        Notification.id == notif_id,
        Notification.user_id == current_user.id
    ).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = True
    db.commit()
    return {"message": "Marked as read"}


@notif_router.patch("/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read"}


# ── AI Chat ────────────────────────────────────────────────────────────────────
@ai_router.post("/chat", response_model=ChatResponse)
def ai_chat(
    payload: ChatMessage,
    current_user: User = Depends(get_current_user),
):
    result = chat_with_ai(payload.message, payload.context or {})
    return ChatResponse(reply=result["reply"], autofill=result.get("autofill"))


@ai_router.post("/classify")
def ai_classify(
    payload: ChatMessage,
    _: User = Depends(get_current_user),
):
    result = classify_complaint("", payload.message)
    return result


# ── Users (admin) ──────────────────────────────────────────────────────────────
@users_router.get("/", response_model=List[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    return db.query(User).all()


@users_router.patch("/{user_id}/toggle")
def toggle_user(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = not user.is_active
    db.commit()
    return {"is_active": user.is_active}
