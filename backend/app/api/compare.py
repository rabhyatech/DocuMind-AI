from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.compare import Citation, Comparison, Item, get_comparison
from app.services.documents import parse_document_id
from app.services.progress import compare_key, get_progress

router = APIRouter(prefix="/api", tags=["compare"])


class CompareRequest(BaseModel):
    leftId: str
    rightId: str
    regenerate: bool = False


class CompareCitationOut(BaseModel):
    documentId: str
    documentName: str
    page: int
    quote: str


class CompareItemOut(BaseModel):
    text: str
    citations: list[CompareCitationOut]


class CompareResponse(BaseModel):
    status: str
    cached: bool
    message: str
    source: str = "generated"
    similarities: list[CompareItemOut]
    differences: list[CompareItemOut]
    unique: list[CompareItemOut]
    changes: list[CompareItemOut]


def _item(item: Item) -> CompareItemOut:
    return CompareItemOut(text=item.text, citations=[_citation(citation) for citation in item.citations])


def _citation(citation: Citation) -> CompareCitationOut:
    return CompareCitationOut(
        documentId=citation.document_id,
        documentName=citation.document_name,
        page=citation.page,
        quote=citation.quote,
    )


def _response(result: Comparison) -> CompareResponse:
    source = "none"
    if result.status in {"ready", "incomplete"}:
        source = "cached" if result.cached else "generated"
    return CompareResponse(
        status=result.status,
        cached=result.cached,
        message=result.message,
        source=source,
        similarities=[_item(item) for item in result.similarities],
        differences=[_item(item) for item in result.differences],
        unique=[_item(item) for item in result.unique],
        changes=[_item(item) for item in result.changes],
    )


class ProgressResponse(BaseModel):
    message: str
    current: int
    total: int
    done: bool


@router.get("/compare/progress")
def compare_progress(leftId: str, rightId: str) -> ProgressResponse:
    try:
        left_id = parse_document_id(leftId)
        right_id = parse_document_id(rightId)
    except LookupError:
        raise HTTPException(status_code=400, detail="A document ID is not valid.") from None
    job = get_progress(compare_key(left_id, right_id))
    return ProgressResponse(
        message=str(job.get("message") or ""),
        current=int(job.get("current") or 0),
        total=int(job.get("total") or 0),
        done=bool(job.get("done")),
    )


@router.post("/compare")
def compare(body: CompareRequest) -> CompareResponse:
    try:
        left_id = parse_document_id(body.leftId)
        right_id = parse_document_id(body.rightId)
    except LookupError:
        raise HTTPException(status_code=400, detail="A document ID is not valid.") from None
    if left_id == right_id:
        raise HTTPException(status_code=400, detail="Choose two different documents.")
    try:
        return _response(get_comparison(left_id, right_id, body.regenerate))
    except LookupError:
        raise HTTPException(status_code=404, detail="That document was not found.") from None
