from dataclasses import dataclass

from pydantic import BaseModel, ValidationError

from app.core.config import BACKEND_ROOT
from app.services.embeddings import RetrieveHit, retrieve

DEFAULT_MODEL = "gemini-3.8-flash"
DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite"
ALLOWED_MODELS = {
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3-flash-preview",
    "gemini-2.5-flash-lite",
}
DEFAULT_MAX_OUTPUT_TOKENS = 512
NOT_IN_NOTES = "The notes do not contain the answer."


class ModelCitation(BaseModel):
    index: int
    quote: str


class ModelAnswer(BaseModel):
    answer: str
    in_notes: bool
    citations: list[ModelCitation] = []


@dataclass(frozen=True)
class ChatCitation:
    document_id: str
    document_name: str
    page: int
    quote: str


@dataclass(frozen=True)
class ChatResult:
    markdown: str
    citations: list[ChatCitation]
    status: str


class ModelCallError(Exception):
    def __init__(self, status: str) -> None:
        self.status = status
        super().__init__(status)


def dotenv_value(name: str) -> str:
    path = BACKEND_ROOT / ".env"
    if not path.is_file():
        return ""
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return ""
    for line in lines:
        raw = line.strip()
        if not raw or raw.startswith("#") or "=" not in raw:
            continue
        key, value = raw.split("=", 1)
        if key.strip() != name:
            continue
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        return value.strip()
    return ""


def gemini_model() -> str:
    chosen = dotenv_value("GEMINI_MODEL")
    if chosen in ALLOWED_MODELS:
        return chosen
    return DEFAULT_MODEL


def gemini_fallback_model() -> str:
    primary = gemini_model()
    chosen = dotenv_value("GEMINI_FALLBACK_MODEL")
    if chosen in ALLOWED_MODELS and chosen != primary:
        return chosen
    if not chosen and DEFAULT_FALLBACK_MODEL != primary:
        return DEFAULT_FALLBACK_MODEL
    return ""


def max_output_tokens() -> int:
    raw = dotenv_value("GEMINI_MAX_OUTPUT_TOKENS")
    try:
        value = int(raw)
    except ValueError:
        return DEFAULT_MAX_OUTPUT_TOKENS
    return max(128, min(1024, value))


def _normalize(text: str) -> str:
    return " ".join(text.split()).casefold()


def quote_in_chunk(quote: str, chunk: str) -> bool:
    needle = _normalize(quote)
    if len(needle) < 12:
        return False
    return needle in _normalize(chunk)


def _passage_quote(text: str) -> str:
    compact = " ".join(text.split())
    if len(compact) <= 280:
        return compact
    clipped = compact[:280].rsplit(" ", 1)[0]
    return clipped or compact[:280]


def passages(hits: list[RetrieveHit], status: str) -> ChatResult:
    blocks: list[str] = []
    citations: list[ChatCitation] = []
    for hit in hits:
        blocks.append(f"**{hit.document_name} · page {hit.page_number}**\n\n{hit.text}")
        citations.append(
            ChatCitation(
                document_id=hit.document_id,
                document_name=hit.document_name,
                page=hit.page_number,
                quote=_passage_quote(hit.text),
            )
        )
    return ChatResult(markdown="\n\n".join(blocks), citations=citations, status=status)


def build_prompt(question: str, hits: list[RetrieveHit]) -> str:
    blocks = [
        f"[{index}] {hit.document_name} page {hit.page_number}\n{hit.text}"
        for index, hit in enumerate(hits, start=1)
    ]
    return (
        "Answer only from the numbered passages. Do not use outside knowledge. "
        "If the passages do not contain the answer, set in_notes to false, leave citations empty, "
        "and say that the notes do not contain the answer. "
        "Each citation quote must be copied exactly from that passage.\n\n"
        "Passages:\n"
        + "\n\n".join(blocks)
        + "\n\nQuestion:\n"
        + question
    )


def _overloaded(exc: object) -> bool:
    code = getattr(exc, "code", None)
    status = str(getattr(exc, "status", "") or "")
    return code == 503 or status == "UNAVAILABLE"


def _generate_with_model(client, model: str, prompt: str) -> str:
    from google.genai import errors, types

    for disable_thinking in (True, False):
        config = types.GenerateContentConfig(
            temperature=0,
            max_output_tokens=max_output_tokens(),
            response_mime_type="application/json",
            response_schema=ModelAnswer,
        )
        if disable_thinking:
            config.thinking_config = types.ThinkingConfig(thinking_budget=0)
        try:
            response = client.models.generate_content(model=model, contents=prompt, config=config)
        except errors.ClientError as exc:
            code = getattr(exc, "code", None)
            status = str(getattr(exc, "status", "") or "")
            if code == 429 or status == "RESOURCE_EXHAUSTED":
                raise ModelCallError("quota") from None
            if code == 400 and disable_thinking:
                continue
            raise ModelCallError("network") from None
        except (TimeoutError, ConnectionError, OSError):
            raise ModelCallError("network") from None
        text = getattr(response, "text", None)
        if not text or not str(text).strip():
            raise ModelCallError("network")
        return str(text)
    raise ModelCallError("network")


def generate_answer(prompt: str) -> str:
    key = dotenv_value("GEMINI_API_KEY")
    if not key:
        raise ModelCallError("missing_key")
    from google import genai
    from google.genai import errors, types

    client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=30_000))
    primary = gemini_model()
    try:
        return _generate_with_model(client, primary, prompt)
    except errors.ServerError as exc:
        fallback = gemini_fallback_model()
        if not _overloaded(exc) or not fallback:
            raise ModelCallError("network") from None
    try:
        return _generate_with_model(client, fallback, prompt)
    except (errors.ServerError, errors.ClientError, TimeoutError, ConnectionError, OSError):
        raise ModelCallError("network") from None


def _validated_citations(payload: ModelAnswer, hits: list[RetrieveHit]) -> list[ChatCitation]:
    citations: list[ChatCitation] = []
    seen: set[tuple[str, int, str]] = set()
    for item in payload.citations:
        if item.index < 1 or item.index > len(hits):
            continue
        hit = hits[item.index - 1]
        if not quote_in_chunk(item.quote, hit.text):
            continue
        quote = " ".join(item.quote.split())
        key = (hit.document_id, hit.page_number, quote.casefold())
        if key in seen:
            continue
        seen.add(key)
        citations.append(
            ChatCitation(
                document_id=hit.document_id,
                document_name=hit.document_name,
                page=hit.page_number,
                quote=quote,
            )
        )
    return citations


def interpret(raw: str, hits: list[RetrieveHit]) -> ChatResult:
    try:
        payload = ModelAnswer.model_validate_json(raw)
    except ValidationError:
        return passages(hits, "network")
    answer = " ".join(payload.answer.split())
    declined = (not payload.in_notes) or ("do not contain the answer" in answer.casefold())
    if declined or not answer:
        return ChatResult(markdown=NOT_IN_NOTES, citations=[], status="not_in_notes")
    citations = _validated_citations(payload, hits)
    if not citations:
        return ChatResult(markdown=NOT_IN_NOTES, citations=[], status="not_in_notes")
    return ChatResult(markdown=answer, citations=citations, status="answered")


def answer_question(message: str, document_ids: list[str]) -> ChatResult:
    hits = retrieve(message, document_ids, limit=5)
    if not hits:
        return ChatResult(markdown=NOT_IN_NOTES, citations=[], status="not_in_notes")
    if not dotenv_value("GEMINI_API_KEY"):
        return passages(hits, "missing_key")
    try:
        raw = generate_answer(build_prompt(message, hits))
    except ModelCallError as exc:
        status = exc.status if exc.status in {"missing_key", "quota", "network"} else "network"
        return passages(hits, status)
    return interpret(raw, hits)
