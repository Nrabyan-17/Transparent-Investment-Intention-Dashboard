import json
import math
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from src.kbs.rules import apply_kbs_rules, get_rules_by_category


PROJECT_ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = PROJECT_ROOT / "models"
DATA_DIR = PROJECT_ROOT / "data" / "processed"


class PredictionRequest(BaseModel):
    features: dict[str, float]


class PredictionResponse(BaseModel):
    predicted_label: str
    predicted_idx: int
    confidence: float
    probabilities: dict[str, float]


class ShapFeature(BaseModel):
    feature: str
    value: float
    shap_value: float
    direction: str


class ShapResponse(BaseModel):
    predicted_label: str
    expected_value: float
    top_features: list[ShapFeature]


class KBSRule(BaseModel):
    rule_id: str
    category: str
    finding: str
    implication: str
    reference: str


class KBSResponse(BaseModel):
    total_rules: int
    triggered_count: int
    rules: list[KBSRule]
    by_category: dict[str, list[KBSRule]]


def load_runtime() -> dict[str, Any]:
    metadata_path = MODEL_DIR / "model_metadata.json"
    train_data_path = DATA_DIR / "X_train.csv"
    required_paths = [
        MODEL_DIR / "best_model.pkl",
        MODEL_DIR / "label_encoder.pkl",
        MODEL_DIR / "shap_explainer.pkl",
        metadata_path,
        train_data_path,
    ]
    missing_paths = [str(path) for path in required_paths if not path.is_file()]
    if missing_paths:
        raise FileNotFoundError(f"Required model files are missing: {', '.join(missing_paths)}")

    with metadata_path.open(encoding="utf-8") as file:
        metadata = json.load(file)

    feature_names = metadata.get("feature_names")
    if not isinstance(feature_names, list) or not feature_names:
        raise ValueError("model_metadata.json must contain a non-empty feature_names list")
    if len(feature_names) != len(set(feature_names)):
        raise ValueError("model_metadata.json contains duplicate feature names")

    model = joblib.load(MODEL_DIR / "best_model.pkl")
    label_encoder = joblib.load(MODEL_DIR / "label_encoder.pkl")
    shap_explainer = joblib.load(MODEL_DIR / "shap_explainer.pkl")
    training_features = pd.read_csv(train_data_path)
    expected_classes = np.arange(len(label_encoder.classes_))

    if training_features.columns.tolist() != feature_names:
        raise ValueError("Training feature columns do not match model_metadata.json")
    if getattr(model, "n_features_in_", len(feature_names)) != len(feature_names):
        raise ValueError("Model feature count does not match model_metadata.json")
    if not np.array_equal(getattr(model, "classes_", []), expected_classes):
        raise ValueError("Model classes do not match the label encoder ordering")

    return {
        "model": model,
        "label_encoder": label_encoder,
        "shap_explainer": shap_explainer,
        "feature_names": feature_names,
        "feature_defaults": {
            name: float(training_features[name].median()) for name in feature_names
        },
        "label_names": [str(label) for label in label_encoder.classes_],
        "model_name": metadata.get("best_model", "Investment intention model"),
    }


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.runtime = load_runtime()
    yield
    app.state.runtime = None


app = FastAPI(
    title="Transparent Investment Intention API",
    description="Backend API for investment intention prediction and explanations.",
    version="1.0.0",
    lifespan=lifespan,
)

frontend_origin = os.getenv("FRONTEND_ORIGIN")
allowed_frontend_origins = (
    [origin.strip() for origin in frontend_origin.split(",") if origin.strip()]
    if frontend_origin
    else ["http://localhost:3000", "http://127.0.0.1:3000"]
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_frontend_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def get_runtime(request: Request) -> dict[str, Any]:
    runtime = getattr(request.app.state, "runtime", None)
    if runtime is None:
        raise HTTPException(status_code=503, detail="Model runtime is not ready")
    return runtime


def ordered_features(features: dict[str, float], runtime: dict[str, Any]) -> pd.DataFrame:
    expected = runtime["feature_names"]
    if any(not math.isfinite(value) for value in features.values()):
        raise HTTPException(
            status_code=422,
            detail="Feature values must be finite numbers",
        )
    missing = sorted(set(expected) - features.keys())
    unknown = sorted(features.keys() - set(expected))
    if missing or unknown:
        raise HTTPException(
            status_code=422,
            detail={"missing_features": missing, "unknown_features": unknown},
        )
    return pd.DataFrame([{name: features[name] for name in expected}], columns=expected)


def predict(features: pd.DataFrame, runtime: dict[str, Any]) -> dict[str, Any]:
    predicted_idx = int(runtime["model"].predict(features)[0])
    probabilities = runtime["model"].predict_proba(features)[0]
    label_names = runtime["label_names"]
    if predicted_idx < 0 or predicted_idx >= len(label_names):
        raise ValueError(f"Model returned an unknown class index: {predicted_idx}")
    return {
        "predicted_label": label_names[predicted_idx],
        "predicted_idx": predicted_idx,
        "confidence": float(probabilities[predicted_idx]),
        "probabilities": {
            label_names[index]: float(probability)
            for index, probability in enumerate(probabilities)
        },
    }


@app.get("/api/v1/health")
def health(request: Request) -> dict[str, str]:
    get_runtime(request)
    return {"status": "ok"}


@app.get("/api/v1/metadata")
def metadata(request: Request) -> dict[str, Any]:
    runtime = get_runtime(request)
    return {
        "model_name": runtime["model_name"],
        "feature_names": runtime["feature_names"],
        "feature_defaults": runtime["feature_defaults"],
        "label_names": runtime["label_names"],
    }


@app.post("/api/v1/predict", response_model=PredictionResponse)
def predict_endpoint(
    payload: PredictionRequest, request: Request
) -> dict[str, Any]:
    runtime = get_runtime(request)
    features = ordered_features(payload.features, runtime)
    return predict(features, runtime)


@app.post("/api/v1/explanations/shap", response_model=ShapResponse)
def shap_endpoint(payload: PredictionRequest, request: Request) -> dict[str, Any]:
    runtime = get_runtime(request)
    features = ordered_features(payload.features, runtime)
    prediction = predict(features, runtime)

    shap_values = runtime["shap_explainer"].shap_values(features)
    predicted_idx = prediction["predicted_idx"]
    if isinstance(shap_values, list):
        values = np.asarray(shap_values[predicted_idx])[0]
    else:
        values = np.asarray(shap_values)
        if values.ndim == 3:
            values = values[0, :, predicted_idx]
        elif values.ndim == 2:
            values = values[0]
        else:
            raise ValueError(f"Unsupported SHAP output shape: {values.shape}")

    expected_values = np.asarray(runtime["shap_explainer"].expected_value)
    expected_value = (
        float(expected_values[predicted_idx])
        if expected_values.ndim > 0
        else float(expected_values)
    )
    top_indices = np.argsort(np.abs(values))[::-1][:10]
    return {
        "predicted_label": prediction["predicted_label"],
        "expected_value": expected_value,
        "top_features": [
            {
                "feature": runtime["feature_names"][index],
                "value": float(features.iloc[0, index]),
                "shap_value": float(values[index]),
                "direction": "up" if values[index] > 0 else "down",
            }
            for index in top_indices
        ],
    }


@app.post("/api/v1/explanations/kbs", response_model=KBSResponse)
def kbs_endpoint(payload: PredictionRequest, request: Request) -> dict[str, Any]:
    runtime = get_runtime(request)
    features = ordered_features(payload.features, runtime)
    triggered_rules = apply_kbs_rules(features.iloc[0])
    return {
        "total_rules": 15,
        "triggered_count": len(triggered_rules),
        "rules": triggered_rules,
        "by_category": get_rules_by_category(triggered_rules),
    }