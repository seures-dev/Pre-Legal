import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_session
from app.models import Document, User

router = APIRouter(prefix="/api/documents", tags=["documents"])


class DocumentSummary(BaseModel):
    id: int
    template_id: str
    title: str
    updated_at: str


class DocumentDetail(DocumentSummary):
    values: dict[str, str]


class SaveDocumentRequest(BaseModel):
    template_id: str
    title: str
    values: dict[str, str]


def _summary(doc: Document) -> dict:
    return {
        "id": doc.id,
        "template_id": doc.template_id,
        "title": doc.title,
        "updated_at": doc.updated_at.isoformat(),
    }


@router.get("", response_model=list[DocumentSummary])
def list_documents(
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    docs = (
        session.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.updated_at.desc())
        .all()
    )
    return [_summary(doc) for doc in docs]


@router.post("", response_model=DocumentDetail)
def save_document(
    request: SaveDocumentRequest,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    doc = Document(
        user_id=user.id,
        template_id=request.template_id,
        title=request.title,
        values_json=json.dumps(request.values),
    )
    session.add(doc)
    session.commit()
    session.refresh(doc)
    return {**_summary(doc), "values": request.values}


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(
    document_id: int,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    doc = session.get(Document, document_id)
    if doc is None or doc.user_id != user.id:
        # 404, not 403: don't confirm another user's document id even exists.
        raise HTTPException(status_code=404, detail="Document not found")
    return {**_summary(doc), "values": json.loads(doc.values_json)}
