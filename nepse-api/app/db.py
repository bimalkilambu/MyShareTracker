import os
import sqlite3
from pathlib import Path

# Default: shared portfolio.db at project root (share-portfolio/portfolio.db)
_DEFAULT_DB = Path(__file__).resolve().parents[2] / "portfolio.db"


def get_db_path() -> str:
    return os.environ.get("DB_PATH", str(_DEFAULT_DB))


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn
