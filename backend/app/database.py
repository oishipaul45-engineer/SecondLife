from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

BASE_DIR = Path(__file__).resolve().parent.parent

DATABASE_URL = f"sqlite:///{BASE_DIR / 'secondlife.db'}"


import os
from sqlalchemy import create_engine as production_engine

production_url = os.getenv("DATABASE_URL", "").strip()

if production_url:
    if production_url.startswith("postgres://"):
        production_url = production_url.replace(
            "postgres://", "postgresql+psycopg://", 1
        )
    elif production_url.startswith("postgresql://"):
        production_url = production_url.replace(
            "postgresql://", "postgresql+psycopg://", 1
        )

    engine = production_engine(
        production_url,
        pool_pre_ping=True,
        pool_recycle=300
    )
else:
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False}
    )

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
