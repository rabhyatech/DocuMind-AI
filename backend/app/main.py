from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.chat import router as chat_router
from app.api.compare import router as compare_router
from app.api.conversations import router as conversations_router
from app.api.summary import router as summary_router
from app.api.documents import router as documents_router
from app.api.health import router as health_router
from app.api.retrieve import router as retrieve_router
from app.core.config import settings
from app.db import init_db
from app.services.embeddings import embed_missing


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    embed_missing()
    yield


app = FastAPI(title="DocuMind AI", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    # Try Live (and other local forwards) use ephemeral localhost ports.
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(documents_router)
app.include_router(retrieve_router)
app.include_router(chat_router)
app.include_router(conversations_router)
app.include_router(summary_router)
app.include_router(compare_router)
