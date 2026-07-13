import os
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.models import Base

DB_PATH = Path(os.environ.get("DB_PATH", Path(__file__).resolve().parent / "app.db"))

engine = create_engine(f"sqlite:///{DB_PATH}")
SessionLocal = sessionmaker(bind=engine)


def reset_database() -> None:
    """Drops and recreates the SQLite file so every process start begins clean.

    This is a temporary foundation (PL-4): data is durable for the lifetime of
    a running backend process (sign up, save documents, log out, log back in
    all work), it just doesn't survive a container restart yet.
    """
    engine.dispose()
    DB_PATH.unlink(missing_ok=True)
    Base.metadata.create_all(engine)


def check_database() -> bool:
    with SessionLocal() as session:
        return session.execute(text("SELECT 1")).scalar_one() == 1


def get_session() -> Session:
    with SessionLocal() as session:
        yield session
