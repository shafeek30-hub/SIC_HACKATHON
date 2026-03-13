from sqlalchemy.orm import Session
from app.db.models import Notification


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notif_type: str = "info",
    complaint_id: int = None,
):
    notif = Notification(
        user_id=user_id,
        complaint_id=complaint_id,
        title=title,
        message=message,
        type=notif_type,
    )
    db.add(notif)
    db.commit()
    return notif
