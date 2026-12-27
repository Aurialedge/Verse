from __future__ import annotations

import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.ollama_client import OllamaClient


def _settings(internal_key: str | None = "test-secret") -> Settings:
    return Settings(
        environment="test",
        ollama_base_url="http://ollama.local:11434",
        ollama_model="llama3.2:3b",
        comfyui_base_url=None,
        internal_api_key=internal_key,
        request_timeout_seconds=5.0,
        max_retries=1,
    )


def test_generate_requires_internal_key() -> None:
    app = create_app(settings_override=_settings("top-secret"))
    client = TestClient(app)
    res = client.post(
        "/v1/generate",
        json={
            "request_id": "req-1",
            "project_id": "prj-1",
            "capability": "STORY_GENERATION",
            "prompt": "Write a rooftop scene.",
        },
    )
    assert res.status_code == 401


def test_generate_calls_ollama_and_retries_transient_500() -> None:
    attempts = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return httpx.Response(500, json={"error": "temporary overload"})
        return httpx.Response(
            200,
            json={
                "model": "llama3.2:3b",
                "response": "Rain lashes the overpass as Ren raises his notebook.",
                "eval_count": 14,
            },
        )

    client_ollama = OllamaClient(
        base_url="http://ollama.local:11434",
        max_retries=2,
        transport=httpx.MockTransport(handler),
    )
    app = create_app(settings_override=_settings("secret"), ollama_override=client_ollama)
    client = TestClient(app)

    res = client.post(
        "/v1/generate",
        headers={"X-Verse-Internal-Key": "secret"},
        json={
            "request_id": "req-2",
            "project_id": "prj-1",
            "capability": "STORY_GENERATION",
            "prompt": "Draft opening rain beat.",
            "context": {"world": "Neo-Tokyo"},
        },
    )
    assert res.status_code == 200
    assert attempts == 2
    assert "Rain lashes the overpass" in res.json()["output_text"]


def test_generate_returns_503_when_ollama_unreachable() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    client_ollama = OllamaClient(
        base_url="http://ollama.local:11434",
        max_retries=1,
        transport=httpx.MockTransport(handler),
    )
    app = create_app(settings_override=_settings(None), ollama_override=client_ollama)
    client = TestClient(app)

    res = client.post(
        "/v1/generate",
        json={
            "request_id": "req-3",
            "project_id": "prj-1",
            "capability": "DIALOGUE_ASSISTANCE",
            "prompt": "Short confrontation line.",
        },
    )
    assert res.status_code == 503
    assert res.json()["detail"]["code"] == "AI_SERVICE_UNAVAILABLE"


def test_image_endpoint_reports_unconfigured_comfyui() -> None:
    app = create_app(settings_override=_settings(None))
    client = TestClient(app)
    res = client.post(
        "/v1/generate/image",
        json={
            "request_id": "req-4",
            "project_id": "prj-1",
            "capability": "PANEL_GENERATION",
            "prompt": "Dramatic wide panel.",
        },
    )
    assert res.status_code == 503
