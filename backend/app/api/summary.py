from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.documents import parse_document_id
from app.services.progress import get_progress, summary_key
from app.services.summary import Brief, Citation, get_brief, insights_view, refine_brief, summary_view

router = APIRouter(prefix="/api", tags=["summary"])


class BriefRequest(BaseModel):
    documentId: str
    regenerate: bool = False


class BriefCitationOut(BaseModel):
    documentId: str
    documentName: str
    page: int
    quote: str


class BriefResponse(BaseModel):
    markdown: str
    citations: list[BriefCitationOut]
    status: str
    cached: bool
    source: str = "generated"


class ProgressResponse(BaseModel):
    message: str
    current: int
    total: int
    done: bool


def _citations(items: list[Citation]) -> list[BriefCitationOut]:
    return [
        BriefCitationOut(
            documentId=item.document_id,
            documentName=item.document_name,
            page=item.page,
            quote=item.quote,
        )
        for item in items
    ]


def _response(brief: Brief, markdown: str, citations: list[Citation]) -> BriefResponse:
    source = "none"
    if brief.status in {"ready", "incomplete"}:
        source = "cached" if brief.cached else "generated"
    return BriefResponse(
        markdown=markdown,
        citations=_citations(citations),
        status=brief.status,
        cached=brief.cached,
        source=source,
    )


@router.get("/summary/progress")
def summary_progress(documentId: str) -> ProgressResponse:
    try:
        document_id = parse_document_id(documentId)
    except LookupError:
        raise HTTPException(status_code=400, detail="A document ID is not valid.") from None
    job = get_progress(summary_key(document_id))
    return ProgressResponse(
        message=str(job.get("message") or ""),
        current=int(job.get("current") or 0),
        total=int(job.get("total") or 0),
        done=bool(job.get("done")),
    )


def _load(body: BriefRequest) -> Brief:
    try:
        document_id = parse_document_id(body.documentId)
    except LookupError:
        raise HTTPException(status_code=400, detail="A document ID is not valid.") from None
    try:
        return get_brief(document_id, body.regenerate)
    except LookupError:
        raise HTTPException(status_code=404, detail="That document was not found.") from None


@router.post("/summary")
def summary(body: BriefRequest) -> BriefResponse:
    brief = refine_brief(_load(body))
    markdown, citations = summary_view(brief)
    return _response(brief, markdown, citations)


@router.post("/insights")
def insights(body: BriefRequest) -> BriefResponse:
    brief = refine_brief(_load(body))
    markdown, citations = insights_view(brief)
    return _response(brief, markdown, citations)
