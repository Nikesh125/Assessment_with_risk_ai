import re
from typing import Literal

from pydantic import field_validator
from sqlmodel import Field , SQLModel

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
PHONE_RE = re.compile(r"^(\+\d{7,14}|\d{7,15})$")
ID_RE = re.compile(r"^[A-Za-z0-9]{1,10}$")

class RegisterData(SQLModel):
    role : Literal["STUDENT" , "TEACHER"]
    record_id : str = Field(max_length=10)
    email : str = Field(max_length=255)
    password : str = Field(min_length=8 , max_length=128)
    full_name : str = Field(min_length=1 , max_length=255)
    faculty : Literal["BIT" , "BCA" , "BE" , "BScCSIT"] = "BIT"
    phone : str = Field(min_length=1 , max_length=15)
    address : str = Field(min_length=1 , max_length=255)

    @field_validator("record_id")
    @classmethod
    def check_record_id(cls , value : str) -> str:
        value = value.strip()
        if not ID_RE.match(value):
            raise ValueError("ID can only have letters and numbers")
        return value.upper()

    @field_validator("email")
    @classmethod
    def check_email(cls , value : str) -> str:
        value = value.strip()
        if not EMAIL_RE.match(value):
            raise ValueError("Enter a valid email address")
        return value

    @field_validator("phone")
    @classmethod
    def check_phone(cls , value : str) -> str:
        value = value.strip()
        if not PHONE_RE.match(value):
            raise ValueError("Phone must be 7 to 15 digits (a + may start it)")
        return value

    @field_validator("full_name" , "address")
    @classmethod
    def not_blank(cls , value : str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value

class LoginData(SQLModel):
    email : str
    password : str