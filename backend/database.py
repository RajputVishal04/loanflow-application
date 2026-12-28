"""SQLite database helper for the Loan Application backend."""

from __future__ import annotations

import json
import os
import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "data" / "loan_applications.db"


def get_db_path() -> Path:
    """Return the configured SQLite database file path."""
    raw_path = os.getenv("LOAN_APP_DB_PATH")
    return Path(raw_path) if raw_path else DEFAULT_DB_PATH


def init_db() -> Path:
    """Ensure the SQLite database file exists and all tables are initialized."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)

    with sqlite3.connect(db_path) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS app_metadata (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS applications (
                draft_id TEXT PRIMARY KEY,
                current_step INTEGER NOT NULL DEFAULT 1,
                form_data TEXT NOT NULL DEFAULT '{}',
                status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED')),
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            INSERT INTO app_metadata (key, value)
            VALUES ('schema_version', '2')
            ON CONFLICT(key) DO UPDATE SET
                value = '2',
                updated_at = datetime('now')
            """
        )
        conn.commit()

    return db_path


@contextmanager
def get_db_connection() -> Generator[sqlite3.Connection, None, None]:
    """Yield a SQLite connection configured with Row factory."""
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON;")
    try:
        yield conn
    finally:
        conn.close()


def check_db_health() -> bool:
    """Verify the SQLite database responds to a lightweight query."""
    try:
        with get_db_connection() as conn:
            row = conn.execute("SELECT 1 AS ok").fetchone()
            return bool(row and row["ok"] == 1)
    except sqlite3.Error:
        return False


def upsert_application(
    draft_id: str,
    current_step: int,
    form_data: dict[str, Any],
    status: str = "DRAFT",
) -> dict[str, Any]:
    """Insert or update a loan application draft in SQLite."""
    now_iso = datetime.now(timezone.utc).isoformat()
    serialized = json.dumps(form_data, ensure_ascii=False)

    with get_db_connection() as conn:
        conn.execute(
            """
            INSERT INTO applications (draft_id, current_step, form_data, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(draft_id) DO UPDATE SET
                current_step = excluded.current_step,
                form_data = excluded.form_data,
                status = excluded.status,
                updated_at = excluded.updated_at
            """,
            (draft_id, current_step, serialized, status, now_iso, now_iso),
        )
        conn.commit()

    return {
        "draft_id": draft_id,
        "current_step": current_step,
        "status": status,
        "saved_at": now_iso,
    }


def get_application(draft_id: str) -> dict[str, Any] | None:
    """Fetch a saved loan application draft by draft_id."""
    with get_db_connection() as conn:
        row = conn.execute(
            """
            SELECT draft_id, current_step, form_data, status, created_at, updated_at
            FROM applications
            WHERE draft_id = ?
            """,
            (draft_id,),
        ).fetchone()

    if row is None:
        return None

    return {
        "draft_id": row["draft_id"],
        "current_step": row["current_step"],
        "form_data": json.loads(row["form_data"]),
        "status": row["status"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
