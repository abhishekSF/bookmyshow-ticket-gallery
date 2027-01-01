"""
Optional Tableau CSV. Tableau Public is public, so the CSV follows the gallery's
privacy rules: past shows only, and no booking IDs, seats, message IDs, show
times, prices, or ticket counts.
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path
from typing import Any, Dict, Iterable, List

from config import TABLEAU_CSV_PATH
from salesforce_write import load_tickets

SHARED = Path(__file__).resolve().parent.parent / "shared-config"
sys.path.insert(0, str(SHARED))

from public_tickets import (  # noqa: E402
    india_today,
    public_record,
    safe_text,
    split_by_release,
)

COLUMNS = (
    "movie_title",
    "cinema_name",
    "city",
    "year",
    "month",
    "poster_url",
)


def strip_for_tableau(tickets: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    rows = []
    for ticket in tickets:
        public = public_record(ticket)
        # A date without a year ("14 Feb") is not YYYY-MM-DD and has no month to plot.
        day = public["date"] if len(public["date"] or "") == 10 else None
        rows.append(
            {
                "movie_title": public["title"],
                "cinema_name": public["hall"],
                "city": safe_text(ticket, "city"),
                "year": day[:4] if day else None,
                "month": day[:7] if day else None,
                "poster_url": public["poster_url"],
            }
        )
    return rows


def export_csv(
    tickets_path: Path,
    output_path: Path = TABLEAU_CSV_PATH,
) -> Path:
    release = split_by_release(load_tickets(tickets_path), india_today())
    print(f"{release.held_back()}.")
    rows = strip_for_tableau(release.past)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    return output_path
