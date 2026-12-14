from sqlmodel import SQLModel, Field

class Subject(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    sub_id: str = Field(max_length=10, unique=True)
    name: str = Field(max_length=255)
    faculty : str = Field(max_length=10 , default="BIT")
    semester: int = Field(default=1)
    teacher_id: int | None = Field(default=None , foreign_key="teacher.id")
