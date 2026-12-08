from pydantic import BaseModel, ConfigDict, Field, field_validator

# Category values the saved OneHotEncoder was fitted on (UCI Cleveland coding).
# Anything else would be silently ignored by the encoder, so it is rejected here.
ALLOWED = {
    "sex": {0, 1},
    "fbs": {0, 1},
    "exang": {0, 1},
    "cp": {1, 2, 3, 4},
    "restecg": {0, 1, 2},
    "slope": {1, 2, 3},
    "ca": {0, 1, 2, 3},
    "thal": {3, 6, 7},
}


class PatientInput(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "example": {
                "age": 54, "sex": 1, "cp": 1, "trestbps": 120, "chol": 233, "fbs": 0,
                "restecg": 2, "thalach": 150, "exang": 1, "oldpeak": 1.2, "slope": 1, "ca": 0, "thal": 3,
            }
        },
    )

    age: float = Field(..., ge=1, le=120, description="Age in years")
    sex: int = Field(..., description="1 = male, 0 = female")
    cp: int = Field(..., description="Chest pain: 1 typical, 2 atypical, 3 non-anginal, 4 asymptomatic")
    trestbps: float = Field(..., ge=50, le=260, description="Resting blood pressure (mm Hg)")
    chol: float = Field(..., ge=50, le=700, description="Serum cholesterol (mg/dL)")
    fbs: int = Field(..., description="Fasting blood sugar > 120 mg/dL (1 yes, 0 no)")
    restecg: int = Field(..., description="Resting ECG: 0 normal, 1 ST-T abnormality, 2 LVH")
    thalach: float = Field(..., ge=50, le=260, description="Maximum heart rate achieved (bpm)")
    exang: int = Field(..., description="Exercise-induced angina (1 yes, 0 no)")
    oldpeak: float = Field(..., ge=0, le=10, description="ST depression induced by exercise")
    slope: int = Field(..., description="Slope of peak exercise ST: 1 up, 2 flat, 3 down")
    ca: int = Field(..., description="Major vessels coloured by fluoroscopy (0–3)")
    thal: int = Field(..., description="Thallium test: 3 normal, 6 fixed defect, 7 reversible defect")

    @field_validator(*ALLOWED.keys())
    @classmethod
    def _check_category(cls, value: int, info):
        allowed = ALLOWED[info.field_name]
        if value not in allowed:
            raise ValueError(f"must be one of {sorted(allowed)}")
        return value


class PredictionResponse(BaseModel):
    prediction: int
    risk: str
    probability: float  # chance of heart disease, %
    low_risk_probability: float
    confidence: float
    processing_time_ms: float
