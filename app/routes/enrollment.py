from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.database import get_session
from app.models.subject import Subject
from app.models.student import Student
from app.models.enrollment import Enrollment

from app.security import require_role

router = APIRouter(prefix="/enrollments" , tags=["Enrollments"] , dependencies=[Depends(require_role("ADMIN"))])
session = Annotated[Session , Depends(get_session)]

@router.get("/")
def list_enrollments(session: session) -> list[Enrollment]:
    return session.exec(select(Enrollment)).all()

@router.post("/")
def create_enrollments(new_enrollment : Enrollment , session : session) -> Enrollment:
    
    student = session.get(Student , new_enrollment.student_id)
    if student is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    if student.status != "ENROLLED":
        raise HTTPException(status_code=409 , detail="Only ENROLLED students can be enrolled in subjects")
    subject = session.get(Subject , new_enrollment.subject_id)
    if subject is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    if subject.faculty != student.faculty:
        raise HTTPException(status_code=409 , detail=f"This is a {subject.faculty} subject but the student is in {student.faculty}")
    if student.semester is not None and subject.semester != student.semester:
        raise HTTPException(status_code=409 , detail=f"This subject is for semester {subject.semester} but the student is in semester {student.semester}")
    
    existing = session.get(Enrollment , (new_enrollment.student_id , new_enrollment.subject_id))
    if existing is not None:
        if existing.is_active:
            raise HTTPException(status_code=409 , detail="The Student is already enrolled in the subject")
        existing.is_active = True
        session.add(existing)
        session.commit()
        session.refresh(existing)
        return existing

    new_enrollment.is_active = True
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

@router.delete("/{student_id}/{subject_id}")
def delete_enrollment(student_id : int , subject_id : int , session : session):
    enrollment_info = session.get(Enrollment , (student_id , subject_id))
    
    if not enrollment_info:
        raise HTTPException(status_code=404 , detail="Enrollment information not found")
    
    # Keep the row so the student's old attendance and grades are not orphaned
    enrollment_info.is_active = False
    session.add(enrollment_info)
    session.commit()
    return {"Status" : "Deleted"}