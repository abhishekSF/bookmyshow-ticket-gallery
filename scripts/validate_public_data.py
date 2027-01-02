#!/usr/bin/env python3
"""
Gate for data/screenings.public.json, which anyone can read.

Fails when a file holds a key that is not on the allow-list, a value that looks
private, a visit that is not provably past, or a number that does not match the
rows. Text checks catch known patterns only, so still read the diff.

Messages name the row and the rule but never repeat the value: CI logs of a
public repo are public too.
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata
from calendar import monthrange
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterable

IST = timezone(timedelta(hours=5, minutes=30))

ALLOWED_TOP_KEYS = {
    "schemaVersion", "generatedAt", "systemOfRecord", "privacyPolicy",
    "eceoDefinition", "summary", "screenings",
}
ALLOWED_SUMMARY_KEYS = {
    "totalScreenings", "confirmedScreenings", "claimedScreenings", "uniqueTitles",
    "byYear", "prasadsScreen6Total", "prasadsPCXOnly", "eceoApprovedFilms",
    "eceoApprovedHallsCount", "topEceoApprovedHalls",
}
TEXT_KEYS = {
    "screeningId", "titleId", "title", "date", "datePrecision", "auditoriumId",
    "venue", "screen", "city", "formatAsShown", "language", "rowZone",
    "evidenceStatus", "sourceType",
}
NULLABLE_TEXT_KEYS = {"pictureVerdict", "soundVerdict"}
INTEGER_KEYS = {"year", "watchNumber", "totalWatchesOfTitle", "totalVisitsToAuditorium"}
BOOLEAN_KEYS = {"eceoApprovedFilm", "eceoApprovedHall"}
ALLOWED_RECORD_KEYS = (
    TEXT_KEYS | NULLABLE_TEXT_KEYS | INTEGER_KEYS | BOOLEAN_KEYS | {"eceoBadges"}
)

ALLOWED_ROW_ZONES = {
    "front-rows", "mid-rows", "upper-rows", "lower-balcony",
    "upper-balcony", "balcony", "recliner", "unknown",
}
ALLOWED_EVIDENCE_STATUS = {"confirmed", "claimed"}
ALLOWED_SOURCE_TYPES = {
    "email_receipt", "physical_ticket", "kiosk_receipt",
    "sms_confirmation", "m_ticket_screenshot", "shared_link", "manual_log",
}
# A shared link or a memory shows that a film was known about, not that he went.
UNPROVEN_SOURCE_TYPES = {"shared_link", "manual_log"}

UNKNOWN_HALL = ("unknown", "Unknown Venue", "Unknown Auditorium")
FILM_BADGE = "#ECEOApproved"
HALL_BADGE = "#ECEOApprovedHall"

# Values that are private wherever they appear.
PRIVATE_VALUES = (
    ("email or UPI handle", re.compile(r"\w@\w")),
    ("link", re.compile(r"https?:|www\.|\b[\w-]+\.(?:com?|net|org|in|ly|me|app)\b", re.I)),
    ("phone or card number", re.compile(r"(?<!\d)(?:\d[\s-]?){9,}\d(?!\d)")),
    ("price", re.compile(r"(?:[₹$€£]|\bRs\b\.?|\bINR\b)\s*\d", re.I)),
    ("price", re.compile(r"\d\s*(?:/-|(?:rupees?|rs|inr|bucks)\b)", re.I)),
    ("booking reference", re.compile(r"\bBMS[A-Z0-9_]{6,}", re.I)),
    ("booking reference", re.compile(r"\bbooking\s*(?:id|no|number|ref|code)\b", re.I)),
    ("booking reference", re.compile(r"\b(?=\w*\d)(?=\w*[A-Za-z])[A-Za-z0-9]{6,}\b")),
    ("booking reference", re.compile(r"\d{6,}")),
    ("show time", re.compile(r"\b(?:[01]?\d|2[0-3]):[0-5]\d\b")),
    ("show time", re.compile(r"\b\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\b|o.?clock)", re.I)),
    ("exact seat", re.compile(r"\b[A-Z]{1,2}-?\d{1,3}\b", re.I)),
    ("exact seat", re.compile(r"\b[A-Z]{1,2}\s\d{1,3}\b")),
    ("exact seat", re.compile(r"\bseats?\b\W*(?:(?:no|number)\b\W*)?[A-Z]{0,2}[\s-]?\d", re.I)),
)
# Words that are private in the log but normal in a film title.
PRIVATE_WORDS = (
    ("show time", re.compile(
        r"\b(?:fdfs|matinee|noon|midnight)\b"
        r"|\b(?:first|second|last|morning|afternoon|evening|night|early|late)[\s-]+(?:day[\s-]+first[\s-]+)?show\b",
        re.I,
    )),
    ("price", re.compile(r"\b(?:paid|price[ds]?|costs?|fare|rupees?)\b", re.I)),
    ("row", re.compile(r"(?i:\brow)(?:(?i:s?)\W+(?:[A-Z]{1,2}|[b-hj-z])|[A-Z])\b")),
    ("row", re.compile(r"\b[A-Z]{1,2}\s+rows?\b")),
    ("row", re.compile(r"\brows?\W*(?:(?:no|number)\b\W*)?\d", re.I)),
    ("row", re.compile(
        r"\b(?:\d+(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)"
        r"[\s-]+(?:last[\s-]+)?rows?\b",
        re.I,
    )),
    ("companion", re.compile(
        r"\b(?:famil(?:y|ies)|dad(?:dy)?|father|mom|mum|mother|parents?|amma|nanna|wife|husband"
        r"|girlfriend|boyfriend|fianc[eé]e?|brothers?|sisters?|siblings?|cousins?|uncle|aunt(?:y|ie)?"
        r"|sons?|daughters?|kids?|children|friends?|budd(?:y|ies)|colleagues?|roommates?|companions?"
        r"|date night|with (?:my|our|the (?:gang|boys|girls|team)))\b",
        re.I,
    )),
    ("companion", re.compile(
        r"\b[Ww]ith\s+(?!(?:Dolby|Atmos|Barco|DTS|Auro|Laser|English|Hindi|Telugu|Tamil)\b)[A-Z][a-z]+"
    )),
)
SEVEN_CAPITALS = ("booking reference", re.compile(r"\b[A-Z]{7}\b"))

# Real names that look like a seat. Add one here only after reading the ticket.
SAFE_NAMES = {
    "title": ("F1: The Movie",),
    "venue": ("S2 Mallapur", "Mukta A2 Konark"),
}

PLAIN_NAME = re.compile(r"[^\W\d_][^\W\d_ ().,/-]*(?:[ ().,/-]+[^\W\d_]+)*\)?")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
DATE_SHAPES = {
    "day": re.compile(r"\d{4}-\d{2}-\d{2}"),
    "month": re.compile(r"\d{4}-\d{2}"),
    "year": re.compile(r"\d{4}"),
}


def private_labels(text: str, rules: Iterable[tuple[str, re.Pattern]]) -> list[str]:
    return sorted({label for label, pattern in rules if pattern.search(text)})


def _no_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    counts = Counter(key for key, _ in pairs)
    if len(counts) != len(pairs):
        # json keeps only the last copy, so the first would be published unseen.
        raise ValueError("the same key appears twice in one object")
    return dict(pairs)


def _words(text: str) -> set[str]:
    """Words an id may use for this text, with and without inner punctuation."""
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    forms = (
        re.sub(r"[^a-z0-9]+", " ", plain),
        re.sub(r"[^a-z0-9\s-]+", "", plain).replace("-", " "),
        re.sub(r"[^a-z0-9]+", " ", text.lower()),
    )
    return {word for form in forms for word in form.split()} | ({"and"} if "&" in text else set())


def _period(value: str, precision: str) -> tuple[date, date] | None:
    """First and last day a date can mean, or None when it is not a real date."""
    shape = DATE_SHAPES.get(precision)
    if not shape or not shape.fullmatch(value):
        return None
    parts = [int(part) for part in value.split("-")]
    try:
        first = date(*(parts + [1, 1])[:3])
    except ValueError:
        return None
    if precision == "day":
        return first, first
    if precision == "month":
        return first, first.replace(day=monthrange(first.year, first.month)[1])
    return first, first.replace(month=12, day=31)


def _type_errors(rec: dict[str, Any]) -> list[str]:
    errors = []
    for key in sorted(rec.keys() & ALLOWED_RECORD_KEYS):
        value = rec[key]
        if key in TEXT_KEYS:
            valid = isinstance(value, str) and bool(value.strip())
        elif key in NULLABLE_TEXT_KEYS:
            valid = value is None or (isinstance(value, str) and bool(value.strip()))
        elif key in INTEGER_KEYS:
            valid = type(value) is int
        elif key in BOOLEAN_KEYS:
            valid = type(value) is bool
        else:
            valid = isinstance(value, list) and all(isinstance(item, str) for item in value)
        if not valid:
            errors.append(f"{key} has the wrong type or is empty")
    return errors


def _text_errors(rec: dict[str, Any]) -> list[str]:
    errors = []
    for key in ("title", "venue", "screen", "city", "formatAsShown", "language",
                "pictureVerdict", "soundVerdict"):
        value = rec[key]
        if value is None:
            continue
        if any(unicodedata.category(char) in {"Cc", "Cf", "Co"} for char in value):
            errors.append(f"{key} contains a hidden character")
        text = unicodedata.normalize("NFKC", value)
        for name in SAFE_NAMES.get(key, ()):
            text = text.replace(name, " ")
        rules = PRIVATE_VALUES if key == "title" else PRIVATE_VALUES + PRIVATE_WORDS
        if key in NULLABLE_TEXT_KEYS:
            rules += (SEVEN_CAPITALS,)
        errors += [f"{key} may hold private text: {label}" for label in private_labels(text, rules)]
    for key in ("city", "language"):
        if not PLAIN_NAME.fullmatch(rec[key]):
            errors.append(f"{key} must be a plain name")
    return errors


def _id_errors(rec: dict[str, Any]) -> list[str]:
    """Ids are public too. They may only repeat words that the row already shows."""
    errors = []
    for key in ("screeningId", "titleId", "auditoriumId"):
        if not SLUG.fullmatch(rec[key]):
            errors.append(f"{key} must be lowercase words joined by hyphens")

    if set(rec["titleId"].split("-")) - _words(rec["title"]) - {str(rec["year"])}:
        errors.append("titleId uses a word that is not in the title")

    prefix = rec["date"] + ("-00" if rec["datePrecision"] == "month" else "")
    if not rec["screeningId"].startswith(prefix + "-"):
        errors.append("screeningId must start with the date")
    else:
        shown = {"manual", "bmslink", "standard"}
        for key in ("title", "venue", "screen", "city", "formatAsShown", "language"):
            shown |= _words(rec[key])
        if set(rec["screeningId"][len(prefix) + 1:].split("-")) - shown:
            errors.append("screeningId uses a word that is not in the row's public text")

    hall = re.sub(r"\bs\d{1,2}\b", " ", rec["auditoriumId"].replace("-", " "))
    allowed = _words(rec["venue"]) | _words(rec["screen"])
    if any(re.fullmatch(r"[a-z]{1,2}\d{1,3}", word) and word not in allowed for word in hall.split()):
        errors.append("auditoriumId may hold private text: exact seat")
    return errors


def _date_errors(rec: dict[str, Any], today: date) -> list[str]:
    period = _period(rec["date"], rec["datePrecision"])
    if not period:
        return ["date is not a real date in the shape datePrecision names"]
    errors = []
    if rec["year"] != period[0].year:
        errors.append("year does not match date")
    if period[1] >= today:
        errors.append("the visit is not provably past in India time; planned visits never count")
    return errors


def _watch_order_errors(rows: list[dict[str, Any]]) -> list[str]:
    numbers = sorted(row["watchNumber"] for row in rows)
    title = rows[0]["titleId"]
    if numbers != list(range(1, len(rows) + 1)):
        return [f"{title}: watchNumber must run from 1 to {len(rows)} without gaps or repeats"]
    for row in rows:
        for other in rows:
            # Undated rows overlap dated ones, so their place cannot be checked.
            if (
                _period(row["date"], row["datePrecision"])[1]
                < _period(other["date"], other["datePrecision"])[0]
                and row["watchNumber"] > other["watchNumber"]
            ):
                return [f"{title}: watchNumber is not in date order"]
    return []


def _summary_errors(summary: Any, rows: list[dict[str, Any]]) -> list[str]:
    if not isinstance(summary, dict) or set(summary) != ALLOWED_SUMMARY_KEYS:
        return ["summary must hold exactly the allowed keys"]

    titles = Counter(row["titleId"] for row in rows)
    halls = Counter(row["auditoriumId"] for row in rows if row["auditoriumId"] != "unknown")
    prasads = [row for row in rows if row["auditoriumId"] == "prasads-pcx"]
    expected = {
        "totalScreenings": len(rows),
        "confirmedScreenings": sum(row["evidenceStatus"] == "confirmed" for row in rows),
        "claimedScreenings": sum(row["evidenceStatus"] == "claimed" for row in rows),
        "uniqueTitles": len(titles),
        "prasadsScreen6Total": len(prasads),
        "prasadsPCXOnly": sum("Pre-PCX" not in row["formatAsShown"] for row in prasads),
        "eceoApprovedFilms": sorted({row["title"] for row in rows if titles[row["titleId"]] >= 2}),
        "eceoApprovedHallsCount": sum(count >= 2 for count in halls.values()),
    }
    errors = [
        f"summary.{key} does not match the rows (expected {value})"
        for key, value in expected.items()
        if summary[key] != value or type(summary[key]) is not type(value)
    ]

    top = summary["topEceoApprovedHalls"]
    wanted = [
        {"auditoriumId": hall, "visits": count} for hall, count in halls.items() if count >= 2
    ]
    # Halls with equal visits may come in any order.
    if (
        not isinstance(top, list)
        or len(top) != len(wanted)
        or any(hall not in top for hall in wanted)
        or [hall["visits"] for hall in top] != sorted((hall["visits"] for hall in top), reverse=True)
    ):
        errors.append("summary.topEceoApprovedHalls does not match the rows")

    by_year = summary["byYear"]
    years = Counter(row["year"] for row in rows)
    covered: Counter = Counter()
    if not isinstance(by_year, dict):
        return errors + ["summary.byYear must be an object"]
    for label, count in by_year.items():
        if not re.fullmatch(r"\d{4}(?:-\d{4})?", label):
            errors.append("summary.byYear keys must be a year or a range of years")
            continue
        first, last = int(label[:4]), int(label[-4:])
        inside = [year for year in years if first <= year <= last]
        covered.update(inside)
        if type(count) is not int or count != sum(years[year] for year in inside):
            errors.append(f"summary.byYear {label} does not match the rows")
    if covered != Counter(list(years)):
        errors.append("summary.byYear must cover every year once")
    return errors


def _header_errors(payload: dict[str, Any], today: date) -> list[str]:
    errors = []
    if payload.get("systemOfRecord") != "git":
        errors.append("systemOfRecord must be 'git'")
    if not re.fullmatch(r"\d+\.\d+-public", str(payload.get("schemaVersion"))):
        errors.append("schemaVersion must look like '3.1-public'")
    generated = _period(str(payload.get("generatedAt")), "day")
    if not generated or generated[0] > today:
        errors.append("generatedAt must be a real date that is not in the future")
    for key in ("privacyPolicy", "eceoDefinition"):
        text = payload.get(key)
        if not isinstance(text, str) or not text.strip():
            errors.append(f"{key} must be text")
            continue
        errors += [f"{key} may hold private text: {label}"
                   for label in private_labels(unicodedata.normalize("NFKC", text), PRIVATE_VALUES)]
    if "Executive Cinema Experience Officer" not in str(payload.get("eceoDefinition")):
        errors.append("eceoDefinition must spell out Executive Cinema Experience Officer")
    return errors


def validate_payload(payload: Any, today: date | None = None) -> list[str]:
    today = today or datetime.now(IST).date()
    if not isinstance(payload, dict):
        return ["the file must hold one JSON object"]
    if set(payload) != ALLOWED_TOP_KEYS:
        return [
            f"top-level keys must be exactly {sorted(ALLOWED_TOP_KEYS)}; "
            f"{len(set(payload) - ALLOWED_TOP_KEYS)} not allowed, "
            f"missing {sorted(ALLOWED_TOP_KEYS - set(payload))}"
        ]
    errors = _header_errors(payload, today)

    rows = payload["screenings"]
    if not isinstance(rows, list) or not rows:
        return errors + ["'screenings' must be a non-empty list"]

    broken = False
    for index, rec in enumerate(rows, 1):
        where = f"screening {index}"
        if not isinstance(rec, dict):
            problems = ["is not an object"]
        else:
            missing = sorted(ALLOWED_RECORD_KEYS - set(rec))
            extra = len(set(rec) - ALLOWED_RECORD_KEYS)
            problems = [f"missing required keys {missing}"] if missing else []
            if extra:
                problems.append(f"{extra} key(s) not on the allow-list")
            problems += _type_errors(rec)
        if problems:
            broken = True
            errors += [f"{where}: {problem}" for problem in problems]
            continue

        problems = _text_errors(rec) + _id_errors(rec)
        date_problems = _date_errors(rec, today)
        broken = broken or not _period(rec["date"], rec["datePrecision"])
        for key, allowed in (
            ("rowZone", ALLOWED_ROW_ZONES),
            ("evidenceStatus", ALLOWED_EVIDENCE_STATUS),
            ("sourceType", ALLOWED_SOURCE_TYPES),
        ):
            if rec[key] not in allowed:
                problems.append(f"{key} must be one of {sorted(allowed)}")
        if rec["evidenceStatus"] == "confirmed" and rec["sourceType"] in UNPROVEN_SOURCE_TYPES:
            problems.append(f"{rec['sourceType']} is not proof, so the visit must be claimed")
        if UNKNOWN_HALL[0] == rec["auditoriumId"] or rec["venue"] == UNKNOWN_HALL[1]:
            if (rec["auditoriumId"], rec["venue"], rec["screen"]) != UNKNOWN_HALL:
                problems.append("an unknown hall must have an unknown id, venue and screen")
        errors += [f"{where}: {problem}" for problem in problems + date_problems]

    if broken:
        return errors + ["counts were not checked because some rows are malformed"]

    seen: set[str] = set()
    for index, rec in enumerate(rows, 1):
        if rec["screeningId"] in seen:
            errors.append(f"screening {index}: screeningId is used by an earlier row")
        seen.add(rec["screeningId"])
    for key, fields in (("titleId", ("title",)), ("auditoriumId", ("venue", "screen", "city"))):
        names: dict[str, set] = defaultdict(set)
        ids: dict[tuple, set] = defaultdict(set)
        for rec in rows:
            # City is known for a visit even when its hall is not.
            if rec[key] != "unknown":
                name = tuple(rec[field].casefold() for field in fields)
                names[rec[key]].add(name)
                ids[name].add(rec[key])
        if any(len(group) > 1 for group in (*names.values(), *ids.values())):
            errors.append(f"each {key} must belong to exactly one {' + '.join(fields)}")

    titles = Counter(rec["titleId"] for rec in rows)
    halls = Counter(rec["auditoriumId"] for rec in rows if rec["auditoriumId"] != "unknown")
    for index, rec in enumerate(rows, 1):
        watches, visits = titles[rec["titleId"]], halls[rec["auditoriumId"]]
        expected = {
            "totalWatchesOfTitle": watches,
            "totalVisitsToAuditorium": visits,
            "eceoApprovedFilm": watches >= 2,
            "eceoApprovedHall": visits >= 2,
            "eceoBadges": [FILM_BADGE] * (watches >= 2) + [HALL_BADGE] * (visits >= 2),
        }
        errors += [
            f"screening {index}: {key} does not match the rows (expected {value})"
            for key, value in expected.items()
            if rec[key] != value
        ]

    by_title = defaultdict(list)
    for rec in rows:
        by_title[rec["titleId"]].append(rec)
    for group in by_title.values():
        errors += _watch_order_errors(group)

    newest = max(_period(rec["date"], rec["datePrecision"])[0] for rec in rows)
    generated = _period(str(payload["generatedAt"]), "day")
    if generated and generated[0] < newest:
        errors.append("generatedAt is older than the newest visit")
    return errors + _summary_errors(payload["summary"], rows)


def validate_file(path: Path, today: date | None = None) -> list[str]:
    try:
        payload = json.loads(
            path.read_text(encoding="utf-8"), object_pairs_hook=_no_duplicate_keys
        )
    except json.JSONDecodeError as exc:
        return [f"Invalid JSON at line {exc.lineno}"]
    except ValueError as exc:
        return [f"Invalid JSON: {exc}"]
    return validate_payload(payload, today)


def main() -> int:
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data/screenings.public.json")
    if not target.exists():
        print(f"ERROR: File not found: {target}", file=sys.stderr)
        return 2

    errors = validate_file(target)
    if errors:
        print(f"VALIDATION FAILED ({len(errors)} issue(s)):", file=sys.stderr)
        for error in errors:
            print(f"  - {error}", file=sys.stderr)
        return 1

    count = len(json.loads(target.read_text(encoding="utf-8"))["screenings"])
    print(f"VALIDATION PASSED: {count} screenings match the allow-list, and every count matches the rows.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
