import json
import os

import httpx
from fastapi import HTTPException

from app.catalog import find_template, load_catalog

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
MODEL = "openai/gpt-oss-120b"

RESPONSE_SCHEMA = {
    "type": "json_schema",
    "json_schema": {
        "name": "chat_turn",
        "strict": True,
        "schema": {
            "type": "object",
            "properties": {
                "assistant_reply": {"type": "string"},
                "extracted_fields": {
                    "type": "object",
                    "additionalProperties": {"type": "string"},
                },
            },
            "required": ["assistant_reply", "extracted_fields"],
            "additionalProperties": False,
        },
    },
}


def _build_system_prompt(template: dict, known_fields: dict[str, str]) -> str:
    lines = [
        f"You are interviewing a user to fill out a {template['name']}.",
        "Ask about one missing field at a time, in a friendly, concise tone.",
        "Fields to collect:",
    ]
    for variable in template["variables"]:
        value = known_fields.get(variable["id"])
        status = f"KNOWN: {value}" if value else "MISSING"
        lines.append(f"- {variable['id']} ({variable['label']}): {status}")
    lines += [
        "Always end your reply with the next question for a MISSING field.",
        "Once every field is KNOWN, thank the user and confirm the document is ready to preview.",
        "Respond ONLY with the required JSON object.",
    ]
    return "\n".join(lines)


def _parse_model_output(content: str) -> dict:
    try:
        parsed = json.loads(content)
        return {
            "assistant_reply": parsed["assistant_reply"],
            "extracted_fields": parsed.get("extracted_fields", {}),
        }
    except (json.JSONDecodeError, KeyError, TypeError):
        # Structured outputs aren't always honored by gpt-oss-120b (see
        # .claude/skills/cerebras/skill.md) — fall back to the raw text
        # rather than failing the whole turn.
        return {"assistant_reply": content, "extracted_fields": {}}


async def get_chat_completion(
    template_id: str,
    messages: list[dict[str, str]],
    known_fields: dict[str, str],
) -> dict:
    api_key = os.environ.get("OPENROUTER_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="AI chat is not configured: set OPENROUTER_API_KEY.",
        )

    catalog = load_catalog()
    template = find_template(catalog, template_id)
    if template is None:
        raise HTTPException(status_code=404, detail=f"Unknown template: {template_id}")

    payload = {
        "model": MODEL,
        "provider": {"only": ["Cerebras"]},
        "messages": [
            {"role": "system", "content": _build_system_prompt(template, known_fields)},
            *messages,
        ],
        "response_format": RESPONSE_SCHEMA,
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.post(
                OPENROUTER_URL,
                headers={"Authorization": f"Bearer {api_key}"},
                json=payload,
            )
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=502, detail=f"OpenRouter request failed: {exc}"
            ) from exc

    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"OpenRouter returned {response.status_code}: {response.text[:500]}",
        )

    content = response.json()["choices"][0]["message"]["content"]
    return _parse_model_output(content)
