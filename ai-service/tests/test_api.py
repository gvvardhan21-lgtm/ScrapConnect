import io
from pathlib import Path
import sys
from fastapi.testclient import TestClient
from PIL import Image
import pytest
AI_SERVICE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_SERVICE))
from app.main import app

@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client

def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["classes"] == ["electronic-waste", "glass", "metal", "paper", "plastic"]

def test_valid_prediction_and_probability_structure(client):
    sample = AI_SERVICE / "datasets/model-ready/test/glass"
    image_path = next(sample.glob("*.jpg"))
    response = client.post("/predict", files={"file": (image_path.name, image_path.read_bytes(), "image/jpeg")})
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"category", "confidence", "probabilities"}
    assert body["category"] in {"electronic-waste", "glass", "metal", "paper", "plastic"}
    assert 0 <= body["confidence"] <= 100
    assert set(body["probabilities"]) == {"electronic-waste", "glass", "metal", "paper", "plastic"}
    assert abs(sum(body["probabilities"].values()) - 100) < 0.02

def test_rejects_wrong_content_type(client):
    response = client.post("/predict", files={"file": ("note.txt", b"not an image", "text/plain")})
    assert response.status_code == 415

def test_rejects_corrupted_image(client):
    response = client.post("/predict", files={"file": ("broken.jpg", b"not really a jpeg", "image/jpeg")})
    assert response.status_code == 400

def test_rejects_oversized_image(client):
    response = client.post("/predict", files={"file": ("large.jpg", b"x" * (8 * 1024 * 1024 + 1), "image/jpeg")})
    assert response.status_code == 413


def test_rejects_mismatched_declared_content_type(client):
    buffer = io.BytesIO()
    Image.new("RGB", (16, 16), color=(120, 180, 90)).save(buffer, format="PNG")
    response = client.post("/predict", files={"file": ("spoofed.jpg", buffer.getvalue(), "image/jpeg")})
    assert response.status_code == 400
    assert "declared image type" in response.json()["detail"].lower()
