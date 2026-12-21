from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session , select

from app.database import get_session
from app.models.student import Student
from app.models.user import User

from app.security import require_role
from app.validation import clean_person

router = APIRouter(prefix="/students" , tags=["Students"] , dependencies=[Depends(require_role("ADMIN"))])
session = Annotated[Session , Depends(get_session)]

VALID_STATUS = {"ENROLLED" , "DROPPED" , "SUSPENDED" , "GRADUATED"}

@router.get("/")
def list_students(session : session) -> list[Student]:
    students = session.exec(select(Student)).all()
    return students

@router.post("/")
def create_student(new_student : Student , session : session) -> Student:
    if new_student.status not in VALID_STATUS:
        raise HTTPException(status_code=422 , detail="Status must be ENROLLED, DROPPED, SUSPENDED or GRADUATED")
    new_student = Student(**clean_person(new_student.model_dump(exclude_unset=True) , "s_id" , True))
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
    new_info = clean_person(updated.model_dump(exclude_unset=True) , "s_id" , False)
    if "status" in new_info and new_info["status"] not in VALID_STATUS:
        raise HTTPException(status_code=422 , detail="Status must be ENROLLED, DROPPED, SUSPENDED or GRADUATED")
    studentInfo.sqlmodel_update(new_info)
    
    session.add(studentInfo)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Student ID or email already exists")
    session.refresh(studentInfo)
    return studentInfo

@router.delete("/{student_id}")
def delete_student(student_id : int , session : session):
    studentInfo = session.get(Student , student_id)
    
    if not studentInfo:
        raise HTTPException(status_code=404 , detail="Student not found")
    
    if session.exec(select(User).where(User.student_id == student_id)).first():
        raise HTTPException(status_code=409 , detail="This student has a login account. Use Reject in Approvals if they are pending, otherwise set the status to DROPPED")
    session.delete(studentInfo)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Student has enrollments, attendance or grades and cannot be deleted")
    return {"Status" : "Deleted"}