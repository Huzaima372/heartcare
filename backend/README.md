# HeartCare AI — Backend (Render)

FastAPI service that loads the saved notebook pipeline `models/heart_disease_model.pkl`.

- Build: `pip install -r requirements.txt && python scripts/verify_model.py`
- Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Health check: `/api/health` (503 if the model failed to load)
- Env: `PYTHON_VERSION=3.12.8`, `CORS_ORIGINS=https://your-app.vercel.app` (empty or `*` = allow all)

`scikit-learn` is pinned to **1.8.0**, the version the model was saved with. Keep it.

Endpoints: `GET /`, `GET /api/health`, `GET /api/model-info`, `POST /api/predict`, docs at `/docs`.
