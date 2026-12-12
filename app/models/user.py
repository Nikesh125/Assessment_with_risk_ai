from sqlmodel import SQLModel , Field

class User(SQLModel , table = True):
    __tablename__ = "users"

    id : int | None = Field(default=None , primary_key=True)
    email : str = Field(max_length=255 , unique=True)
    password_hash : str = Field(max_length=255)
    role : str = Field(max_length=10)                             
    status : str = Field(max_length=10 , default="PENDING")        
    student_id : int | None = Field(default=None , foreign_key="student.id" , unique=True)
    teacher_id : int | None = Field(default=None , foreign_key="teacher.id" , unique=True)