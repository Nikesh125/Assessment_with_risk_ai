import datetime
import os

import jwt
from dotenv import load_dotenv
from fastapi import Depends , HTTPException
from fastapi.security import HTTPAuthorizationCredentials , HTTPBearer
from pwdlib import PasswordHash
from sqlmodel import Session

from app.database import get_session
from app.models.user import User

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY is missing from .env")

ALGORITHM = "HS256"
TOKEN_HOURS = 8

password_hash = PasswordHash.recommended()
bearer = HTTPBearer(auto_error=False)

def hash_password(password : str) -> str:
    return password_hash.hash(password)

def verify_password(password : str , hashed : str) -> bool:
    return password_hash.verify(password , hashed)

def create_token(user : User) -> str:
    expires = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=TOKEN_HOURS)
    return jwt.encode({"sub" : str(user.id) , "exp" : expires} , SECRET_KEY , algorithm=ALGORITHM)

def get_current_user(credentials : HTTPAuthorizationCredentials | None = Depends(bearer) , session : Session = Depends(get_session)) -> User:
    error = HTTPException(status_code=401 , detail="Please log in again")
    if credentials is None:
        raise error
    
    try:
        payload = jwt.decode(credentials.credentials , SECRET_KEY , algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError , KeyError , ValueError):
        raise error
    
    user = session.get(User , user_id)
    if user is None or user.status != "ACTIVE":
        raise error
    return user

def require_role(*roles : str):
    def check(user : User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403 , detail="Permission Denied")
        return user
    return check