"""
Public view of a ticket: the only fields that may leave the private file.

PUBLIC_FIELDS is an allow-list. A field that is not named there stays private,
including fields added to the ticket record later. Values are checked too,
because titles and halls are cut out of email text and can carry a booking ID
or seat along with them. A value that fails its check becomes null.

Only past shows are public, so that nobody can see where the owner will be.
split_by_release holds back a show until the day after it, in India time.
"""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Any, Callable, Dict, Iterable, List, NamedTuple, Optional, Tuple

from ticket_helpers import IST, clean_text

ROW_ZONES = {"front", "middle", "back"}
EVIDENCE_STATUSES = {"confirmed", "claimed", "planned"}

_PRIVATE_TEXT = (
    re.compile(r"\w@\w"),  # email address or UPI handle
    re.compile(r"https?://|www\.", re.I),
    re.compile(r"(?<!\d)(?:\d[\s-]?){9,}\d(?!\d)"),  # phone or card number
    re.compile(r"(?:₹|\bRs\.?|\bINR)\s*\d", re.I),
    re.compile(r"\b\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?m\b", re.I),
    re.compile(r"\bBMS[A-Z0-9_]{6,}", re.I),
    re.compile(r"\bbooking\s*(?:id|no|number|ref)\b", re.I),
    re.compile(r"\bseats?\b\W*(?:no\W*)?[A-Z]{0,2}[\s-]?\d", re.I),
)
_SEAT = re.compile(r"\b([A-Z]{1,2})[\s-]?(\d{1,3})\b", re.I)
_POSTER_URL = re.compile(r"https://image\.tmdb\.org/t/p/\w+/[\w-]+\.(?:jpg|png|webp)")

_MONTHS = ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")
_MONTH = r"(?P<month>" + "|".join(_MONTHS) + r")[a-z]*\.?"
_DAY = r"(?P<day>\d{1,2})(?:st|nd|rd|th)?"
_YEAR = r"(?:,?\s+(?P<year>20\d{2})\b)?"
_RAW_DATES = (
    re.compile(rf"(?<![\d:.]){_DAY}\s+{_MONTH}{_YEAR}", re.I),
    re.compile(rf"\b{_MONTH}\s+{_DAY}\b(?!:){_YEAR}", re.I),
)


def _holds_private_value(text: str, ticket: Dict[str, Any]) -> bool:
    if any(pattern.search(text) for pattern in _PRIVATE_TEXT):
        return True

    lowered = text.lower()
    for name in ("booking_id", "source_message_id"):
        value = str(ticket.get(name) or "").lower()
        if len(value) >= 4 and value in lowered:
            return True

    seats = f"{ticket.get('seats') or ''} {ticket.get('seat_display') or ''}"
    own_seats = {(row.upper(), number) for row, number in _SEAT.findall(seats)}
    if any((row.upper(), number) in own_seats for row, number in _SEAT.findall(text)):
        return True

    show_time = str(ticket.get("show_date_iso") or "")[11:16]
    return bool(show_time) and show_time in text


def safe_text(ticket: Dict[str, Any], name: str) -> Optional[str]:
    """One text field, or null if its value carries something private."""
    value = ticket.get(name)
    if not isinstance(value, str):
        return None
    text = clean_text(value)
    return None if not text or _holds_private_value(text, ticket) else text


def _text(name: str) -> Callable[[Dict[str, Any]], Optional[str]]:
    return lambda ticket: safe_text(ticket, name)


def _choice(name: str, allowed: set[str]) -> Callable[[Dict[str, Any]], Optional[str]]:
    def read(ticket: Dict[str, Any]) -> Optional[str]:
        value = clean_text(str(ticket.get(name) or "")).lower()
        return value if value in allowed else None

    return read


def _poster_url(ticket: Dict[str, Any]) -> Optional[str]:
    value = ticket.get("poster_url")
    if isinstance(value, str) and _POSTER_URL.fullmatch(value):
        return value
    return None


class _ShowDay(NamedTuple):
    day: date
    year_known: bool


def _iso_day(value: Any) -> Optional[date]:
    try:
        moment = datetime.fromisoformat(str(value))
    except ValueError:
        return None
    return (moment.astimezone(IST) if moment.tzinfo else moment).date()


def _show_day(ticket: Dict[str, Any]) -> Optional[_ShowDay]:
    """
    show_date_raw is a fallback because show_date_iso is null for any ticket
    without a time or a clearly Indian venue, even when the date is complete.
    """
    if ticket.get("show_date_iso"):
        day = _iso_day(ticket["show_date_iso"])
        return _ShowDay(day, True) if day else None

    raw = clean_text(ticket.get("show_date_raw"))
    for pattern in _RAW_DATES:
        match = pattern.search(raw)
        if not match:
            continue
        month = _MONTHS.index(match["month"].lower()) + 1
        try:
            # 2000 is a leap year, so 29 Feb without a year stays valid.
            day = date(int(match["year"] or 2000), month, int(match["day"]))
        except ValueError:
            return None
        return _ShowDay(day, bool(match["year"]))
    return None


def _public_date(ticket: Dict[str, Any]) -> Optional[str]:
    """YYYY-MM-DD, or "14 Feb" when the email gave no year. Never the show time."""
    show = _show_day(ticket)
    if not show:
        return None
    if show.year_known:
        return show.day.isoformat()
    return f"{show.day.day} {_MONTHS[show.day.month - 1].title()}"


def _latest_possible_day(ticket: Dict[str, Any]) -> Optional[date]:
    """
    The show day, or null if it cannot be pinned down.

    Without a year, this is the first such day on or after the email arrived: a
    ticket is emailed before its show. A late resend only makes the day later,
    which holds the show back for longer.
    """
    show = _show_day(ticket)
    if not show or show.year_known:
        return show.day if show else None
    received = _iso_day(ticket.get("received_at"))
    if not received:
        return None
    for year in range(received.year, received.year + 9):  # 29 Feb can be 8 years away
        try:
            day = show.day.replace(year=year)
        except ValueError:
            continue
        if day >= received:
            return day
    return None


class Release(NamedTuple):
    past: List[Dict[str, Any]]
    upcoming: int
    unproven: int

    def held_back(self) -> str:
        return (
            f"Held back {self.upcoming + self.unproven}: "
            f"{self.upcoming} dated today or later, "
            f"{self.unproven} with a date that cannot be shown to be past"
        )


def india_today() -> date:
    return datetime.now(IST).date()


def split_by_release(tickets: Iterable[Dict[str, Any]], today: date) -> Release:
    """Shows before today are past. Anything else, or unclear, is held back."""
    past: List[Dict[str, Any]] = []
    upcoming = unproven = 0
    for ticket in tickets:
        day = _latest_possible_day(ticket)
        if day and day < today:
            past.append(ticket)
        elif day and _show_day(ticket).year_known:
            upcoming += 1
        else:
            unproven += 1
    return Release(past, upcoming, unproven)


# public name -> (private source fields, reader)
PUBLIC_FIELDS: Dict[str, Tuple[Tuple[str, ...], Callable[[Dict[str, Any]], Optional[str]]]] = {
    "title": (("movie_title",), _text("movie_title")),
    "hall": (("cinema_name",), _text("cinema_name")),
    "auditorium": (("auditorium",), _text("auditorium")),
    "date": (("show_date_iso", "show_date_raw"), _public_date),
    "format": (("format",), _text("format")),
    "row_zone": (("row_zone",), _choice("row_zone", ROW_ZONES)),
    "picture_verdict": (("picture_verdict",), _text("picture_verdict")),
    "sound_verdict": (("sound_verdict",), _text("sound_verdict")),
    "evidence_status": (
        ("evidence_status",),
        _choice("evidence_status", EVIDENCE_STATUSES),
    ),
    "source_type": (("source_type",), _text("source_type")),
    "poster_url": (("poster_url",), _poster_url),
}


def public_record(ticket: Dict[str, Any]) -> Dict[str, Optional[str]]:
    """Every PUBLIC_FIELDS key and nothing else. Missing data stays null."""
    return {name: read(ticket) for name, (_, read) in PUBLIC_FIELDS.items()}


def withheld_fields(ticket: Dict[str, Any]) -> List[str]:
    """Public fields that had a private value behind them but failed their check."""
    record = public_record(ticket)
    return [
        name
        for name, (sources, _) in PUBLIC_FIELDS.items()
        if record[name] is None and any(ticket.get(source) for source in sources)
    ]
