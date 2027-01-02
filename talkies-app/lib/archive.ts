import { readFileSync } from "node:fs";
import path from "node:path";
import hallSpecs from "@/content/hall-specs.json";
import type { Dataset, Hall, HallSpec, Screening } from "./types";

export const UNKNOWN_HALL = "unknown";

/** Seals are computed from visit counts, never read from a stored flag. */
export const FILM_SEAL_MIN_WATCHES = 2;
export const HALL_SEAL_MIN_VISITS = 2;

let cached: Dataset | null = null;

export function loadDataset(): Dataset {
  if (!cached) {
    const file = path.join(process.cwd(), "..", "data", "screenings.public.json");
    cached = JSON.parse(readFileSync(file, "utf8")) as Dataset;
  }
  return cached;
}

export function specs(): Record<string, HallSpec> {
  return hallSpecs.halls as unknown as Record<string, HallSpec>;
}

export function specSource() {
  return hallSpecs.source;
}

/** Newest first. Dates known only to a month or a year sort after that period's dated visits. */
export function byNewest(a: Screening, b: Screening): number {
  return b.date.localeCompare(a.date) || b.screeningId.localeCompare(a.screeningId);
}

export function byOldest(a: Screening, b: Screening): number {
  return a.date.localeCompare(b.date) || a.watchNumber - b.watchNumber;
}

export type Title = {
  titleId: string;
  title: string;
  language: string;
  watches: number;
  confirmed: number;
  claimed: number;
  eceoApproved: boolean;
  latest: Screening;
  visits: Screening[];
  halls: string[];
  formats: string[];
  years: number[];
};

export function countBy<T>(items: T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

export function hallVisitCounts(screenings: Screening[]): Map<string, number> {
  return countBy(
    screenings.filter((s) => s.auditoriumId !== UNKNOWN_HALL),
    (s) => s.auditoriumId,
  );
}

export function buildTitles(screenings: Screening[]): Title[] {
  const groups = new Map<string, Screening[]>();
  for (const s of screenings) groups.set(s.titleId, [...(groups.get(s.titleId) ?? []), s]);

  return [...groups.values()]
    .map((rows) => {
      const visits = [...rows].sort(byNewest);
      const latest = visits[0]!;
      return {
        titleId: latest.titleId,
        title: latest.title,
        language: latest.language,
        watches: rows.length,
        confirmed: rows.filter((s) => s.evidenceStatus === "confirmed").length,
        claimed: rows.filter((s) => s.evidenceStatus === "claimed").length,
        eceoApproved: rows.length >= FILM_SEAL_MIN_WATCHES,
        latest,
        visits,
        halls: [...new Set(rows.map((s) => s.auditoriumId))],
        formats: [...new Set(rows.map((s) => s.formatAsShown))],
        years: [...new Set(rows.map((s) => s.year))].sort((a, b) => b - a),
      };
    })
    .sort((a, b) => byNewest(a.latest, b.latest));
}

export function buildHalls(screenings: Screening[]): Hall[] {
  const counts = hallVisitCounts(screenings);
  const all = specs();
  return [...counts.entries()]
    .map(([auditoriumId, visits]) => {
      const row = screenings.find((s) => s.auditoriumId === auditoriumId)!;
      return {
        auditoriumId,
        venue: row.venue,
        screen: row.screen,
        city: row.city,
        visits,
        eceoApprovedHall: visits >= HALL_SEAL_MIN_VISITS,
        spec: all[auditoriumId] ?? null,
      };
    })
    .sort((a, b) => b.visits - a.visits || a.venue.localeCompare(b.venue));
}

export function archive() {
  const { screenings, generatedAt } = loadDataset();
  return {
    generatedAt,
    screenings,
    titles: buildTitles(screenings),
    halls: buildHalls(screenings),
  };
}

export function titleById(titleId: string): Title | undefined {
  return buildTitles(loadDataset().screenings).find((t) => t.titleId === titleId);
}

export function hallById(auditoriumId: string): Hall | undefined {
  return buildHalls(loadDataset().screenings).find((h) => h.auditoriumId === auditoriumId);
}

export function visitsToHall(auditoriumId: string): Screening[] {
  return loadDataset()
    .screenings.filter((s) => s.auditoriumId === auditoriumId)
    .sort(byNewest);
}

export function summary(screenings: Screening[]) {
  const titles = buildTitles(screenings);
  const halls = buildHalls(screenings);
  return {
    screenings: screenings.length,
    confirmed: screenings.filter((s) => s.evidenceStatus === "confirmed").length,
    claimed: screenings.filter((s) => s.evidenceStatus === "claimed").length,
    titles: titles.length,
    halls: halls.length,
    approvedFilms: titles.filter((t) => t.eceoApproved).length,
    approvedHalls: halls.filter((h) => h.eceoApprovedHall).length,
    firstYear: Math.min(...screenings.map((s) => s.year)),
    lastYear: Math.max(...screenings.map((s) => s.year)),
  };
}
