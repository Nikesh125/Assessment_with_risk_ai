from sqlmodel import SQLModel , Field

class Enrollment(SQLModel , table=True):
    student_id : int = Field(foreign_key="student.id" , primary_key=True)
    subject_id : int = Field(foreign_key="subject.id" , primary_key=True)
    is_active : bool = Field(default=True)
