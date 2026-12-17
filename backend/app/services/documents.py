import re
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from fastapi import UploadFile

from app.core.config import settings
from app.db import connect, db_lock, uploads_dir
from app.services.embeddings import embed_missing
from app.services.pdf_text import extract_pdf

_DOCUMENT_ID = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
)

STORED_STATUSES = {"ready", "empty", "scanned", "encrypted", "error"}


@dataclass(frozen=True)
class StoredDocument:
    id: str
    name: str
    size_bytes: int
    page_count: int
    status: str
    error_message: str | None
    created_at: str


@dataclass(frozen=True)
class UploadFailure:
    filename: str
    message: str


def parse_document_id(value: str) -> str:
    candidate = value.strip().lower()
    if not _DOCUMENT_ID.fullmatch(candidate):
        raise LookupError(value)
    return candidate


def display_name(raw: str | None) -> str:
    candidate = (raw or "document.pdf").replace("\\", "/").split("/")[-1]
    candidate = candidate.replace("\x00", "").strip()
    if candidate in {"", ".", ".."}:
        candidate = "document.pdf"
    if not candidate.lower().endswith(".pdf"):
        candidate = f"{candidate}.pdf"
    return candidate[:180]


def upload_path(document_id: str) -> Path:
    parsed = parse_document_id(document_id)
    root = uploads_dir().resolve()
    path = (root / f"{parsed}.pdf").resolve()
    if path.parent != root:
        raise LookupError(document_id)
    return path


def limit_label(size: int) -> str:
    megabyte = 1024 * 1024
    if size % megabyte == 0:
        return f"{size // megabyte} MB"
    return f"{size} bytes"


async def read_upload(upload: UploadFile) -> bytes | UploadFailure:
    name = display_name(upload.filename)
    limit = settings.max_upload_bytes
    total = 0
    chunks: list[bytes] = []
    while True:
        block = await upload.read(1024 * 1024)
        if not block:
            break
        total += len(block)
        if total > limit:
            return UploadFailure(
                filename=name,
                message=f"This PDF is larger than the {limit_label(limit)} limit.",
            )
        chunks.append(block)
    data = b"".join(chunks)
    if not data:
        return UploadFailure(filename=name, message="This file is empty.")
    return data


def list_documents() -> list[StoredDocument]:
    with db_lock():
        with connect() as connection:
            rows = connection.execute(
                """
                SELECT id, name, size_bytes, page_count, status, error_message, created_at
                FROM documents
                ORDER BY created_at DESC, name ASC
                """
            ).fetchall()
    return [_row_to_document(row) for row in rows]


def get_document(document_id: str) -> StoredDocument:
    parsed = parse_document_id(document_id)
    with db_lock():
        with connect() as connection:
            row = connection.execute(
                """
                SELECT id, name, size_bytes, page_count, status, error_message, created_at
                FROM documents
                WHERE id = ?
                """,
                (parsed,),
            ).fetchone()
    if row is None:
        raise LookupError(parsed)
    return _row_to_document(row)


def delete_document(document_id: str) -> str:
    parsed = parse_document_id(document_id)
    path = upload_path(parsed)
    with db_lock():
        with connect() as connection:
            cursor = connection.execute("DELETE FROM documents WHERE id = ?", (parsed,))
            if cursor.rowcount == 0:
                raise LookupError(parsed)
    path.unlink(missing_ok=True)
    return parsed


def store_pdf(name: str, data: bytes) -> StoredDocument | UploadFailure:
    extraction = extract_pdf(data)
    if extraction.status == "invalid":
        return UploadFailure(filename=name, message=extraction.message or "This file is not a PDF.")

    document_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    path = upload_path(document_id)
    status = extraction.status if extraction.status in STORED_STATUSES else "error"
    message = extraction.message
    try:
        path.write_bytes(data)
        with db_lock():
            with connect() as connection:
                connection.execute(
                    """
                    INSERT INTO documents (
                        id, name, size_bytes, page_count, status, error_message, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        document_id,
                        name,
                        len(data),
                        extraction.page_count,
                        status,
                        message,
                        created_at,
                    ),
                )
                if extraction.pages:
                    connection.executemany(
                        """
                        INSERT INTO pages (document_id, page_number, text)
                        VALUES (?, ?, ?)
                        """,
                        [(document_id, page.page_number, page.text) for page in extraction.pages],
                    )
                if extraction.chunks:
                    connection.executemany(
                        """
                        INSERT INTO chunks (document_id, chunk_index, page_start, page_end, text)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        [
                            (
                                document_id,
                                chunk.chunk_index,
                                chunk.page_start,
                                chunk.page_end,
                                chunk.text,
                            )
                            for chunk in extraction.chunks
                        ],
                    )
        if extraction.chunks:
            embed_missing([document_id])
    except Exception:
        path.unlink(missing_ok=True)
        try:
            delete_document(document_id)
        except LookupError:
            pass
        return UploadFailure(filename=name, message="This PDF could not be stored.")

    return StoredDocument(
        id=document_id,
        name=name,
        size_bytes=len(data),
        page_count=extraction.page_count,
        status=status,
        error_message=message,
        created_at=created_at,
    )


async def ingest_uploads(uploads: list[UploadFile]) -> tuple[list[StoredDocument], list[UploadFailure]]:
    stored: list[StoredDocument] = []
    failures: list[UploadFailure] = []
    for upload in uploads:
        name = display_name(upload.filename)
        try:
            payload = await read_upload(upload)
            if isinstance(payload, UploadFailure):
                failures.append(payload)
                continue
            outcome = store_pdf(name, payload)
            if isinstance(outcome, UploadFailure):
                failures.append(outcome)
            else:
                stored.append(outcome)
        except Exception:
            failures.append(UploadFailure(filename=name, message="This PDF could not be stored."))
        finally:
            await upload.close()
    return stored, failures


def _row_to_document(row: object) -> StoredDocument:
    return StoredDocument(
        id=row["id"],
        name=row["name"],
        size_bytes=row["size_bytes"],
        page_count=row["page_count"],
        status=row["status"],
        error_message=row["error_message"],
        created_at=row["created_at"],
    )
