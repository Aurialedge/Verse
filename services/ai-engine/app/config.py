from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    environment: str
    ollama_base_url: str
    ollama_model: str
    comfyui_base_url: str | None
    internal_api_key: str | None
    request_timeout_seconds: float
    max_retries: int


def load_settings() -> Settings:
    return Settings(
        environment=os.getenv("VERSE_ENV", os.getenv("NODE_ENV", "development")),
        ollama_base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "llama3.2:3b"),
        comfyui_base_url=os.getenv("COMFYUI_BASE_URL", "").strip().rstrip("/") or None,
        internal_api_key=os.getenv("AI_ENGINE_INTERNAL_KEY", "").strip() or None,
        request_timeout_seconds=float(os.getenv("REQUEST_TIMEOUT_SECONDS", "60")),
        max_retries=max(0, int(os.getenv("MAX_RETRIES", "2"))),
    )
