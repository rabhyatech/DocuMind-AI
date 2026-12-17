import sqlite3
from pathlib import Path

import fitz
import pytest
from fastapi.testclient import TestClient

from app.services.chunking import CHUNK_OVERLAP, PageText, chunk_pages


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    from app.core.config import settings
    from app.db import init_db
    from app.main import app

    monkeypatch.setattr(settings, "data_dir", str(tmp_path))
    init_db()
    with TestClient(app) as test_client:
        yield test_client


def _save(document: fitz.Document, path: Path, **kwargs: object) -> bytes:
    document.save(path, **kwargs)
    document.close()
    return path.read_bytes()


def text_pdf(path: Path, pages: list[str]) -> bytes:
    document = fitz.open()
    for text in pages:
        page = document.new_page()
        if text:
            page.insert_text((72, 720), text, fontsize=11)
    return _save(document, path)


def empty_pdf(path: Path) -> bytes:
    document = fitz.open()
    document.new_page()
    return _save(document, path)


def scanned_pdf(path: Path) -> bytes:
    document = fitz.open()
    page = document.new_page()
    pixmap = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 8, 8), 1)
    pixmap.clear_with(0)
    page.insert_image(fitz.Rect(72, 72, 180, 180), pixmap=pixmap)
    return _save(document, path)


def encrypted_pdf(path: Path) -> bytes:
    document = fitz.open()
    page = document.new_page()
    page.insert_text((72, 720), "hidden text", fontsize=11)
    return _save(
        document,
        path,
        encryption=fitz.PDF_ENCRYPT_AES_256,
        owner_pw="owner-secret",
        user_pw="user-secret",
    )


def upload(client: TestClient, name: str, data: bytes):
    return client.post(
        "/api/documents/upload",
        files=[("files", (name, data, "application/pdf"))],
    )


def test_chunks_overlap_and_keep_page_numbers() -> None:
    first = "alpha " * 400
    chunks = chunk_pages([PageText(1, first), PageText(2, "beta ending")])
    assert len(chunks) >= 2
    assert chunks[0].page_start == 1
    shared = chunks[0].text[-CHUNK_OVERLAP:].strip()
    assert shared[:40] in chunks[1].text
    assert chunks[-1].page_end == 2


def test_upload_lists_reads_and_deletes(client: TestClient, tmp_path: Path) -> None:
    payload = text_pdf(tmp_path / "notes.pdf", ["Page one claim.", "Page two claim."])
    created = upload(client, "notes.pdf", payload)
    assert created.status_code == 201
    body = created.json()
    document = body["documents"][0]
    assert body["errors"] == []
    assert document["name"] == "notes.pdf"
    assert document["status"] == "ready"
    assert document["pageCount"] == 2
    assert document["sizeBytes"] == len(payload)
    assert document["errorMessage"] is None

    listed = client.get("/api/documents")
    assert listed.status_code == 200
    assert listed.json()[0]["id"] == document["id"]

    detail = client.get(f"/api/documents/{document['id']}")
    assert detail.status_code == 200
    assert detail.json()["pageCount"] == 2

    downloaded = client.get(f"/api/documents/{document['id']}/file")
    assert downloaded.status_code == 200
    assert downloaded.content.startswith(b"%PDF-")
    assert downloaded.headers["content-type"].startswith("application/pdf")

    connection = sqlite3.connect(tmp_path / "documind.sqlite3")
    pages = connection.execute(
        "SELECT page_number, text FROM pages WHERE document_id = ? ORDER BY page_number",
        (document["id"],),
    ).fetchall()
    chunks = connection.execute(
        "SELECT page_start, page_end, text FROM chunks WHERE document_id = ? ORDER BY chunk_index",
        (document["id"],),
    ).fetchall()
    assert [row[0] for row in pages] == [1, 2]
    assert "Page one claim." in pages[0][1]
    assert "Page two claim." in pages[1][1]
    assert chunks
    assert chunks[0][0] == 1
    assert chunks[-1][1] == 2

    removed = client.delete(f"/api/documents/{document['id']}")
    assert removed.status_code == 200
    assert removed.json() == {"id": document["id"]}
    assert client.get(f"/api/documents/{document['id']}").status_code == 404
    assert client.get(f"/api/documents/{document['id']}/file").status_code == 404
    assert connection.execute("SELECT COUNT(*) FROM pages").fetchone()[0] == 0
    assert connection.execute("SELECT COUNT(*) FROM chunks").fetchone()[0] == 0
    assert list((tmp_path / "uploads").glob("*.pdf")) == []


def test_multiple_files_keep_valid_pdf_and_report_invalid(client: TestClient, tmp_path: Path) -> None:
    good = text_pdf(tmp_path / "good.pdf", ["A real sentence."])
    response = client.post(
        "/api/documents/upload",
        files=[
            ("files", ("good.pdf", good, "application/pdf")),
            ("files", ("notes.txt", b"not a pdf", "text/plain")),
        ],
    )
    assert response.status_code == 201
    body = response.json()
    assert len(body["documents"]) == 1
    assert body["documents"][0]["status"] == "ready"
    assert "not a PDF" in body["errors"][0]["message"]
    assert len(client.get("/api/documents").json()) == 1


def test_invalid_pdf_is_rejected_without_storage(client: TestClient, tmp_path: Path) -> None:
    response = upload(client, "broken.pdf", b"%PDF-1.4\nnot-a-real-body")
    assert response.status_code == 400
    assert "PDF" in response.json()["detail"]["message"]
    assert client.get("/api/documents").json() == []
    assert list((tmp_path / "uploads").glob("*.pdf")) == []


def test_empty_and_scanned_are_stored(client: TestClient, tmp_path: Path) -> None:
    empty = upload(client, "blank.pdf", empty_pdf(tmp_path / "blank.pdf"))
    scanned = upload(client, "scan.pdf", scanned_pdf(tmp_path / "scan.pdf"))
    assert empty.status_code == 201
    assert empty.json()["documents"][0]["status"] == "empty"
    assert scanned.status_code == 201
    assert scanned.json()["documents"][0]["status"] == "scanned"
    assert "scanned" in scanned.json()["documents"][0]["errorMessage"].lower()

    connection = sqlite3.connect(tmp_path / "documind.sqlite3")
    assert connection.execute("SELECT COUNT(*) FROM chunks").fetchone()[0] == 0
    assert connection.execute("SELECT COUNT(*) FROM pages").fetchone()[0] == 2


def test_encrypted_pdf_is_stored_without_text(client: TestClient, tmp_path: Path) -> None:
    response = upload(client, "secret.pdf", encrypted_pdf(tmp_path / "secret.pdf"))
    assert response.status_code == 201
    document = response.json()["documents"][0]
    assert document["status"] == "encrypted"
    assert "password" in document["errorMessage"].lower()
    connection = sqlite3.connect(tmp_path / "documind.sqlite3")
    assert connection.execute("SELECT COUNT(*) FROM chunks").fetchone()[0] == 0


def test_oversize_file_is_rejected(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import settings

    monkeypatch.setattr(settings, "max_upload_bytes", 32)
    response = upload(client, "big.pdf", b"%PDF-" + b"x" * 64)
    assert response.status_code == 400
    assert "limit" in response.json()["detail"]["message"]


def test_path_traversal_stays_inside_upload_dir(client: TestClient, tmp_path: Path) -> None:
    payload = text_pdf(tmp_path / "safe.pdf", ["Stay inside the upload directory."])
    response = upload(client, "../../outside.pdf", payload)
    assert response.status_code == 201
    assert response.json()["documents"][0]["name"] == "outside.pdf"
    stored = list((tmp_path / "uploads").glob("*.pdf"))
    assert len(stored) == 1
    assert stored[0].parent == (tmp_path / "uploads").resolve()
    assert not (tmp_path.parent / "outside.pdf").exists()
    assert client.get("/api/documents/not-a-uuid").status_code == 404
    assert client.get("/api/documents/not-a-uuid/file").status_code == 404
    assert client.delete("/api/documents/../../outside").status_code == 404
