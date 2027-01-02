import { describe, expect, it } from "vitest";
import { archive, buildHalls, buildTitles, loadDataset, summary } from "@/lib/archive";
import { duneRun } from "@/lib/dune";
import { formatDate } from "@/lib/format";
import { area, drawHall } from "@/lib/scale";

const { screenings } = loadDataset();

describe("the public log", () => {
  it("matches the locked totals", () => {
    const t = summary(screenings);
    expect(t.screenings).toBe(122);
    expect(t.confirmed).toBe(109);
    expect(t.claimed).toBe(13);
    expect(t.titles).toBe(100);
    expect(screenings.filter((s) => s.year === 2026)).toHaveLength(82);
    expect(new Set(screenings.filter((s) => s.year === 2026).map((s) => s.titleId)).size).toBe(61);
  });

  it("counts Prasads Screen 6 visits", () => {
    expect(screenings.filter((s) => s.auditoriumId === "prasads-pcx")).toHaveLength(26);
  });
});

describe("seals are computed from counts", () => {
  const titles = buildTitles(screenings);
  const halls = buildHalls(screenings);

  it("marks a film approved only at two or more watches", () => {
    expect(titles.filter((t) => t.eceoApproved)).toHaveLength(8);
    for (const t of titles) expect(t.eceoApproved).toBe(t.watches >= 2);
    expect(titles.find((t) => t.titleId === "dune-part-three")?.watches).toBe(9);
  });

  it("marks a hall approved only at two or more visits, never the unknown hall", () => {
    expect(halls.filter((h) => h.eceoApprovedHall)).toHaveLength(16);
    for (const h of halls) expect(h.eceoApprovedHall).toBe(h.visits >= 2);
    expect(halls.some((h) => h.auditoriumId === "unknown")).toBe(false);
  });

  it("agrees with the stored flags without relying on them", () => {
    for (const s of screenings) {
      const watches = screenings.filter((x) => x.titleId === s.titleId).length;
      expect(s.eceoApprovedFilm).toBe(watches >= 2);
    }
  });
});

describe("the Dune run", () => {
  const run = duneRun();

  it("has nine watches on eight screens", () => {
    expect(run.watches).toHaveLength(9);
    expect(run.halls).toHaveLength(8);
    expect(run.watches.map((w) => w.watchNumber)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("draws only from the bada-screen figures", () => {
    const sizes = Object.fromEntries(
      run.halls.map((h) => [h.auditoriumId, h.widths.map((w) => [w.ft, w.drawn?.wallHeightFt ?? null])]),
    );
    expect(sizes["prasads-pcx"]).toEqual([
      [98.6, 64],
      [101.6, 64],
    ]);
    expect(sizes["prasads-hdr"]).toEqual([[59.2, 31.3]]);
    expect(sizes["shiva-ganga"]).toEqual([[66.8, 27.9]]);
    expect(sizes["art-epiq"]).toEqual([[57, 30.2]]);
    expect(sizes["aaa-epiq"]).toEqual([[30, 15.9]]);
    expect(sizes["inox-neck-s4"]).toEqual([[48, 20.1]]);
    expect(sizes["allu-dolby"]).toEqual([
      [75, 40],
      [75, 40.5],
    ]);
  });

  it("never draws Odeon Screen 8, even though its shape is listed", () => {
    const odeon = run.halls.find((h) => h.auditoriumId === "hyd-inox-odeon-s8")!;
    expect(odeon.widths).toEqual([]);
    expect(odeon.projector).toBe("2K Laser / ScreenX");
    expect(odeon.audio).toBe("DTS:X");
    expect(run.unverified.map((h) => h.auditoriumId)).toEqual(["hyd-inox-odeon-s8"]);
  });

  it("fits the 2.20:1 picture inside each wall", () => {
    const pcx = run.halls[0]!.widths[0]!.drawn!;
    expect(pcx.imageWidthFt).toBeCloseTo(98.6);
    expect(pcx.imageHeightFt).toBeCloseTo(44.82, 1);
    expect(area(pcx.imageWidthFt, pcx.imageHeightFt)).toBe(4419);

    // A 2.39:1 wall is wider than 2.20:1, so the picture fills the height and leaves side bars.
    const inox = run.halls.find((h) => h.auditoriumId === "inox-neck-s4")!.widths[0]!.drawn!;
    expect(inox.imageHeightFt).toBeCloseTo(20.1);
    expect(inox.imageWidthFt).toBeCloseTo(44.22, 1);
  });

  it("draws nothing when the wall height cannot be known", () => {
    expect(drawHall({ widths: [], height: null, shape: null } as never, 50, 2.2)).toBeNull();
  });
});

describe("hall specs", () => {
  it("gives every hall in the log a spec record or marks it unverified", () => {
    for (const h of archive().halls) {
      if (h.spec) expect(["reported", "disputed", "unverified"]).toContain(h.spec.status);
    }
  });

  it("keeps competing widths apart", () => {
    const devi = archive().halls.find((h) => h.auditoriumId === "devi-70mm")!;
    expect(devi.spec?.widths.map((w) => w.ft)).toEqual([81, 83]);
  });
});

describe("dates", () => {
  it("shows a date only as precisely as it is known", () => {
    expect(formatDate({ date: "2026-12-16", datePrecision: "day" })).toBe("16 Dec 2026");
    expect(formatDate({ date: "2026-06", datePrecision: "month" })).toBe("Jun 2026");
    expect(formatDate({ date: "2026", datePrecision: "year" })).toBe("2026, date not recorded");
  });
});
