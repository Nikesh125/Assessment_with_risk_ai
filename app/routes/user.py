from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app.database import get_session
from app.models import Student, Teacher
from app.models.user import User
from app.security import require_role

router = APIRouter(prefix="/users", tags=["Users"], dependencies=[Depends(require_role("ADMIN"))])
session = Annotated[Session, Depends(get_session)]


class StatusChange(BaseModel):
    status: Literal["ACTIVE", "REJECTED"]


def to_row(user: User, db: Session):
    if user.student_id:
        rec = db.get(Student, user.student_id)
        code = rec.s_id if rec else None
    else:
        rec = db.get(Teacher, user.teacher_id) if user.teacher_id else None
        code = rec.t_id if rec else None
    return {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "status": user.status,
        "record_code": code,
        "full_name": rec.full_name if rec else None,
    }


@router.get("/")
def list_users(db: session, status: str = "PENDING"):
    users = db.exec(select(User).where(User.status == status, User.role != "ADMIN")).all()
    return [to_row(u, db) for u in users]


@router.put("/{user_id}/status")
def set_status(user_id: int, data: StatusChange, db: session):
    user = db.get(User, user_id)
    if not user or user.role == "ADMIN":
        raise HTTPException(404, "User not found")

    if user.role == "STUDENT":
        record = db.get(Student, user.student_id)
    else:
        record = db.get(Teacher, user.teacher_id)

    if record and record.status == "PENDING":
        if data.status == "REJECTED":
            db.delete(user)
            db.flush()
            db.delete(record)
            db.commit()
            return {"message": "User rejected"}
        record.status = "ENROLLED" if user.role == "STUDENT" else "ACTIVE"
        db.add(record)

    user.status = data.status
    db.add(user)
    db.commit()
    return {"message": f"User {data.status.lower()}"}