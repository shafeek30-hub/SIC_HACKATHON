from pydantic import BaseModel, EmailStr, validator
from typing import Optional, List
from datetime import datetime
from enum import Enum


# ── Enums ──────────────────────────────────────────────────────────────────────
class UserRole(str, Enum):
    citizen = "citizen"
    officer = "officer"
    admin = "admin"


class ComplaintStatus(str, Enum):
    submitted = "submitted"
    verified = "verified"
    in_progress = "in_progress"
    resolved = "resolved"
    closed = "closed"


class ComplaintPriority(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


# ── Auth ───────────────────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    password: str
    role: UserRole = UserRole.citizen

    @validator("password")
    def password_strength(cls, v):
        if len(v) < 6:
            raise ValueError("Password must be at least 6 characters")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserOut"


class RefreshRequest(BaseModel):
    refresh_token: str


# ── User ───────────────────────────────────────────────────────────────────────
class UserOut(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str]
    role: str
    is_active: bool
    avatar_url: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    name: Optional[str]
    phone: Optional[str]
    avatar_url: Optional[str]


# ── Department ─────────────────────────────────────────────────────────────────
class DepartmentCreate(BaseModel):
    name: str
    description: Optional[str]
    icon: Optional[str] = "📋"


class DepartmentOut(BaseModel):
    id: int
    name: str
    description: Optional[str]
    icon: str
    is_active: bool

    class Config:
        from_attributes = True


# ── Officer ────────────────────────────────────────────────────────────────────
class OfficerCreate(BaseModel):
    user_id: int
    department_id: int
    badge_number: str
    designation: Optional[str]


class OfficerOut(BaseModel):
    id: int
    badge_number: str
    designation: Optional[str]
    is_available: bool
    user: UserOut
    department: DepartmentOut

    class Config:
        from_attributes = True


# ── Complaint Update ───────────────────────────────────────────────────────────
class ComplaintUpdateOut(BaseModel):
    id: int
    status: str
    comment: Optional[str]
    image_urls: List[str] = []
    created_at: datetime
    updated_by: Optional[UserOut]

    class Config:
        from_attributes = True


# ── Complaint ──────────────────────────────────────────────────────────────────
class ComplaintCreate(BaseModel):
    title: str
    description: str
    department: Optional[str]
    priority: ComplaintPriority = ComplaintPriority.medium
    address: Optional[str]
    landmark: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]


class ComplaintOut(BaseModel):
    id: int
    ticket_id: str
    title: str
    description: str
    department: Optional[str]
    priority: str
    status: str
    address: Optional[str]
    landmark: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    image_urls: List[str] = []
    upvotes: int
    is_escalated: bool
    ai_category: Optional[str]
    ai_priority: Optional[str]
    created_at: datetime
    updated_at: Optional[datetime]
    resolved_at: Optional[datetime]
    user: Optional[UserOut]
    assigned_officer: Optional[OfficerOut]
    updates: List[ComplaintUpdateOut] = []

    class Config:
        from_attributes = True


class ComplaintListItem(BaseModel):
    id: int
    ticket_id: str
    title: str
    department: Optional[str]
    priority: str
    status: str
    address: Optional[str]
    upvotes: int
    is_escalated: bool
    created_at: datetime
    user: Optional[UserOut]

    class Config:
        from_attributes = True


class StatusUpdateRequest(BaseModel):
    status: ComplaintStatus
    comment: Optional[str]


class AssignOfficerRequest(BaseModel):
    officer_id: int


# ── Notification ───────────────────────────────────────────────────────────────
class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime
    complaint_id: Optional[int]

    class Config:
        from_attributes = True


# ── Analytics ──────────────────────────────────────────────────────────────────
class AnalyticsResponse(BaseModel):
    total_complaints: int
    submitted: int
    verified: int
    in_progress: int
    resolved: int
    closed: int
    critical: int
    high: int
    medium: int
    low: int
    resolution_rate: float
    avg_resolution_days: Optional[float]
    by_department: List[dict]
    recent_trend: List[dict]


# ── AI ─────────────────────────────────────────────────────────────────────────
class ChatMessage(BaseModel):
    message: str
    context: Optional[dict] = None


class ChatResponse(BaseModel):
    reply: str
    autofill: Optional[dict] = None


TokenResponse.model_rebuild()
