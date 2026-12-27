# VERSE AI Engine (FastAPI + Ollama)

Separately deployable Python FastAPI microservice powering VERSE's AI assistance workflows.

> **Architectural Rule:** This service is **never** exposed directly to end users. Only the NestJS Core API (`apps/api`) calls it after verifying project membership, RBAC role permissions, and the project's `creation_mode` + `ai_policies` flags. Outputs returned here are always stored as `PENDING_REVIEW` until a human creator explicitly approves them.

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Local or remote Ollama server URL |
| `OLLAMA_MODEL` | `llama3.2:3b` | Default Ollama model tag |
| `COMFYUI_BASE_URL` | *(unset)* | Optional ComfyUI server URL for visual generation |
| `AI_ENGINE_INTERNAL_KEY` | *(unset in dev)* | Shared secret required via `X-Verse-Internal-Key` |
| `REQUEST_TIMEOUT_SECONDS` | `60` | Per-request timeout when calling Ollama |
| `MAX_RETRIES` | `2` | Retries on transient 5xx / timeout failures |

## Run Locally

```bash
cd services/ai-engine
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8100 --reload
```

## Run Tests

```bash
pytest
```
