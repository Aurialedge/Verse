from __future__ import annotations

import hmac
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.config import Settings, load_settings
from app.ollama_client import OllamaClient, OllamaUnavailableError
from app.prompts import SYSTEM_PROMPT, build_prompt

TextCapability = Literal[
    "STORY_GENERATION",
    "CHARACTER_GENERATION",
    "DIALOGUE_ASSISTANCE",
    "PLOT_ANALYSIS",
    "GRAMMAR_ASSISTANCE",
    "CONTINUITY_CHECKS",
]

VisualCapability = Literal[
    "CHARACTER_IMAGE_GENERATION",
    "BACKGROUND_GENERATION",
    "PANEL_GENERATION",
]


class GenerateTextRequest(BaseModel):
    request_id: str = Field(min_length=1, max_length=128)
    project_id: str = Field(min_length=1, max_length=128)
    capability: TextCapability
    prompt: str = Field(min_length=1, max_length=8000)
    context: dict[str, str] = Field(default_factory=dict)
    model: str | None = Field(default=None, max_length=128)
    temperature: float = Field(default=0.7, ge=0.0, le=1.5)
    max_tokens: int = Field(default=768, ge=64, le=2048)


class GenerateTextResponse(BaseModel):
    request_id: str
    capability: TextCapability
    model: str
    output_text: str
    eval_count: int | None = None
    total_duration_ns: int | None = None


class GenerateImageRequest(BaseModel):
    request_id: str = Field(min_length=1, max_length=128)
    project_id: str = Field(min_length=1, max_length=128)
    capability: VisualCapability
    prompt: str = Field(min_length=1, max_length=4000)


def create_app(
    settings_override: Settings | None = None,
    ollama_override: OllamaClient | None = None,
) -> FastAPI:
    settings = settings_override or load_settings()
    ollama = ollama_override or OllamaClient(
        base_url=settings.ollama_base_url,
        timeout_seconds=settings.request_timeout_seconds,
        max_retries=settings.max_retries,
    )

    app = FastAPI(
        title="VERSE AI Engine",
        version="0.4.0",
        description="Internal FastAPI service powering Ollama-backed drafting and analysis for VERSE.",
    )

    def verify_internal_key(
        x_verse_internal_key: str | None = Header(default=None),
    ) -> None:
        if not settings.internal_api_key:
            return
        if not x_verse_internal_key or not hmac.compare_digest(
            x_verse_internal_key, settings.internal_api_key
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid internal service key.",
            )

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok", "service": "verse-ai-engine"}

    @app.get("/health/ollama")
    async def health_ollama() -> dict[str, object]:
        state = await ollama.health()
        return {
            "status": "ok" if state["reachable"] else "degraded",
            "ollama_base_url": settings.ollama_base_url,
            "default_model": settings.ollama_model,
            **state,
        }

    @app.post(
        "/v1/generate",
        response_model=GenerateTextResponse,
        dependencies=[Depends(verify_internal_key)],
    )
    async def generate_text(req: GenerateTextRequest) -> GenerateTextResponse:
        full_prompt = build_prompt(req.capability, req.prompt, req.context)
        target_model = req.model or settings.ollama_model
        try:
            result = await ollama.generate(
                model=target_model,
                system=SYSTEM_PROMPT,
                prompt=full_prompt,
                temperature=req.temperature,
                max_tokens=req.max_tokens,
            )
        except OllamaUnavailableError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "code": "AI_SERVICE_UNAVAILABLE",
                    "message": str(exc),
                },
            ) from exc

        return GenerateTextResponse(
            request_id=req.request_id,
            capability=req.capability,
            model=result["model"],
            output_text=result["text"],
            eval_count=result.get("eval_count"),
            total_duration_ns=result.get("total_duration_ns"),
        )

    @app.post(
        "/v1/generate/image",
        dependencies=[Depends(verify_internal_key)],
    )
    async def generate_image(_req: GenerateImageRequest) -> dict[str, str]:
        if not settings.comfyui_base_url:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "code": "AI_SERVICE_UNAVAILABLE",
                    "message": "ComfyUI backend is not configured (COMFYUI_BASE_URL unset).",
                },
            )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "AI_SERVICE_UNAVAILABLE",
                "message": "ComfyUI workflow dispatch is scheduled for Visual Studio (Phase 5).",
            },
        )

    return app


app = create_app()
