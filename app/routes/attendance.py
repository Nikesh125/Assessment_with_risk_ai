from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session , select

from app.database import get_session
from app.models.attendance import Attendance
from app.models.student import Student
from app.models.subject import Subject
from app.models.enrollment import Enrollment
from app.schemas.attendance import BulkAttendance

router = APIRouter(prefix="/attendance" , tags=["Attendance"])
session = Annotated[Session , Depends(get_session)]

VALID_STATUS = {"PRESENT" , "ABSENT" , "LATE"}

def validate_attendance(attendance : Attendance , session : Session):
    if attendance.status not in VALID_STATUS:
        raise HTTPException(status_code=422 , detail="Status must be PRESENT, ABSENT or LATE")
    if session.get(Student , attendance.student_id) is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    if session.get(Subject , attendance.subject_id) is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    if session.get(Enrollment , (attendance.student_id , attendance.subject_id)) is None:
        raise HTTPException(status_code=404 , detail="The Student is not enrolled in the subject")

@router.get("/")
def list_attendance(session : session) -> list[Attendance]:
    return session.exec(select(Attendance)).all()

@router.post("/")
def create_attendance(new_attendance : Attendance , session : session) -> Attendance:
    validate_attendance(new_attendance , session)
    student = session.get(Student , new_attendance.student_id)
    if student.status != "ENROLLED":
        raise HTTPException(status_code=409 , detail="Attendance can only be marked for ENROLLED students")
    session.add(new_attendance)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Attendance already marked for this student, subject and date")
    session.refresh(new_attendance)
    return new_attendance

@router.get("/student/{student_id}")
def list_student_attendance(student_id : int , session : session) -> list[Attendance]:
    if session.get(Student , student_id) is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    return session.exec(select(Attendance).where(Attendance.student_id == student_id)).all()

@router.get("/subject/{subject_id}")
def list_subject_attendance(subject_id : int , session : session) -> list[Attendance]:
    if session.get(Subject , subject_id) is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    return session.exec(select(Attendance).where(Attendance.subject_id == subject_id)).all()

@router.get("/{attendance_id}")
def show_attendance(attendance_id : int , session : session) -> Attendance:
    attendance_info = session.get(Attendance , attendance_id)

    if not attendance_info:
        raise HTTPException(status_code=404 , detail="Attendance record not found")
    return attendance_info

@router.put("/{attendance_id}")
def update_attendance(attendance_id : int , updated : Attendance , session : session) -> Attendance:
    attendance_info = session.get(Attendance , attendance_id)

    if not attendance_info:
        raise HTTPException(status_code=404 , detail="Attendance record not found")
    new_info = updated.model_dump(exclude_unset=True , exclude={"id"})
    attendance_info.sqlmodel_update(new_info)
    validate_attendance(attendance_info , session)

    session.add(attendance_info)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Attendance already marked for this student, subject and date")
    session.refresh(attendance_info)
    return attendance_info

@router.delete("/{attendance_id}")
def delete_attendance(attendance_id : int , session : session):
    attendance_info = session.get(Attendance , attendance_id)

    if not attendance_info:
        raise HTTPException(status_code=404 , detail="Attendance record not found")

    session.delete(attendance_info)
    session.commit()
    return {"Status" : "Deleted"}

@router.get("/roster/{subject_id}")
def class_roster(subject_id : int , session : session) -> list[Student]:
    if session.get(Subject , subject_id) is None:
        raise HTTPException(status_code=404 , detail="Subject not found")
    query = (select(Student).join(Enrollment , Enrollment.student_id == Student.id).where(Enrollment.subject_id == subject_id , Student.status == "ENROLLED"))
    return session.exec(query).all()

@router.post("/bulk")
def bulk_attendance(data : BulkAttendance , session : session):
    if session.get(Subject , data.subject_id) is None:
        raise HTTPException(status_code=404 , detail="Subject not found")

    query = select(Attendance).where(Attendance.subject_id == data.subject_id , Attendance.attendance_date == data.attendance_date)
    existing = {record.student_id : record for record in session.exec(query).all()}

    marks = {mark.student_id : mark.status for mark in data.marks}
    for student_id , status in marks.items():
        record = existing.get(student_id)
        if record is None:
            record = Attendance(student_id=student_id , subject_id=data.subject_id , attendance_date=data.attendance_date)
        record.status = status
        validate_attendance(record , session)
        if session.get(Student , student_id).status != "ENROLLED":
            raise HTTPException(status_code=409 , detail="Attendance can only be marked for ENROLLED students")
        session.add(record)

    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Attendance was changed by someone else, please save again")
    return {"Saved" : len(marks)}