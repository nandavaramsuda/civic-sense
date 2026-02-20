"""
CivicSense - Ollama AI service.
Handles: content writing help, post validation/moderation, and AI summaries.
"""
import httpx
import json
import logging
from typing import Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

OLLAMA_API = f"{settings.OLLAMA_BASE_URL}/api/generate"


async def _call_ollama(prompt: str, system: str = "") -> str:
    """Call Ollama API and return the response text."""
    payload = {
        "model": settings.OLLAMA_MODEL,
        "prompt": prompt,
        "system": system,
        "stream": False,
        "options": {
            "temperature": 0.7,
            "num_predict": 512,
        }
    }
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(OLLAMA_API, json=payload)
            response.raise_for_status()
            data = response.json()
            return data.get("response", "").strip()
    except httpx.ConnectError:
        logger.warning("Ollama not reachable. Is it running?")
        return ""
    except Exception as e:
        logger.error(f"Ollama error: {e}")
        return ""


async def help_write_post(user_input: str, post_type: str, location: str = "") -> dict:
    """
    Help user write a better post from their rough input.
    Returns: { title, content, tags }
    """
    system = (
        "You are a helpful assistant for a civic engagement platform called CivicSense. "
        "Help users write clear, impactful, and respectful posts about civic issues. "
        "Always respond in JSON format only."
    )
    location_hint = f" The post is about {location}." if location else ""
    prompt = f"""
The user wants to create a '{post_type}' post.{location_hint}
Their rough idea: "{user_input}"

Write a clear, professional, and impactful post for them.
Respond ONLY with valid JSON in this format:
{{
  "title": "A clear, concise title (max 100 chars)",
  "content": "Well-written post content (2-4 paragraphs, factual and respectful)",
  "tags": ["tag1", "tag2", "tag3"]
}}
"""
    raw = await _call_ollama(prompt, system)
    try:
        # Extract JSON from response
        start = raw.find("{")
        end = raw.rfind("}") + 1
        if start >= 0 and end > start:
            return json.loads(raw[start:end])
    except Exception:
        pass

    # Fallback if JSON parse fails
    return {
        "title": user_input[:100],
        "content": user_input,
        "tags": []
    }


async def validate_post(title: str, content: str) -> dict:
    """
    Validate a post for harmful content before publishing.
    Returns: { is_safe: bool, reason: str, confidence: float }
    """
    system = (
        "You are a content moderation assistant for a civic platform. "
        "Check if content violates community guidelines. "
        "Respond ONLY with valid JSON."
    )
    prompt = f"""
Review this post for a civic platform:
Title: "{title}"
Content: "{content}"

Check for: hate speech, harassment, spam, misinformation, explicit content, threats.
Civic issues, complaints, events, and political discussions are ALLOWED.

Respond ONLY with JSON:
{{
  "is_safe": true or false,
  "confidence": 0.0 to 1.0,
  "reason": "brief explanation if not safe, or 'Content is appropriate' if safe",
  "flagged_categories": []
}}
"""
    raw = await _call_ollama(prompt, system)
    try:
        start = raw.find("{")
        end = raw.rfind("}") + 1
        if start >= 0 and end > start:
            result = json.loads(raw[start:end])
            return result
    except Exception:
        pass

    # Default to safe if AI fails (don't block posts when AI is down)
    return {"is_safe": True, "confidence": 0.5, "reason": "Moderation unavailable", "flagged_categories": []}


async def generate_summary(title: str, content: str, comments: list[str] = None) -> Optional[str]:
    """
    Generate a 2-3 line AI summary of a post and its top comments.
    """
    system = (
        "You are a concise summarizer for civic issues. "
        "Write clear, factual summaries in 2-3 sentences max."
    )

    comments_text = ""
    if comments:
        top = comments[:5]
        comments_text = "\n\nTop community comments:\n" + "\n".join(f"- {c}" for c in top)

    prompt = f"""
Summarize this civic post in 2-3 sentences. Be factual and neutral.

Post Title: "{title}"
Post Content: "{content}"{comments_text}

Write a concise summary (2-3 sentences only):
"""
    result = await _call_ollama(prompt, system)
    return result if result else None


async def check_ollama_health() -> bool:
    """Check if Ollama is running and the model is available."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
            if resp.status_code == 200:
                data = resp.json()
                models = [m["name"] for m in data.get("models", [])]
                return any(settings.OLLAMA_MODEL in m for m in models)
    except Exception:
        pass
    return False
