import datetime
from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session , select

from app.database import get_session
from app.models import Attendance , Enrollment , Student , Subject , User
from app.schemas.attendance import BulkAttendance
from app.security import get_current_user , require_role
from app.services.warning import send_warning_if_at_risk

router = APIRouter(prefix="/attendance" , tags=["Attendance"])
session = Annotated[Session , Depends(get_session)]
staff = require_role("ADMIN" , "TEACHER")

VALID_STATUS = {"PRESENT" , "ABSENT" , "LATE"}
DUPLICATE = "Attendance already marked for this student, subject and date"

def check_subject_access(subject_id : int , user : User , session : Session):
    subject = session.get(Subject , subject_id)
    if subject is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    if user.role == "TEACHER" and subject.teacher_id != user.teacher_id:
        raise HTTPException(status_code=403 , detail="This subject is not assigned to you")

def validate_attendance(attendance : Attendance , session : Session):
    if attendance.status not in VALID_STATUS:
        raise HTTPException(status_code=422 , detail="Status must be PRESENT, ABSENT or LATE")
    student = session.get(Student , attendance.student_id)
    if student is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    if student.status != "ENROLLED":
        raise HTTPException(status_code=409 , detail="Attendance can only be marked for ENROLLED students")
    enrollment = session.get(Enrollment , (attendance.student_id , attendance.subject_id))
    if enrollment is None or not enrollment.is_active:
        raise HTTPException(status_code=404 , detail="The student is not currently enrolled in the subject")

def get_record(attendance_id : int , user : User , session : Session) -> Attendance:
    record = session.get(Attendance , attendance_id)
    if record is None:
        raise HTTPException(status_code=404 , detail="Attendance record not found")
    check_subject_access(record.subject_id , user , session)
    return record

@router.get("/" , dependencies=[Depends(require_role("ADMIN"))])
def list_attendance(session : session) -> list[Attendance]:
    return session.exec(select(Attendance)).all()

@router.post("/")
def create_attendance(new_attendance : Attendance , session : session , user : User = Depends(staff)) -> Attendance:
    new_attendance.id = None
    check_subject_access(new_attendance.subject_id , user , session)
    validate_attendance(new_attendance , session)
    session.add(new_attendance)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail=DUPLICATE)
    session.refresh(new_attendance)
    return new_attendance

@router.get("/student/{student_id}")
def list_student_attendance(student_id : int , session : session , user : User = Depends(get_current_user)) -> list[Attendance]:
    if user.role == "STUDENT" and user.student_id != student_id:
        raise HTTPException(status_code=403 , detail="You can only view your own records")
    if session.get(Student , student_id) is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    query = select(Attendance).where(Attendance.student_id == student_id)
    if user.role == "TEACHER":
        query = query.join(Subject , Subject.id == Attendance.subject_id).where(Subject.teacher_id == user.teacher_id)
    return session.exec(query).all()

@router.get("/subject/{subject_id}")
def list_subject_attendance(subject_id : int , session : session , user : User = Depends(staff)) -> list[Attendance]:
    check_subject_access(subject_id , user , session)
    return session.exec(select(Attendance).where(Attendance.subject_id == subject_id)).all()

@router.get("/roster/{subject_id}")
def class_roster(subject_id : int , session : session , user : User = Depends(staff)) -> list[Student]:
    check_subject_access(subject_id , user , session)
    query = (
        select(Student)
        .join(Enrollment , Enrollment.student_id == Student.id)
        .where(Enrollment.subject_id == subject_id , Enrollment.is_active == True , Student.status == "ENROLLED")
    )
    return session.exec(query).all()

@router.post("/bulk")
def bulk_attendance(data : BulkAttendance , session : session , user : User = Depends(staff)):
    check_subject_access(data.subject_id , user , session)
    if not data.marks:
        raise HTTPException(status_code=422 , detail="No attendance marks were sent")
    if data.attendance_date > datetime.date.today() + datetime.timedelta(days=1):
        raise HTTPException(status_code=422 , detail="Attendance cannot be marked for a future date")
    ids = [mark.student_id for mark in data.marks]
    if len(ids) != len(set(ids)):
        raise HTTPException(status_code=422 , detail="A student appears more than once in the list")

    query = select(Attendance).where(Attendance.subject_id == data.subject_id , Attendance.attendance_date == data.attendance_date)
    existing = {record.student_id : record for record in session.exec(query).all()}

    marks = {mark.student_id : mark.status for mark in data.marks}
    for student_id , status in marks.items():
        record = existing.get(student_id)
        if record is None:
            record = Attendance(student_id=student_id , subject_id=data.subject_id , attendance_date=data.attendance_date)
        record.status = status
        validate_attendance(record , session)
        session.add(record)

    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Attendance was changed by someone else, please save again")

    try:
        subject = session.get(Subject , data.subject_id)
        for student_id in marks:
            send_warning_if_at_risk(session.get(Student , student_id) , session , subject)
        session.commit()
    except Exception:
        session.rollback()
        
    return {"saved" : len(marks)}

@router.get("/{attendance_id}")
def show_attendance(attendance_id : int , session : session , user : User = Depends(staff)) -> Attendance:
    return get_record(attendance_id , user , session)

@router.put("/{attendance_id}")
def update_attendance(attendance_id : int , updated : Attendance , session : session , user : User = Depends(staff)) -> Attendance:
    record = get_record(attendance_id , user , session)
    with session.no_autoflush:
        record.sqlmodel_update(updated.model_dump(exclude_unset=True , exclude={"id"}))
        check_subject_access(record.subject_id , user , session)
        validate_attendance(record , session)
    session.add(record)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail=DUPLICATE)
    session.refresh(record)
    return record