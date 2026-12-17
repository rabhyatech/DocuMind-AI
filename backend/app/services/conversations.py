import re
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from app.db import connect, db_lock

DEFAULT_TITLE = "New conversation"
TITLE_LIMIT = 72
_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
_DOCUMENT_ID = re.compile(r"^[A-Za-z0-9_-]{1,80}$")
_ROLES = {"user", "assistant", "demonstration", "notice"}


class ConversationError(ValueError):
    pass


@dataclass(frozen=True)
class StoredDocumentRef:
    id: str
    name: str | None
    missing: bool


@dataclass(frozen=True)
class StoredCitation:
    document_id: str
    document_name: str
    page: int
    quote: str
    demonstration: bool
    missing: bool


@dataclass(frozen=True)
class StoredMessage:
    id: str
    role: str
    markdown: str
    created_at: str
    citations: list[StoredCitation]


@dataclass(frozen=True)
class IncomingCitation:
    document_id: str
    document_name: str
    page: int
    quote: str
    demonstration: bool


@dataclass(frozen=True)
class IncomingMessage:
    id: str
    role: str
    markdown: str
    created_at: str | None
    citations: list[IncomingCitation]


@dataclass(frozen=True)
class StoredConversation:
    id: str
    title: str
    documents: list[StoredDocumentRef]
    messages: list[StoredMessage]
    created_at: str
    updated_at: str


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_time(value: str | None) -> str:
    if not value:
        return _now()
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return _now()
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc).isoformat()


def parse_record_id(value: str) -> str:
    candidate = value.strip().lower()
    if not _UUID.fullmatch(candidate):
        raise ConversationError("Invalid conversation.")
    return candidate


def _document_id(value: str) -> str:
    candidate = value.strip()
    if _UUID.fullmatch(candidate.lower()):
        return candidate.lower()
    if not _DOCUMENT_ID.fullmatch(candidate):
        raise ConversationError("Invalid document.")
    return candidate


def _document_ids(values: list[str]) -> list[str]:
    if len(values) > 32:
        raise ConversationError("Too many documents.")
    seen: set[str] = set()
    ordered: list[str] = []
    for value in values:
        parsed = _document_id(value)
        if parsed in seen:
            continue
        seen.add(parsed)
        ordered.append(parsed)
    return ordered


def _title_from_question(text: str) -> str:
    collapsed = " ".join(text.split())
    if not collapsed:
        return DEFAULT_TITLE
    return collapsed[:TITLE_LIMIT]


def _clean_title(value: str | None) -> str:
    collapsed = " ".join((value or "").split())
    if not collapsed:
        return DEFAULT_TITLE
    return collapsed[:TITLE_LIMIT]


def title_from_messages(current: str, messages: list[IncomingMessage]) -> str:
    if current != DEFAULT_TITLE:
        return current
    for message in messages:
        if message.role == "user" and message.markdown.strip():
            return _title_from_question(message.markdown)
    return current


def _clean_message(message: IncomingMessage) -> IncomingMessage:
    role = message.role.strip()
    if role not in _ROLES:
        raise ConversationError("Invalid message.")
    markdown = message.markdown.strip()
    if not markdown or len(markdown) > 20000:
        raise ConversationError("Invalid message.")
    if len(message.citations) > 8:
        raise ConversationError("Too many citations.")
    citations: list[IncomingCitation] = []
    for citation in message.citations:
        quote = " ".join(citation.quote.split())
        name = " ".join(citation.document_name.split())
        if not quote or len(quote) > 2000 or not name or len(name) > 180:
            raise ConversationError("Invalid citation.")
        if citation.page < 1 or citation.page > 10000:
            raise ConversationError("Invalid citation.")
        citations.append(
            IncomingCitation(
                document_id=_document_id(citation.document_id),
                document_name=name,
                page=citation.page,
                quote=quote,
                demonstration=citation.demonstration,
            )
        )
    return IncomingMessage(
        id=parse_record_id(message.id),
        role=role,
        markdown=markdown,
        created_at=message.created_at,
        citations=citations,
    )


def _replace_documents(connection, conversation_id: str, document_ids: list[str]) -> None:
    connection.execute(
        "DELETE FROM conversation_documents WHERE conversation_id = ?",
        (conversation_id,),
    )
    for position, document_id in enumerate(document_ids):
        connection.execute(
            """
            INSERT INTO conversation_documents (conversation_id, document_id, position)
            VALUES (?, ?, ?)
            """,
            (conversation_id, document_id, position),
        )


def _insert_messages(connection, conversation_id: str, messages: list[IncomingMessage]) -> None:
    row = connection.execute(
        "SELECT COALESCE(MAX(position), -1) AS last FROM conversation_messages WHERE conversation_id = ?",
        (conversation_id,),
    ).fetchone()
    position = int(row["last"])
    for message in messages:
        if connection.execute(
            "SELECT 1 FROM conversation_messages WHERE id = ?",
            (message.id,),
        ).fetchone():
            continue
        position += 1
        created_at = _parse_time(message.created_at)
        connection.execute(
            """
            INSERT INTO conversation_messages (
                id, conversation_id, role, markdown, created_at, position
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (message.id, conversation_id, message.role, message.markdown, created_at, position),
        )
        for index, citation in enumerate(message.citations):
            connection.execute(
                """
                INSERT INTO message_citations (
                    message_id, document_id, document_name, page, quote, demonstration, position
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    message.id,
                    citation.document_id,
                    citation.document_name,
                    citation.page,
                    citation.quote,
                    1 if citation.demonstration else 0,
                    index,
                ),
            )


def _load(connection, conversation_id: str) -> StoredConversation | None:
    row = connection.execute(
        "SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?",
        (conversation_id,),
    ).fetchone()
    if row is None:
        return None
    document_rows = connection.execute(
        """
        SELECT conversation_documents.document_id, documents.name
        FROM conversation_documents
        LEFT JOIN documents ON documents.id = conversation_documents.document_id
        WHERE conversation_documents.conversation_id = ?
        ORDER BY conversation_documents.position ASC
        """,
        (conversation_id,),
    ).fetchall()
    documents = [
        StoredDocumentRef(
            id=item["document_id"],
            name=item["name"],
            missing=_UUID.fullmatch(item["document_id"]) is not None and item["name"] is None,
        )
        for item in document_rows
    ]
    message_rows = connection.execute(
        """
        SELECT id, role, markdown, created_at
        FROM conversation_messages
        WHERE conversation_id = ?
        ORDER BY position ASC, created_at ASC
        """,
        (conversation_id,),
    ).fetchall()
    messages: list[StoredMessage] = []
    for item in message_rows:
        citation_rows = connection.execute(
            """
            SELECT message_citations.document_id, message_citations.document_name,
                   message_citations.page, message_citations.quote, message_citations.demonstration,
                   documents.id AS present_id
            FROM message_citations
            LEFT JOIN documents ON documents.id = message_citations.document_id
            WHERE message_citations.message_id = ?
            ORDER BY message_citations.position ASC, message_citations.id ASC
            """,
            (item["id"],),
        ).fetchall()
        messages.append(
            StoredMessage(
                id=item["id"],
                role=item["role"],
                markdown=item["markdown"],
                created_at=item["created_at"],
                citations=[
                    StoredCitation(
                        document_id=citation["document_id"],
                        document_name=citation["document_name"],
                        page=citation["page"],
                        quote=citation["quote"],
                        demonstration=bool(citation["demonstration"]),
                        missing=_UUID.fullmatch(citation["document_id"]) is not None
                        and citation["present_id"] is None,
                    )
                    for citation in citation_rows
                ],
            )
        )
    return StoredConversation(
        id=row["id"],
        title=row["title"],
        documents=documents,
        messages=messages,
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def list_conversations() -> list[StoredConversation]:
    with db_lock():
        with connect() as connection:
            rows = connection.execute(
                "SELECT id FROM conversations ORDER BY updated_at DESC, id ASC"
            ).fetchall()
            loaded = [_load(connection, row["id"]) for row in rows]
    return [item for item in loaded if item is not None]


def get_conversation(conversation_id: str) -> StoredConversation:
    parsed = parse_record_id(conversation_id)
    with db_lock():
        with connect() as connection:
            loaded = _load(connection, parsed)
    if loaded is None:
        raise LookupError(parsed)
    return loaded


def create_conversation(
    conversation_id: str | None,
    document_ids: list[str],
    title: str | None,
    messages: list[IncomingMessage],
) -> StoredConversation:
    parsed = parse_record_id(conversation_id) if conversation_id else str(uuid.uuid4())
    documents = _document_ids(document_ids)
    cleaned = [_clean_message(message) for message in messages]
    chosen = title_from_messages(_clean_title(title), cleaned)
    stamp = _now()
    with db_lock():
        with connect() as connection:
            existing = _load(connection, parsed)
            if existing is None:
                connection.execute(
                    """
                    INSERT INTO conversations (id, title, created_at, updated_at)
                    VALUES (?, ?, ?, ?)
                    """,
                    (parsed, chosen, stamp, stamp),
                )
                _replace_documents(connection, parsed, documents)
                _insert_messages(connection, parsed, cleaned)
            else:
                if documents:
                    _replace_documents(connection, parsed, documents)
                if cleaned:
                    _insert_messages(connection, parsed, cleaned)
                    stored_messages = [
                        IncomingMessage(
                            id=message.id,
                            role=message.role,
                            markdown=message.markdown,
                            created_at=message.created_at,
                            citations=[],
                        )
                        for message in existing.messages
                    ]
                    next_title = title_from_messages(existing.title, [*stored_messages, *cleaned])
                    connection.execute(
                        "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?",
                        (next_title, stamp, parsed),
                    )
            loaded = _load(connection, parsed)
    if loaded is None:
        raise LookupError(parsed)
    return loaded


def update_conversation(
    conversation_id: str,
    title: str | None,
    document_ids: list[str] | None,
) -> StoredConversation:
    parsed = parse_record_id(conversation_id)
    documents = None if document_ids is None else _document_ids(document_ids)
    renamed = None if title is None else _clean_title(title)
    if renamed == DEFAULT_TITLE and title is not None and not " ".join(title.split()):
        raise ConversationError("Choose a title.")
    stamp = _now()
    with db_lock():
        with connect() as connection:
            if _load(connection, parsed) is None:
                raise LookupError(parsed)
            if renamed is not None:
                connection.execute(
                    "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?",
                    (renamed, stamp, parsed),
                )
            if documents is not None:
                _replace_documents(connection, parsed, documents)
            loaded = _load(connection, parsed)
    if loaded is None:
        raise LookupError(parsed)
    return loaded


def append_messages(
    conversation_id: str,
    document_ids: list[str] | None,
    messages: list[IncomingMessage],
) -> StoredConversation:
    parsed = parse_record_id(conversation_id)
    documents = None if document_ids is None else _document_ids(document_ids)
    cleaned = [_clean_message(message) for message in messages]
    if not cleaned:
        raise ConversationError("Invalid message.")
    stamp = _now()
    with db_lock():
        with connect() as connection:
            existing = _load(connection, parsed)
            if existing is None:
                raise LookupError(parsed)
            if documents is not None:
                _replace_documents(connection, parsed, documents)
            _insert_messages(connection, parsed, cleaned)
            stored_messages = [
                IncomingMessage(
                    id=message.id,
                    role=message.role,
                    markdown=message.markdown,
                    created_at=message.created_at,
                    citations=[],
                )
                for message in existing.messages
            ]
            next_title = title_from_messages(existing.title, [*stored_messages, *cleaned])
            connection.execute(
                "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?",
                (next_title, stamp, parsed),
            )
            loaded = _load(connection, parsed)
    if loaded is None:
        raise LookupError(parsed)
    return loaded


def delete_conversation(conversation_id: str) -> str:
    parsed = parse_record_id(conversation_id)
    with db_lock():
        with connect() as connection:
            deleted = connection.execute("DELETE FROM conversations WHERE id = ?", (parsed,))
            if deleted.rowcount == 0:
                raise LookupError(parsed)
    return parsed
