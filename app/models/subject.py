from sqlmodel import SQLModel, Field

class Subject(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    sub_id: str = Field(max_length=10, unique=True)
    name: str = Field(max_length=255)
    teacher_id: int = Field(foreign_key="teacher.id")
    status: str = Field(max_length=10, default="ACTIVE")