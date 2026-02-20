"""
CivicSense - AI API endpoints (Ollama-powered).
"""
from fastapi import APIRouter, HTTPException
from app.schemas.schemas import AIWriteRequest, AIWriteResponse
from app.services.ai_service import help_write_post, check_ollama_health

router = APIRouter(prefix="/ai", tags=["AI"])


@router.post("/help-write", response_model=AIWriteResponse)
async def help_write(data: AIWriteRequest):
    """Help user write a better post using Ollama."""
    result = await help_write_post(data.user_input, data.post_type, data.location or "")
    return AIWriteResponse(
        title=result.get("title", data.user_input[:100]),
        content=result.get("content", data.user_input),
        tags=result.get("tags", []),
    )


@router.get("/health")
async def ai_health():
    """Check if Ollama is running and the model is available."""
    is_healthy = await check_ollama_health()
    return {
        "ollama": "online" if is_healthy else "offline",
        "model": "qwen2.5-coder:7b",
        "status": "ready" if is_healthy else "unavailable",
    }
