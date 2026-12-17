from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.services.documents import (
    StoredDocument,
    UploadFailure,
    delete_document,
    get_document,
    ingest_uploads,
    list_documents,
    upload_path,
)

router = APIRouter(prefix="/api/documents", tags=["documents"])


class DocumentOut(BaseModel):
    id: str
    name: str
    type: str = "pdf"
    sizeBytes: int
    uploadedAt: str
    status: str
    pageCount: int
    errorMessage: str | None = None


class UploadErrorOut(BaseModel):
    filename: str
    message: str


class UploadResult(BaseModel):
    documents: list[DocumentOut]
    errors: list[UploadErrorOut]


def _document_out(document: StoredDocument) -> DocumentOut:
    return DocumentOut(
        id=document.id,
        name=document.name,
        sizeBytes=document.size_bytes,
        uploadedAt=document.created_at,
        status=document.status,
        pageCount=document.page_count,
        errorMessage=document.error_message,
    )


def _missing() -> HTTPException:
    return HTTPException(status_code=404, detail="Document not found.")


@router.get("")
def list_all() -> list[DocumentOut]:
    return [_document_out(document) for document in list_documents()]


@router.get("/{document_id}")
def read_one(document_id: str) -> DocumentOut:
    try:
        return _document_out(get_document(document_id))
    except LookupError:
        raise _missing() from None


@router.get("/{document_id}/file")
def read_file(document_id: str) -> FileResponse:
    try:
        document = get_document(document_id)
        path = upload_path(document.id)
    except LookupError:
        raise _missing() from None
    if not path.is_file():
        raise _missing()
    return FileResponse(
        path,
        media_type="application/pdf",
        filename=document.name,
        content_disposition_type="inline",
    )


@router.delete("/{document_id}")
def remove(document_id: str) -> dict[str, str]:
    try:
        deleted = delete_document(document_id)
    except LookupError:
        raise _missing() from None
    return {"id": deleted}


@router.post("/upload", status_code=201)
async def upload(files: list[UploadFile] = File(...)) -> UploadResult:
    if not files:
        raise HTTPException(status_code=400, detail="Choose at least one PDF.")
    stored, failures = await ingest_uploads(files)
    errors = [UploadErrorOut(filename=failure.filename, message=failure.message) for failure in failures]
    if not stored:
        message = errors[0].message if errors else "No PDF was stored."
        raise HTTPException(
            status_code=400,
            detail={"message": message, "errors": [error.model_dump() for error in errors]},
        )
    return UploadResult(documents=[_document_out(document) for document in stored], errors=errors)
