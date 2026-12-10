from fastapi import FastAPI
from app.database import create_db_and_tables
from app import models
from app.routes.teacher import router as teacher_router
from app.routes.student import router as student_router
from app.routes.subject import router as subject_router
from app.routes.enrollment import router as enrollment_router
from app.routes.attendance import router as attendance_router
from app.routes.grade import router as grade_router

app = FastAPI(title = "Student Assessment with Risk Prediction")

create_db_and_tables()

app.include_router(teacher_router)
app.include_router(student_router)
app.include_router(subject_router)
app.include_router(enrollment_router)
app.include_router(attendance_router)   
app.include_router(grade_router)   

@app.get("/")
def home():
    return {"message" : "Home Page (Testing FastAPI)"}
