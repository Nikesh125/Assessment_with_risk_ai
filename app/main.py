from fastapi import FastAPI
from app.database import create_db_and_tables
from app import models

app = FastAPI(title = "Student Assessment with Risk Prediction")

create_db_and_tables()

@app.get("/")
def home():
    return {"message" : "Home Page (Testing FastAPI)"}
