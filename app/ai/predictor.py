from pathlib import Path
import joblib
import numpy as np

MODEL_PATH = Path(__file__).parent / "student_risk_model.joblib"

_model = None

def _load_model():
    global _model
    if _model is None:
        if not MODEL_PATH.exists():
            raise FileNotFoundError(
                f"Model file not found at {MODEL_PATH}. "
                "Make sure student_risk_model.joblib is inside app/ai/"
            )
        _model = joblib.load(MODEL_PATH)
    return _model


def predict_overall(
    attendance_percentage: float,
    midterm_score: float,
    final_exam_score: float
) -> float:

    model = _load_model()

    import pandas as pd
    features = pd.DataFrame([[
        attendance_percentage,
        midterm_score,
        final_exam_score
    ]], columns=["attendance_percentage", "midterm_score", "final_exam_score"])

    prediction = model.predict(features)[0]

    return float(np.clip(prediction, 0, 100))

def is_at_risk(
    attendance_percentage: float,
    midterm_score: float,
    final_exam_score: float,
    threshold: float = 40.0
) -> dict:
    
    predicted = predict_overall(attendance_percentage, midterm_score, final_exam_score)

    return {
        "predicted_overall": round(predicted, 2),
        "at_risk": predicted < threshold,
        "threshold": threshold,
        "message": (
            f"Student is at risk of failing (predicted {predicted:.1f}%). "
            "Consider extra classes / support."
            if predicted < threshold
            else f"Student is on track (predicted {predicted:.1f}%)."
        )
    }
