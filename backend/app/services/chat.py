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
                "template_id": {"type": ["string", "null"]},
                "extracted_fields": {
                    "type": "object",
                    "additionalProperties": {"type": "string"},
                },
            },
            "required": ["assistant_reply", "template_id", "extracted_fields"],
            "additionalProperties": False,
        },
    },
}


def _build_routing_prompt(catalog: dict) -> str:
    lines = [
        "You are a legal document assistant. The user has not yet chosen which "
        "document to fill out.",
        "Available documents:",
    ]
    for template in catalog.get("templates", []):
        lines.append(f"- id \"{template['id']}\": {template['name']}")
    lines += [
        "Greet the user and ask which document they need.",
        "If they ask for something not in the list above, politely say it isn't "
        "available and suggest the closest match from the list instead of "
        "picking one for them.",
        "Once the user has clearly chosen one of the ids above, set template_id "
        "to that exact id. Otherwise template_id must be null.",
        "extracted_fields must be an empty object while template_id is null.",
        "Respond ONLY with the required JSON object.",
    ]
    return "\n".join(lines)


def _build_field_prompt(template: dict, known_fields: dict[str, str]) -> str:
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
        f'template_id must always be "{template["id"]}".',
        "Respond ONLY with the required JSON object.",
    ]
    return "\n".join(lines)


def _parse_model_output(content: str, requested_template_id: str | None, catalog: dict) -> dict:
    valid_ids = {t["id"] for t in catalog.get("templates", [])}
    try:
        parsed = json.loads(content)
        template_id = parsed.get("template_id") or requested_template_id
        if template_id not in valid_ids:
            template_id = None
        return {
            "assistant_reply": parsed["assistant_reply"],
            "template_id": template_id,
            "extracted_fields": parsed.get("extracted_fields", {}) if template_id else {},
        }
    except (json.JSONDecodeError, KeyError, TypeError):
        # Structured outputs aren't always honored by gpt-oss-120b (see
        # .claude/skills/cerebras/skill.md) — fall back to the raw text
        # rather than failing the whole turn.
        return {
            "assistant_reply": content,
            "template_id": requested_template_id,
            "extracted_fields": {},
        }


async def get_chat_completion(
    template_id: str | None,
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

    if template_id is None:
        system_prompt = _build_routing_prompt(catalog)
    else:
        template = find_template(catalog, template_id)
        if template is None:
            raise HTTPException(status_code=404, detail=f"Unknown template: {template_id}")
        system_prompt = _build_field_prompt(template, known_fields)

    payload = {
        "model": MODEL,
        "provider": {"only": ["Cerebras"]},
        "messages": [
            {"role": "system", "content": system_prompt},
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
    return _parse_model_output(content, template_id, catalog)
