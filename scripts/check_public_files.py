#!/usr/bin/env python3
"""
Gate for everything public in this repo apart from data/screenings.public.json,
which validate_public_data.py checks.

Looks at the files Git tracks:
- private files must not be tracked at all
- gallery.json must hold allow-listed fields and past shows only
- notes and generated copies of the log must not carry obvious private values

Messages name the file, line and rule but never repeat the value.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from datetime import date, datetime
from fnmatch import fnmatch
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "shared-config")]

from public_tickets import PUBLIC_FIELDS  # noqa: E402
from ticket_helpers import IST  # noqa: E402
from validate_public_data import PRIVATE_VALUES, private_labels  # noqa: E402

GALLERY = "react-app/public/gallery.json"

NEVER_TRACKED = (
    "private_intake/*", "*/private_intake/*", ".env", "*/.env", "*/tickets.json",
    "python-scraper/data/*", "*/gmail_token.json", "*/sf_tokens.json", "auth.txt", "*/auth.txt",
    # A photo of a ticket shows its QR code and seat.
    "data/*.png", "data/*.jp*g", "data/*.heic", "data/*.webp", "data/*.pdf", "data/*.eml",
    "context/*.png", "context/*.jp*g", "context/*.heic", "context/*.webp", "context/*.pdf",
)
NEVER_TRACKED_EXCEPT = {"python-scraper/data/.gitkeep"}

SCANNED = (
    "AGENTS.md", "GEMINI.md", "context/*", "data/*",
    "talkies-app/supabase/*", "sf-playground/dist_csv/*",
)
# Notes discuss formats, versions and colours, so these rules are narrower than
# the ones for the dataset.
PRIVATE_NOTES = (
    ("email or UPI handle", re.compile(r"[\w.+-]+@[\w-]+(?:\.[A-Za-z]{2,})?")),
    ("phone number", re.compile(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)")),
    ("price", re.compile(r"(?:₹|\bRs\b\.?|\bINR\b)\s*\d", re.I)),
    ("ticket link", re.compile(r"\b(?:bmsurl\.co|pvrinox\.net|in\.bookmyshow\.com/booking)", re.I)),
    ("booking reference", re.compile(r"\bBMS\d[A-Z0-9]{5,}|\b[WT](?=[A-Z0-9]*\d)[A-Z0-9]{6}\b")),
    ("booking reference", re.compile(r"\b(?=\w*\d)(?=\w*[a-z])(?=\w*[A-Z]\w*[A-Z])[A-Za-z0-9]{10}\b")),
    ("exact seat", re.compile(r"\b[A-Z]{1,2}\d{1,3}\s*[-–—,&/]\s*[A-Z]{1,2}\d{1,3}\b")),
    ("exact seat", re.compile(r"\bseats?\b\W*(?:(?:no|number)\b\W*)?[A-Z]{1,2}[\s-]?\d", re.I)),
    ("row", re.compile(r"\b[Rr]ow\s+[A-Z]\b")),
    ("show time", re.compile(r"\bfdfs\b|\b\d{1,2}[:.]\d{2}\s*[ap]\.?m\b", re.I)),
)


def tracked_files() -> list[str]:
    listing = subprocess.run(
        ["git", "ls-files", "-z"], cwd=ROOT, check=True, capture_output=True, text=True
    )
    return [name for name in listing.stdout.split("\0") if name]


def path_errors(names: list[str]) -> list[str]:
    return [
        f"{name}: this file is private and must not be committed"
        for name in names
        if name not in NEVER_TRACKED_EXCEPT
        and any(fnmatch(name.lower(), pattern) for pattern in NEVER_TRACKED)
    ]


def note_errors(name: str, text: str) -> list[str]:
    return [
        f"{name}:{number}: may hold private text: {label}"
        for number, line in enumerate(text.splitlines(), 1)
        for label in private_labels(line, PRIVATE_NOTES)
    ]


def gallery_errors(text: str, today: date) -> list[str]:
    try:
        shows = json.loads(text)
    except ValueError:
        return [f"{GALLERY}: invalid JSON"]
    if not isinstance(shows, list):
        return [f"{GALLERY}: must be a list of shows"]

    errors = []
    for index, show in enumerate(shows, 1):
        where = f"{GALLERY}: show {index}"
        if not isinstance(show, dict) or set(show) != set(PUBLIC_FIELDS):
            errors.append(f"{where}: fields must be exactly the PUBLIC_FIELDS allow-list")
            continue
        if any(not isinstance(value, (str, type(None))) for value in show.values()):
            errors.append(f"{where}: every value must be text or null")
            continue
        for key, value in show.items():
            if value and key not in {"poster_url", "date"}:
                errors += [f"{where}: {key} may hold private text: {label}"
                           for label in private_labels(value, PRIVATE_VALUES)]
        shown = show["date"] or ""
        if re.fullmatch(r"\d{1,2} [A-Z][a-z]{2}", shown):
            continue  # export-gallery proved it past from a date that stays private
        try:
            past = date.fromisoformat(shown) < today
        except ValueError:
            past = False
        if not past:
            errors.append(f"{where}: the show is not provably past in India time")
    return errors


def main() -> int:
    names = tracked_files()
    errors = path_errors(names)
    scanned = [name for name in names if any(fnmatch(name, pattern) for pattern in SCANNED)]
    for name in scanned:
        try:
            errors += note_errors(name, (ROOT / name).read_text(encoding="utf-8"))
        except (UnicodeDecodeError, FileNotFoundError):
            errors.append(f"{name}: could not be read as text")
    if GALLERY in names:
        text = (ROOT / GALLERY).read_text(encoding="utf-8")
        errors += gallery_errors(text, datetime.now(IST).date())

    if errors:
        print(f"PUBLIC FILE CHECK FAILED ({len(errors)} issue(s)):", file=sys.stderr)
        for error in errors:
            print(f"  - {error}", file=sys.stderr)
        return 1
    print(f"PUBLIC FILE CHECK PASSED: {len(scanned)} notes and data files, plus the gallery.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
