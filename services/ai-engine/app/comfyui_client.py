from __future__ import annotations

import asyncio
import base64
import random
from typing import Any

import httpx


class ComfyUiUnavailableError(RuntimeError):
    """Raised when ComfyUI is not configured, unreachable, or fails generation."""


def build_txt2img_workflow(
    *,
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    steps: int,
    seed: int,
    checkpoint: str = "animagineXL_v31.safetensors",
) -> dict[str, Any]:
    """Minimal standard ComfyUI API workflow graph for manga/illustration rendering."""
    return {
        "3": {
            "class_type": "KSampler",
            "inputs": {
                "seed": seed,
                "steps": steps,
                "cfg": 7.0,
                "sampler_name": "euler_ancestral",
                "scheduler": "normal",
                "denoise": 1.0,
                "model": ["4", 0],
                "positive": ["6", 0],
                "negative": ["7", 0],
                "latent_image": ["5", 0],
            },
        },
        "4": {
            "class_type": "CheckpointLoaderSimple",
            "inputs": {"ckpt_name": checkpoint},
        },
        "5": {
            "class_type": "EmptyLatentImage",
            "inputs": {"width": width, "height": height, "batch_size": 1},
        },
        "6": {
            "class_type": "CLIPTextEncode",
            "inputs": {"text": prompt, "clip": ["4", 1]},
        },
        "7": {
            "class_type": "CLIPTextEncode",
            "inputs": {"text": negative_prompt, "clip": ["4", 1]},
        },
        "8": {
            "class_type": "VAEDecode",
            "inputs": {"samples": ["3", 0], "vae": ["4", 2]},
        },
        "9": {
            "class_type": "SaveImage",
            "inputs": {"filename_prefix": "verse_studio", "images": ["8", 0]},
        },
    }


class ComfyUiClient:
    def __init__(
        self,
        base_url: str | None,
        timeout_seconds: float = 90.0,
        poll_interval_seconds: float = 1.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/") if base_url else None
        self.timeout_seconds = timeout_seconds
        self.poll_interval_seconds = poll_interval_seconds
        self.transport = transport

    async def health(self) -> dict[str, Any]:
        if not self.base_url:
            return {
                "configured": False,
                "reachable": False,
                "error": "COMFYUI_BASE_URL is not configured.",
            }
        try:
            async with httpx.AsyncClient(timeout=5.0, transport=self.transport) as client:
                res = await client.get(f"{self.base_url}/system_stats")
                res.raise_for_status()
                return {"configured": True, "reachable": True, "base_url": self.base_url}
        except Exception as exc:
            return {
                "configured": True,
                "reachable": False,
                "base_url": self.base_url,
                "error": str(exc),
            }

    async def generate_variations(
        self,
        *,
        prompt: str,
        negative_prompt: str,
        width: int,
        height: int,
        steps: int,
        variations: int,
        seed: int | None = None,
    ) -> list[dict[str, Any]]:
        if not self.base_url:
            raise ComfyUiUnavailableError(
                "ComfyUI backend is not configured (COMFYUI_BASE_URL unset)."
            )

        base_seed = seed if seed is not None else random.randint(1, 2_147_483_647)
        results: list[dict[str, Any]] = []

        try:
            async with httpx.AsyncClient(
                timeout=self.timeout_seconds,
                transport=self.transport,
            ) as client:
                for idx in range(variations):
                    var_seed = base_seed + idx
                    workflow = build_txt2img_workflow(
                        prompt=prompt,
                        negative_prompt=negative_prompt,
                        width=width,
                        height=height,
                        steps=steps,
                        seed=var_seed,
                    )
                    submit = await client.post(
                        f"{self.base_url}/prompt",
                        json={"prompt": workflow},
                    )
                    submit.raise_for_status()
                    prompt_id = submit.json().get("prompt_id")
                    if not prompt_id:
                        raise ComfyUiUnavailableError("ComfyUI did not return a prompt_id.")

                    image_bytes = await self._wait_and_fetch_image(client, str(prompt_id))
                    results.append(
                        {
                            "variation_index": idx,
                            "seed": var_seed,
                            "mime_type": "image/png",
                            "image_base64": base64.b64encode(image_bytes).decode("ascii"),
                        }
                    )
        except ComfyUiUnavailableError:
            raise
        except Exception as exc:
            raise ComfyUiUnavailableError(
                f"ComfyUI unreachable or failed at {self.base_url}: {exc}"
            ) from exc

        return results

    async def _wait_and_fetch_image(
        self,
        client: httpx.AsyncClient,
        prompt_id: str,
    ) -> bytes:
        elapsed = 0.0
        while elapsed < self.timeout_seconds:
            hist = await client.get(f"{self.base_url}/history/{prompt_id}")
            if hist.status_code == 200:
                data = hist.json()
                entry = data.get(prompt_id) if isinstance(data, dict) else None
                outputs = entry.get("outputs", {}) if isinstance(entry, dict) else {}
                for node_out in outputs.values():
                    images = node_out.get("images", []) if isinstance(node_out, dict) else []
                    if images:
                        img = images[0]
                        view = await client.get(
                            f"{self.base_url}/view",
                            params={
                                "filename": img.get("filename", ""),
                                "subfolder": img.get("subfolder", ""),
                                "type": img.get("type", "output"),
                            },
                        )
                        view.raise_for_status()
                        return view.content
            await asyncio.sleep(self.poll_interval_seconds)
            elapsed += self.poll_interval_seconds

        raise ComfyUiUnavailableError(
            f"ComfyUI job {prompt_id} timed out after {self.timeout_seconds}s."
        )
