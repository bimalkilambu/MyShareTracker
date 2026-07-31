"""Map NEPSE sector names to seeded Sectors.name values used by the UI."""

SECTOR_ALIASES: dict[str, str] = {
    "Hydro Power": "Hydropower",
    "Hydropower": "Hydropower",
    "Hotels And Tourism": "Hotels & Tourism",
    "Hotel And Tourism": "Hotels & Tourism",
    "Hotels and Tourism": "Hotels & Tourism",
    "Manufacturing And Processing": "Manufacturing & Processing",
    "Manufacturing and Processing": "Manufacturing & Processing",
    "Non Life Insurance": "Non-Life Insurance",
    "Non-life Insurance": "Non-Life Insurance",
    "Life Insurance": "Life Insurance",
    "Commercial Banks": "Commercial Banks",
    "Development Banks": "Development Banks",
    "Finance": "Finance",
    "Microfinance": "Microfinance",
    "Investment": "Investment",
    "Trading": "Trading",
    "Others": "Others",
}


def normalize_sector_name(name: str | None) -> str | None:
    if not name or not str(name).strip():
        return None
    cleaned = str(name).strip()
    if cleaned in SECTOR_ALIASES:
        return SECTOR_ALIASES[cleaned]
    # Case-insensitive alias lookup
    lower_map = {k.lower(): v for k, v in SECTOR_ALIASES.items()}
    return lower_map.get(cleaned.lower(), cleaned)
