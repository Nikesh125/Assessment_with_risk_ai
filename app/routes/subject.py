from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.database import get_session
from app.models.subject import Subject
from app.models.teacher import Teacher

router = APIRouter(prefix="/subjects", tags=["Subjects"])
session = Annotated[Session, Depends(get_session)]

def check_teacher(teacher_id : int , session : Session):
    teacher = session.get(Teacher , teacher_id)
    if teacher is None:
        raise HTTPException(status_code=404 , detail="Teacher not found")
    if teacher.status != "ACTIVE":
        raise HTTPException(status_code=409 , detail="Only ACTIVE teachers can be assigned to subjects")

@router.get("/")
def list_subjects(session: session) -> list[Subject]:
    return session.exec(select(Subject)).all()


@router.post("/")
def create_subject(new_subject: Subject, session: session) -> Subject:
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


@router.get("/{subject_id}")
def show_subject(subject_id: int, session: session) -> Subject:
    subject = session.get(Subject, subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")
    return subject


@router.put("/{subject_id}")
def update_subject(subject_id: int, updated: Subject, session: session) -> Subject:
    subject_info = session.get(Subject, subject_id)
    if not subject_info:
        raise HTTPException(status_code=404, detail="Subject not found")
    
    new_info = updated.model_dump(exclude_unset=True, exclude={"id"})
    if "teacher_id" in new_info:
        new_teacher_id = new_info["teacher_id"]
        if new_teacher_id is not None and new_teacher_id != subject_info.teacher_id:
            check_teacher(new_teacher_id , session)
    subject_info.sqlmodel_update(new_info)
    session.add(subject_info)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Subject with the same ID already exists")
    session.refresh(subject_info)
    return subject_info


@router.delete("/{subject_id}")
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