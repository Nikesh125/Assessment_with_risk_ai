from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlmodel import Session , select

from app.database import get_session
from app.models.student import Student

from sqlalchemy.exc import IntegrityError

router = APIRouter(prefix="/students" , tags=["Students"])
session = Annotated[Session , Depends(get_session)]

@router.get("/")
def list_students(session : session) -> list[Student]:
    students = session.exec(select(Student)).all()
    return students

@router.post("/")
def create_student(new_student : Student , session : session) -> Student:
    session.add(new_student)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Student ID or email already exists")
    session.refresh(new_student)
    return new_student

@router.get("/{student_id}")
def show_student(student_id : int , session : session) -> Student:
    studentInfo = session.get(Student , student_id)
    
    if not studentInfo:
        raise HTTPException(status_code=404 , detail="Student not found")
    return studentInfo

@router.put("/{student_id}")
def update_student(student_id : int , updated : Student , session : session) -> Student:
    studentInfo = session.get(Student , student_id)
    
    if not studentInfo:
        raise HTTPException(status_code=404 , detail="Student not found")
    new_info = updated.model_dump(exclude_unset=True , exclude={"id"})
    studentInfo.sqlmodel_update(new_info)
    
    session.add(studentInfo)
    session.commit()
    session.refresh(studentInfo)
    return studentInfo

@router.delete("/{student_id}")
def delete_student(student_id : int , session : session):
    studentInfo = session.get(Student , student_id)
    
    if not studentInfo:
        raise HTTPException(status_code=404 , detail="Student not found")
    
    session.delete(studentInfo)
    session.commit()
    return {"Status" : "Deleted"}