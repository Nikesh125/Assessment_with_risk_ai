from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session , select

from app.database import get_session
from app.models.teacher import Teacher

from app.security import require_role

router = APIRouter(prefix="/teachers" , tags=["Teachers"] , dependencies=[Depends(require_role("ADMIN"))])
session = Annotated[Session , Depends(get_session)]

VALID_STATUS = {"ACTIVE" , "ON_LEAVE" , "SUSPENDED" , "RESIGNED" , "RETIRED"}

@router.get("/")
def list_teachers(session : session) -> list[Teacher]:
    teachers = session.exec(select(Teacher)).all()
    return teachers

@router.post("/")
def create_teacher(new_teacher : Teacher , session : session) -> Teacher:
    if new_teacher.status not in VALID_STATUS:
        raise HTTPException(status_code=422 , detail="Status must be ACTIVE, ON_LEAVE, SUSPENDED, RESIGNED or RETIRED")
    session.add(new_teacher)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Teacher ID or email already exists")
    session.refresh(new_teacher)
    return new_teacher

@router.get("/{teacher_id}")
def show_teacher(teacher_id : int , session : session) -> Teacher:
    teacherInfo = session.get(Teacher , teacher_id)
    
    if not teacherInfo:
        raise HTTPException(status_code=404 , detail="Teacher not found")
    return teacherInfo

@router.put("/{teacher_id}")
def update_teacher(teacher_id : int , updated : Teacher , session : session) -> Teacher:
    teacherInfo = session.get(Teacher , teacher_id)
    
    if not teacherInfo:
        raise HTTPException(status_code=404 , detail="Teacher not found")
    new_info = updated.model_dump(exclude_unset=True , exclude={"id"})
    if "status" in new_info and new_info["status"] not in VALID_STATUS:
        raise HTTPException(status_code=422 , detail="Status must be ACTIVE, ON_LEAVE, SUSPENDED, RESIGNED or RETIRED")
    teacherInfo.sqlmodel_update(new_info)
    
    session.add(teacherInfo)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Teacher ID or email already exists")
    session.refresh(teacherInfo)
    return teacherInfo

@router.delete("/{teacher_id}")
def delete_teacher(teacher_id : int , session : session):
    teacherInfo = session.get(Teacher , teacher_id)
    
    if not teacherInfo:
        raise HTTPException(status_code=404 , detail="Teacher not found")
    
    session.delete(teacherInfo)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Teacher is assigned to subjects or grades and cannot be deleted")
    return {"Status" : "Deleted"}