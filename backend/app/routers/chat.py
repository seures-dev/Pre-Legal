from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from app.services.chat import get_chat_completion

router = APIRouter(prefix="/api", tags=["chat"])


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    template_id: str | None = None
    messages: list[ChatMessage]
    known_fields: dict[str, str] = {}


class ChatResponse(BaseModel):
    assistant_reply: str
    template_id: str | None
    extracted_fields: dict[str, str]


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> dict:
    return await get_chat_completion(
        template_id=request.template_id,
        messages=[message.model_dump() for message in request.messages],
        known_fields=request.known_fields,
    )
