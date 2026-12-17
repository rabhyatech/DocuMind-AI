from dataclasses import dataclass, field

import pymupdf

from app.services.chunking import PageText, TextChunk, chunk_pages


@dataclass(frozen=True)
class Extraction:
    status: str
    message: str | None
    page_count: int = 0
    pages: list[PageText] = field(default_factory=list)
    chunks: list[TextChunk] = field(default_factory=list)


def extract_pdf(data: bytes) -> Extraction:
    if not data.startswith(b"%PDF-"):
        return Extraction(status="invalid", message="This file is not a PDF.")

    try:
        document = pymupdf.open(stream=data, filetype="pdf")
    except Exception:
        return Extraction(status="invalid", message="This PDF could not be opened.")

    try:
        return _read_document(document)
    except Exception:
        return Extraction(status="error", message="This PDF could not be read.")
    finally:
        document.close()


def _read_document(document: pymupdf.Document) -> Extraction:
    if document.needs_pass or document.is_encrypted:
        opened = document.authenticate("")
        if document.needs_pass and not opened:
            return Extraction(
                status="encrypted",
                message="This PDF is encrypted. A password is required before text can be extracted.",
                page_count=_safe_page_count(document),
            )

    page_count = document.page_count
    if page_count == 0:
        return Extraction(status="empty", message="This PDF has no pages.", page_count=0)

    pages: list[PageText] = []
    image_count = 0
    for index in range(page_count):
        page = document.load_page(index)
        text = page.get_text("text") or ""
        image_count += len(page.get_images())
        pages.append(PageText(page_number=index + 1, text=text))

    characters = sum(len(page.text.strip()) for page in pages)
    if characters == 0 and image_count > 0:
        return Extraction(
            status="scanned",
            message="No text layer was found. This looks like a scanned PDF.",
            page_count=page_count,
            pages=pages,
        )
    if characters == 0:
        return Extraction(
            status="empty",
            message="This PDF has no extractable text.",
            page_count=page_count,
            pages=pages,
        )

    return Extraction(
        status="ready",
        message=None,
        page_count=page_count,
        pages=pages,
        chunks=chunk_pages(pages),
    )


def _safe_page_count(document: pymupdf.Document) -> int:
    try:
        if document.needs_pass:
            return 0
        return document.page_count
    except Exception:
        return 0
