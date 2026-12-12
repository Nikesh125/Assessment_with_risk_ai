import datetime

from sqlmodel import SQLModel


class AttendanceMark(SQLModel):
    student_id : int
    status : str


class BulkAttendance(SQLModel):
    subject_id : int
    attendance_date : datetime.date
    marks : list[AttendanceMark]