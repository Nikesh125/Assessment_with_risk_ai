from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.database import get_session
from app.models.subject import Subject
from app.models.student import Student
from app.models.enrollment import Enrollment

router = APIRouter(prefix="/enrollments" , tags=["Enrollments"])
session = Annotated[Session , Depends(get_session)]

@router.get("/")
def list_enrollments(session: session) -> list[Enrollment]:
    return session.exec(select(Enrollment)).all()

@router.post("/")
def create_enrollments(new_enrollment : Enrollment , session : session) -> Enrollment:
    
    if session.get(Student , new_enrollment.student_id) is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    if session.get(Subject , new_enrollment.subject_id) is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    
    session.add(new_enrollment)
    
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="The Student is already enrolled in the subject")
    session.refresh(new_enrollment)
    return new_enrollment

@router.get("/{student_id}/{subject_id}")
def show_enrollment(student_id : int , subject_id : int , session : session) -> Enrollment:
    enrollment_info = session.get(Enrollment , (student_id , subject_id))
    
    if not enrollment_info:
        raise HTTPException(status_code=404 , detail="Enrollment information not found")
    return enrollment_info

@router.put("/{student_id}/{subject_id}")
def update_enrollment(student_id : int , subject_id : int , updated : Enrollment , session : session) -> Enrollment:
    enrollment_info = session.get(Enrollment , (student_id , subject_id))
    
    if not enrollment_info:
        raise HTTPException(status_code=404 , detail="Enrollment information not found")
    new_info = updated.model_dump(exclude_unset=True , exclude={"id"})
    enrollment_info.sqlmodel_update(new_info)
    session.add(enrollment_info)
    
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="The Student is already enrolled in the subject")
    session.refresh(enrollment_info)
    return enrollment_info

@router.delete("/{student_id}/{subject_id}")
def delete_enrollment(student_id : int , subject_id : int , session : session):
    enrollment_info = session.get(Enrollment , (student_id , subject_id))
    
    if not enrollment_info:
        raise HTTPException(status_code=404 , detail="Enrollment information not found")
    
    session.delete(enrollment_info)
    session.commit()
    return {"Status" : "Deleted"}