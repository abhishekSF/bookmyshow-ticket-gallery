import { byOldest, hallVisitCounts, loadDataset, specs } from "./archive";
import { drawHall, filmAspect, type DrawnHall } from "./scale";
import type { Screening } from "./types";

export const DUNE_TITLE_ID = "dune-part-three";
export const DUNE_ASPECT = "2.20:1";
/** A plan, not a visit. It is shown as planned and never counted. */
export const TENTH_WATCH_PLAN = "IMAX Laser at AMB Victory, RTC X Roads";

export type DuneHall = {
  auditoriumId: string;
  venue: string;
  screen: string;
  watches: Screening[];
  widths: { ft: number; heightFt: number | null; drawn: DrawnHall | null }[];
  projector: string | null;
  audio: string | null;
  totalVisits: number;
};

export function duneRun() {
  const { screenings } = loadDataset();
  const watches = screenings.filter((s) => s.titleId === DUNE_TITLE_ID).sort(byOldest);
  const visits = hallVisitCounts(screenings);
  const all = specs();
  const aspect = filmAspect(DUNE_ASPECT);

  const halls: DuneHall[] = [];
  for (const w of watches) {
    const seen = halls.find((h) => h.auditoriumId === w.auditoriumId);
    if (seen) {
      seen.watches.push(w);
      continue;
    }
    const spec = all[w.auditoriumId] ?? null;
    halls.push({
      auditoriumId: w.auditoriumId,
      venue: w.venue,
      screen: w.screen,
      watches: [w],
      // A hall with no published width is never drawn, even when its shape is listed.
      widths: (spec?.widths ?? []).flatMap((c) => {
        const heights = spec?.heights?.length ? spec.heights.map((x) => x.ft) : [null];
        return heights.map((heightFt) => {
          const sized = heightFt && spec ? { ...spec, height: { ft: heightFt, basis: "published" as const } } : spec;
          return { ft: c.ft, heightFt, drawn: drawHall(sized, c.ft, aspect) };
        });
      }),
      projector: spec?.projector ?? null,
      audio: spec?.audio ?? null,
      totalVisits: visits.get(w.auditoriumId) ?? 0,
    });
  }

  const drawnWidths = halls.flatMap((h) => h.widths.map((w) => w.ft));
  return {
    watches,
    halls,
    maxWidthFt: Math.max(...drawnWidths),
    maxHeightFt: Math.max(...halls.flatMap((h) => h.widths.map((w) => w.drawn?.wallHeightFt ?? 0))),
    unverified: halls.filter((h) => h.widths.length === 0),
  };
}
