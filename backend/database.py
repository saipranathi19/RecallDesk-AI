import os
import re
import uuid
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
ROOT_ENV_PATH = ROOT_DIR / ".env"

load_dotenv(dotenv_path=ROOT_ENV_PATH, override=False)


def _resolve_database_url() -> str:
    raw_url = os.getenv("DATABASE_URL", "").strip()
    if not raw_url:
        return f"sqlite:///{(BACKEND_DIR / 'recalldesk.db').as_posix()}"

    if raw_url.startswith("sqlite:///./"):
        rel_path = raw_url.removeprefix("sqlite:///./")
        abs_path = (ROOT_DIR / rel_path).resolve()
        return f"sqlite:///{abs_path.as_posix()}"

    return raw_url


DATABASE_URL = _resolve_database_url()

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
    if DATABASE_URL.startswith("sqlite")
    else {},
)


@event.listens_for(Engine, "connect")
def _set_sqlite_pragma(dbapi_connection, _connection_record):
    if DATABASE_URL.startswith("sqlite"):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _legacy_bank_id(customer_id: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", customer_id.strip().lower()).strip("-")
    return f"recalldesk-{cleaned}"


def _migrate_customer_hindsight_bank_ids() -> None:
    """Safely migrate existing customer rows to explicit hindsight_bank_id values without deleting data."""
    with engine.begin() as conn:
        cols = [
            row[1]
            for row in conn.execute(text("PRAGMA table_info(customers)")).fetchall()
        ]
        if "hindsight_bank_id" not in cols:
            conn.execute(
                text(
                    "ALTER TABLE customers ADD COLUMN hindsight_bank_id VARCHAR(128)"
                )
            )

        rows = conn.execute(
            text("SELECT id, hindsight_bank_id FROM customers ORDER BY created_at ASC")
        ).fetchall()
        used_banks = {row[1] for row in rows if row[1]}
        for cust_id, existing_bank in rows:
            if existing_bank:
                continue
            candidate = _legacy_bank_id(cust_id)
            if candidate in used_banks:
                candidate = f"{candidate}-{uuid.uuid4().hex[:8]}"
            used_banks.add(candidate)
            conn.execute(
                text(
                    "UPDATE customers SET hindsight_bank_id = :bank_id WHERE id = :cust_id"
                ),
                {"bank_id": candidate, "cust_id": cust_id},
            )

        conn.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS ix_customers_hindsight_bank_id "
                "ON customers (hindsight_bank_id)"
            )
        )

        dups = conn.execute(
            text(
                "SELECT lower(id) FROM customers GROUP BY lower(id) HAVING COUNT(*) > 1"
            )
        ).fetchall()
        if not dups:
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_customers_id_lower "
                    "ON customers (lower(id))"
                )
            )


def init_db() -> None:
    """Create missing tables and run non-destructive migrations without deleting any existing data."""
    import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    if DATABASE_URL.startswith("sqlite"):
        _migrate_customer_hindsight_bank_ids()
