from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlmodel import Session , select

from app.database import get_session
from app.models.teacher import Teacher

router = APIRouter(prefix="/teachers" , tags=["Teachers"])
session = Annotated[Session , Depends(get_session)]

@router.get("/")
def list_teachers(session : session) -> list[Teacher]:
    teachers = session.exec(select(Teacher)).all()
    return teachers

@router.post("/")
def create_teacher(new_teacher : Teacher , session : session) -> Teacher:
    session.add(new_teacher)
    session.commit()
    session.refresh(new_teacher)
    return new_teacher

@router.get("/{teacher_id}")
def show_teacher(teacher_id : int , session : session) -> Teacher:
    teacherInfo = session.get(Teacher , teacher_id)
    if not teacherInfo:
        raise HTTPException(status_code=404 , detail="Teacher not found")
    return teacherInfo