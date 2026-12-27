"""Small local FastAPI wrapper around the trained ScrapConnect classifier."""
from contextlib import asynccontextmanager
import io, json
from pathlib import Path

import torch
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from torchvision import transforms
from torchvision.models import mobilenet_v2
from torch import nn

BASE = Path(__file__).resolve().parents[1]
ARTIFACTS = BASE / "models" / "mobilenetv2-five-class"
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
SUPPORTED_TYPES = {
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}

def load_classifier():
    mapping = json.loads((ARTIFACTS / "class_mapping.json").read_text(encoding="utf-8"))["index_to_class"]
    config = json.loads((ARTIFACTS / "preprocessing.json").read_text(encoding="utf-8"))
    if mapping != config["classes"] or len(mapping) != 5:
        raise RuntimeError("Model class mapping and preprocessing configuration do not match")
    model = mobilenet_v2(weights=None)
    model.classifier[1] = nn.Linear(model.last_channel, len(mapping))
    checkpoint = torch.load(ARTIFACTS / "best_model.pth", map_location="cpu", weights_only=True)
    model.load_state_dict(checkpoint["state_dict"])
    model.eval()
    preprocess = transforms.Compose([
        transforms.Resize(tuple(config["input_size"])),
        transforms.ToTensor(),
        transforms.Normalize(config["normalization"]["mean"], config["normalization"]["std"]),
    ])
    return model, mapping, preprocess

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.classifier, app.state.classes, app.state.preprocess = load_classifier()
    yield

app = FastAPI(title="ScrapConnect AI Classifier", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_credentials=True, allow_methods=["GET", "POST"], allow_headers=["*"])

@app.get("/health")
def health(request: Request):
    return {"status": "ok", "model": "MobileNetV2", "classes": request.app.state.classes}

@app.post("/predict")
async def predict(request: Request, file: UploadFile = File(...)):
    if file.content_type not in SUPPORTED_TYPES:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, or WebP image")
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds the 8 MiB limit")
    expected_format = SUPPORTED_TYPES[file.content_type]
    try:
        with Image.open(io.BytesIO(data)) as source:
            detected_format = source.format
            source.verify()
        if detected_format != expected_format:
            raise HTTPException(status_code=400, detail="Uploaded file does not match its declared image type")
        with Image.open(io.BytesIO(data)) as source:
            image = source.convert("RGB")
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=400, detail="Uploaded file is not a readable image")
    try:
        tensor = request.app.state.preprocess(image).unsqueeze(0)
        with torch.inference_mode():
            probabilities = torch.softmax(request.app.state.classifier(tensor), dim=1)[0].tolist()
        index = max(range(len(probabilities)), key=probabilities.__getitem__)
        return {"category": request.app.state.classes[index], "confidence": round(probabilities[index] * 100, 2), "probabilities": {name: round(prob * 100, 4) for name, prob in zip(request.app.state.classes, probabilities)}}
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Prediction failed") from exc
