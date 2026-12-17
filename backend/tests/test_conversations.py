from pathlib import Path

import pytest
from fastapi.testclient import TestClient

DOCUMENT_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
CONVERSATION_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
USER_ID = "cccccccc-cccc-cccc-cccc-cccccccccccc"
ASSISTANT_ID = "dddddddd-dddd-dddd-dddd-dddddddddddd"


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    from app.core.config import settings
    from app.db import init_db
    from app.main import app

    monkeypatch.setattr(settings, "data_dir", str(tmp_path))
    init_db()
    with TestClient(app) as test_client:
        yield test_client


def _store_document() -> None:
    from app.db import connect, db_lock

    with db_lock():
        with connect() as connection:
            connection.execute(
                """
                INSERT INTO documents (
                    id, name, size_bytes, page_count, status, error_message, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (DOCUMENT_ID, "Servlet notes.pdf", 1200, 2, "ready", None, "2026-12-17T09:00:00+00:00"),
            )


def _messages() -> list[dict]:
    return [
        {
            "id": USER_ID,
            "role": "user",
            "markdown": "What does a servlet do on the server?",
            "createdAt": "2026-12-17T09:30:00+00:00",
            "citations": [],
        },
        {
            "id": ASSISTANT_ID,
            "role": "assistant",
            "markdown": "A servlet is a Java class that runs on the server.",
            "createdAt": "2026-12-17T09:30:02+00:00",
            "citations": [
                {
                    "documentId": DOCUMENT_ID,
                    "documentName": "Servlet notes.pdf",
                    "page": 1,
                    "quote": "A servlet is a Java class that runs on the server.",
                    "demonstration": False,
                }
            ],
        },
    ]


def test_saves_messages_citations_and_titles_from_the_question(client: TestClient) -> None:
    _store_document()
    created = client.post(
        "/api/conversations",
        json={"id": CONVERSATION_ID, "documentIds": [DOCUMENT_ID], "messages": _messages()},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["title"] == "What does a servlet do on the server?"
    assert body["documents"] == [{"id": DOCUMENT_ID, "name": "Servlet notes.pdf", "missing": False}]
    assert body["createdAt"]
    assert body["updatedAt"]
    assert body["messages"][0]["role"] == "user"
    assert body["messages"][0]["createdAt"]
    citation = body["messages"][1]["citations"][0]
    assert citation["documentId"] == DOCUMENT_ID
    assert citation["documentName"] == "Servlet notes.pdf"
    assert citation["page"] == 1
    assert citation["quote"] == "A servlet is a Java class that runs on the server."
    assert citation["missing"] is False

    again = client.post(
        "/api/conversations",
        json={"id": CONVERSATION_ID, "documentIds": [DOCUMENT_ID], "messages": _messages()},
    )
    assert again.status_code == 201
    assert len(again.json()["messages"]) == 2

    follow = client.post(
        f"/api/conversations/{CONVERSATION_ID}/messages",
        json={
            "messages": [
                {
                    "id": "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
                    "role": "user",
                    "markdown": "A later question should not replace the title.",
                    "citations": [],
                }
            ]
        },
    )
    assert follow.status_code == 200
    assert follow.json()["title"] == "What does a servlet do on the server?"


def test_reopens_after_a_new_api_client(client: TestClient) -> None:
    from app.main import app

    saved = client.post(
        "/api/conversations",
        json={"id": CONVERSATION_ID, "documentIds": ["demo-field-notes"], "messages": _messages()},
    )
    assert saved.status_code == 201

    with TestClient(app) as restarted:
        listed = restarted.get("/api/conversations")
        assert listed.status_code == 200
        rows = listed.json()
        assert len(rows) == 1
        assert rows[0]["id"] == CONVERSATION_ID
        assert rows[0]["messages"][1]["citations"][0]["page"] == 1
        opened = restarted.get(f"/api/conversations/{CONVERSATION_ID}")
        assert opened.status_code == 200
        assert opened.json()["messages"][0]["markdown"] == "What does a servlet do on the server?"
        assert opened.json()["documents"][0]["missing"] is False


def test_rename_delete_and_deleted_document(client: TestClient) -> None:
    _store_document()
    client.post(
        "/api/conversations",
        json={"id": CONVERSATION_ID, "documentIds": [DOCUMENT_ID], "messages": _messages()},
    )
    renamed = client.patch(f"/api/conversations/{CONVERSATION_ID}", json={"title": "Servlet thread"})
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "Servlet thread"

    from app.db import connect, db_lock

    with db_lock():
        with connect() as connection:
            connection.execute("DELETE FROM documents WHERE id = ?", (DOCUMENT_ID,))

    opened = client.get(f"/api/conversations/{CONVERSATION_ID}")
    assert opened.status_code == 200
    body = opened.json()
    assert body["documents"][0]["missing"] is True
    assert body["documents"][0]["name"] is None
    citation = body["messages"][1]["citations"][0]
    assert citation["missing"] is True
    assert citation["documentName"] == "Servlet notes.pdf"
    assert citation["quote"] == "A servlet is a Java class that runs on the server."

    removed = client.delete(f"/api/conversations/{CONVERSATION_ID}")
    assert removed.status_code == 200
    assert client.get(f"/api/conversations/{CONVERSATION_ID}").status_code == 404
    assert client.get("/api/conversations").json() == []
