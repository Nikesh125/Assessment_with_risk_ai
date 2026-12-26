from getpass import getpass

from sqlmodel import Session , select

from app.database import create_db_and_tables , engine
from app.models import User
from app.security import hash_password

create_db_and_tables()

with Session(engine) as session:
    if session.exec(select(User).where(User.role == "ADMIN")).first():
        raise SystemExit
    
email = input("Admin email: ").strip().lower()
password = getpass("Admin password: ")
if not email or len(password) < 8:
    raise SystemExit("Email is required and password needs at least 8 characters")

with Session(engine) as session:
    if session.exec(select(User).where(User.email == email)).first():
        raise SystemExit("That email already has an account")
    session.add(User(email=email , password_hash=hash_password(password) , role="ADMIN" , status="ACTIVE"))
    session.commit()
print("Admin created")