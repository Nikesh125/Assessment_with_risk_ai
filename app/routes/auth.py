from typing import Annotated

from fastapi import APIRouter , Depends , HTTPException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session , select

from app.database import get_session
from app.models import Student , Teacher , User
from app.schemas.auth import LoginData , RegisterData
from app.security import create_token , get_current_user , hash_password , is_blocked , verify_password

router = APIRouter(prefix="/auth" , tags=["Auth"])
session = Annotated[Session , Depends(get_session)]

def public_user(user : User) -> dict:
    return user.model_dump(exclude={"password_hash"})

@router.post("/register")
def register(data : RegisterData , session : session):
    email = data.email.strip().lower()
    record_id = data.record_id.strip().upper()
    is_student = data.role == "STUDENT"
    model = Student if is_student else Teacher
    code_column = Student.s_id if is_student else Teacher.t_id

    if session.exec(select(User).where(User.email == email)).first():
        raise HTTPException(status_code=409 , detail="An account with this email already exists")

    record = session.exec(select(model).where(func.upper(code_column) == record_id , func.lower(model.email) == email)).first()
    if record is None:
        if session.exec(select(model).where((func.upper(code_column) == record_id) | (func.lower(model.email) == email))).first():
            raise HTTPException(status_code=409 , detail="This ID or email is already used. Contact the admin")
        record = model(email=email , full_name=data.full_name.strip() , phone=data.phone.strip() , address=data.address.strip() , status="PENDING")
        if is_student:
            record.s_id = record_id
            record.faculty = data.faculty
        else:
            record.t_id = record_id

    try:
        session.add(record)
        session.flush()
        user = User(email=email , password_hash=hash_password(data.password) , role=data.role)
        if is_student:
            user.student_id = record.id
        else:
            user.teacher_id = record.id
        session.add(user)
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409 , detail="An account already exists for this person")
    return {"message" : "Registration submitted. Wait for the admin to approve your account"}

@router.post("/login")
def login(data : LoginData , session : session):
    user = session.exec(select(User).where(User.email == data.email.strip().lower())).first()
    if user is None or not verify_password(data.password , user.password_hash):
        raise HTTPException(status_code=401 , detail="Wrong email or password")
    if user.status == "PENDING":
        raise HTTPException(status_code=403 , detail="Your account is waiting for admin approval")
    if user.status != "ACTIVE":
        raise HTTPException(status_code=403 , detail="Your account was rejected. Contact the admin")
    if is_blocked(user , session):
        raise HTTPException(status_code=403 , detail="Your account is suspended. Contact the admin")
    return {"token" : create_token(user) , "user" : public_user(user)}

@router.get("/me")
def me(user : User = Depends(get_current_user)):
    return public_user(user)