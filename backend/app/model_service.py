"""Loads the saved notebook pipeline (heart_disease_model.pkl) and serves predictions."""
from __future__ import annotations

import json
import logging
import pickle
import time
import warnings
from pathlib import Path

import pandas as pd

log = logging.getLogger("heartcare.model")

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = BASE_DIR / "models" / "heart_disease_model.pkl"
METRICS_PATH = BASE_DIR / "models" / "model_metrics.json"
FEATURES_PATH = BASE_DIR / "models" / "feature_importance.json"

# Column order the pipeline was fitted with (model.feature_names_in_)
FEATURE_ORDER = [
    "age", "sex", "cp", "trestbps", "chol", "fbs", "restecg",
    "thalach", "exang", "oldpeak", "slope", "ca", "thal",
]

# The model was pickled with this scikit-learn version (see requirements.txt).
TRAINED_SKLEARN_VERSION = "1.8.0"

_model = None
_load_error: str | None = None
_version_warning: str | None = None


def load_model():
    """Load once at startup. Raises if the file is missing or incompatible."""
    global _model, _load_error, _version_warning
    if _model is not None:
        return _model
    if not MODEL_PATH.exists():
        _load_error = f"Saved model not found: {MODEL_PATH.name}"
        raise FileNotFoundError(_load_error)
    try:
        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always")
            with MODEL_PATH.open("rb") as fh:
                model = pickle.load(fh)
        mismatches = [w for w in caught if type(w.message).__name__ == "InconsistentVersionWarning"]
        if mismatches:
            _version_warning = str(mismatches[0].message).split(" This might")[0]
            log.warning(
                "scikit-learn version differs from the one used for training (%d estimators). "
                "Install scikit-learn==%s from requirements.txt.",
                len(mismatches), TRAINED_SKLEARN_VERSION,
            )
        if not hasattr(model, "predict_proba"):
            raise TypeError("Loaded object is not a classifier with predict_proba().")
        _model = model
        _load_error = None
        log.info("Loaded %s (%s)", MODEL_PATH.name, type(model).__name__)
        return _model
    except Exception as exc:
        _load_error = f"Could not load {MODEL_PATH.name}: {exc}"
        raise


def status() -> dict:
    import sklearn

    return {
        "model_loaded": _model is not None,
        "model_file": MODEL_PATH.name,
        "sklearn_version": sklearn.__version__,
        "trained_with_sklearn": TRAINED_SKLEARN_VERSION,
        "version_warning": _version_warning,
        "error": _load_error,
    }


def predict(payload: dict) -> dict:
    model = load_model()
    start = time.perf_counter()
    # The notebook trained on float64 columns (UCI data), so send floats too.
    row = {key: float(payload[key]) for key in FEATURE_ORDER}
    frame = pd.DataFrame([row], columns=FEATURE_ORDER)
    proba = model.predict_proba(frame)[0]
    classes = [int(c) for c in getattr(model, "classes_", [0, 1])]
    p_disease = float(proba[classes.index(1)])
    label = int(model.predict(frame)[0])
    elapsed = (time.perf_counter() - start) * 1000
    return {
        "prediction": label,
        "risk": "High Risk" if label == 1 else "Low Risk",
        "probability": round(p_disease * 100, 1),
        "low_risk_probability": round((1 - p_disease) * 100, 1),
        "confidence": round(max(p_disease, 1 - p_disease) * 100, 1),
        "processing_time_ms": round(elapsed, 2),
    }


def model_metadata() -> dict:
    metrics = json.loads(METRICS_PATH.read_text()) if METRICS_PATH.exists() else {}
    features = json.loads(FEATURES_PATH.read_text()) if FEATURES_PATH.exists() else []
    return {
        "metrics": metrics,
        "feature_importance": features,
        "features": FEATURE_ORDER,
        **status(),
    }
