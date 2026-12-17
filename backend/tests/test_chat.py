import json
from pathlib import Path

from google.genai.errors import ServerError

import pytest
from fastapi.testclient import TestClient

from app.services.chat import ModelCallError, answer_question
from app.services.embeddings import RetrieveHit

DOCUMENT_ID = "ddbd16e1-25ad-468a-b6a3-88908dc4dc40"
CHUNK = "A servlet is a Java class that runs on the server and makes a web page."


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    from app.core.config import settings
    from app.db import init_db
    from app.main import app

    monkeypatch.setattr(settings, "data_dir", str(tmp_path))
    init_db()
    with TestClient(app) as test_client:
        yield test_client


def _hit() -> RetrieveHit:
    return RetrieveHit(
        text=CHUNK,
        document_name="Java_Unit3_Notes.pdf",
        page_number=1,
        score=0.7,
        document_id=DOCUMENT_ID,
    )


def _patch_hits(monkeypatch: pytest.MonkeyPatch, hits: list[RetrieveHit]) -> None:
    def fake_retrieve(query: str, document_ids: list[str], limit: int = 5) -> list[RetrieveHit]:
        assert query
        assert document_ids == [DOCUMENT_ID]
        assert limit == 5
        return hits

    monkeypatch.setattr("app.services.chat.retrieve", fake_retrieve)


def test_missing_key_returns_passages_without_calling_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", lambda _name: "")

    def fail(_prompt: str) -> str:
        raise AssertionError("Gemini was called")

    monkeypatch.setattr("app.services.chat.generate_answer", fail)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "missing_key"
    assert CHUNK in result.markdown
    assert result.citations[0].quote in CHUNK
    assert result.citations[0].page == 1
    assert result.citations[0].document_name == "Java_Unit3_Notes.pdf"


def test_citations_must_come_from_the_retrieved_chunk(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr(
        "app.services.chat.dotenv_value",
        lambda name: "test-key" if name == "GEMINI_API_KEY" else "",
    )

    def fake(prompt: str) -> str:
        assert CHUNK in prompt
        assert "the rest of the pdf" not in prompt
        return json.dumps(
            {
                "answer": "A servlet is a Java class that runs on the server.",
                "in_notes": True,
                "citations": [
                    {"index": 1, "quote": "A servlet is a Java class that runs on the server"},
                    {"index": 1, "quote": "this phrase was not retrieved"},
                    {"index": 4, "quote": "A servlet is a Java class that runs on the server"},
                ],
            }
        )

    monkeypatch.setattr("app.services.chat.generate_answer", fake)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "answered"
    assert len(result.citations) == 1
    assert result.citations[0].document_id == DOCUMENT_ID
    assert result.citations[0].page == 1
    assert result.citations[0].quote.casefold() in CHUNK.casefold()


def test_declined_or_uncited_answers_say_the_notes_do_not_contain_it(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr(
        "app.services.chat.dotenv_value",
        lambda name: "test-key" if name == "GEMINI_API_KEY" else "",
    )
    replies = iter(
        [
            json.dumps({"answer": "The notes do not contain the answer.", "in_notes": False, "citations": []}),
            json.dumps(
                {
                    "answer": "Servlets were invented in 1996 by an outside source.",
                    "in_notes": True,
                    "citations": [{"index": 1, "quote": "invented in 1996"}],
                }
            ),
        ]
    )
    monkeypatch.setattr("app.services.chat.generate_answer", lambda _prompt: next(replies))
    declined = answer_question("What is a servlet?", [DOCUMENT_ID])
    uncited = answer_question("When were servlets invented?", [DOCUMENT_ID])
    assert declined.status == "not_in_notes"
    assert declined.citations == []
    assert uncited.status == "not_in_notes"
    assert "1996" not in uncited.markdown


@pytest.mark.parametrize("status", ["quota", "network"])
def test_model_failures_return_passages(monkeypatch: pytest.MonkeyPatch, status: str) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr(
        "app.services.chat.dotenv_value",
        lambda name: "test-key" if name == "GEMINI_API_KEY" else "",
    )

    def fail(_prompt: str) -> str:
        raise ModelCallError(status)

    monkeypatch.setattr("app.services.chat.generate_answer", fail)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == status
    assert CHUNK in result.markdown
    assert result.citations[0].document_name == "Java_Unit3_Notes.pdf"


def _install_fake_gemini(monkeypatch: pytest.MonkeyPatch, failures: int) -> list[str]:
    models: list[str] = []

    class FakeModels:
        def generate_content(self, **kwargs):
            models.append(kwargs["model"])
            if len(models) <= failures:
                raise ServerError(503, {"status": "UNAVAILABLE", "message": "high demand"}, None)
            return type(
                "Response",
                (),
                {
                    "text": json.dumps(
                        {
                            "answer": "A servlet is a Java class that runs on the server.",
                            "in_notes": True,
                            "citations": [
                                {
                                    "index": 1,
                                    "quote": "A servlet is a Java class that runs on the server",
                                }
                            ],
                        }
                    )
                },
            )()

    class FakeClient:
        def __init__(self, api_key: str, http_options=None):
            assert api_key == "test-key"
            self.models = FakeModels()

    monkeypatch.setattr("google.genai.Client", FakeClient)
    monkeypatch.setattr(
        "app.services.chat.dotenv_value",
        lambda name: "test-key" if name == "GEMINI_API_KEY" else "",
    )
    monkeypatch.setattr("app.services.chat.retrieve", lambda *_args, **_kwargs: [_hit()])
    return models


def test_unavailable_primary_uses_fallback_once(monkeypatch: pytest.MonkeyPatch) -> None:
    models = _install_fake_gemini(monkeypatch, failures=1)
    from app.services.chat import answer_question

    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert models == ["gemini-3.8-flash", "gemini-3.5-flash-lite"]
    assert result.status == "answered"
    assert "Java class" in result.markdown


def test_overloaded_fallback_stops_after_one_call(monkeypatch: pytest.MonkeyPatch) -> None:
    models = _install_fake_gemini(monkeypatch, failures=2)
    from app.services.chat import answer_question

    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert models == ["gemini-3.8-flash", "gemini-3.5-flash-lite"]
    assert result.status == "network"
    assert CHUNK in result.markdown


def test_chat_route_validates_input_and_empty_notes(client: TestClient) -> None:
    blank = client.post("/api/chat", json={"message": "  ", "documentIds": [DOCUMENT_ID]})
    assert blank.status_code == 400
    invalid = client.post("/api/chat", json={"message": "What is a servlet?", "documentIds": ["demo-field-notes"]})
    assert invalid.status_code == 400
    empty = client.post("/api/chat", json={"message": "What is a servlet?", "documentIds": [DOCUMENT_ID]})
    assert empty.status_code == 200
    body = empty.json()
    assert body["status"] == "not_in_notes"
    assert body["citations"] == []
    assert "do not contain the answer" in body["markdown"].lower()
