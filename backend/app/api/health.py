from fastapi import APIRouter

from app.services.chat import ollama_model, ollama_status

router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "ollama": ollama_status(), "model": ollama_model()}
