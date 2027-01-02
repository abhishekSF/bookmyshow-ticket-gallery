import copy
import json
import subprocess
import sys
from datetime import date
from pathlib import Path

import jsonschema
import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import check_public_files as files  # noqa: E402
import validate_public_data as gate  # noqa: E402

DATASET = ROOT / "data" / "screenings.public.json"
SCHEMA = json.loads((ROOT / "schemas" / "screening.public.schema.json").read_text(encoding="utf-8"))
TODAY = date(2027, 1, 2)
VERDICTS = ("pictureVerdict", "soundVerdict")


def row(screening_id, title_id, title, hall, number, **changes):
    halls = {
        "prasads-pcx": ("Prasads Multiplex", "Screen 6 (PCX)"),
        "prasads-s3": ("Prasads Multiplex", "Screen 3"),
        "unknown": ("Unknown Venue", "Unknown Auditorium"),
    }
    record = {
        "screeningId": screening_id,
        "titleId": title_id,
        "title": title,
        "date": screening_id[:10],
        "datePrecision": "day",
        "year": int(screening_id[:4]),
        "auditoriumId": hall,
        "venue": halls[hall][0],
        "screen": halls[hall][1],
        "city": "Hyderabad",
        "formatAsShown": "2D",
        "language": "English",
        "rowZone": "mid-rows",
        "pictureVerdict": None,
        "soundVerdict": None,
        "evidenceStatus": "confirmed",
        "sourceType": "email_receipt",
        "watchNumber": number,
    }
    record.update(changes)
    return record


def derive(data):
    """Fill every calculated field, so that a test breaks only what it means to."""
    rows = data["screenings"]
    films = [r["titleId"] for r in rows]
    halls = [r["auditoriumId"] for r in rows if r["auditoriumId"] != "unknown"]
    for r in rows:
        watches, visits = films.count(r["titleId"]), halls.count(r["auditoriumId"])
        r.update(
            totalWatchesOfTitle=watches,
            totalVisitsToAuditorium=visits,
            eceoApprovedFilm=watches >= 2,
            eceoApprovedHall=visits >= 2,
            eceoBadges=["#ECEOApproved"] * (watches >= 2) + ["#ECEOApprovedHall"] * (visits >= 2),
        )
    repeats = sorted({h for h in halls if halls.count(h) >= 2}, key=halls.count, reverse=True)
    pcx = [r for r in rows if r["auditoriumId"] == "prasads-pcx"]
    data["summary"] = {
        "totalScreenings": len(rows),
        "confirmedScreenings": sum(r["evidenceStatus"] == "confirmed" for r in rows),
        "claimedScreenings": sum(r["evidenceStatus"] == "claimed" for r in rows),
        "uniqueTitles": len(set(films)),
        "byYear": {str(y): sum(r["year"] == y for r in rows) for y in {r["year"] for r in rows}},
        "prasadsScreen6Total": len(pcx),
        "prasadsPCXOnly": sum("Pre-PCX" not in r["formatAsShown"] for r in pcx),
        "eceoApprovedFilms": sorted({r["title"] for r in rows if films.count(r["titleId"]) >= 2}),
        "eceoApprovedHallsCount": len(repeats),
        "topEceoApprovedHalls": [{"auditoriumId": h, "visits": halls.count(h)} for h in repeats],
    }
    return data


@pytest.fixture
def data():
    return derive({
        "schemaVersion": "3.1-public",
        "generatedAt": "2027-01-02",
        "systemOfRecord": "git",
        "privacyPolicy": "Show times, ticket prices and companions are excluded.",
        "eceoDefinition": "ECEO = Executive Cinema Experience Officer.",
        "screenings": [
            row("2026-12-30-dune-part-three", "dune-part-three", "Dune: Part Three", "prasads-pcx", 2),
            row("2026-12-16-dune-part-three", "dune-part-three", "Dune: Part Three", "prasads-pcx", 1),
            row("2025-06-29-f1-the-movie", "f1-the-movie", "F1: The Movie", "prasads-s3", 1),
            row("2026-manual-sing-geetha", "sing-geetha", "Sing Geetha", "unknown", 1,
                date="2026", datePrecision="year", rowZone="unknown",
                evidenceStatus="claimed", sourceType="manual_log"),
        ],
    })


def problems(data, today=TODAY):
    return gate.validate_payload(data, today)


def test_the_committed_dataset_passes():
    assert gate.validate_file(DATASET) == []


def test_a_small_valid_dataset_passes(data):
    assert problems(data) == []


@pytest.mark.parametrize("text, label", [
    ("Worth ₹350", "price"),
    ("Worth ₹ 350", "price"),
    ("Rs. 350 well spent", "price"),
    ("350 rupees well spent", "price"),
    ("350/- well spent", "price"),
    ("Paid too much for this", "price"),
    ("WK4T7QZ", "booking reference"),
    ("WKQTPZB", "booking reference"),
    ("lG8tfFFB72", "booking reference"),
    ("BMS123456789", "booking reference"),
    ("Order 48210377", "booking reference"),
    ("Booking ID lost", "booking reference"),
    ("Sat in H12-H13", "exact seat"),
    ("Sat in H12", "exact seat"),
    ("Sat in h12", "exact seat"),
    ("Sat in H-12", "exact seat"),
    ("Sat in H 12", "exact seat"),
    ("Sat in Ｈ１２", "exact seat"),
    ("Good from seat 14", "exact seat"),
    ("best around Row H", "row"),
    ("best around row h", "row"),
    ("best around RowH", "row"),
    ("best from H row", "row"),
    ("best from row 8", "row"),
    ("best from the third row", "row"),
    ("memorable family screening", "companion"),
    ("Dad loved it", "companion"),
    ("Saw it with my team", "companion"),
    ("Great with Ravi", "companion"),
    ("7:30 PM show", "show time"),
    ("7 pm show", "show time"),
    ("Started at 19:30", "show time"),
    ("Loud for a night show", "show time"),
    ("FDFS crowd", "show time"),
    ("first day first show crowd", "show time"),
    ("me@example.com", "email or UPI handle"),
    ("name@okaxis", "email or UPI handle"),
    ("98765 43210", "phone or card number"),
    ("see bmsurl.co/x", "link"),
])
@pytest.mark.parametrize("field", VERDICTS)
def test_private_text_in_a_verdict_fails(data, field, text, label):
    data["screenings"][0][field] = text
    assert f"screening 1: {field} may hold private text: {label}" in problems(data)


@pytest.mark.parametrize("text", [
    "Solid 2K laser; lights kept completely off through end credits",
    "Massive scale & premiere immersion (2.20:1)",
    "Saw details missed in four earlier watches despite 30 ft width",
    "Muffled dialogue from lower balcony; better with Dolby Atmos",
    "64ch Atmos, 4DX 2D, DTS:X and EPIQ compared",
    "The front rows are too close",
])
def test_ordinary_verdicts_pass(data, text):
    data["screenings"][0]["pictureVerdict"] = text
    assert problems(data) == []


@pytest.mark.parametrize("field", ["title", "venue", "screen", "city", "formatAsShown", "language"])
@pytest.mark.parametrize("text", ["H12", "7:30 PM", "₹350", "WK4T7QZ"])
def test_private_text_in_any_public_field_fails(data, field, text):
    data["screenings"][2][field] += f" {text}"
    assert any(f"{field} may hold private text" in p for p in problems(data))


def test_a_private_value_is_never_printed(data, tmp_path, capsys, monkeypatch):
    data["screenings"][0]["pictureVerdict"] = "Sat in H12 for ₹350, ref WK4T7QZ"
    data["screenings"][1]["rowZone"] = "K19"
    data["screenings"][2]["98765 43210"] = "x"
    path = tmp_path / "data.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    monkeypatch.setattr(sys, "argv", ["validate", str(path)])
    assert gate.main() == 1
    printed = "".join(capsys.readouterr())
    for secret in ("H12", "350", "WK4T7QZ", "K19", "98765"):
        assert secret not in printed


@pytest.mark.parametrize("key", [
    "showTime", "price", "amount", "bookingId", "bookingRef", "seat", "seats", "companions",
    "qrCode", "phone", "email", "notes",
])
@pytest.mark.parametrize("level", [
    lambda d: d,
    lambda d: d["summary"],
    lambda d: d["summary"]["topEceoApprovedHalls"][0],
    lambda d: d["screenings"][0],
], ids=["file", "summary", "hall", "screening"])
def test_an_extra_key_fails_at_every_level(data, key, level):
    level(data)[key] = "x"
    assert problems(data)


def test_every_record_key_is_required(data):
    for key in gate.ALLOWED_RECORD_KEYS:
        changed = copy.deepcopy(data)
        del changed["screenings"][0][key]
        assert any("missing required keys" in p for p in problems(changed)), key


def test_a_repeated_key_cannot_hide_a_value(data, tmp_path):
    text = json.dumps(data).replace('"language": "English"', '"language": "H12", "language": "English"', 1)
    path = tmp_path / "data.json"
    path.write_text(text, encoding="utf-8")
    assert gate.validate_file(path, TODAY) == ["Invalid JSON: the same key appears twice in one object"]


@pytest.mark.parametrize("change", [
    {"pictureVerdict": {"seat": "H12"}},
    {"pictureVerdict": ["H12"]},
    {"pictureVerdict": ""},
    {"title": None},
    {"watchNumber": True},
    {"watchNumber": "2"},
    {"year": 2026.0},
    {"eceoApprovedFilm": 1},
    {"eceoBadges": "#ECEOApproved"},
    {"pictureVerdict": "Good\u200bpicture"},
    {"rowZone": "row-h"},
    {"evidenceStatus": "planned"},
    {"sourceType": "friend"},
    {"city": "Plot 12, Hyderabad"},
])
def test_a_bad_value_fails(data, change):
    data["screenings"][0].update(change)
    assert problems(data)


@pytest.mark.parametrize("change", [
    {"screeningId": "2026-12-30-dune-part-three-fdfs"},
    {"screeningId": "2026-12-30-dune-part-three-h12"},
    {"screeningId": "2026-12-30-dune-part-three-dad"},
    {"screeningId": "2026-12-29-dune-part-three"},
    {"screeningId": "2026-12-30-Dune"},
    {"titleId": "dune-part-three-h12"},
    {"auditoriumId": "prasads-pcx-h12"},
])
def test_an_id_cannot_carry_private_text(data, change):
    rows = data["screenings"]
    for r in rows[:2]:
        r.update({k: v for k, v in change.items() if k != "screeningId"})
    rows[0].update(change)
    assert any("Id " in p for p in problems(derive(data)))


@pytest.mark.parametrize("day, ok", [("2027-01-01", True), ("2027-01-02", False), ("2027-01-09", False)])
def test_a_visit_counts_only_from_the_day_after(data, day, ok):
    data["screenings"][0].update(date=day, year=2027, screeningId=f"{day}-dune-part-three")
    assert any("not provably past" in p for p in problems(derive(data))) is not ok


@pytest.mark.parametrize("value, precision, year", [
    ("2026-12", "month", 2026), ("2026", "year", 2026),
])
def test_a_partial_date_counts_once_the_period_is_over(data, value, precision, year):
    prefix = value + ("-00" if precision == "month" else "")
    data["screenings"][3].update(
        date=value, datePrecision=precision, year=year, screeningId=f"{prefix}-sing-geetha")
    assert problems(data) == []
    assert any("not provably past" in p for p in problems(data, date(2026, 12, 31)))


@pytest.mark.parametrize("change", [
    {"date": "2026-02-31", "screeningId": "2026-02-31-dune-part-three"},
    {"date": "2026-12", "screeningId": "2026-12-dune-part-three"},
    {"datePrecision": "month"},
    {"datePrecision": "hour"},
    {"date": "2026-12-30T19:30"},
    {"year": 2025},
])
def test_a_wrong_date_fails(data, change):
    data["screenings"][0].update(change)
    assert problems(data)


@pytest.mark.parametrize("field, value", [
    ("totalWatchesOfTitle", 3),
    ("totalVisitsToAuditorium", 9),
    ("eceoApprovedFilm", False),
    ("eceoApprovedHall", False),
    ("eceoBadges", []),
    ("eceoBadges", ["#ECEOApprovedHall", "#ECEOApproved"]),
    ("watchNumber", 1),
    ("watchNumber", 3),
])
def test_a_wrong_calculated_field_fails(data, field, value):
    data["screenings"][0][field] = value
    assert problems(data)


def test_watch_numbers_follow_the_dates(data):
    first, second = data["screenings"][:2]
    first["watchNumber"], second["watchNumber"] = 1, 2
    assert problems(data) == ["dune-part-three: watchNumber is not in date order"]


def test_every_summary_number_is_checked(data):
    for key, value in data["summary"].items():
        changed = copy.deepcopy(data)
        changed["summary"][key] = value + 1 if isinstance(value, int) else type(value)()
        assert any(f"summary.{key}" in p for p in problems(changed)), key


def test_year_ranges_cover_each_year_once(data):
    data["summary"]["byYear"] = {"2026": 3, "2016-2025": 1}
    assert problems(data) == []
    data["summary"]["byYear"] = {"2026": 3, "2016-2026": 4}
    assert problems(data) == ["summary.byYear must cover every year once"]


def test_claimed_counts_and_a_link_is_never_proof(data):
    data["screenings"][3]["sourceType"] = "shared_link"
    assert problems(data) == []
    data["screenings"][3]["evidenceStatus"] = "confirmed"
    assert any("not proof" in p for p in problems(derive(data)))


def test_one_id_means_one_hall_and_one_film(data):
    data["screenings"][0]["screen"] = "Screen 5"
    assert problems(data) == ["each auditoriumId must belong to exactly one venue + screen + city"]


def test_one_film_cannot_split_its_count_over_two_ids(data):
    data["screenings"][0].update(titleId="dune-three", watchNumber=1)
    assert problems(derive(data)) == ["each titleId must belong to exactly one title"]


def test_a_known_venue_cannot_hide_behind_an_unknown_hall(data):
    data["screenings"][3]["venue"] = "Prasads Multiplex"
    assert any("unknown hall" in p for p in problems(data))


@pytest.mark.parametrize("change", [
    {"systemOfRecord": "salesforce"},
    {"schemaVersion": 3},
    {"generatedAt": "2027-02-01"},
    {"generatedAt": "2026-01-01"},
    {"eceoDefinition": "ECEO = reco"},
    {"privacyPolicy": "Ask me@example.com"},
    {"screenings": []},
])
def test_a_bad_header_fails(data, change):
    data.update(change)
    assert problems(data)


def test_the_schema_agrees_with_the_gate(data):
    jsonschema.Draft202012Validator.check_schema(SCHEMA)
    jsonschema.validate(json.loads(DATASET.read_text(encoding="utf-8")), SCHEMA)
    jsonschema.validate(data, SCHEMA)

    record = SCHEMA["properties"]["screenings"]["items"]
    summary = SCHEMA["properties"]["summary"]
    for part, keys in (
        (SCHEMA, gate.ALLOWED_TOP_KEYS),
        (summary, gate.ALLOWED_SUMMARY_KEYS),
        (record, gate.ALLOWED_RECORD_KEYS),
    ):
        assert set(part["properties"]) == set(part["required"]) == keys
        assert part["additionalProperties"] is False
    assert set(record["properties"]["rowZone"]["enum"]) == gate.ALLOWED_ROW_ZONES
    assert set(record["properties"]["evidenceStatus"]["enum"]) == gate.ALLOWED_EVIDENCE_STATUS
    assert set(record["properties"]["sourceType"]["enum"]) == gate.ALLOWED_SOURCE_TYPES


def test_the_committed_public_files_pass():
    run = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "check_public_files.py")], capture_output=True, text=True
    )
    assert run.returncode == 0, run.stderr


@pytest.mark.parametrize("name", [
    "private_intake/2026-12-30.json", "react-app/public/tickets.json", "python-scraper/data/tickets.json",
    ".env", "data/ticket.JPG", "context/scan.pdf", "auth.txt",
])
def test_private_files_cannot_be_committed(name):
    assert files.path_errors([name, "data/screenings.public.json", "python-scraper/data/.gitkeep"]) == [
        f"{name}: this file is private and must not be committed"
    ]


@pytest.mark.parametrize("line", [
    "confirms Lower Balcony B19-B20", "pending links + lG8tfFFB72", "best around Row H", "seat H12",
    "paid ₹350", "mail me@example.com", "call +91 98765 43210", "https://bmsurl.co/x", "FDFS at Sudarshan",
])
def test_private_text_in_a_note_fails(line):
    found = files.note_errors("context/x.md", f"fine\n{line}")
    assert found and all(p.startswith("context/x.md:2: may hold private text") for p in found)


def test_the_gallery_is_checked():
    show = dict.fromkeys(files.PUBLIC_FIELDS) | {"title": "Kabir Singh", "date": "2025-06-01"}
    check = lambda *shows: files.gallery_errors(json.dumps(shows), TODAY)  # noqa: E731
    assert check(show, show | {"date": "14 Feb"}) == []
    assert check(show | {"seats": "H12"})
    assert check(show | {"hall": "PVR H12"})
    assert check(show | {"date": "2027-01-02"})
    assert check(show | {"date": None})
