#!/usr/bin/env python3
"""Checks the regenerated CSVs against the public dataset and the privacy rules."""
import csv
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "screenings.public.json"
SCRIPT = Path(__file__).resolve().parent / "sync_to_salesforce.py"


class SyncCsvTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.out = Path(cls.tmp.name)
        subprocess.check_call([sys.executable, str(SCRIPT), str(DATA), str(cls.out)])
        cls.movies = list(csv.DictReader((cls.out / "movies.csv").open(encoding="utf-8")))
        cls.halls = list(csv.DictReader((cls.out / "auditoriums.csv").open(encoding="utf-8")))
        cls.screenings = list(csv.DictReader((cls.out / "screenings.csv").open(encoding="utf-8")))
        cls.by_hall = {row["Auditorium_Id__c"]: row for row in cls.halls}
        cls.blob = "\n".join(p.read_text(encoding="utf-8") for p in cls.out.glob("*.csv"))

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_row_counts_and_ids(self):
        payload = json.loads(DATA.read_text(encoding="utf-8"))
        self.assertEqual(len(self.screenings), len(payload["screenings"]))
        ids = {row["Screening_Id__c"] for row in self.screenings}
        self.assertIn("2026-12-17-avengers-doomsday", ids)
        self.assertNotIn("2026-12-17-avengers-doomsday-fdfs", ids)
        self.assertIn("devi-70mm", self.by_hall)
        self.assertNotIn("hyd-devi-70mm", self.by_hall)

    def test_pcx_keeps_both_widths_and_is_not_imax(self):
        pcx = self.by_hall["prasads-pcx"]
        self.assertEqual(pcx["Width_Ft_Primary__c"], "98.6")
        self.assertEqual(pcx["Width_Ft_Competing__c"], "101.6")
        self.assertEqual(pcx["Spec_Status__c"], "disputed")
        self.assertNotIn("IMAX", pcx["Projection_Tech__c"].upper())
        self.assertNotIn("100.1", self.blob)

    def test_devi_uses_locked_spec_width_under_dataset_id(self):
        devi = self.by_hall["devi-70mm"]
        self.assertEqual(devi["Width_Ft_Primary__c"], "81.0")
        self.assertEqual(devi["Best_Row_Zone__c"], "upper-balcony")
        self.assertEqual(devi["Metro_Station__c"], "RTC X Roads")

    def test_unpublished_width_stays_blank(self):
        odeon = self.by_hall["hyd-inox-odeon-s8"]
        self.assertEqual(odeon["Width_Ft_Primary__c"], "")
        self.assertEqual(odeon["Audio_System__c"], "DTS:X")
        hdr = self.by_hall["prasads-hdr"]
        self.assertEqual(hdr["Width_Ft_Primary__c"], "")

    def test_lookup_headers_and_private_phrases(self):
        self.assertIn("Movie__r.Title_Id__c", self.screenings[0])
        self.assertIn("Auditorium__r.Auditorium_Id__c", self.screenings[0])
        self.assertNotIn("memorable family screening", self.blob)
        self.assertNotIn("best around Row H", self.blob)
        for banned in ("booking", "seat", "price", "companion", "show time"):
            self.assertNotIn(banned, self.blob.lower())

    def test_unknown_hall_leaves_lookup_blank(self):
        unknown = [row for row in self.screenings if row["Auditorium__r.Auditorium_Id__c"] == ""]
        self.assertTrue(unknown)


if __name__ == "__main__":
    unittest.main()
