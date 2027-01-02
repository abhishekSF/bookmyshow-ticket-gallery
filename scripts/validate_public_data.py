#!/usr/bin/env python3
"""
Strict Allow-List & Zero-PII Gate for data/screenings.public.json.
Fails CI with non-zero exit code if any forbidden field, PII pattern,
exact seat code, booking ref, duplicate ID, or ECEO badge mismatch is found.
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

ALLOWED_RECORD_KEYS = {
    "screeningId", "titleId", "title", "date", "datePrecision", "year",
    "auditoriumId", "venue", "screen", "city", "formatAsShown", "language",
    "rowZone", "pictureVerdict", "soundVerdict", "evidenceStatus", "sourceType",
    "watchNumber", "totalWatchesOfTitle", "totalVisitsToAuditorium",
    "eceoApprovedFilm", "eceoApprovedHall", "eceoBadges",
}

ALLOWED_ROW_ZONES = {
    "front-rows", "mid-rows", "upper-rows", "lower-balcony",
    "upper-balcony", "balcony", "recliner", "unknown",
}

ALLOWED_EVIDENCE_STATUS = {"confirmed", "claimed"}
ALLOWED_SOURCE_TYPES = {
    "email_receipt", "physical_ticket", "kiosk_receipt",
    "sms_confirmation", "m_ticket_screenshot", "shared_link", "manual_log",
}

FORBIDDEN_SUBSTRINGS_IN_RECORDS = [
    "bmsurl.co", "pvrinox.net", "₹", "amountPaid", "bookingRef",
    "ticketUrl", "phone", "upi", "otp", "qrCode", "gmail.com",
]

FORBIDDEN_REGEXES = [
    ("email_address", re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")),
    ("indian_mobile", re.compile(r"(?<!\d)(?:\+91[-\s]?)?[6-9]\d{9}(?!\d)")),
    ("bms_booking_code", re.compile(r"\b[WT](?=[A-Z0-9]*\d)[A-Z0-9]{6}\b")),
    ("exact_seat_range", re.compile(r"\b[A-Z]\d{1,2}\s*[-,]\s*[A-Z]?\d{1,2}\b")),
    ("currency_inr", re.compile(r"\b(?:INR|Rs\.?)\s*\d", re.IGNORECASE)),
]


def validate_file(path: Path) -> list[str]:
    errors: list[str] = []
    raw_text = path.read_text(encoding="utf-8")

    try:
        payload = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        return [f"Invalid JSON: {exc}"]

    if payload.get("systemOfRecord") != "git":
        errors.append("systemOfRecord must be 'git'")

    screenings = payload.get("screenings")
    if not isinstance(screenings, list) or not screenings:
        return errors + ["'screenings' must be a non-empty list"]

    # 1. PII scan strictly across screenings array (avoids false positives on privacyPolicy prose)
    records_blob = json.dumps(screenings, ensure_ascii=False)
    lower_blob = records_blob.lower()
    for token in FORBIDDEN_SUBSTRINGS_IN_RECORDS:
        if token.lower() in lower_blob:
            errors.append(f"Forbidden token detected in screenings: '{token}'")

    for label, pattern in FORBIDDEN_REGEXES:
        matches = pattern.findall(records_blob)
        if matches:
            errors.append(f"Potential PII pattern '{label}' matched: {matches[:5]}")

    # 2. Structural, allow-list, and dynamic ECEO verification
    seen_ids = set()
    title_counts = Counter(r.get("titleId") for r in screenings)
    aud_counts = Counter(
        r.get("auditoriumId") for r in screenings if r.get("auditoriumId") != "unknown"
    )

    for idx, rec in enumerate(screenings):
        sid = rec.get("screeningId", f"row_{idx}")
        if sid in seen_ids:
            errors.append(f"Duplicate screeningId: {sid}")
        seen_ids.add(sid)

        keys = set(rec.keys())
        extra = keys - ALLOWED_RECORD_KEYS
        missing = ALLOWED_RECORD_KEYS - keys
        if extra:
            errors.append(f"{sid}: Disallowed extra keys (allow-list violation): {sorted(extra)}")
        if missing:
            errors.append(f"{sid}: Missing required keys: {sorted(missing)}")

        if rec.get("rowZone") not in ALLOWED_ROW_ZONES:
            errors.append(f"{sid}: Invalid rowZone '{rec.get('rowZone')}'")
        if rec.get("evidenceStatus") not in ALLOWED_EVIDENCE_STATUS:
            errors.append(f"{sid}: Invalid evidenceStatus '{rec.get('evidenceStatus')}'")
        if rec.get("sourceType") not in ALLOWED_SOURCE_TYPES:
            errors.append(f"{sid}: Invalid sourceType '{rec.get('sourceType')}'")

        expected_film_count = title_counts[rec.get("titleId")]
        if rec.get("totalWatchesOfTitle") != expected_film_count:
            errors.append(
                f"{sid}: totalWatchesOfTitle={rec.get('totalWatchesOfTitle')} != computed {expected_film_count}"
            )
        if rec.get("eceoApprovedFilm") != (expected_film_count >= 2):
            errors.append(f"{sid}: eceoApprovedFilm flag mismatch")

        aud_id = rec.get("auditoriumId")
        expected_aud_count = aud_counts.get(aud_id, 0) if aud_id != "unknown" else 0
        if rec.get("totalVisitsToAuditorium") != expected_aud_count:
            errors.append(
                f"{sid}: totalVisitsToAuditorium={rec.get('totalVisitsToAuditorium')} != computed {expected_aud_count}"
            )
        if rec.get("eceoApprovedHall") != (expected_aud_count >= 2):
            errors.append(f"{sid}: eceoApprovedHall flag mismatch")

        expected_badges = []
        if expected_film_count >= 2:
            expected_badges.append("#ECEOApproved")
        if expected_aud_count >= 2:
            expected_badges.append("#ECEOApprovedHall")
        if rec.get("eceoBadges") != expected_badges:
            errors.append(f"{sid}: eceoBadges={rec.get('eceoBadges')} != expected {expected_badges}")

    return errors


def main() -> int:
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data/screenings.public.json")
    if not target.exists():
        print(f"ERROR: File not found: {target}", file=sys.stderr)
        return 2

    errors = validate_file(target)
    if errors:
        print(f"VALIDATION FAILED ({len(errors)} issue(s)):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    data = json.loads(target.read_text(encoding="utf-8"))
    print(
        f"VALIDATION PASSED: {len(data['screenings'])} screenings verified "
        f"(zero PII, strict allow-list & ECEO rules intact)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
