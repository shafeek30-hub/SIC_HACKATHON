from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc, or_
from typing import List, Optional
import os, uuid, shutil
from datetime import datetime

from app.db.session import get_db
from app.db.models import Complaint, ComplaintUpdate, User, Officer, Notification
from app.schemas.schemas import (
    ComplaintCreate, ComplaintOut, ComplaintListItem,
    StatusUpdateRequest, AssignOfficerRequest
)
from app.core.security import get_current_user, get_current_officer, get_current_admin
from app.core.config import settings
from app.services.ticket import generate_ticket_id
from app.services.ai_classifier import classify_complaint
from app.services.notifications import create_notification

router = APIRouter()

ALLOWED_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


def _load_complaint(db: Session, complaint_id: int) -> Complaint:
    c = (
        db.query(Complaint)
        .options(
            joinedload(Complaint.user),
            joinedload(Complaint.assigned_officer).joinedload(Officer.user),
            joinedload(Complaint.assigned_officer).joinedload(Officer.department),
            joinedload(Complaint.updates).joinedload(ComplaintUpdate.updated_by),
        )
        .filter(Complaint.id == complaint_id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return c


# ── List complaints ────────────────────────────────────────────────────────────
@router.get("/", response_model=List[ComplaintListItem])
def list_complaints(
    status: Optional[str] = None,
    department: Optional[str] = None,
    priority: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Complaint).options(joinedload(Complaint.user))

    # Citizens see only their own complaints
    if current_user.role == "citizen":
        q = q.filter(Complaint.user_id == current_user.id)
    elif current_user.role == "officer":
        if hasattr(current_user, "officer_profile") and current_user.officer_profile:
            q = q.filter(Complaint.assigned_officer_id == current_user.officer_profile.id)

    if status:
        q = q.filter(Complaint.status == status)
    if department:
        q = q.filter(Complaint.department == department)
    if priority:
        q = q.filter(Complaint.priority == priority)
    if search:
        q = q.filter(
            or_(
                Complaint.title.ilike(f"%{search}%"),
                Complaint.description.ilike(f"%{search}%"),
                Complaint.ticket_id.ilike(f"%{search}%"),
            )
        )

    complaints = q.order_by(desc(Complaint.created_at)).offset(skip).limit(limit).all()
    return complaints


# ── Create complaint ───────────────────────────────────────────────────────────
@router.post("/", response_model=ComplaintOut, status_code=201)
def create_complaint(
    payload: ComplaintCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "citizen" and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only citizens can file complaints")

    # AI classification
    ai_result = classify_complaint(payload.title, payload.description)
    department = payload.department or ai_result.get("category", "Other")
    priority = payload.priority or ai_result.get("priority", "medium")

    ticket_id = generate_ticket_id(department)

    complaint = Complaint(
        ticket_id=ticket_id,
        user_id=current_user.id,
        title=payload.title,
        description=payload.description,
        department=department,
        priority=priority,
        address=payload.address,
        landmark=payload.landmark,
        latitude=payload.latitude,
        longitude=payload.longitude,
        ai_category=ai_result.get("category"),
        ai_priority=ai_result.get("priority"),
        ai_confidence=ai_result.get("confidence"),
        image_urls=[],
    )
    db.add(complaint)
    db.flush()

    # Initial update
    update = ComplaintUpdate(
        complaint_id=complaint.id,
        status="submitted",
        comment="Complaint received and logged successfully.",
        updated_by_id=None,
    )
    db.add(update)
    db.commit()
    db.refresh(complaint)

    # Notification
    create_notification(
        db,
        user_id=current_user.id,
        complaint_id=complaint.id,
        title="Complaint Filed Successfully",
        message=f"Your complaint #{ticket_id} has been received. We'll keep you updated.",
        notif_type="success",
    )

    return _load_complaint(db, complaint.id)


# ── Get single complaint ───────────────────────────────────────────────────────
@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(
    complaint_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    c = _load_complaint(db, complaint_id)
    if current_user.role == "citizen" and c.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    return c


# ── Upload images ──────────────────────────────────────────────────────────────
@router.post("/{complaint_id}/images", response_model=ComplaintOut)
def upload_images(
    complaint_id: int,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if current_user.role == "citizen" and complaint.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")

    saved_urls = list(complaint.image_urls or [])
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    for file in files:
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in ALLOWED_EXTS:
            raise HTTPException(status_code=400, detail=f"File type {ext} not allowed")
        filename = f"{uuid.uuid4()}{ext}"
        path = os.path.join(settings.UPLOAD_DIR, filename)
        with open(path, "wb") as f:
            shutil.copyfileobj(file.file, f)
        saved_urls.append(f"/uploads/{filename}")

    complaint.image_urls = saved_urls
    db.commit()
    return _load_complaint(db, complaint_id)


# ── Update status (officer/admin) ──────────────────────────────────────────────
@router.patch("/{complaint_id}/status", response_model=ComplaintOut)
def update_status(
    complaint_id: int,
    payload: StatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in ("officer", "admin"):
        raise HTTPException(status_code=403, detail="Officer/Admin access required")

    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Status flow validation
    valid_transitions = {
        "submitted": ["verified"],
        "verified": ["in_progress"],
        "in_progress": ["resolved"],
        "resolved": ["closed"],
    }
    allowed = valid_transitions.get(complaint.status, [])
    if payload.status not in allowed and current_user.role != "admin":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot transition from {complaint.status} to {payload.status}",
        )

    complaint.status = payload.status
    if payload.status == "resolved":
        complaint.resolved_at = datetime.utcnow()

    update = ComplaintUpdate(
        complaint_id=complaint.id,
        status=payload.status,
        comment=payload.comment or f"Status changed to {payload.status}",
        updated_by_id=current_user.id,
    )
    db.add(update)
    db.commit()

    create_notification(
        db,
        user_id=complaint.user_id,
        complaint_id=complaint.id,
        title=f"Complaint {payload.status.replace('_', ' ').title()}",
        message=payload.comment or f"Your complaint #{complaint.ticket_id} status updated to {payload.status}.",
        notif_type="info",
    )

    return _load_complaint(db, complaint_id)


# ── Assign officer (admin) ─────────────────────────────────────────────────────
@router.patch("/{complaint_id}/assign", response_model=ComplaintOut)
def assign_officer(
    complaint_id: int,
    payload: AssignOfficerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    officer = db.query(Officer).filter(Officer.id == payload.officer_id).first()
    if not officer:
        raise HTTPException(status_code=404, detail="Officer not found")

    complaint.assigned_officer_id = officer.id
    db.commit()

    create_notification(
        db,
        user_id=officer.user_id,
        complaint_id=complaint.id,
        title="New Complaint Assigned",
        message=f"Complaint #{complaint.ticket_id} has been assigned to you.",
        notif_type="info",
    )

    return _load_complaint(db, complaint_id)


# ── Upvote ─────────────────────────────────────────────────────────────────────
@router.post("/{complaint_id}/upvote")
def upvote(
    complaint_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    complaint.upvotes = (complaint.upvotes or 0) + 1
    db.commit()
    return {"upvotes": complaint.upvotes}


# ── Public list (no auth) ──────────────────────────────────────────────────────
@router.get("/public/all", response_model=List[ComplaintListItem])
def public_complaints(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    complaints = (
        db.query(Complaint)
        .options(joinedload(Complaint.user))
        .filter(Complaint.status != "closed")
        .order_by(desc(Complaint.created_at))
        .offset(skip)
        .limit(limit)
        .all()
    )
    return complaints
