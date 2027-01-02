#!/usr/bin/env python3
"""Build Bulk API 2.0 upsert CSVs from data/screenings.public.json.

Lookup columns use the custom relationship name (Movie__r, Auditorium__r) and
the parent's external ID, which is the form Bulk API requires for custom
objects. Hall specs come from known-auditorium-specs.json. A hall with no
published width is left blank. Competing widths are stored beside the published
width and are never averaged. PCX is never labelled IMAX. Dataset ids win:
hyd-devi-70mm in the spec list is written as devi-70mm.
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPECS = json.loads((HERE / "known-auditorium-specs.json").read_text(encoding="utf-8"))
SPEC_BY_ID = {}
for spec in SPECS["halls"]:
    dataset_id = SPECS.get("idAliases", {}).get(spec["auditoriumId"], spec["auditoriumId"])
    SPEC_BY_ID[dataset_id] = spec


def write_csv(path: Path, fieldnames, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def cell(value):
    return "" if value is None else value


def hall_row(aid, sample, visits):
    spec = SPEC_BY_ID.get(aid)
    if spec:
        width = cell(spec.get("widthFtPrimary"))
        competing = cell(spec.get("widthFtCompeting"))
        status = spec.get("specStatus") or "reported"
        citation = spec.get("sourceCitation") or ""
        checked = spec.get("checkedAt") or ""
        proj = spec.get("projectionTech") or ""
        audio = spec.get("audioSystem") or ""
        row_zone = spec.get("bestRowZone") or ""
        metro = cell(spec.get("metroStation"))
        walk = cell(spec.get("metroWalkMeters"))
    else:
        width = ""
        competing = ""
        status = "unverified"
        citation = "No locked hall spec for this auditorium id. Width omitted."
        checked = ""
        proj = ""
        audio = ""
        row_zone = ""
        metro = ""
        walk = ""
    if "IMAX" in str(proj).upper() and aid == "prasads-pcx":
        raise SystemExit("prasads-pcx projection must not say IMAX")
    return {
        "Auditorium_Id__c": aid,
        "Name": f"{sample['venue']} - {sample['screen']}"[:80],
        "Venue_Name__c": sample["venue"],
        "Screen_Name__c": sample["screen"],
        "City__c": sample["city"],
        "Width_Ft_Primary__c": width,
        "Width_Ft_Competing__c": competing,
        "Spec_Status__c": status,
        "Projection_Tech__c": proj,
        "Audio_System__c": audio,
        "Best_Row_Zone__c": row_zone,
        "Metro_Station__c": metro,
        "Metro_Walk_Meters__c": walk,
        "Source_Citation__c": citation[:255],
        "Checked_At__c": checked,
        "Total_Visits__c": visits,
        "ECEO_Approved_Hall__c": "true" if visits >= 2 else "false",
    }


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data/screenings.public.json")
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("sf-playground/dist_csv")
    screenings = json.loads(src.read_text(encoding="utf-8"))["screenings"]

    title_counts = Counter(row["titleId"] for row in screenings)
    hall_counts = Counter(
        row["auditoriumId"] for row in screenings if row["auditoriumId"] != "unknown"
    )

    movies = {}
    halls = {}
    screening_rows = []
    for row in screenings:
        title_id = row["titleId"]
        if title_id not in movies:
            movies[title_id] = {
                "Title_Id__c": title_id,
                "Name": row["title"][:80],
                "Total_Watches__c": title_counts[title_id],
                "ECEO_Approved__c": "true" if title_counts[title_id] >= 2 else "false",
            }
        hall_id = row["auditoriumId"]
        if hall_id != "unknown" and hall_id not in halls:
            halls[hall_id] = hall_row(hall_id, row, hall_counts[hall_id])
        screening_rows.append({
            "Screening_Id__c": row["screeningId"],
            "Name": f"{row['date']} - {row['title']}"[:80],
            "Movie__r.Title_Id__c": title_id,
            "Auditorium__r.Auditorium_Id__c": "" if hall_id == "unknown" else hall_id,
            "Watch_Date__c": row["date"],
            "Date_Precision__c": row["datePrecision"],
            "Watch_Year__c": row["year"],
            "Format_As_Shown__c": row["formatAsShown"],
            "Language__c": row["language"],
            "Row_Zone__c": row["rowZone"],
            "Evidence_Status__c": row["evidenceStatus"],
            "Source_Type__c": row["sourceType"],
            "Watch_Number__c": row["watchNumber"],
            "Picture_Verdict__c": row["pictureVerdict"] or "",
            "Sound_Verdict__c": row["soundVerdict"] or "",
        })

    write_csv(
        out_dir / "movies.csv",
        ["Title_Id__c", "Name", "Total_Watches__c", "ECEO_Approved__c"],
        list(movies.values()),
    )
    write_csv(
        out_dir / "auditoriums.csv",
        [
            "Auditorium_Id__c", "Name", "Venue_Name__c", "Screen_Name__c", "City__c",
            "Width_Ft_Primary__c", "Width_Ft_Competing__c", "Spec_Status__c",
            "Projection_Tech__c", "Audio_System__c", "Best_Row_Zone__c",
            "Metro_Station__c", "Metro_Walk_Meters__c", "Source_Citation__c",
            "Checked_At__c", "Total_Visits__c", "ECEO_Approved_Hall__c",
        ],
        list(halls.values()),
    )
    write_csv(
        out_dir / "screenings.csv",
        [
            "Screening_Id__c", "Name", "Movie__r.Title_Id__c",
            "Auditorium__r.Auditorium_Id__c", "Watch_Date__c", "Date_Precision__c",
            "Watch_Year__c", "Format_As_Shown__c", "Language__c", "Row_Zone__c",
            "Evidence_Status__c", "Source_Type__c", "Watch_Number__c",
            "Picture_Verdict__c", "Sound_Verdict__c",
        ],
        screening_rows,
    )
    print(
        f"Wrote {len(movies)} movies, {len(halls)} auditoriums, "
        f"{len(screening_rows)} screenings to {out_dir}"
    )


if __name__ == "__main__":
    main()
