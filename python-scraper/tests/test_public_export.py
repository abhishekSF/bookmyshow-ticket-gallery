"""Full records stay private; the gallery file is built from an allow-list."""

from __future__ import annotations

import csv
import json
import shutil
import subprocess
from datetime import date, datetime, timezone
from pathlib import Path

import pytest

import config
import main_scraper
import public_tickets
import salesforce_write
import tableau_export
from config import DATA_DIR, GALLERY_PATH, REPO_ROOT, Settings
from public_tickets import public_record, split_by_release, withheld_fields
from scraper import parse_email

SAMPLE = Path(__file__).parent / "fixtures" / "sample_tickets.json"
APPROVED = {
    "title",
    "hall",
    "auditorium",
    "date",
    "format",
    "row_zone",
    "picture_verdict",
    "sound_verdict",
    "evidence_status",
    "source_type",
    "poster_url",
}
POSTER = "https://image.tmdb.org/t/p/w500/abc123.jpg"


def _ticket(**overrides):
    ticket = {
        "booking_id": "BMS123456789",
        "movie_title": "Dune: Part Two",
        "cinema_raw": "PVR Forum Mall, Koramangala, Bengaluru",
        "cinema_name": "PVR Forum Mall",
        "city": "Bengaluru",
        "show_date_raw": "Sat, 15 Mar 2026, 7:30 PM",
        "show_date_iso": "2026-03-15T19:30:00+05:30",
        "seats": ["G12", "G13"],
        "seat_display": "G12, G13",
        "quantity": 2,
        "amount": 980,
        "currency": "INR",
        "poster_url": POSTER,
        "poster_source": "tmdb",
        "blurb": "Seen with Asha.",
        "source_message_id": "18c2f0a1b2c3d4e5",
        "complete": True,
        "missing_fields": [],
    }
    ticket.update(overrides)
    return ticket


def _isolate(monkeypatch, tmp_path: Path, tickets) -> Path:
    """Point every default path at tmp_path; return the private tickets path."""
    parsed = tmp_path / "parsed.json"
    parsed.write_text(json.dumps(tickets))
    monkeypatch.setattr(main_scraper, "PARSED_PATH", parsed)
    monkeypatch.setattr(main_scraper, "ENRICHED_PATH", tmp_path / "enriched.json")
    monkeypatch.setattr(main_scraper, "POSTERS_PATH", tmp_path / "posters.json")
    monkeypatch.setattr(main_scraper, "GALLERY_PATH", tmp_path / "gallery.json")
    private = tmp_path / "private" / "tickets.json"
    monkeypatch.setattr(main_scraper.settings, "tickets_json", str(private))
    monkeypatch.setattr(
        main_scraper.settings, "review_json", str(tmp_path / "private" / "review.json")
    )
    return private


# Allow-list


def test_only_approved_fields_are_public():
    assert set(public_record(_ticket())) == APPROVED


def test_unknown_field_cannot_get_through():
    record = public_record(
        _ticket(
            companions=["Asha"],
            phone="+91 98765 43210",
            email="someone@example.com",
            qr_code="QRPAYLOAD",
            payment={"upi": "someone@okbank"},
            field_added_next_year="surprise",
        )
    )
    assert set(record) == APPROVED
    dumped = json.dumps(record)
    for private in (
        "Asha", "98765", "example.com", "QRPAYLOAD", "okbank", "surprise",
        "BMS123456789", "G12", "18c2f0a1b2c3d4e5", "980", "19:30", "7:30", "Bengaluru",
    ):
        assert private not in dumped


def test_approved_values_pass_through():
    record = public_record(
        _ticket(
            auditorium="Screen 6",
            format="4K laser, Dolby Atmos 7.1",
            row_zone="Middle",
            picture_verdict="Washed out blacks",
            sound_verdict="Best Atmos in town",
            evidence_status="Confirmed",
            source_type="email",
        )
    )
    assert record == {
        "title": "Dune: Part Two",
        "hall": "PVR Forum Mall",
        "auditorium": "Screen 6",
        "date": "2026-03-15",
        "format": "4K laser, Dolby Atmos 7.1",
        "row_zone": "middle",
        "picture_verdict": "Washed out blacks",
        "sound_verdict": "Best Atmos in town",
        "evidence_status": "confirmed",
        "source_type": "email",
        "poster_url": POSTER,
    }


def test_missing_data_is_null_not_invented():
    record = public_record(_ticket())
    for name in ("row_zone", "picture_verdict", "sound_verdict", "format",
                 "auditorium", "evidence_status", "source_type"):
        assert record[name] is None
    assert withheld_fields(_ticket()) == []


@pytest.mark.parametrize(
    "value",
    [
        "Dune, booking ID BMS123456789",
        "Dune BMS000000000",
        "Dune 18c2f0a1b2c3d4e5",
        "Dune G12",
        "Dune g-13",
        "Dune, Seats: K8",
        "Dune at 7:30 PM",
        "Dune at 19:30",
        "Dune ₹980",
        "Dune Rs. 980",
        "Dune +91 98765 43210",
        "Dune someone@example.com",
        "Dune someone@okbank",
        "Dune https://example.com/t/1",
        {"name": "Dune", "booking_id": "BMS123456789"},
        ["Dune", "G12"],
    ],
)
def test_private_value_inside_an_approved_field_is_withheld(value):
    ticket = _ticket(movie_title=value)
    assert public_record(ticket)["title"] is None
    assert withheld_fields(ticket) == ["title"]


@pytest.mark.parametrize(
    "title",
    ["3:10 to Yuma", "2001: A Space Odyssey", "District 9", "12th Fail", "The Hot Seat",
     "Blade Runner 2049", "Ocean's 8", "F1", "1917"],
)
def test_ordinary_titles_are_kept(title):
    assert public_record(_ticket(movie_title=title))["title"] == title


def test_row_zone_rejects_an_exact_row_or_seat():
    for value in ("Row G", "G12", "middle, G12", 7):
        assert public_record(_ticket(row_zone=value))["row_zone"] is None


def test_poster_must_be_a_plain_tmdb_image():
    for value in (POSTER + "?booking=BMS123456789", "https://example.com/ticket-qr.png",
                  "javascript:alert(1)"):
        assert public_record(_ticket(poster_url=value))["poster_url"] is None


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("Sat, 14 Feb, 6:00 PM", "14 Feb"),
        ("Sat, 15 Mar 2026", "2026-03-15"),
        ("Mar 15, 2026 7:30 PM", "2026-03-15"),
        ("19:30 Mar 15 2026", "2026-03-15"),
        ("15 Mar, 20:30", "15 Mar"),
        ("31 Feb 2026", None),
        ("7:30 PM", None),
        (None, None),
    ],
)
def test_date_without_iso_never_shows_time_or_guesses_a_year(raw, expected):
    assert public_record(_ticket(show_date_iso=None, show_date_raw=raw))["date"] == expected


def test_parsed_email_record_is_stripped():
    ticket = parse_email(
        {
            "id": "18c2f0a1b2c3d4e5",
            "headers": {"subject": "Booking confirmation"},
            "html": "<p>Booking ID: BMS123456789</p><p>Movie: Jawan</p>"
            "<p>Cinema: PVR Powai Seats G12, Mumbai</p>"
            "<p>Date: Sat, 15 Mar 2026, 7:30 PM</p><p>Seats: G12</p><p>Amount: ₹980</p>",
        }
    )
    assert public_record(ticket) == {
        **dict.fromkeys(APPROVED), "title": "Jawan", "date": "2026-03-15",
    }


# Only past shows are public

TODAY = date(2027, 1, 2)


def _held(ticket):
    release = split_by_release([ticket], TODAY)
    return len(release.past), release.upcoming, release.unproven


@pytest.mark.parametrize(
    "iso, expected",
    [
        ("2027-01-01T23:30:00+05:30", (1, 0, 0)),  # yesterday
        ("2027-01-02T00:05:00+05:30", (0, 1, 0)),  # today, already started
        ("2027-01-02T21:00:00+05:30", (0, 1, 0)),  # today
        ("2027-01-03T09:00:00+05:30", (0, 1, 0)),  # tomorrow
    ],
)
def test_show_is_public_from_the_day_after(iso, expected):
    assert _held(_ticket(show_date_iso=iso)) == expected
    raw_only = datetime.fromisoformat(iso).strftime("%d %b %Y")
    assert _held(_ticket(show_date_iso=None, show_date_raw=raw_only)) == expected


@pytest.mark.parametrize(
    "raw, received_at, expected",
    [
        ("01 Jan, 6:00 PM", None, (0, 0, 1)),
        ("01 Jan, 6:00 PM", "not a date", (0, 0, 1)),
        ("01 Jan, 6:00 PM", "2026-12-30T10:00:00+05:30", (1, 0, 0)),  # yesterday
        ("02 Jan, 6:00 PM", "2026-12-30T10:00:00+05:30", (0, 0, 1)),  # today
        ("03 Jan, 6:00 PM", "2026-12-30T10:00:00+05:30", (0, 0, 1)),  # tomorrow
        ("14 Feb, 6:00 PM", "2025-02-14T10:00:00+05:30", (1, 0, 0)),  # booked same day
        ("14 Feb, 6:00 PM", "2026-02-20T10:00:00+05:30", (0, 0, 1)),  # could be 2027
        ("29 Feb, 6:00 PM", "2024-02-20T10:00:00+05:30", (1, 0, 0)),
        ("29 Feb, 6:00 PM", "2025-02-20T10:00:00+05:30", (0, 0, 1)),
        ("7:30 PM", "2020-01-01T10:00:00+05:30", (0, 0, 1)),  # no day at all
        (None, None, (0, 0, 1)),
    ],
)
def test_unknown_year_needs_proof_that_the_show_is_past(raw, received_at, expected):
    ticket = _ticket(show_date_iso=None, show_date_raw=raw, received_at=received_at)
    assert _held(ticket) == expected


def test_received_date_never_becomes_the_public_year():
    ticket = _ticket(
        show_date_iso=None,
        show_date_raw="14 Feb, 6:00 PM",
        received_at="2025-02-10T10:00:00+05:30",
    )
    assert public_record(ticket)["date"] == "14 Feb"


def test_today_follows_india_not_the_machine_clock(monkeypatch):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2027, 1, 1, 19, 0, tzinfo=timezone.utc).astimezone(tz)

    monkeypatch.setattr(public_tickets, "datetime", Clock)
    assert public_tickets.india_today() == date(2027, 1, 2)


@pytest.mark.parametrize(
    "show, iso",
    [
        ("03/05/2026, 7:30 PM", "2026-05-03T19:30:00+05:30"),  # 3 May, not 5 March
        ("2026-03-05, 7:30 PM", "2026-03-05T19:30:00+05:30"),
        ("May 2026, 7:30 PM", None),  # no day, so not 1 May
    ],
)
def test_parser_does_not_move_a_show_earlier(show, iso):
    ticket = parse_email(
        {
            "id": "m1",
            "internal_date": "1772300000000",
            "html": f"<p>Movie: Jawan</p><p>Cinema: PVR Powai, Mumbai</p><p>Date: {show}</p>",
        }
    )
    assert ticket["show_date_iso"] == iso
    assert ticket["received_at"] == "2026-02-28T23:03:20+05:30"


def test_export_gallery_leaves_out_held_shows_and_reports_them(monkeypatch, tmp_path, capsys):
    private = _isolate(monkeypatch, tmp_path, [])
    monkeypatch.setattr(main_scraper, "india_today", lambda: TODAY)
    private.parent.mkdir()
    private.write_text(
        json.dumps(
            [
                _ticket(movie_title="Yesterday", show_date_iso="2027-01-01T19:30:00+05:30"),
                _ticket(movie_title="Today", show_date_iso="2027-01-02T19:30:00+05:30"),
                _ticket(movie_title="Tomorrow", show_date_iso="2027-01-03T19:30:00+05:30"),
                _ticket(movie_title="No year", show_date_iso=None, show_date_raw="14 Feb"),
            ]
        )
    )
    main_scraper.main(["export-gallery"])
    rows = json.loads((tmp_path / "gallery.json").read_text())
    assert [row["title"] for row in rows] == ["Yesterday"]
    out = capsys.readouterr().out
    assert (
        "Published 1 past show(s). Held back 3: 2 dated today or later, "
        "1 with a date that cannot be shown to be past."
    ) in out
    assert "Tomorrow" not in out


# Private output


def test_default_output_is_private():
    defaults = Settings(_env_file=None)
    for path in (defaults.tickets_path, defaults.review_path):
        assert path.resolve().is_relative_to(DATA_DIR)
        assert not path.resolve().is_relative_to(REPO_ROOT / "react-app")


def test_env_example_paths_are_private():
    settings = Settings(_env_file=REPO_ROOT / ".env.example")
    assert settings.tickets_path.resolve() == DATA_DIR / "tickets.json"
    assert settings.review_path.resolve() == DATA_DIR / "review.json"


@pytest.mark.skipif(
    not shutil.which("git") or not (REPO_ROOT / ".git").exists(), reason="needs a git checkout"
)
def test_git_ignores_private_output_but_tracks_the_gallery_file():
    def ignored(path: Path) -> bool:
        command = ["git", "check-ignore", "--no-index", "-q", str(path)]
        return subprocess.run(command, cwd=REPO_ROOT).returncode == 0

    assert ignored(config.DEFAULT_TICKETS_PATH)
    assert ignored(config.DEFAULT_REVIEW_PATH)
    assert ignored(config.TABLEAU_CSV_PATH)
    assert ignored(DATA_DIR / "anything-else.json")
    assert ignored(REPO_ROOT / "react-app" / "public" / "tickets.json")
    assert not ignored(GALLERY_PATH)


@pytest.mark.parametrize("option", ["--tickets", "--review"])
@pytest.mark.parametrize(
    "target", ["react-app/public/tickets.json", "react-app/src/t.json", "t.json", "docs/t.json"]
)
def test_export_refuses_explicit_public_path(monkeypatch, tmp_path, option, target):
    private = _isolate(monkeypatch, tmp_path, [_ticket()])
    path = REPO_ROOT / target
    with pytest.raises(SystemExit, match="Refusing to write full ticket records"):
        main_scraper.main(["export", option, str(path)])
    assert not path.exists()
    assert not private.exists()


def test_export_refuses_old_env_path_and_symlink(monkeypatch, tmp_path):
    _isolate(monkeypatch, tmp_path, [_ticket()])
    monkeypatch.setattr(
        main_scraper.settings, "tickets_json", "../react-app/public/tickets.json"
    )
    with pytest.raises(SystemExit, match="TICKETS_JSON"):
        main_scraper.main(["export"])

    link = tmp_path / "link"
    link.symlink_to(REPO_ROOT / "react-app" / "public")
    with pytest.raises(SystemExit, match="Refusing"):
        main_scraper.main(["export", "--tickets", str(link / "tickets.json")])


def test_full_records_reach_salesforce_and_only_public_ones_reach_the_gallery(
    monkeypatch, tmp_path
):
    private = _isolate(monkeypatch, tmp_path, [_ticket(companions=["Asha"])])
    gallery = tmp_path / "gallery.json"

    written = {}

    class FakeAdapter:
        def existing_booking_ids(self, booking_ids):
            return set()

        def upsert(self, booking_id, payload):
            written[booking_id] = payload

    monkeypatch.setattr(salesforce_write, "build_adapter", FakeAdapter)

    main_scraper.main(["export"])
    full = json.loads(private.read_text())[0]
    assert full["booking_id"] == "BMS123456789"
    assert full["seats"] == ["G12", "G13"]
    assert not gallery.exists()

    main_scraper.main(["upsert", "--confirm"])
    assert written["BMS123456789"]["Seats__c"] == "G12, G13"
    assert written["BMS123456789"]["Amount__c"] == 980
    assert written["BMS123456789"]["Show_Date__c"] == "2026-03-15T19:30:00+05:30"

    main_scraper.main(["export-gallery"])
    assert [set(row) for row in json.loads(gallery.read_text())] == [APPROVED]

    with pytest.raises(SystemExit, match="full ticket file"):
        main_scraper.main(["export-gallery", "--output", str(private)])
    assert json.loads(private.read_text())[0] == full


# Committed files and the other exporter


def test_committed_gallery_file_is_the_public_view_of_the_sample():
    release = split_by_release(json.loads(SAMPLE.read_text()), TODAY)
    assert json.loads(GALLERY_PATH.read_text()) == [public_record(t) for t in release.past]


def test_gallery_file_is_the_only_data_file_the_app_serves():
    names = {p.name for p in GALLERY_PATH.parent.rglob("*") if p.suffix in {".json", ".csv"}}
    assert names == {"gallery.json"}


def test_tableau_csv_follows_the_same_rules(monkeypatch, tmp_path):
    monkeypatch.setattr(tableau_export, "india_today", lambda: TODAY)
    source = tmp_path / "tickets.json"
    source.write_text(
        json.dumps(
            [
                _ticket(),
                _ticket(
                    city="Seats G12",
                    show_date_iso=None,
                    show_date_raw="20 Feb, 7:30 PM",
                    received_at="2025-02-18T10:00:00+05:30",
                ),
                _ticket(show_date_iso="2027-01-02T19:30:00+05:30"),
            ]
        )
    )
    output = tableau_export.export_csv(source, tmp_path / "tableau.csv")
    with output.open(encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    assert len(rows) == 2
    assert rows[0] == {
        "movie_title": "Dune: Part Two",
        "cinema_name": "PVR Forum Mall",
        "city": "Bengaluru",
        "year": "2026",
        "month": "2026-03",
        "poster_url": POSTER,
    }
    assert rows[1]["city"] == rows[1]["year"] == rows[1]["month"] == ""
