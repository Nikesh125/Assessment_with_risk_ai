from sqlmodel import Session , select

from app.models import Enrollment , Message , Student , Subject , User
from app.routes.risk import risk_row

WARNING_TITLE = "Special Notice: Regarding upcoming board examinations"
WARNING_BODY = (
    "Dear {name}, your teachers and the administration would like to see you succeed in the upcoming board exams. "
    "Based on your recent progress, you may need extra effort to pass. We strongly encourage you to meet your subject teachers, "
    "attend all remaining classes and begin focused revision as soon as possible. Please do not hesitate to ask for help.\n\n"
    "From College Admin"
)

NOT_AT_RISK = "NOT_AT_RISK"
WARNED = "WARNED"
ALREADY_WARNED = "ALREADY_WARNED"

def send_warning_if_at_risk(student : Student , db : Session , subject : Subject | None = None , sender_id : int | None = None) -> str:
    if student.status != "ENROLLED":
        return NOT_AT_RISK

    if subject is not None:
        subjects = [subject]
    else:
        subjects = db.exec(
            select(Subject)
            .join(Enrollment , Enrollment.subject_id == Subject.id)
            .where(Enrollment.student_id == student.id , Enrollment.is_active == True)
        ).all()
    if not any(risk_row(student , s , db)["status"] == "AT_RISK" for s in subjects):
        return NOT_AT_RISK

    before = db.exec(select(Message).where(Message.student_id == student.id , Message.kind == "WARNING" , Message.semester == student.semester)).first()
    if before is not None:
        return ALREADY_WARNED

    if sender_id is None:
        admin = db.exec(select(User).where(User.role == "ADMIN").order_by(User.id)).first()
        if admin is None:
            return NOT_AT_RISK
        sender_id = admin.id

    db.add(Message(
        student_id=student.id , sender_id=sender_id , semester=student.semester , kind="WARNING" ,
        title=WARNING_TITLE , body=WARNING_BODY.format(name=student.full_name) ,
    ))
    return WARNED