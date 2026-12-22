from fastapi import FastAPI
from app.database import create_db_and_tables
from app import models
from app.routes.auth import router as auth_router
from app.routes.teacher import router as teacher_router
from app.routes.student import router as student_router
from app.routes.subject import router as subject_router
from app.routes.enrollment import router as enrollment_router
from app.routes.attendance import router as attendance_router
from app.routes.grade import router as grade_router
from app.routes.semester import router as semester_router
from app.routes.user import router as user_router
from app.routes.risk import router as risk_router
from app.routes.dashboard import router as dashboard_router
from app.routes.message import router as message_router
from app.ai.predictor import predict_overall


from fastapi.middleware.cors import CORSMiddleware  

app = FastAPI(title = "Student Assessment with Risk Prediction")

app.add_middleware(
    CORSMiddleware,
    allow_origins = ["http://localhost:5173" , "http://127.0.0.1:5173"],
    allow_methods = ["*"],
    allow_headers = ["*"]
)

predict_overall(0 , 0 , 0)
create_db_and_tables()

app.include_router(teacher_router)
app.include_router(student_router)
app.include_router(subject_router)
app.include_router(enrollment_router)
app.include_router(attendance_router)   
app.include_router(grade_router)
app.include_router(semester_router)   
app.include_router(user_router)
app.include_router(risk_router)
app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(message_router)

@app.get("/")
def home():
    return {"message" : "Home Page (Testing FastAPI)"}
