import datetime

from sqlmodel import SQLModel , Field

class Message(SQLModel , table = True):
    id : int | None = Field(default=None , primary_key=True)
    student_id : int = Field(foreign_key="student.id")
    sender_id : int = Field(foreign_key="users.id")
    subject_id : int | None = Field(default=None , foreign_key="subject.id")
    semester : int | None = Field(default=None)
    kind : str = Field(max_length=10)
    title : str = Field(max_length=255)
    body : str = Field(max_length=2000)
    due_date : datetime.date | None = Field(default=None)
    created_at : datetime.datetime = Field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc))