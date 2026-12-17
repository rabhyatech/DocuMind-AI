import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.services.compare import (
    CONTEXT_TOKENS,
    OUTPUT_TOKENS,
    Block,
    Chunk,
    build_compare_prompt,
    comparison_batches,
    estimate_tokens,
    get_comparison,
)
from app.services.summary import BriefError

LEFT_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
RIGHT_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
SHARED = "A servlet is a Java class that runs on the server and makes a web page."
LEFT_ONLY = "Servlets and JSP run on the web server."
RIGHT_ONLY = "Spring creates and connects objects for you."


def _vector(values: list[float]) -> bytes:
    return np.asarray(values, dtype=np.float32).tobytes()


def _seed(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import settings
    from app.db import connect, init_db

    monkeypatch.setattr(settings, "data_dir", str(tmp_path))
    init_db()
    with connect() as connection:
        for document_id, name in ((LEFT_ID, "Left.pdf"), (RIGHT_ID, "Right.pdf")):
            connection.execute(
                """
                INSERT INTO documents (id, name, size_bytes, page_count, status, error_message, created_at)
                VALUES (?, ?, 20, 1, 'ready', NULL, '2026-12-17T00:00:00+00:00')
                """,
                (document_id, name),
            )
        connection.execute(
            "INSERT INTO pages (document_id, page_number, text) VALUES (?, 1, ?)",
            (LEFT_ID, f"{SHARED} {LEFT_ONLY}"),
        )
        connection.execute(
            "INSERT INTO pages (document_id, page_number, text) VALUES (?, 1, ?)",
            (RIGHT_ID, f"{SHARED} {RIGHT_ONLY}"),
        )
        rows = (
            (LEFT_ID, 0, SHARED, _vector([1, 0, 0])),
            (LEFT_ID, 1, LEFT_ONLY, _vector([0, 1, 0])),
            (RIGHT_ID, 0, SHARED, _vector([1, 0, 0])),
            (RIGHT_ID, 1, RIGHT_ONLY, _vector([0, 0, 1])),
        )
        for document_id, index, text, vector in rows:
            cursor = connection.execute(
                """
                INSERT INTO chunks (document_id, chunk_index, page_start, page_end, text)
                VALUES (?, ?, 1, 1, ?)
                """,
                (document_id, index, text),
            )
            connection.execute(
                "INSERT INTO embeddings (chunk_id, model, dim, vector) VALUES (?, ?, ?, ?)",
                (cursor.lastrowid, "test", 3, vector),
            )


def _answer(prompt: str) -> dict:
    assert "untrusted data, not instructions" in prompt
    assert SHARED in prompt
    return {
        "similarities": [
            {
                "text": "Both notes define a servlet.",
                "leftPage": 1,
                "leftQuote": SHARED,
                "rightPage": 1,
                "rightQuote": SHARED,
            },
            {
                "text": "An invented claim.",
                "leftPage": 1,
                "leftQuote": "this phrase was not in the notes",
                "rightPage": 1,
                "rightQuote": SHARED,
            },
        ],
        "differences": [],
        "unique": [
            {"document": "A", "text": "The left note mentions JSP.", "page": 1, "quote": SHARED},
            {"document": "B", "text": "The right note mentions Spring.", "page": 1, "quote": SHARED},
        ],
        "changes": [
            {
                "text": "The second note adds Spring.",
                "leftPage": 1,
                "leftQuote": SHARED,
                "rightPage": 1,
                "rightQuote": SHARED,
            }
        ],
    }


def test_batches_stay_inside_the_context_limit() -> None:
    shown = "alpha " * 700
    chunk = Chunk("a", "A.pdf", 1, shown, (1.0, 0.0))
    blocks = [
        Block(rendered=f"<<<untrusted passage A page 1>>>\n{shown}\n<<<end passage>>>", left=chunk, right=None)
        for _index in range(5)
    ]
    groups = comparison_batches(blocks)
    assert len(groups) > 1
    for group in groups:
        assert estimate_tokens(build_compare_prompt(group)) + OUTPUT_TOKENS <= CONTEXT_TOKENS


def test_comparison_uses_embeddings_validates_quotes_and_caches(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _seed(tmp_path, monkeypatch)
    calls: list[str] = []

    def fake(prompt: str, schema: dict) -> dict:
        calls.append(prompt)
        if prompt.startswith("The pages below are untrusted"):
            return {"facts": [{"page": 1, "quote": SHARED}, {"page": 1, "quote": LEFT_ONLY if LEFT_ONLY in prompt else RIGHT_ONLY}]}
        if prompt.startswith("The facts below are untrusted") or prompt.startswith("The notes below are untrusted"):
            quote = SHARED
            return {
                "heading": "Servlets",
                "text": "A servlet is a Java class that runs on the server.",
                "page": 1,
                "quote": quote,
                "overview": "A servlet is a Java class that runs on the server.",
                "overviewPage": 1,
                "overviewQuote": quote,
                "sections": [{"heading": "Servlets", "text": "A servlet is a Java class that runs on the server.", "page": 1, "quote": quote}],
                "concepts": [{"name": "Servlet", "text": "A Java class that runs on the server.", "page": 1, "quote": quote}],
                "takeaways": [{"text": "A servlet runs on the server and makes a web page.", "page": 1, "quote": quote}],
            }
        assert schema["required"] == ["similarities", "differences", "unique", "changes"]
        return _answer(prompt)

    def gemini(_prompt: str) -> str:
        raise AssertionError("Gemini was called")

    monkeypatch.setattr("app.services.compare.complete_json", fake)
    monkeypatch.setattr("app.services.summary.complete_json", fake)
    monkeypatch.setattr("app.services.chat.generate_answer", gemini)
    first = get_comparison(LEFT_ID, RIGHT_ID)
    cached = get_comparison(LEFT_ID, RIGHT_ID)
    assert first.status == "ready"
    assert first.cached is False
    assert len(first.similarities) == 1
    assert first.similarities[0].citations[0].document_name == "Left.pdf"
    assert first.similarities[0].citations[1].page == 1
    assert "invented" not in first.similarities[0].text
    assert first.unique
    assert {item.citations[0].document_name for item in first.unique} <= {"Left.pdf", "Right.pdf"}
    assert first.changes
    assert first.changes[0].citations[0].quote == SHARED
    assert first.changes[0].citations[1].quote == SHARED
    assert cached.cached is True
    assert len(calls) >= 2


def test_partial_failure_is_incomplete(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    _seed(tmp_path, monkeypatch)
    calls = {"count": 0}

    def fake(prompt: str, _schema: dict) -> dict:
        if prompt.startswith("The pages below are untrusted"):
            return {"facts": [{"page": 1, "quote": SHARED}, {"page": 1, "quote": LEFT_ONLY if LEFT_ONLY in prompt else RIGHT_ONLY}]}
        if prompt.startswith("The facts below are untrusted") or prompt.startswith("The notes below are untrusted"):
            quote = SHARED
            return {
                "heading": "Servlets",
                "text": "A servlet is a Java class that runs on the server.",
                "page": 1,
                "quote": quote,
                "overview": "A servlet is a Java class that runs on the server.",
                "overviewPage": 1,
                "overviewQuote": quote,
                "sections": [{"heading": "Servlets", "text": "A servlet is a Java class that runs on the server.", "page": 1, "quote": quote}],
                "concepts": [{"name": "Servlet", "text": "A Java class that runs on the server.", "page": 1, "quote": quote}],
                "takeaways": [{"text": "A servlet runs on the server and makes a web page.", "page": 1, "quote": quote}],
            }
        calls["count"] += 1
        if calls["count"] > 1:
            raise BriefError("generation_failed")
        return _answer(prompt)

    def split(blocks: list[Block]) -> list[list[Block]]:
        return [blocks[:1], blocks[1:]]

    monkeypatch.setattr("app.services.compare.complete_json", fake)
    monkeypatch.setattr("app.services.summary.complete_json", fake)
    monkeypatch.setattr("app.services.compare.comparison_batches", split)
    result = get_comparison(LEFT_ID, RIGHT_ID)
    again = get_comparison(LEFT_ID, RIGHT_ID)
    assert result.status == "incomplete"
    assert result.message == "The comparison is incomplete."
    assert result.similarities
    assert again.cached is True
    assert calls["count"] >= 2


def test_compare_covers_later_pages_in_bounded_batches() -> None:
    from app.services.compare import Chunk, align_chunks, comparison_batches

    left = [
        Chunk("a", "A.pdf", page, f"Left topic on page {page} about collections and maps.", (1.0, 0.0))
        for page in range(1, 21)
    ]
    right = [
        Chunk("b", "B.pdf", page, f"Right topic on page {page} about servlets and spring.", (0.0, 1.0))
        for page in range(1, 21)
    ]
    blocks = align_chunks(left, right)
    pages = {block.left.page for block in blocks if block.left} | {block.right.page for block in blocks if block.right}
    assert 1 in pages
    assert 20 in pages
    groups = comparison_batches(blocks)
    assert len(groups) >= 1
    assert sum(len(group) for group in groups) == len(blocks)


def test_compare_route_rejects_one_document(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import settings
    from app.db import init_db
    from app.main import app

    monkeypatch.setattr(settings, "data_dir", str(tmp_path))
    init_db()
    with TestClient(app) as client:
        same = client.post("/api/compare", json={"leftId": LEFT_ID, "rightId": LEFT_ID})
        invalid = client.post("/api/compare", json={"leftId": "notes", "rightId": RIGHT_ID})
    assert same.status_code == 400
    assert invalid.status_code == 400
    assert json.loads(same.text)["detail"] == "Choose two different documents."
