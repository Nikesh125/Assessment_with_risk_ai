from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlmodel import Session , select

from app.ai.predictor import is_at_risk
from app.database import get_session
from app.models import Attendance , Enrollment , Grade , Student , Subject , User
from app.security import get_current_user , require_role

router = APIRouter(prefix="/risk" , tags=["Risk"])
session = Annotated[Session , Depends(get_session)]
staff = require_role("ADMIN" , "TEACHER")

def attendance_percentage(student_id : int , subject_id : int , session : Session) -> float | None:
    records = session.exec(select(Attendance).where(Attendance.student_id == student_id , Attendance.subject_id == subject_id)).all()
    if not records:
        return None
    attended = sum(1 for r in records if r.status in ("PRESENT" , "LATE"))
    return round(attended * 100 / len(records) , 2)

def risk_row(student : Student , subject : Subject , session : Session) -> dict:
    attendance = attendance_percentage(student.id , subject.id , session)
    grade = session.get(Grade , (student.id , subject.id))
    midterm = grade.midterm_marks if grade else None
    final = grade.final_marks if grade else None

    row = {
        "student_id" : student.id , "s_id" : student.s_id , "full_name" : student.full_name ,
        "subject_id" : subject.id , "sub_id" : subject.sub_id , "subject_name" : subject.name ,
        "attendance_percentage" : attendance , "midterm_marks" : midterm , "final_marks" : final ,
        "status" : "NO_DATA" , "predicted_overall" : None , "at_risk" : None , "message" : None ,
    }
    missing = [name for name , value in (("attendance" , attendance) , ("midterm marks" , midterm) , ("final marks" , final)) if value is None]
    if missing:
        row["message"] = "Waiting for " + ", ".join(missing)
        return row

    result = is_at_risk(attendance , midterm , final)
    row["status"] = "AT_RISK" if result["at_risk"] else "ON_TRACK"
    row["predicted_overall"] = result["predicted_overall"]
    row["at_risk"] = result["at_risk"]
    row["message"] = result["message"]
    return row

def check_subject_access(subject : Subject | None , user : User):
    if subject is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    if user.role == "TEACHER" and subject.teacher_id != user.teacher_id:
        raise HTTPException(status_code=403 , detail="This subject is not assigned to you")

def active_students(subject_id : int , session : Session) -> list[Student]:
    query = (
        select(Student)
        .join(Enrollment , Enrollment.student_id == Student.id)
        .where(Enrollment.subject_id == subject_id , Enrollment.is_active == True , Student.status == "ENROLLED")
    )
    return session.exec(query).all()

@router.get("/subject/{subject_id}")
def subject_risk(subject_id : int , session : session , user : User = Depends(staff)):
    subject = session.get(Subject , subject_id)
    check_subject_access(subject , user)
    return [risk_row(s , subject , session) for s in active_students(subject_id , session)]

@router.get("/student/{student_id}")
def student_risk(student_id : int , session : session , user : User = Depends(get_current_user)):
    if user.role == "STUDENT" and user.student_id != student_id:
        raise HTTPException(status_code=403 , detail="You can only view your own records")
    student = session.get(Student , student_id)
    if student is None:
        raise HTTPException(status_code=404 , detail="Student not found")

    query = select(Subject).join(Enrollment , Enrollment.subject_id == Subject.id).where(Enrollment.student_id == student_id , Enrollment.is_active == True)
    if user.role == "TEACHER":
        query = query.where(Subject.teacher_id == user.teacher_id)
    subjects = session.exec(query).all()
    if user.role == "TEACHER" and not subjects:
        raise HTTPException(status_code=403 , detail="This student is not in any of your subjects")
    return {
        "student" : {"id" : student.id , "s_id" : student.s_id , "full_name" : student.full_name , "email" : student.email , "semester" : student.semester , "status" : student.status} ,
        "subjects" : [risk_row(student , subject , session) for subject in subjects] ,
    }

@router.get("/overview")
def overview(session : session , user : User = Depends(staff)):
    query = select(Subject)
    if user.role == "TEACHER":
        query = query.where(Subject.teacher_id == user.teacher_id)
    rows = []
    for subject in session.exec(query).all():
        rows += [risk_row(s , subject , session) for s in active_students(subject.id , session)]
    return rows