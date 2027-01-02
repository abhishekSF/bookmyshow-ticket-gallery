import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadDataset } from "@/lib/archive";

const ROOT = path.join(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

const SOURCE = ["app", "components", "lib", "content"].flatMap((d) => files(path.join(ROOT, d)));

// Phrases the owner asked to keep off the site, and field names that must never reach a public page.
const BANNED = [
  /memorable family screening/i,
  /best around row/i,
  /\brow\s+[A-H]\b/,
  /booking ?(id|ref)/i,
  /show ?time/i,
  /seat ?(number|no)\b/i,
  /ticket price/i,
];

describe("privacy by absence", () => {
  it("keeps banned phrases and private fields out of the source", () => {
    for (const file of SOURCE) {
      const text = readFileSync(file, "utf8");
      for (const rule of BANNED) expect(text, `${path.relative(ROOT, file)} matches ${rule}`).not.toMatch(rule);
    }
  });

  it("ships no images, scans or poster files", () => {
    const media = files(ROOT).filter(
      (f) => !f.includes("node_modules") && !f.includes(`${path.sep}.next${path.sep}`) && /\.(png|jpe?g|webp|gif|avif|pdf|heic)$/i.test(f),
    );
    expect(media).toEqual([]);
  });

  it("never calls PCX an IMAX screen", () => {
    for (const file of SOURCE) {
      const text = readFileSync(file, "utf8");
      expect(text, path.relative(ROOT, file)).not.toMatch(/PCX[^.]{0,40}\bis an? IMAX/i);
    }
  });

  it("reads only allow-listed fields from the dataset", () => {
    const allowed = new Set([
      "screeningId", "titleId", "title", "date", "datePrecision", "year", "auditoriumId", "venue", "screen", "city",
      "formatAsShown", "language", "rowZone", "pictureVerdict", "soundVerdict", "evidenceStatus", "sourceType",
      "watchNumber", "totalWatchesOfTitle", "totalVisitsToAuditorium", "eceoApprovedFilm", "eceoApprovedHall", "eceoBadges",
    ]);
    for (const row of loadDataset().screenings) {
      for (const key of Object.keys(row)) expect(allowed.has(key), key).toBe(true);
    }
  });
});
