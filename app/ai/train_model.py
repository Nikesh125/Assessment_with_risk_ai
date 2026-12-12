"""
One-time training script for the student risk model.
Run this only when you want to retrain (e.g. with new data).

Usage:
    python -m app.ai.train_model
    or
    python app/ai/train_model.py
"""

from pathlib import Path
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score, mean_squared_error
import joblib

# Paths
DATA_PATH = Path(__file__).parent.parent.parent / "data" / "student_performance_final.csv"
# Fallback if data is in the same folder
if not DATA_PATH.exists():
    DATA_PATH = Path(__file__).parent / "student_performance_final.csv"

MODEL_PATH = Path(__file__).parent / "student_risk_model.joblib"


def train():
    print(f"Loading data from: {DATA_PATH}")
    df = pd.read_csv(DATA_PATH)

    X = df[["attendance_percentage", "midterm_score", "final_exam_score"]]
    y = df["overall_percentage"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    model = LinearRegression()
    model.fit(X_train, y_train)

    preds = model.predict(X_test)
    mae = mean_absolute_error(y_test, preds)
    r2 = r2_score(y_test, preds)
    rmse = np.sqrt(mean_squared_error(y_test, preds))

    print(f"MAE  : {mae:.3f}")
    print(f"RMSE : {rmse:.3f}")
    print(f"R²   : {r2:.4f}")
    print("Coefficients:", dict(zip(X.columns, model.coef_.round(4))))

    joblib.dump(model, MODEL_PATH)
    print(f"\nModel saved → {MODEL_PATH}")


if __name__ == "__main__":
    train()
