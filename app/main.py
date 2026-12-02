from fastapi import FastAPI

app = FastAPI(title = "Student Assessment with Risk Prediction")

@app.get("/")
def home():
    return {"message" : "Home Page (Testing FastAPI)"}

@app.get("/hello/{name}")
def greetMe(name : str):
    return {"message" : f"Hello, {name}"}