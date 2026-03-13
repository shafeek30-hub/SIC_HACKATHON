from fastapi import APIRouter
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.complaints import router as complaints_router
from app.api.v1.endpoints.misc import (
    dept_router, officer_router, analytics_router,
    notif_router, ai_router, users_router
)

api_router = APIRouter()

api_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
api_router.include_router(complaints_router, prefix="/complaints", tags=["Complaints"])
api_router.include_router(dept_router, prefix="/departments", tags=["Departments"])
api_router.include_router(officer_router, prefix="/officers", tags=["Officers"])
api_router.include_router(analytics_router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(notif_router, prefix="/notifications", tags=["Notifications"])
api_router.include_router(ai_router, prefix="/ai", tags=["AI"])
api_router.include_router(users_router, prefix="/users", tags=["Users"])
