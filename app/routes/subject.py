from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.database import get_session
from app.models.subject import Subject
from app.models.teacher import Teacher
from app.models.enrollment import Enrollment
from app.models.user import User
from app.security import get_current_user, require_role
from app.validation import clean_subject

router = APIRouter(prefix="/subjects", tags=["Subjects"])
session = Annotated[Session, Depends(get_session)]
admin_only = [Depends(require_role("ADMIN"))]

def check_teacher(teacher_id : int , session : Session):
    teacher = session.get(Teacher , teacher_id)
    if teacher is None:
        raise HTTPException(status_code=404 , detail="Teacher not found")
    if teacher.status != "ACTIVE":
        raise HTTPException(status_code=409 , detail="Only ACTIVE teachers can be assigned to subjects")

def check_semester(semester):
    if semester not in range(1, 9):
        raise HTTPException(status_code=422, detail="Semester must be from 1 to 8")

@router.get("/")
def list_subjects(session: session, user: User = Depends(get_current_user)) -> list[Subject]:
    query = select(Subject)
    if user.role == "TEACHER":
        query = query.where(Subject.teacher_id == user.teacher_id)
    elif user.role == "STUDENT":
        query = query.join(Enrollment, Enrollment.subject_id == Subject.id).where(Enrollment.student_id == user.student_id , Enrollment.is_active == True)
    return session.exec(query).all()

@router.post("/", dependencies=admin_only)
def create_subject(new_subject: Subject, session: session) -> Subject:
    new_subject = Subject(**clean_subject(new_subject.model_dump(exclude_unset=True), True))
    check_semester(new_subject.semester)
    if new_subject.teacher_id is not None:
        check_teacher(new_subject.teacher_id , session)
    session.add(new_subject)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Subject with the same ID already exists")
    session.refresh(new_subject)
    return new_subject

@router.get("/{subject_id}", dependencies=admin_only)
def show_subject(subject_id: int, session: session) -> Subject:
    subject = session.get(Subject, subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    return subject

@router.put("/{subject_id}", dependencies=admin_only)
def update_subject(subject_id: int, updated: Subject, session: session) -> Subject:
    subject_info = session.get(Subject, subject_id)
    if not subject_info:
        raise HTTPException(status_code=404, detail="Subject not found")

    new_info = clean_subject(updated.model_dump(exclude_unset=True), False)
    if "teacher_id" in new_info:
        new_teacher_id = new_info["teacher_id"]
        if new_teacher_id is not None and new_teacher_id != subject_info.teacher_id:
            check_teacher(new_teacher_id , session)
    if "semester" in new_info:
        check_semester(new_info["semester"])
    subject_info.sqlmodel_update(new_info)
    session.add(subject_info)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Subject with the same ID already exists")
    session.refresh(subject_info)
    return subject_info


@router.delete("/{subject_id}", dependencies=admin_only)
def delete_subject(subject_id: int, session: session):
    subjectInfo = session.get(Subject, subject_id)
    if not subjectInfo:
        raise HTTPException(status_code=404, detail="Subject not found")

    session.delete(subjectInfo)
    
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="Subject has enrollments, attendance or grades and cannot be deleted")
    return {"Status" : "Deleted"}