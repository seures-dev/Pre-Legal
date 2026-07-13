import os
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

DB_PATH = Path(os.environ.get("DB_PATH", Path(__file__).resolve().parent / "app.db"))

engine = create_engine(f"sqlite:///{DB_PATH}")
SessionLocal = sessionmaker(bind=engine)


def reset_database() -> None:
    """Drops and recreates the SQLite file so every process start begins clean.

    This is intentional for PL-4: the database is a temporary foundation for
    future features, not yet a source of durable data.
    """
    engine.dispose()
    DB_PATH.unlink(missing_ok=True)
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))


def check_database() -> bool:
    with SessionLocal() as session:
        return session.execute(text("SELECT 1")).scalar_one() == 1
