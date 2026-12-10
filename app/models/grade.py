import datetime

from sqlmodel import SQLModel , Field

class Grade(SQLModel , table = True):
    student_id : int = Field(foreign_key="student.id" , primary_key=True)
    subject_id : int = Field(foreign_key="subject.id" , primary_key=True)
    midterm_marks : float | None = Field(default=None)
    final_marks : float | None = Field(default=None)
    graded_by : int | None = Field(default=None , foreign_key="teacher.id")
    graded_at : datetime.datetime = Field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc))

