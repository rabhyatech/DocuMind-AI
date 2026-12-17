import sqlite3
from pathlib import Path

import fitz
import pytest
from fastapi.testclient import TestClient

from app.services.chunking import TextChunk, bound_token_chunks


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    from app.core.config import settings
    from app.db import init_db
    from app.main import app

    monkeypatch.setattr(settings, "data_dir", str(tmp_path))
    init_db()
    with TestClient(app) as test_client:
        yield test_client


def _pdf(path: Path, pages: list[str]) -> bytes:
    document = fitz.open()
    for text in pages:
        page = document.new_page()
        page.insert_text((72, 720), text, fontsize=11)
    document.save(path)
    document.close()
    return path.read_bytes()


def _upload(client: TestClient, name: str, data: bytes) -> dict:
    response = client.post(
        "/api/documents/upload",
        files=[("files", (name, data, "application/pdf"))],
    )
    assert response.status_code == 201, response.text
    return response.json()["documents"][0]


def test_token_limit_splits_long_chunks() -> None:
    def encode(text: str) -> list[int]:
        return [ord(character) for character in text]

    def decode(token_ids: list[int]) -> str:
        return "".join(chr(token_id) for token_id in token_ids)

    source = TextChunk(0, 2, 3, "abcdefghijklmnopqrstuvwxy")
    bounded = bound_token_chunks([source], encode, decode, max_tokens=10, overlap_tokens=3)
    texts = [chunk.text for chunk, _ids in bounded]
    assert texts == [
        "abcdefghij",
        "hijklmnopq",
        "opqrstuvwx",
        "vwxy",
    ]
    assert all(chunk.page_start == 2 and chunk.page_end == 3 for chunk, _ids in bounded)
    short = TextChunk(4, 1, 1, "short")
    kept = bound_token_chunks([short], encode, decode, max_tokens=10, overlap_tokens=3)
    assert kept[0][0].text == "short"
    assert all(len(token_ids) <= 10 for _chunk, token_ids in bounded)


def test_retrieve_filters_ranks_and_deletes(client: TestClient, tmp_path: Path) -> None:
    llamas = _pdf(tmp_path / "llamas.pdf", ["Purple llamas graze on the north hill."])
    taxes = _pdf(tmp_path / "taxes.pdf", ["Quarterly tax forms are filed in April."])
    first = _upload(client, "llamas.pdf", llamas)
    second = _upload(client, "taxes.pdf", taxes)

    connection = sqlite3.connect(tmp_path / "documind.sqlite3")
    before = connection.execute(
        """
        SELECT e.vector
        FROM embeddings e
        JOIN chunks c ON c.id = e.chunk_id
        WHERE c.document_id = ?
        """,
        (first["id"],),
    ).fetchone()
    assert before is not None

    ranked = client.post(
        "/api/retrieve",
        json={"query": "purple llamas", "documentIds": [first["id"], second["id"]]},
    )
    assert ranked.status_code == 200
    results = ranked.json()["results"]
    assert len(results) >= 2
    assert len(results) <= 5
    assert results[0]["documentName"] == "llamas.pdf"
    assert "llamas" in results[0]["text"].lower()
    assert results[0]["pageNumber"] == 1
    tax_scores = [item["score"] for item in results if item["documentName"] == "taxes.pdf"]
    assert tax_scores
    assert results[0]["score"] > tax_scores[0]

    after = connection.execute(
        """
        SELECT e.vector
        FROM embeddings e
        JOIN chunks c ON c.id = e.chunk_id
        WHERE c.document_id = ?
        """,
        (first["id"],),
    ).fetchone()
    assert after[0] == before[0]

    filtered = client.post(
        "/api/retrieve",
        json={"query": "purple llamas", "documentIds": [second["id"]]},
    )
    assert filtered.status_code == 200
    assert filtered.json()["results"]
    assert all(item["documentName"] == "taxes.pdf" for item in filtered.json()["results"])

    for index in range(6):
        connection.execute(
            """
            INSERT INTO chunks (document_id, chunk_index, page_start, page_end, text)
            VALUES (?, ?, 1, 1, ?)
            """,
            (first["id"], 100 + index, f"Extra pasture note {index} about grazing."),
        )
    connection.commit()
    capped = client.post(
        "/api/retrieve",
        json={"query": "grazing pasture", "documentIds": [first["id"]]},
    )
    assert capped.status_code == 200
    assert len(capped.json()["results"]) == 5
    stored = connection.execute(
        """
        SELECT COUNT(*)
        FROM embeddings e
        JOIN chunks c ON c.id = e.chunk_id
        WHERE c.document_id = ?
        """,
        (first["id"],),
    ).fetchone()[0]
    assert stored > 5

    blank = client.post("/api/retrieve", json={"query": "  ", "documentIds": [first["id"]]})
    assert blank.status_code == 400
    invalid = client.post("/api/retrieve", json={"query": "llamas", "documentIds": ["../outside"]})
    assert invalid.status_code == 400

    removed = client.delete(f"/api/documents/{first['id']}")
    assert removed.status_code == 200
    assert connection.execute("SELECT COUNT(*) FROM chunks WHERE document_id = ?", (first["id"],)).fetchone()[0] == 0
    orphans = connection.execute(
        "SELECT COUNT(*) FROM embeddings e LEFT JOIN chunks c ON c.id = e.chunk_id WHERE c.id IS NULL"
    ).fetchone()[0]
    assert orphans == 0
