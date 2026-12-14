from sqlmodel import SQLModel , Field

class Student(SQLModel , table = True):
    id : int | None = Field(default=None , primary_key=True)
    s_id : str = Field(max_length=10 , unique=True)
    full_name : str = Field(max_length=255)
    email : str = Field(max_length=255 , unique=True)
    phone : str = Field(max_length=15)
    address : str = Field(max_length=255)
    faculty : str = Field(max_length=10 , default="BIT")
    semester : int | None = Field(default=None)
    status : str = Field(max_length=10 , default="ENROLLED") 