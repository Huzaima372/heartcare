# HeartCare AI — Heart Disease Prediction (Vercel + Render)

Full-stack heart disease risk prediction: **React + Vite** frontend (Vercel) and
**FastAPI** backend (Render) serving your **saved notebook model**
`heart_disease_model.pkl` (MinMaxScaler + OneHotEncoder + RandomForest, 200 trees).
Nothing is retrained: the backend loads the exact pipeline from the notebook.

```
heartcare/
├── backend/                     → Render
│   ├── app/main.py              API routes, CORS, health
│   ├── app/model_service.py     loads the .pkl once, predicts
│   ├── app/schemas.py           strict input validation
│   ├── models/                  heart_disease_model.pkl + metrics + feature importance
│   ├── scripts/verify_model.py  runs in the Render build: fails early if the model can't load
│   ├── requirements.txt         scikit-learn==1.8.0 (the version the model was saved with)
│   └── .python-version          3.12.8
├── frontend/                    → Vercel
│   ├── src/main.jsx · api.js · data.js · styles.css
│   ├── vite.config.js
│   └── vercel.json
├── notebook/                    original notebook + Cleveland data
├── render.yaml                  Render Blueprint
└── docker-compose.yml           optional local run
```

## What was fixed

| Issue | Fix |
|---|---|
| `scikit-learn>=1.7,<2` — Render could install a different version than the one that saved the model (1.8.0), which can break or silently change a pickled Random Forest | Pinned `scikit-learn==1.8.0`, NumPy 2.x, Python 3.12.8. The build runs `verify_model.py`, which loads the model, predicts, and checks the notebook's test accuracy (88.52%). |
| Invalid categories (e.g. `thal = 4`) were accepted and silently ignored by the encoder | Strict validation: only the values the model was trained on |
| Integer inputs vs. float training data | Inputs are converted to float, exactly like the training data |
| `/api/health` always returned 200, even with a broken model | Returns 503 with the reason, so Render won't mark a broken deploy healthy |
| CORS defaulted to localhost only; `backend/.env.example` used the wrong variable name | `CORS_ORIGINS` (empty/`*` = all) + `*.vercel.app` previews by default |
| Two different `render.yaml` files | One root Blueprint |
| No `vite.config.js`; build tools listed as runtime dependencies | Proper Vite config and `devDependencies` |
| Refresh or Back button always returned to Home | URL-based pages (`/#/predict`, `/#/analytics` …) |
| Empty number fields were sent as `0`; 422 errors showed `[object Object]` | Client-side validation with per-field messages; readable server errors |
| No handling for Render's free-plan cold start | 75 s timeout, automatic retries, "waking up" notices, API status badge |
| Big number in the result was ambiguous for low-risk results | Gauge labelled "Estimated chance of heart disease" + both probabilities |
| History could crash the app if storage was corrupted; no way to view or clear it | Safe storage + session history table with **Clear history** |
| Unicode heart / ASCII ECG in the hero, missing favicon link, "Thalium" typo | SVG artwork, favicon, corrected labels |

---

## 1. Push to GitHub

```bash
cd heartcare
git init && git add . && git commit -m "HeartCare AI"
git branch -M main
git remote add origin https://github.com/<you>/heartcare-ai.git
git push -u origin main
```

The `.pkl` file (1.5 MB) is committed on purpose: Render needs it.

## 2. Backend on Render

1. https://dashboard.render.com → **New → Blueprint** → select the repo → **Apply**.
   (`render.yaml` creates `heartcare-ai-api` with root directory `backend`.)
2. The build log should end with:
   ```
   Model loaded: heart_disease_model.pkl (scikit-learn 1.8.0, trained with 1.8.0)
   Sample prediction: Low Risk (16.0% chance of heart disease)
   ```
3. Check `https://heartcare-ai-api.onrender.com/api/health` → `"model_loaded": true`.

<details><summary>Manual Web Service instead of Blueprint</summary>

- Root Directory: `backend` · Runtime: Python
- Build: `pip install -r requirements.txt && python scripts/verify_model.py`
- Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Health Check Path: `/api/health`
- Env: `PYTHON_VERSION=3.12.8`, `CORS_ORIGINS=*`
</details>

## 3. Frontend on Vercel

1. https://vercel.com/new → import the same repo.
2. **Root Directory: `frontend`** (Vite is detected; settings also come from `vercel.json`).
3. Environment variable: `VITE_API_URL` = your Render URL, e.g.
   `https://heartcare-ai-api.onrender.com` (no trailing slash).
4. **Deploy.** If you change `VITE_API_URL` later, redeploy, because it is built into the site.

## 4. Restrict CORS (recommended)

In Render → Environment: `CORS_ORIGINS=https://your-app.vercel.app`.
Vercel preview URLs (`*.vercel.app`) are allowed by default through `CORS_ORIGIN_REGEX`;
set it to an empty value to turn that off.

---

## Local development

```bash
# Backend
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python scripts/verify_model.py       # optional sanity check
uvicorn app.main:app --reload --port 8000     # docs: http://localhost:8000/docs

# Frontend (new terminal)
cd frontend
npm install
npm run dev                          # http://localhost:5173
```

Or run both with Docker: `docker compose up --build`.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | 200 when the model is loaded, 503 with `error` otherwise |
| GET | `/api/model-info` | Notebook metrics, feature importance, versions |
| POST | `/api/predict` | 13 features → `prediction`, `risk`, `probability` (% chance of disease), `low_risk_probability`, `confidence`, `processing_time_ms` |

Accepted values: `sex`, `fbs`, `exang` ∈ {0,1} · `cp` ∈ {1–4} · `restecg` ∈ {0,1,2} ·
`slope` ∈ {1,2,3} · `ca` ∈ {0–3} · `thal` ∈ {3,6,7} · age 1–120 · trestbps 50–260 ·
chol 50–700 · thalach 50–260 · oldpeak 0–10.

## Notes

- **Render free plan** sleeps after 15 minutes idle; the first request then takes
  about 30–60 s. The site shows "Waking server…" and retries automatically.
- **Retraining:** if you ever retrain in Colab, update `scikit-learn==` in
  `requirements.txt` to the version Colab used (`import sklearn; sklearn.__version__`).

## Medical disclaimer

This is an educational machine-learning application. It is not a medical device and
must not be used as a substitute for professional diagnosis or treatment.
