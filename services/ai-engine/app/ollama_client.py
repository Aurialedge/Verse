from __future__ import annotations

import asyncio
from typing import Any

import httpx


class OllamaUnavailableError(RuntimeError):
    """Raised when Ollama cannot be reached or fails after retries."""


class OllamaClient:
    def __init__(
        self,
        base_url: str,
        timeout_seconds: float = 60.0,
        max_retries: int = 2,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries
        self.transport = transport

    async def health(self) -> dict[str, Any]:
        try:
            async with httpx.AsyncClient(
                timeout=min(self.timeout_seconds, 5.0),
                transport=self.transport,
            ) as client:
                res = await client.get(f"{self.base_url}/api/tags")
                res.raise_for_status()
                payload = res.json()
                models = [m.get("name", "") for m in payload.get("models", []) if isinstance(m, dict)]
                return {"reachable": True, "models": models}
        except Exception as exc:
            return {"reachable": False, "models": [], "error": str(exc)}

    async def generate(
        self,
        *,
        model: str,
        system: str,
        prompt: str,
        temperature: float = 0.7,
        max_tokens: int = 768,
    ) -> dict[str, Any]:
        body = {
            "model": model,
            "system": system,
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens,
            },
        }

        last_error: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(
                    timeout=self.timeout_seconds,
                    transport=self.transport,
                ) as client:
                    res = await client.post(f"{self.base_url}/api/generate", json=body)
                    if res.status_code >= 500:
                        last_error = OllamaUnavailableError(
                            f"Ollama returned HTTP {res.status_code}"
                        )
                    else:
                        res.raise_for_status()
                        data = res.json()
                        text = str(data.get("response", "")).strip()
                        return {
                            "text": text,
                            "model": str(data.get("model", model)),
                            "eval_count": data.get("eval_count"),
                            "total_duration_ns": data.get("total_duration"),
                        }
            except httpx.HTTPStatusError as exc:
                raise OllamaUnavailableError(
                    f"Ollama rejected request with HTTP {exc.response.status_code}"
                ) from exc
            except (httpx.RequestError, OllamaUnavailableError) as exc:
                last_error = exc

            if attempt < self.max_retries:
                await asyncio.sleep(0.25 * (2**attempt))

        raise OllamaUnavailableError(
            f"Ollama unreachable at {self.base_url} after {self.max_retries + 1} attempts: {last_error}"
        )
