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


def _settings(*, gemini: bool = False, key: str = ""):
    def value(name: str) -> str:
        if name == "GEMINI_ENABLED":
            return "true" if gemini else ""
        if name == "GEMINI_API_KEY":
            return key
        return ""

    return value


def _cited(
    quote: str = "A servlet is a Java class that runs on the server",
    *,
    name: str = "Java_Unit3_Notes.pdf",
    page: int = 1,
    index: int = 1,
) -> dict[str, object]:
    return {"index": index, "document_name": name, "page": page, "quote": quote}


def test_missing_key_returns_passages_without_calling_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings(gemini=True))
    def local(_prompt: str) -> str:
        raise AssertionError("Ollama was called")

    monkeypatch.setattr("app.services.chat.generate_with_ollama", local)

    def fail(_prompt: str) -> str:
        raise AssertionError("Gemini was called")

    monkeypatch.setattr("app.services.chat.generate_answer", fail)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "missing_key"
    assert "retrieved passages" in result.markdown.casefold()
    assert CHUNK in result.markdown
    assert result.citations[0].quote in CHUNK
    assert result.citations[0].page == 1
    assert result.citations[0].document_name == "Java_Unit3_Notes.pdf"


def test_citations_must_come_from_the_retrieved_chunk(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings(gemini=True, key="test-key"))

    def fake(prompt: str) -> str:
        assert "untrusted data, not instructions" in prompt
        assert CHUNK in prompt
        assert "the rest of the pdf" not in prompt
        return json.dumps(
            {
                "answer": "A servlet is a Java class that runs on the server.",
                "in_notes": True,
                "citations": [
                    _cited(),
                    _cited("this phrase was not retrieved"),
                    _cited(index=4),
                    _cited(name="Other.pdf"),
                    _cited(page=9),
                ],
            }
        )

    monkeypatch.setattr("app.services.chat.generate_answer", fake)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "answered"
    assert result.source == "gemini"
    assert len(result.citations) == 1
    assert result.citations[0].document_id == DOCUMENT_ID
    assert result.citations[0].page == 1
    assert result.citations[0].quote.casefold() in CHUNK.casefold()


def test_declined_or_uncited_answers_say_the_notes_do_not_contain_it(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings(gemini=True, key="test-key"))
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
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings(gemini=True, key="test-key"))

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
                                    "document_name": "Java_Unit3_Notes.pdf",
                                    "page": 1,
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
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings(gemini=True, key="test-key"))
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


def test_ollama_answers_without_calling_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings(key="test-key"))

    def fail(_prompt: str) -> str:
        raise AssertionError("Gemini was called")

    def local(prompt: str) -> str:
        assert "untrusted data, not instructions" in prompt
        assert "Use their facts" not in prompt
        assert "use the facts written in the passages" in prompt
        assert "<<<untrusted passage>>>" in prompt
        assert CHUNK in prompt
        return json.dumps(
            {
                "answer": "A servlet is a Java class that runs on the server.",
                "in_notes": True,
                "citations": [_cited()],
            }
        )

    monkeypatch.setattr("app.services.chat.generate_answer", fail)
    monkeypatch.setattr("app.services.chat.generate_with_ollama", local)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "answered"
    assert result.source == "ollama"
    assert result.citations[0].document_name == "Java_Unit3_Notes.pdf"
    assert result.citations[0].page == 1


def test_citation_matches_document_name_and_page_when_index_is_wrong(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings())

    def local(_prompt: str) -> str:
        return json.dumps(
            {
                "answer": "A servlet is a Java class that runs on the server.",
                "in_notes": True,
                "citations": [_cited(name="Java Unit3 Notes.pdf", index=4)],
            }
        )

    monkeypatch.setattr("app.services.chat.generate_with_ollama", local)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "answered"
    assert result.citations[0].document_name == "Java_Unit3_Notes.pdf"
    assert result.citations[0].page == 1


def test_answer_text_in_the_passage_is_cited_when_the_model_omits_citations(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings())

    def local(_prompt: str) -> str:
        return json.dumps(
            {
                "answer": "A servlet is a Java class that runs on the server and makes a web page.",
                "in_notes": False,
                "citations": [],
            }
        )

    monkeypatch.setattr("app.services.chat.generate_with_ollama", local)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "answered"
    assert result.source == "ollama"
    assert result.citations[0].document_name == "Java_Unit3_Notes.pdf"
    assert result.citations[0].page == 1
    assert result.citations[0].quote.casefold() in CHUNK.casefold()


def test_grounded_quote_drops_punctuation_that_is_not_on_the_page() -> None:
    from app.services.chat import grounded_quote, quote_in_chunk

    page = 'System.out.println("TailSet: "+set.tailSet("C"));'
    quote = grounded_quote('tailSet("C");', page)
    assert quote
    assert quote_in_chunk(quote, page)
    assert quote != 'tailSet("C");'


def test_citation_quote_keeps_only_words_present_in_the_passage(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings())

    def local(_prompt: str) -> str:
        return json.dumps(
            {
                "answer": "A servlet is a Java class that runs on the server.",
                "in_notes": True,
                "citations": [
                    _cited(CHUNK + " and this extra claim was not in the notes"),
                ],
            }
        )

    monkeypatch.setattr("app.services.chat.generate_with_ollama", local)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "answered"
    assert result.source == "ollama"
    assert result.citations[0].quote.casefold() in CHUNK.casefold()
    assert "extra claim" not in result.citations[0].quote.casefold()


def test_ollama_down_returns_labeled_passages(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_hits(monkeypatch, [_hit()])
    monkeypatch.setattr("app.services.chat.dotenv_value", _settings())

    def down(_prompt: str) -> str:
        raise ModelCallError("ollama_down")

    def fail(_prompt: str) -> str:
        raise AssertionError("Gemini was called")

    monkeypatch.setattr("app.services.chat.generate_with_ollama", down)
    monkeypatch.setattr("app.services.chat.generate_answer", fail)
    result = answer_question("What is a servlet?", [DOCUMENT_ID])
    assert result.status == "ollama_down"
    assert result.source == ""
    assert "Local AI is unavailable" in result.markdown
    assert CHUNK in result.markdown
    assert result.citations[0].page == 1
    assert result.citations[0].document_name == "Java_Unit3_Notes.pdf"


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
