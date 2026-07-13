---
name: cerebras
description: Reference for calling OpenAI's gpt-oss-120b through OpenRouter's Cerebras inference provider with structured (non-streaming) JSON outputs. Use when implementing or debugging Pre-Legal's AI chat integration (PL-5).
---

# OpenRouter + Cerebras (gpt-oss-120b)

Reference for Pre-Legal's AI chat feature (PL-5): the backend interviews the
user and must return, in a single non-streaming call, both a reply and the
structured fields extracted from the conversation so far.

## Endpoint & auth

```
POST https://openrouter.ai/api/v1/chat/completions
Authorization: Bearer {OPENROUTER_API_KEY}
Content-Type: application/json
```

`OPENROUTER_API_KEY` must be set in the backend's environment (`backend/.env`,
never committed — see `.env.example`). There is no key checked into this repo;
`app/services/chat.py` raises a clear 503 if it's missing rather than silently
failing or faking a response.

## Model & provider pinning

- Model slug on OpenRouter's catalog: `openai/gpt-oss-120b` (Cerebras's own
  docs show the bare `gpt-oss-120b`, but the fully-qualified
  `{publisher}/{model}` form is what OpenRouter's catalog and the rest of its
  docs use — prefer it).
- Pin the request to the Cerebras provider specifically (skips OpenRouter's
  automatic routing, guarantees Cerebras's speed/pricing):
  ```json
  { "provider": { "only": ["Cerebras"] } }
  ```

## Structured outputs (no streaming)

Do **not** set `stream: true`. Request a single JSON object matching a fixed
schema via `response_format`:

```json
{
  "model": "openai/gpt-oss-120b",
  "provider": { "only": ["Cerebras"] },
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "..." }
  ],
  "response_format": {
    "type": "json_schema",
    "json_schema": {
      "name": "chat_turn",
      "strict": true,
      "schema": {
        "type": "object",
        "properties": {
          "assistant_reply": { "type": "string" },
          "extracted_fields": {
            "type": "object",
            "additionalProperties": { "type": "string" }
          }
        },
        "required": ["assistant_reply", "extracted_fields"],
        "additionalProperties": false
      }
    }
  }
}
```

The response's `choices[0].message.content` is a JSON **string** — parse it,
don't assume the SDK/HTTP client parses it for you.

## Known reliability caveat

Multiple users have reported `response_format` being silently ignored by
`gpt-oss-120b` (via both Cerebras direct and OpenRouter), with the model
returning free-form text instead of the schema. **Do not trust the API to
always honor `strict: true`.** The backend must:
1. Try `json.loads()` on the message content.
2. On failure, fall back to a best-effort extraction (e.g. treat the whole
   string as `assistant_reply` with empty `extracted_fields`) rather than
   raising a 500 to the user mid-conversation.

## Pre-Legal's conversation contract

- System prompt is built from `catalog.json`'s `variables` list for the
  active template plus whatever fields are already known (sent by the
  client each turn — the API is stateless, no server-side session yet).
- The model must greet the user on the first turn, then always end its
  `assistant_reply` with the next unanswered question until every variable
  has a value.
- `extracted_fields` only needs to include keys the model is confident about
  this turn — the client merges them into its existing form state rather
  than replacing it wholesale.

## Sources

- https://inference-docs.cerebras.ai/integrations/openrouter
- https://openrouter.ai/docs/guides/features/structured-outputs
- https://openrouter.ai/openai/gpt-oss-120b
