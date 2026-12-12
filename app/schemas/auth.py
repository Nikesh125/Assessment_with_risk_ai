from typing import Literal

from sqlmodel import Field , SQLModel

class RegisterData(SQLModel):
    role : Literal["STUDENT" , "TEACHER"]
    record_id : str = Field(max_length=10)
    email : str = Field(max_length=255)
    password : str = Field(min_length=8 , max_length=128)

class LoginData(SQLModel):
    email : str
    password : str