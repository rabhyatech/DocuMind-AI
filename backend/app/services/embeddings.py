import threading
from dataclasses import dataclass

import numpy as np

from app.db import connect, db_lock
from app.services.chunking import TextChunk, bound_token_chunks

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
TOP_K = 5

_model = None
_model_lock = threading.Lock()
_embed_lock = threading.Lock()


@dataclass(frozen=True)
class RetrieveHit:
    text: str
    document_name: str
    page_number: int
    score: float
    document_id: str


def get_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                from sentence_transformers import SentenceTransformer

                _model = SentenceTransformer(MODEL_NAME)
    return _model


def content_token_limit(model) -> int:
    length = getattr(model, "max_seq_length", None)
    if length is None and hasattr(model, "get_max_seq_length"):
        length = model.get_max_seq_length()
    special = model.tokenizer.num_special_tokens_to_add(pair=False)
    return max(8, int(length) - int(special))


def _overlap_tokens(limit: int) -> int:
    return min(50, max(1, limit // 5))


def _missing_chunks(document_ids: list[str] | None) -> list:
    sql = """
        SELECT c.id, c.document_id, c.chunk_index, c.page_start, c.page_end, c.text
        FROM chunks c
        LEFT JOIN embeddings e ON e.chunk_id = c.id
        WHERE e.chunk_id IS NULL
    """
    params: list[str] = []
    if document_ids is not None:
        marks = ",".join("?" for _ in document_ids)
        sql += f" AND c.document_id IN ({marks})"
        params.extend(document_ids)
    sql += " ORDER BY c.document_id, c.chunk_index, c.id"
    with db_lock():
        with connect() as connection:
            return list(connection.execute(sql, params))


def embed_missing(document_ids: list[str] | None = None) -> int:
    if document_ids is not None and len(document_ids) == 0:
        return 0
    with _embed_lock:
        rows = _missing_chunks(document_ids)
        if not rows:
            return 0
        model = get_model()
        limit = content_token_limit(model)
        overlap = _overlap_tokens(limit)

        def encode(text: str) -> list[int]:
            return model.tokenizer.encode(text, add_special_tokens=False)

        def decode(token_ids: list[int]) -> str:
            return model.tokenizer.decode(list(token_ids), skip_special_tokens=True)

        pieces: list[tuple[int, str]] = []
        with db_lock():
            with connect() as connection:
                for row in rows:
                    if connection.execute(
                        "SELECT 1 FROM embeddings WHERE chunk_id = ?",
                        (row["id"],),
                    ).fetchone():
                        continue
                    if not connection.execute("SELECT 1 FROM chunks WHERE id = ?", (row["id"],)).fetchone():
                        continue
                    chunk = TextChunk(
                        chunk_index=row["chunk_index"],
                        page_start=row["page_start"],
                        page_end=row["page_end"],
                        text=row["text"],
                    )
                    bounded = bound_token_chunks([chunk], encode, decode, limit, overlap)
                    if len(bounded) == 1 and bounded[0][0].text == row["text"]:
                        pieces.append((row["id"], row["text"]))
                        continue
                    usable = [(piece, token_ids) for piece, token_ids in bounded if piece.text]
                    if not usable:
                        pieces.append((row["id"], row["text"]))
                        continue
                    connection.execute("DELETE FROM chunks WHERE id = ?", (row["id"],))
                    for piece, _token_ids in usable:
                        cursor = connection.execute(
                            """
                            INSERT INTO chunks (document_id, chunk_index, page_start, page_end, text)
                            VALUES (?, ?, ?, ?, ?)
                            """,
                            (
                                row["document_id"],
                                piece.chunk_index,
                                piece.page_start,
                                piece.page_end,
                                piece.text,
                            ),
                        )
                        pieces.append((int(cursor.lastrowid), piece.text))
        if not pieces:
            return 0
        vectors = np.asarray(
            model.encode(
                [text for _chunk_id, text in pieces],
                normalize_embeddings=True,
                convert_to_numpy=True,
                show_progress_bar=False,
            ),
            dtype=np.float32,
        )
        if vectors.ndim == 1:
            vectors = vectors.reshape(1, -1)
        saved = 0
        with db_lock():
            with connect() as connection:
                for (chunk_id, _text), vector in zip(pieces, vectors):
                    cursor = connection.execute(
                        """
                        INSERT OR IGNORE INTO embeddings (chunk_id, model, dim, vector)
                        VALUES (?, ?, ?, ?)
                        """,
                        (chunk_id, MODEL_NAME, int(vector.shape[0]), np.asarray(vector, dtype=np.float32).tobytes()),
                    )
                    saved += cursor.rowcount
        return saved


def retrieve(query: str, document_ids: list[str], limit: int = TOP_K) -> list[RetrieveHit]:
    if not document_ids:
        return []
    embed_missing(document_ids)
    marks = ",".join("?" for _ in document_ids)
    with db_lock():
        with connect() as connection:
            rows = connection.execute(
                f"""
                SELECT c.document_id, c.text, c.page_start, d.name, e.vector
                FROM embeddings e
                JOIN chunks c ON c.id = e.chunk_id
                JOIN documents d ON d.id = c.document_id
                WHERE c.document_id IN ({marks})
                ORDER BY c.id
                """,
                document_ids,
            ).fetchall()
    if not rows:
        return []
    matrix = np.vstack(
        [np.frombuffer(bytes(row["vector"]), dtype=np.float32).copy() for row in rows]
    )
    query_vector = np.asarray(
        get_model().encode(
            [query],
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        ),
        dtype=np.float32,
    ).reshape(-1)
    scores = matrix @ query_vector
    order = np.argsort(-scores)[:limit]
    hits: list[RetrieveHit] = []
    for index in order:
        row = rows[int(index)]
        score = float(scores[int(index)])
        hits.append(
            RetrieveHit(
                text=row["text"],
                document_name=row["name"],
                page_number=int(row["page_start"]),
                score=max(-1.0, min(1.0, score)),
                document_id=row["document_id"],
            )
        )
    return hits
