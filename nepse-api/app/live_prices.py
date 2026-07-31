from __future__ import annotations

from typing import Any

from .db import connect
from .nepse import get_client


def sync_live_prices() -> dict[str, Any]:
    """Fetch live market LTPs and update matching Companies.LastTradedPrice.

    When the market is closed, getLiveMarket() returns []; fall back to
    getPriceVolume() which still provides lastTradedPrice.
    """
    client = get_client()
    market = client.getLiveMarket() or []
    if not isinstance(market, list):
        market = []

    source = "liveMarket"
    if not market:
        market = client.getPriceVolume() or []
        if not isinstance(market, list):
            market = []
        source = "priceVolume"

    updated = 0
    skipped = 0

    conn = connect()
    try:
        conn.execute("BEGIN")
        for item in market:
            if not isinstance(item, dict):
                skipped += 1
                continue

            symbol = str(item.get("symbol") or "").strip().upper()
            ltp = item.get("lastTradedPrice")
            if not symbol or ltp is None:
                skipped += 1
                continue

            try:
                price = float(ltp)
            except (TypeError, ValueError):
                skipped += 1
                continue

            cur = conn.execute(
                "UPDATE Companies SET LastTradedPrice = ? WHERE symbol = ?",
                (price, symbol),
            )
            if cur.rowcount > 0:
                updated += 1
            else:
                skipped += 1

        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    return {"updated": updated, "skipped": skipped, "source": source}
