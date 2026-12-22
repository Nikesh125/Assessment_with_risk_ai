import datetime
import math

from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session , select

from app.database import get_session
from app.models import Enrollment , Grade , Student , Subject , User
from app.security import get_current_user , require_role
from app.services.warning import send_warning_if_at_risk

router = APIRouter(prefix="/grades" , tags=["Grades"])
session = Annotated[Session , Depends(get_session)]
staff = require_role("ADMIN" , "TEACHER")

def check_access(student_id : int , subject_id : int , user : User , session : Session):
    subject = session.get(Subject , subject_id)
    if subject is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    if user.role == "TEACHER":
        if subject.teacher_id != user.teacher_id:
            raise HTTPException(status_code=403 , detail="This subject is not assigned to you")
        enrollment = session.get(Enrollment , (student_id , subject_id))
        if enrollment is None or not enrollment.is_active:
            raise HTTPException(status_code=403 , detail="The student is not currently in your class")

def check_marks(grade : Grade):
    for marks in (grade.midterm_marks , grade.final_marks):
        if marks is not None and (not math.isfinite(marks) or marks < 0 or marks > 100):
            raise HTTPException(status_code=422 , detail="Marks must be from 0 to 100")

def get_record(student_id : int , subject_id : int , session : Session) -> Grade:
    grade = session.get(Grade , (student_id , subject_id))
    if grade is None:
        raise HTTPException(status_code=404 , detail="Grade not found")
    return grade

def warn_student(student : Student , subject : Subject , session : Session):
    try:
        send_warning_if_at_risk(student , session , subject)
        session.commit()
    except Exception:
        session.rollback()

@router.get("/" , dependencies=[Depends(require_role("ADMIN"))])
def list_grades(session : session) -> list[Grade]:
    return session.exec(select(Grade)).all()

@router.post("/")
def create_grade(new_grade : Grade , session : session , user : User = Depends(staff)) -> Grade:
    student = session.get(Student , new_grade.student_id)
    if student is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    if student.status != "ENROLLED":
        raise HTTPException(status_code=409 , detail="Only ENROLLED students can be graded")
    check_access(new_grade.student_id , new_grade.subject_id , user , session)
    enrollment = session.get(Enrollment , (new_grade.student_id , new_grade.subject_id))
    if enrollment is None or not enrollment.is_active:
        raise HTTPException(status_code=404 , detail="The student is not currently enrolled in the subject")
    check_marks(new_grade)

    new_grade.graded_by = user.teacher_id if user.role == "TEACHER" else session.get(Subject , new_grade.subject_id).teacher_id
    new_grade.graded_at = datetime.datetime.now(datetime.timezone.utc)

    session.add(new_grade)
    
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Grade already recorded for this student and subject")
    warn_student(student , session.get(Subject , new_grade.subject_id) , session)
    session.refresh(new_grade)
    return new_grade

@router.get("/student/{student_id}")
def list_student_grades(student_id : int , session : session , user : User = Depends(get_current_user)) -> list[Grade]:
    if user.role == "STUDENT" and user.student_id != student_id:
        raise HTTPException(status_code=403 , detail="You can only view your own records")
    if session.get(Student , student_id) is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    query = select(Grade).where(Grade.student_id == student_id)
    if user.role == "TEACHER":
        query = query.join(Subject , Subject.id == Grade.subject_id).where(Subject.teacher_id == user.teacher_id)
    return session.exec(query).all()

@router.get("/subject/{subject_id}")
def list_subject_grades(subject_id : int , session : session , user : User = Depends(staff)) -> list[Grade]:
    subject = session.get(Subject , subject_id)
    if subject is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    query = select(Grade).where(Grade.subject_id == subject_id)
    if user.role == "TEACHER":
        if subject.teacher_id != user.teacher_id:
            raise HTTPException(status_code=403 , detail="This subject is not assigned to you")
        current = select(Enrollment.student_id).where(Enrollment.subject_id == subject_id , Enrollment.is_active == True)
        query = query.where(Grade.student_id.in_(current))
    return session.exec(query).all()

@router.get("/{student_id}/{subject_id}")
def show_grade(student_id : int , subject_id : int , session : session , user : User = Depends(staff)) -> Grade:
    check_access(student_id , subject_id , user , session)
    return get_record(student_id , subject_id , session)

@router.put("/{student_id}/{subject_id}")
def update_grade(student_id : int , subject_id : int , updated : Grade , session : session , user : User = Depends(staff)) -> Grade:
    check_access(student_id , subject_id , user , session)
    grade = get_record(student_id , subject_id , session)

    new_info = updated.model_dump(exclude_unset=True , include={"midterm_marks" , "final_marks"})
    grade.sqlmodel_update(new_info)
    check_marks(grade)
    if user.role == "TEACHER":
        grade.graded_by = user.teacher_id
    else:
        grade.graded_by = session.get(Subject , subject_id).teacher_id
    grade.graded_at = datetime.datetime.now(datetime.timezone.utc)

    session.add(grade)
    session.commit()
    warn_student(session.get(Student , student_id) , session.get(Subject , subject_id) , session)
    session.refresh(grade)
    return grade

@router.delete("/{student_id}/{subject_id}")
def delete_grade(student_id : int , subject_id : int , session : session , user : User = Depends(staff)):
    check_access(student_id , subject_id , user , session)
    session.delete(get_record(student_id , subject_id , session))
    session.commit()
    return {"Status" : "Deleted"}