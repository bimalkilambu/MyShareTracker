from __future__ import annotations

from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .nepse import get_client
from .sync import sync_companies
from .live_prices import sync_live_prices

app = FastAPI(title="NEPSE API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "healthy"}


@app.get("/api/history")
def company_history(
    symbol: str = Query(..., min_length=1, description="Stock symbol, e.g. NABIL"),
    start_date: str = Query(..., description="Start date YYYY-MM-DD"),
    end_date: str = Query(..., description="End date YYYY-MM-DD"),
) -> Any:
    """Return company price/volume history from NEPSE for the given date range."""
    symbol = symbol.strip().upper()
    if not symbol or not start_date.strip() or not end_date.strip():
        raise HTTPException(status_code=400, detail="symbol, start_date, and end_date are required")

    try:
        client = get_client()
        history = client.getCompanyPriceVolumeHistory(
            symbol=symbol,
            start_date=start_date.strip(),
            end_date=end_date.strip(),
        )
    except Exception as err:
        raise HTTPException(status_code=502, detail=f"NEPSE history request failed: {err}") from err

    if isinstance(history, dict):
        return history.get("content", history)
    return history


@app.post("/api/syncCompanies")
def sync_companies_endpoint() -> dict[str, Any]:
    """Fetch NEPSE company list + sector scrips and upsert into SQLite; also refresh LTPs."""
    try:
        result = sync_companies()
        prices = sync_live_prices()
        return {
            **result,
            "pricesUpdated": prices["updated"],
            "pricesSkipped": prices["skipped"],
        }
    except Exception as err:
        raise HTTPException(status_code=502, detail=f"Sync failed: {err}") from err


@app.post("/api/syncLivePrices")
def sync_live_prices_endpoint() -> dict[str, Any]:
    """Fetch live market LTPs and update Companies.LastTradedPrice."""
    try:
        return sync_live_prices()
    except Exception as err:
        raise HTTPException(status_code=502, detail=f"Live price sync failed: {err}") from err


@app.get("/api/tradingStartDate")
def trading_start_date(
    symbol: str = Query(..., min_length=1, description="Stock symbol, e.g. PCIL"),
) -> dict[str, Any]:
    """Return trading start date from NEPSE company details."""
    symbol = symbol.strip().upper()
    if not symbol:
        raise HTTPException(status_code=400, detail="symbol is required")

    try:
        client = get_client()
        details = client.getCompanyDetails(symbol)
    except Exception as err:
        raise HTTPException(
            status_code=502, detail=f"NEPSE company details request failed: {err}"
        ) from err

    if not isinstance(details, dict):
        raise HTTPException(status_code=502, detail="Unexpected NEPSE response")

    security = details.get("security") or {}
    raw = security.get("tradingStartDate") if isinstance(security, dict) else None
    trading_start: str | None = None
    if raw:
        trading_start = str(raw).strip()[:10] or None

    return {"symbol": symbol, "tradingStartDate": trading_start}
