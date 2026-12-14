from typing import Literal

from sqlmodel import Field , SQLModel

class RegisterData(SQLModel):
    role : Literal["STUDENT" , "TEACHER"]
    record_id : str = Field(max_length=10)
    email : str = Field(max_length=255)
    password : str = Field(min_length=8 , max_length=128)
    full_name : str = Field(min_length=1 , max_length=255)
    faculty : Literal["BIT" , "BCA" , "BE" , "BScCSIT"] = "BIT"
    phone : str = Field(min_length=1 , max_length=15)
    address : str = Field(min_length=1 , max_length=255)

class LoginData(SQLModel):
    email : str
    password : str