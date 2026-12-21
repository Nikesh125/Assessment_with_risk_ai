import re

from fastapi import HTTPException

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
PHONE_RE = re.compile(r"^(\+\d{7,14}|\d{7,15})$")
ID_RE = re.compile(r"^[A-Za-z0-9]{1,10}$")
FACULTIES = {"BIT" , "BCA" , "BE" , "BScCSIT"}

def bad(message : str):
    raise HTTPException(status_code=422 , detail=message)

def clean_person(data : dict , code_field : str , is_new : bool) -> dict:
    """Checks and tidies the fields an admin can send for a student or teacher.
    `data` only has to hold the fields being changed (for a PUT)."""
    data = dict(data)
    data.pop("id" , None)
    for field in ("full_name" , "address" , "phone" , "email" , code_field):
        if field in data and isinstance(data[field] , str):
            data[field] = data[field].strip()
    if is_new:
        for field in (code_field , "full_name" , "email" , "phone" , "address"):
            if not data.get(field):
                bad(f"{field} is required")
    if code_field in data:
        if not ID_RE.match(data[code_field]):
            bad("ID can only have letters and numbers (max 10)")
        data[code_field] = data[code_field].upper()
    if "email" in data:
        if not EMAIL_RE.match(data["email"]):
            bad("Enter a valid email address")
        data["email"] = data["email"].lower()
    if "phone" in data and not PHONE_RE.match(data["phone"]):
        bad("Phone must be 7 to 15 digits (a + may start it)")
    for field in ("full_name" , "address"):
        if field in data and not data[field]:
            bad(f"{field} cannot be blank")
    if "faculty" in data and data["faculty"] not in FACULTIES:
        bad("Faculty must be BIT, BCA, BE or BScCSIT")
    if "semester" in data and data["semester"] is not None and data["semester"] not in range(1 , 9):
        bad("Semester must be from 1 to 8")
    return data

def clean_subject(data : dict , is_new : bool) -> dict:
    data = dict(data)
    data.pop("id" , None)
    for field in ("sub_id" , "name"):
        if field in data and isinstance(data[field] , str):
            data[field] = data[field].strip()
    if is_new:
        for field in ("sub_id" , "name"):
            if not data.get(field):
                bad(f"{field} is required")
    if "sub_id" in data:
        if not ID_RE.match(data["sub_id"]):
            bad("Subject ID can only have letters and numbers (max 10)")
        data["sub_id"] = data["sub_id"].upper()
    if "name" in data and not data["name"]:
        bad("Subject name cannot be blank")
    if "faculty" in data and data["faculty"] not in FACULTIES:
        bad("Faculty must be BIT, BCA, BE or BScCSIT")
    return data