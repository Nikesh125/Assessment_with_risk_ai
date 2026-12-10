import datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import SQLModel , Field

class Attendance(SQLModel , table = True):
    __table_args__ = (UniqueConstraint("student_id" , "subject_id" , "attendance_date") ,)

    id : int | None = Field(default=None , primary_key=True)
    student_id : int = Field(foreign_key="student.id")
    subject_id : int = Field(foreign_key="subject.id")
    attendance_date : datetime.date = Field(default_factory=datetime.date.today)
    status : str = Field(max_length=10 , default="PRESENT")   # PRESENT / ABSENT / LATE