import datetime

from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session , select

from app.database import get_session
from app.models.grade import Grade
from app.models.student import Student
from app.models.teacher import Teacher
from app.models.subject import Subject
from app.models.enrollment import Enrollment

router = APIRouter(prefix="/grades" , tags=["Grades"])
session = Annotated[Session , Depends(get_session)]

def validate_grade(grade : Grade , session : Session , check_enrollment : bool = True):
    if session.get(Student , grade.student_id) is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    if session.get(Subject , grade.subject_id) is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    if check_enrollment and session.get(Enrollment , (grade.student_id , grade.subject_id)) is None:
        raise HTTPException(status_code=404 , detail="The student is not enrolled in the subject")
    
    for marks in (grade.midterm_marks , grade.final_marks):
        if marks is None:
            continue
        if marks < 0 or marks > 100:
            raise HTTPException(status_code=422 , detail="Invalid Marks")
    if grade.graded_by is not None:
        if session.get(Teacher , grade.graded_by) is None:
            raise HTTPException(status_code=404 , detail="Teacher not found")

@router.get("/")
def list_grades(session : session) -> list[Grade]:
    return session.exec(select(Grade)).all()

@router.post("/")
def create_grade(new_grade : Grade , session : session) -> Grade:
    validate_grade(new_grade , session)
    session.add(new_grade)
    
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Grade already recorded for this student and subject")
    session.refresh(new_grade)
    return new_grade

@router.get("/student/{student_id}")
def list_student_grades(student_id : int , session : session) -> list[Grade]:
    if session.get(Student , student_id) is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    student_grade_info = session.exec(select(Grade).where(Grade.student_id == student_id)).all()
    return student_grade_info

@router.get("/subject/{subject_id}")
def list_subject_grades(subject_id : int , session : session) -> list[Grade]:
    if session.get(Subject , subject_id) is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    subject_grade_info = session.exec(select(Grade).where(Grade.subject_id == subject_id)).all()
    return subject_grade_info

@router.get("/{student_id}/{subject_id}")
def show_grade(student_id : int , subject_id : int , session : session) -> Grade:
    grade_info = session.get(Grade , (student_id , subject_id))
    
    if grade_info is None:
        raise HTTPException(status_code=404 , detail="Grade not found")
    return grade_info

@router.put("/{student_id}/{subject_id}")
def update_grade(student_id : int , subject_id : int , updated : Grade , session : session) -> Grade:
    grade_info = session.get(Grade , (student_id , subject_id))
    if grade_info is None:
        raise HTTPException(status_code=404 , detail="Grade not found")
    
    new_info = updated.model_dump(exclude_unset=True , exclude={"student_id" , "subject_id"})
    grade_info.sqlmodel_update(new_info)
    grade_info.graded_at = datetime.datetime.now(datetime.timezone.utc)

    validate_grade(grade_info , session , check_enrollment=False)
    session.add(grade_info)
    
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Grade not updated due to data conflict")
    session.refresh(grade_info)
    return grade_info

@router.delete("/{student_id}/{subject_id}")
def delete_grade(student_id : int , subject_id : int , session : session):
    grade_info = session.get(Grade , (student_id , subject_id))
    
    if grade_info is None:
        raise HTTPException(status_code=404 , detail="Grade not found")
    session.delete(grade_info)
    session.commit()
    return {"Status" : "Deleted"}
            