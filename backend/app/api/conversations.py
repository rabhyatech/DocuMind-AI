from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.conversations import (
    ConversationError,
    IncomingCitation,
    IncomingMessage,
    StoredConversation,
    append_messages,
    create_conversation,
    delete_conversation,
    get_conversation,
    list_conversations,
    update_conversation,
)

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


class CitationIn(BaseModel):
    documentId: str
    documentName: str
    page: int
    quote: str
    demonstration: bool = False


class MessageIn(BaseModel):
    id: str
    role: str
    markdown: str
    createdAt: str | None = None
    citations: list[CitationIn] = Field(default_factory=list)


class CreateConversation(BaseModel):
    id: str | None = None
    documentIds: list[str] = Field(default_factory=list)
    title: str | None = None
    messages: list[MessageIn] = Field(default_factory=list)


class UpdateConversation(BaseModel):
    title: str | None = None
    documentIds: list[str] | None = None


class AppendMessages(BaseModel):
    documentIds: list[str] | None = None
    messages: list[MessageIn]


class DocumentOut(BaseModel):
    id: str
    name: str | None = None
    missing: bool


class CitationOut(BaseModel):
    documentId: str
    documentName: str
    page: int
    quote: str
    demonstration: bool = False
    missing: bool = False


class MessageOut(BaseModel):
    id: str
    role: str
    markdown: str
    createdAt: str
    citations: list[CitationOut]


class ConversationOut(BaseModel):
    id: str
    title: str
    documents: list[DocumentOut]
    messages: list[MessageOut]
    createdAt: str
    updatedAt: str


def _incoming(message: MessageIn) -> IncomingMessage:
    return IncomingMessage(
        id=message.id,
        role=message.role,
        markdown=message.markdown,
        created_at=message.createdAt,
        citations=[
            IncomingCitation(
                document_id=citation.documentId,
                document_name=citation.documentName,
                page=citation.page,
                quote=citation.quote,
                demonstration=citation.demonstration,
            )
            for citation in message.citations
        ],
    )


def _out(conversation: StoredConversation) -> ConversationOut:
    return ConversationOut(
        id=conversation.id,
        title=conversation.title,
        documents=[
            DocumentOut(id=document.id, name=document.name, missing=document.missing)
            for document in conversation.documents
        ],
        messages=[
            MessageOut(
                id=message.id,
                role=message.role,
                markdown=message.markdown,
                createdAt=message.created_at,
                citations=[
                    CitationOut(
                        documentId=citation.document_id,
                        documentName=citation.document_name,
                        page=citation.page,
                        quote=citation.quote,
                        demonstration=citation.demonstration,
                        missing=citation.missing,
                    )
                    for citation in message.citations
                ],
            )
            for message in conversation.messages
        ],
        createdAt=conversation.created_at,
        updatedAt=conversation.updated_at,
    )


def _missing() -> HTTPException:
    return HTTPException(status_code=404, detail="Conversation not found.")


def _invalid(error: ConversationError) -> HTTPException:
    return HTTPException(status_code=400, detail=str(error))


@router.get("")
def list_all() -> list[ConversationOut]:
    return [_out(conversation) for conversation in list_conversations()]


@router.post("", status_code=201)
def create(body: CreateConversation) -> ConversationOut:
    try:
        stored = create_conversation(
            body.id,
            body.documentIds,
            body.title,
            [_incoming(message) for message in body.messages],
        )
    except ConversationError as error:
        raise _invalid(error) from None
    return _out(stored)


@router.get("/{conversation_id}")
def read_one(conversation_id: str) -> ConversationOut:
    try:
        return _out(get_conversation(conversation_id))
    except ConversationError as error:
        raise _invalid(error) from None
    except LookupError:
        raise _missing() from None


@router.patch("/{conversation_id}")
def update(conversation_id: str, body: UpdateConversation) -> ConversationOut:
    try:
        return _out(update_conversation(conversation_id, body.title, body.documentIds))
    except ConversationError as error:
        raise _invalid(error) from None
    except LookupError:
        raise _missing() from None


@router.post("/{conversation_id}/messages")
def append(conversation_id: str, body: AppendMessages) -> ConversationOut:
    try:
        return _out(
            append_messages(
                conversation_id,
                body.documentIds,
                [_incoming(message) for message in body.messages],
            )
        )
    except ConversationError as error:
        raise _invalid(error) from None
    except LookupError:
        raise _missing() from None


@router.delete("/{conversation_id}")
def remove(conversation_id: str) -> dict[str, str]:
    try:
        deleted = delete_conversation(conversation_id)
    except ConversationError as error:
        raise _invalid(error) from None
    except LookupError:
        raise _missing() from None
    return {"id": deleted}
