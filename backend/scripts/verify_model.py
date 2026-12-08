"""Check that the saved model loads and predicts with the installed packages.

Runs during the Render build (fails the deploy early if the model is broken).
    python scripts/verify_model.py
"""
from __future__ import annotations

import sys
import warnings
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import model_service  # noqa: E402

SAMPLE = {"age": 54, "sex": 1, "cp": 1, "trestbps": 120, "chol": 233, "fbs": 0, "restecg": 2,
          "thalach": 150, "exang": 1, "oldpeak": 1.2, "slope": 1, "ca": 0, "thal": 3}


def main() -> None:
    warnings.simplefilter("ignore")
    model_service.load_model()
    info = model_service.status()
    print(f"Model loaded: {info['model_file']} (scikit-learn {info['sklearn_version']}, "
          f"trained with {info['trained_with_sklearn']})")
    if info["version_warning"]:
        print("WARNING: scikit-learn version mismatch — install the version in requirements.txt")
    result = model_service.predict(SAMPLE)
    print(f"Sample prediction: {result['risk']} ({result['probability']}% chance of heart disease)")

    # Optional: re-check the notebook's test accuracy if the dataset is available.
    data = Path(__file__).resolve().parents[2] / "notebook" / "processed.cleveland.data"
    if data.exists():
        import pandas as pd
        from sklearn.model_selection import train_test_split

        cols = model_service.FEATURE_ORDER
        df = pd.read_csv(data, header=None, names=cols + ["num"], na_values="?")
        df["ca"] = df["ca"].fillna(df["ca"].median())
        df["thal"] = df["thal"].fillna(df["thal"].median())
        y = (df["num"] > 0).astype(int)
        _, x_test, _, y_test = train_test_split(df[cols], y, test_size=0.2, random_state=42)
        acc = (model_service.load_model().predict(x_test) == y_test).mean()
        print(f"Test accuracy on the notebook split: {acc:.4f} (notebook: 0.8852)")


if __name__ == "__main__":
    main()
