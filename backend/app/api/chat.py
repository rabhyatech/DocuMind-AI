from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.chat import ChatResult, answer_question
from app.services.documents import parse_document_id

router = APIRouter(prefix="/api", tags=["chat"])


class ChatRequest(BaseModel):
    message: str
    documentIds: list[str]


class ChatCitationOut(BaseModel):
    documentId: str
    documentName: str
    page: int
    quote: str


class ChatResponse(BaseModel):
    markdown: str
    citations: list[ChatCitationOut]
    insights: list[dict[str, str]] = []
    status: str
    source: str = ""


def _response(result: ChatResult) -> ChatResponse:
    return ChatResponse(
        markdown=result.markdown,
        citations=[
            ChatCitationOut(
                documentId=item.document_id,
                documentName=item.document_name,
                page=item.page,
                quote=item.quote,
            )
            for item in result.citations
        ],
        status=result.status,
        source=result.source,
    )


@router.post("/chat")
def chat(body: ChatRequest) -> ChatResponse:
    message = body.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Write a question.")
    try:
        document_ids = [parse_document_id(value) for value in body.documentIds]
    except LookupError:
        raise HTTPException(status_code=400, detail="A document ID is not valid.") from None
    unique_ids = list(dict.fromkeys(document_ids))
    return _response(answer_question(message, unique_ids))
