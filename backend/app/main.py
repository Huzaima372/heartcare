import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import model_service
from .schemas import PatientInput, PredictionResponse

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("heartcare")

@asynccontextmanager
async def lifespan(_app):
    try:
        model_service.load_model()
    except Exception as exc:  # keep serving so /api/health can explain the problem
        log.error("Model failed to load: %s", exc)
    yield


app = FastAPI(
    lifespan=lifespan,
    title="HeartCare AI API",
    version="1.2.0",
    description="FastAPI service for the Heart Disease Prediction System (saved Random Forest pipeline).",
)

# CORS_ORIGINS: comma-separated frontend URLs, e.g.
#   https://heartcare-ai.vercel.app,https://your-domain.com
# Empty or "*" allows every origin (fine for a public, cookie-less API).
_raw = os.getenv("CORS_ORIGINS", "").strip()
allow_origins = ["*"] if _raw in ("", "*") else [o.strip().rstrip("/") for o in _raw.split(",") if o.strip()]
# Vercel preview deployments use generated *.vercel.app sub-domains.
allow_origin_regex = os.getenv("CORS_ORIGIN_REGEX", r"https://[a-zA-Z0-9-]+\.vercel\.app")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_origin_regex=allow_origin_regex or None,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"service": "HeartCare AI API", "status": "online", "docs": "/docs", "health": "/api/health"}


@app.get("/api/health")
def health():
    info = model_service.status()
    if not info["model_loaded"]:
        try:
            model_service.load_model()
            info = model_service.status()
        except Exception:
            info = model_service.status()
    body = {"status": "online" if info["model_loaded"] else "degraded", **info}
    return JSONResponse(body, status_code=200 if info["model_loaded"] else 503)


@app.get("/api/model-info")
def model_info():
    return model_service.model_metadata()


@app.post("/api/predict", response_model=PredictionResponse)
def make_prediction(patient: PatientInput):
    try:
        return model_service.predict(patient.model_dump())
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        log.exception("Prediction failed")
        raise HTTPException(status_code=500, detail=f"Prediction failed: {exc}") from exc
