import datetime

from typing import Annotated , Literal

from fastapi import APIRouter , Depends , HTTPException
from pydantic import BaseModel , Field , field_validator
from sqlmodel import Session , col , select

from app.database import get_session
from app.models import Enrollment , Message , Student , Subject , Teacher , User
from app.routes.risk import risk_row
from app.security import require_role

router = APIRouter(prefix="/messages" , tags=["Messages"])
session = Annotated[Session , Depends(get_session)]
staff = require_role("ADMIN" , "TEACHER")

class NewMessage(BaseModel):
    kind : Literal["CLASS" , "ASSIGNMENT"]
    title : str = Field(min_length=1 , max_length=255)
    body : str = Field(min_length=1 , max_length=2000)
    due_date : datetime.date | None = None
    subject_id : int | None = None
    semester : int | None = Field(default=None , ge=1 , le=8)
    student_id : int | None = None
    faculty : Literal["BIT" , "BCA" , "BE" , "BScCSIT"] | None = None

    @field_validator("title" , "body")
    @classmethod
    def not_blank(cls , value : str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

def find_recipients(data : NewMessage , user : User , db : Session) -> list[Student]:
    if data.subject_id is not None:
        subject = db.get(Subject , data.subject_id)
        if subject is None:
            raise HTTPException(status_code=404 , detail="Subject not found")
        if user.role == "TEACHER" and subject.teacher_id != user.teacher_id:
            raise HTTPException(status_code=403 , detail="This subject is not assigned to you")
        query = (
            select(Student)
            .join(Enrollment , Enrollment.student_id == Student.id)
            .where(Enrollment.subject_id == subject.id , Enrollment.is_active == True , Student.status == "ENROLLED")
        )
        if data.student_id is not None:
            query = query.where(Student.id == data.student_id)
        students = db.exec(query).all()
        if data.student_id is not None and not students:
            raise HTTPException(status_code=404 , detail="That student is not currently in this subject")
        return students

    if user.role != "ADMIN":
        raise HTTPException(status_code=403 , detail="Choose one of your subjects")
    if data.semester is None:
        raise HTTPException(status_code=422 , detail="Choose a subject or a semester")
    if data.faculty is None:
        raise HTTPException(status_code=422 , detail="Choose a faculty for a semester message")
    return db.exec(select(Student).where(Student.semester == data.semester , Student.faculty == data.faculty , Student.status == "ENROLLED")).all()

@router.post("/")
def send_message(data : NewMessage , db : session , user : User = Depends(staff)):
    students = find_recipients(data , user , db)
    if not students:
        raise HTTPException(status_code=404 , detail="There are no students to send this to")

    for student in students:
        db.add(Message(
            student_id=student.id , sender_id=user.id , subject_id=data.subject_id , semester=data.semester ,
            kind=data.kind , title=data.title.strip() , body=data.body.strip() , due_date=data.due_date ,
        ))
    db.commit()
    return {"sent" : len(students)}

@router.get("/inbox")
def inbox(db : session , user : User = Depends(require_role("STUDENT"))):
    rows = db.exec(select(Message).where(Message.student_id == user.student_id).order_by(col(Message.created_at).desc())).all()

    names : dict = {}
    def sender_info(sender_id : int) -> tuple:
        if sender_id not in names:
            sender = db.get(User , sender_id)
            teacher = db.get(Teacher , sender.teacher_id) if sender and sender.teacher_id else None
            names[sender_id] = (teacher.full_name if teacher else "Admin" , sender is not None and sender.role == "ADMIN")
        return names[sender_id]

    subjects : dict = {}
    def subject_of(subject_id : int | None):
        if subject_id is None:
            return None
        if subject_id not in subjects:
            subjects[subject_id] = db.get(Subject , subject_id)
        return subjects[subject_id]

    result = []
    for m in rows:
        subject = subject_of(m.subject_id)
        result.append({
            "id" : m.id , "kind" : m.kind , "title" : m.title , "body" : m.body , "due_date" : m.due_date ,
            "created_at" : m.created_at , "semester" : m.semester , "sender_name" : sender_info(m.sender_id)[0] , "from_admin" : sender_info(m.sender_id)[1] ,
            "sub_id" : subject.sub_id if subject else None , "subject_name" : subject.name if subject else None ,
        })
    return result

@router.get("/sent")
def sent(db : session , user : User = Depends(staff)):
    rows = db.exec(select(Message).where(Message.sender_id == user.id).order_by(col(Message.created_at).desc())).all()

    groups : dict = {}
    for m in rows:
        key = (m.kind , m.title , "" if m.kind == "WARNING" else m.body , m.subject_id , m.semester , m.due_date)
        if key in groups:
            groups[key]["recipients"] += 1
            continue
        subject = db.get(Subject , m.subject_id) if m.subject_id else None
        groups[key] = {
            "kind" : m.kind , "title" : m.title , "due_date" : m.due_date , "created_at" : m.created_at ,
            "semester" : m.semester , "sub_id" : subject.sub_id if subject else None , "recipients" : 1 ,
        }
    return list(groups.values())

WARNING_TITLE = "Special Notice: Regarding upcoming board examinations"
WARNING_BODY = (
    "Dear {name}, your teachers and the administration would like to see you succeed in the upcoming board exams. "
    "Based on your recent progress, you may need extra effort to pass. We strongly encourage you to meet your subject teachers, "
    "attend all remaining classes and begin focused revision as soon as possible. Please do not hesitate to ask for help.\n\n"
    "From College Admin"
)

@router.post("/warn-at-risk")
def warn_at_risk(db : session , user : User = Depends(require_role("ADMIN"))):
    students = db.exec(select(Student).where(Student.status == "ENROLLED" , col(Student.semester).is_not(None))).all()
    warned = 0
    already_warned = 0
    for student in students:
        subjects = db.exec(
            select(Subject)
            .join(Enrollment , Enrollment.subject_id == Subject.id)
            .where(Enrollment.student_id == student.id , Enrollment.is_active == True)
        ).all()
        if not any(risk_row(student , subject , db)["status"] == "AT_RISK" for subject in subjects):
            continue

        before = db.exec(select(Message).where(Message.student_id == student.id , Message.kind == "WARNING" , Message.semester == student.semester)).first()
        if before is not None:
            already_warned += 1
            continue

        db.add(Message(
            student_id=student.id , sender_id=user.id , semester=student.semester , kind="WARNING" ,
            title=WARNING_TITLE , body=WARNING_BODY.format(name=student.full_name) ,
        ))
        warned += 1
    db.commit()
    return {"warned" : warned , "already_warned" : already_warned}