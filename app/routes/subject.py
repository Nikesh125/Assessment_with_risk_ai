from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.database import get_session
from app.models.subject import Subject
from app.models.teacher import Teacher

router = APIRouter(prefix="/subjects", tags=["Subjects"])
session = Annotated[Session, Depends(get_session)]


@router.get("/")
def list_subjects(session: session) -> list[Subject]:
    return session.exec(select(Subject)).all()


@router.post("/")
def create_subject(new_subject: Subject, session: session) -> Subject:
    teacher = session.get(Teacher, new_subject.teacher_id)
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found")

    session.add(new_subject)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Subject ID already exists")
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
    subject = session.get(Subject, subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    new_info = updated.model_dump(exclude_unset=True, exclude={"id"})
    if "teacher_id" in new_info and not session.get(Teacher, new_info["teacher_id"]):
        raise HTTPException(status_code=404, detail="Teacher not found")

    subject.sqlmodel_update(new_info)
    session.add(subject)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Subject ID already exists")
    session.refresh(subject)
    return subject


@router.delete("/{subject_id}")
def delete_subject(subject_id: int, session: session):
    subject = session.get(Subject, subject_id)
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    session.delete(subject)
    session.commit()
    return {"Status": "Deleted"}