from typing import Annotated

from fastapi import APIRouter , Depends
from sqlmodel import Session , select

from app.database import get_session
from app.models import Attendance , Enrollment , Student , Subject , User
from app.security import require_role

router = APIRouter(prefix="/dashboard" , tags=["Dashboard"])
session = Annotated[Session , Depends(get_session)]

def count_status(statuses : list[str]) -> dict:
    return {
        "total" : len(statuses) ,
        "present" : statuses.count("PRESENT") ,
        "absent" : statuses.count("ABSENT") ,
        "late" : statuses.count("LATE") ,
    }

def day_status(statuses : list[str]) -> str:
    if "LATE" in statuses:
        return "LATE"
    if "PRESENT" in statuses:
        return "PRESENT"
    return "ABSENT"

@router.get("/me")
def my_dashboard(session : session , user : User = Depends(require_role("STUDENT"))):
    student = session.get(Student , user.student_id)
    subjects = session.exec(
        select(Subject)
        .join(Enrollment , Enrollment.subject_id == Subject.id)
        .where(Enrollment.student_id == student.id , Enrollment.is_active == True)
    ).all()
    records = session.exec(
        select(Attendance).where(Attendance.student_id == student.id , Attendance.subject_id.in_([s.id for s in subjects]))
    ).all()

    by_day : dict = {}
    for record in records:
        by_day.setdefault(record.attendance_date , []).append(record.status)

    return {
        "student" : student ,
        "working_days" : count_status([day_status(statuses) for statuses in by_day.values()]) ,
        "subjects" : [
            {"sub_id" : s.sub_id , "name" : s.name , **count_status([r.status for r in records if r.subject_id == s.id])}
            for s in subjects
        ] ,
    }