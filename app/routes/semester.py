from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlmodel import Session , select

from app.database import get_session
from app.models import Enrollment , Student , Subject
from app.security import require_role

router = APIRouter(prefix="/semesters" , tags=["Semesters"] , dependencies=[Depends(require_role("ADMIN"))])
session = Annotated[Session , Depends(get_session)]

LAST_SEMESTER = 8

# Puts a student into a semester. Old enrollments are kept as history, only marked inactive
def move_student(student : Student , semester : int , subjects : list[Subject] , session : Session):
    old = session.exec(select(Enrollment).where(Enrollment.student_id == student.id)).all()
    for enrollment in old:
        enrollment.is_active = False
        session.add(enrollment)

    for subject in subjects:
        enrollment = session.get(Enrollment , (student.id , subject.id))
        if enrollment is None:
            enrollment = Enrollment(student_id=student.id , subject_id=subject.id)
        enrollment.is_active = True
        session.add(enrollment)

    student.semester = semester
    session.add(student)

def semester_subjects(semester : int , session : Session):
    subjects = session.exec(select(Subject).where(Subject.semester == semester)).all()
    if not subjects:
        raise HTTPException(status_code=404 , detail=f"Add subjects for semester {semester} first")
    return subjects

def semester_students(semester : int , session : Session):
    query = select(Student).where(Student.semester == semester , Student.status == "ENROLLED")
    return session.exec(query).all()

@router.post("/{semester}/students/{student_id}")
def enroll_in_semester(semester : int , student_id : int , session : session):
    student = session.get(Student , student_id)
    if student is None:
        raise HTTPException(status_code=404 , detail="Student not found")
    if student.status != "ENROLLED":
        raise HTTPException(status_code=409 , detail="Only ENROLLED students can join a semester")
    subjects = semester_subjects(semester , session)
    move_student(student , semester , subjects , session)
    session.commit()
    return {"enrolled_subjects" : len(subjects)}

@router.post("/{semester}/promote")
def promote_semester(semester : int , session : session):
    if semester not in range(1 , LAST_SEMESTER + 1):
        raise HTTPException(status_code=422 , detail="Semester must be from 1 to 8")
    students = semester_students(semester , session)
    if not students:
        raise HTTPException(status_code=404 , detail=f"No students in semester {semester}")

    if semester == LAST_SEMESTER:
        for student in students:
            move_student(student , None , [] , session)
            student.status = "GRADUATED"
    else:
        next_semester = semester + 1
        # Stops two batches from getting mixed in one semester
        if semester_students(next_semester , session):
            raise HTTPException(status_code=409 , detail=f"Promote semester {next_semester} first")
        subjects = semester_subjects(next_semester , session)
        for student in students:
            move_student(student , next_semester , subjects , session)

    session.commit()
    return {"promoted" : len(students)}