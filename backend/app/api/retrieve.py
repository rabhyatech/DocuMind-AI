from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.documents import parse_document_id
from app.services.embeddings import RetrieveHit, retrieve

router = APIRouter(prefix="/api", tags=["retrieve"])


class RetrieveRequest(BaseModel):
    query: str
    documentIds: list[str]


class RetrieveResult(BaseModel):
    text: str
    documentName: str
    pageNumber: int
    score: float


class RetrieveResponse(BaseModel):
    results: list[RetrieveResult]


def _result(hit: RetrieveHit) -> RetrieveResult:
    return RetrieveResult(
        text=hit.text,
        documentName=hit.document_name,
        pageNumber=hit.page_number,
        score=hit.score,
    )


@router.post("/retrieve")
def retrieve_chunks(body: RetrieveRequest) -> RetrieveResponse:
    query = body.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Write a query.")
    try:
        document_ids = [parse_document_id(value) for value in body.documentIds]
    except LookupError:
        raise HTTPException(status_code=400, detail="A document ID is not valid.") from None
    unique_ids = list(dict.fromkeys(document_ids))
    hits = retrieve(query, unique_ids)
    return RetrieveResponse(results=[_result(hit) for hit in hits])
