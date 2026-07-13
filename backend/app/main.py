import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db import check_database, reset_database
from app.routers.auth import router as auth_router
from app.routers.chat import router as chat_router
from app.routers.documents import router as documents_router
from app.routers.templates import router as templates_router

ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000").split(",")


@asynccontextmanager
async def lifespan(app: FastAPI):
    reset_database()
    yield


app = FastAPI(title="Pre-Legal API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(templates_router)
app.include_router(chat_router)
app.include_router(auth_router)
app.include_router(documents_router)


@app.get("/api/health")
def health() -> dict:
    return {"api": "ok", "database": "ok" if check_database() else "unreachable"}
