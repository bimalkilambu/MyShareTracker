from __future__ import annotations

import sqlite3
from typing import Any

from .nepse import get_client
from .sector_aliases import normalize_sector_name


def _upsert_sector(conn: sqlite3.Connection, sector_name: str) -> int:
    """Insert sector if missing; return sectorid. New sectors get high sortorder."""
    row = conn.execute(
        "SELECT sectorid FROM Sectors WHERE name = ?", (sector_name,)
    ).fetchone()
    if row:
        return int(row["sectorid"])

    conn.execute(
        "INSERT INTO Sectors (name, sortorder) VALUES (?, ?)",
        (sector_name, 100),
    )
    # Bump sortorder to 100 + sectorid so seeded 1–12 stay first
    sectorid = int(conn.execute("SELECT last_insert_rowid()").fetchone()[0])
    conn.execute(
        "UPDATE Sectors SET sortorder = ? WHERE sectorid = ?",
        (100 + sectorid, sectorid),
    )
    return sectorid


def _upsert_company(conn: sqlite3.Connection, symbol: str, name: str) -> int:
    symbol = symbol.upper().strip()
    name = name.strip() or symbol
    conn.execute(
        """
        INSERT INTO Companies (symbol, name) VALUES (?, ?)
        ON CONFLICT(symbol) DO UPDATE SET name = excluded.name
        """,
        (symbol, name),
    )
    row = conn.execute(
        "SELECT companyid FROM Companies WHERE symbol = ?", (symbol,)
    ).fetchone()
    return int(row["companyid"])


def _replace_company_sector(
    conn: sqlite3.Connection, companyid: int, sectorid: int
) -> None:
    conn.execute("DELETE FROM CompanyPerSector WHERE companyid = ?", (companyid,))
    conn.execute(
        "INSERT INTO CompanyPerSector (companyid, sectorid) VALUES (?, ?)",
        (companyid, sectorid),
    )


def _link_company_sector(
    conn: sqlite3.Connection, companyid: int, sectorid: int
) -> None:
    conn.execute(
        """
        INSERT OR IGNORE INTO CompanyPerSector (companyid, sectorid)
        VALUES (?, ?)
        """,
        (companyid, sectorid),
    )


def sync_companies() -> dict[str, Any]:
    client = get_client()
    company_list = client.getCompanyList() or []
    sector_scrips = client.getSectorScrips() or {}

    if not isinstance(company_list, list):
        company_list = []
    if not isinstance(sector_scrips, dict):
        sector_scrips = {}

    companies_upserted = 0
    sectors_upserted = 0
    links_upserted = 0
    skipped = 0
    seen_sectors: set[str] = set()

    from .db import connect

    conn = connect()
    try:
        conn.execute("BEGIN")

        # --- Pass 1: getCompanyList ---
        for item in company_list:
            if not isinstance(item, dict):
                skipped += 1
                continue

            instrument = str(item.get("instrumentType") or "").strip()
            status = str(item.get("status") or "").strip().upper()
            if instrument and instrument.lower() != "equity":
                skipped += 1
                continue
            if status and status != "A":
                skipped += 1
                continue

            symbol = str(item.get("symbol") or "").strip().upper()
            if not symbol:
                skipped += 1
                continue

            name = str(
                item.get("companyName") or item.get("securityName") or symbol
            ).strip()
            companyid = _upsert_company(conn, symbol, name)
            companies_upserted += 1

            sector_raw = item.get("sectorName")
            sector_name = normalize_sector_name(
                str(sector_raw) if sector_raw is not None else None
            )
            if sector_name:
                if sector_name not in seen_sectors:
                    existing = conn.execute(
                        "SELECT sectorid FROM Sectors WHERE name = ?",
                        (sector_name,),
                    ).fetchone()
                    _upsert_sector(conn, sector_name)
                    if not existing:
                        sectors_upserted += 1
                    seen_sectors.add(sector_name)
                else:
                    _upsert_sector(conn, sector_name)

                sectorid = int(
                    conn.execute(
                        "SELECT sectorid FROM Sectors WHERE name = ?",
                        (sector_name,),
                    ).fetchone()["sectorid"]
                )
                _replace_company_sector(conn, companyid, sectorid)
                links_upserted += 1

        # --- Pass 2: getSectorScrips ---
        for sector_raw, symbols in sector_scrips.items():
            sector_name = normalize_sector_name(str(sector_raw))
            if not sector_name:
                continue

            existing = conn.execute(
                "SELECT sectorid FROM Sectors WHERE name = ?", (sector_name,)
            ).fetchone()
            sectorid = _upsert_sector(conn, sector_name)
            if not existing and sector_name not in seen_sectors:
                sectors_upserted += 1
            seen_sectors.add(sector_name)

            if not isinstance(symbols, list):
                continue

            for sym in symbols:
                symbol = str(sym or "").strip().upper()
                if not symbol:
                    continue
                # Ensure company row exists (name = symbol if new)
                row = conn.execute(
                    "SELECT companyid FROM Companies WHERE symbol = ?", (symbol,)
                ).fetchone()
                if row:
                    companyid = int(row["companyid"])
                else:
                    companyid = _upsert_company(conn, symbol, symbol)
                    companies_upserted += 1

                before = conn.execute(
                    "SELECT 1 FROM CompanyPerSector WHERE companyid = ? AND sectorid = ?",
                    (companyid, sectorid),
                ).fetchone()
                _link_company_sector(conn, companyid, sectorid)
                if not before:
                    links_upserted += 1

        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    return {
        "companiesUpserted": companies_upserted,
        "sectorsUpserted": sectors_upserted,
        "linksUpserted": links_upserted,
        "skipped": skipped,
    }
