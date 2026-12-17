from dataclasses import dataclass

CHUNK_CHARS = 1000
CHUNK_OVERLAP = 200


@dataclass(frozen=True)
class PageText:
    page_number: int
    text: str


@dataclass(frozen=True)
class TextChunk:
    chunk_index: int
    page_start: int
    page_end: int
    text: str


def chunk_pages(
    pages: list[PageText],
    size: int = CHUNK_CHARS,
    overlap: int = CHUNK_OVERLAP,
) -> list[TextChunk]:
    if size <= 0 or overlap < 0 or overlap >= size:
        raise ValueError("Chunk overlap must be smaller than the chunk size.")

    spans: list[tuple[int, int, int]] = []
    pieces: list[str] = []
    offset = 0
    for page in pages:
        text = " ".join(page.text.split())
        if not text:
            continue
        if pieces:
            pieces.append("\n")
            offset += 1
        start = offset
        pieces.append(text)
        offset += len(text)
        spans.append((page.page_number, start, offset))

    if not spans:
        return []

    full = "".join(pieces)
    chunks: list[TextChunk] = []
    cursor = 0
    index = 0
    while cursor < len(full):
        end = min(len(full), cursor + size)
        snippet = full[cursor:end].strip()
        if snippet:
            chunks.append(
                TextChunk(
                    chunk_index=index,
                    page_start=_page_at(spans, cursor),
                    page_end=_page_at(spans, end - 1),
                    text=snippet,
                )
            )
            index += 1
        if end >= len(full):
            break
        next_cursor = end - overlap
        if next_cursor <= cursor:
            next_cursor = end
        cursor = next_cursor
    return chunks


def _page_at(spans: list[tuple[int, int, int]], offset: int) -> int:
    for number, start, end in spans:
        if start <= offset < end:
            return number
    return spans[-1][0]
