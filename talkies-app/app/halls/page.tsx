import type { Metadata } from "next";
import { HallBrowser, type HallItem } from "@/components/HallBrowser";
import { archive, visitsToHall } from "@/lib/archive";

export const metadata: Metadata = {
  title: "Pick a screen",
  description: "Halls in the log, with published sizes, picture and sound notes, and the walk from the nearest metro.",
};

export default function HallsPage() {
  const { halls } = archive();
  const items: HallItem[] = halls.map((h) => {
    const visits = visitsToHall(h.auditoriumId);
    return {
      auditoriumId: h.auditoriumId,
      venue: h.venue,
      screen: h.screen,
      city: h.city,
      visits: h.visits,
      eceoApprovedHall: h.eceoApprovedHall,
      widths: h.spec?.widths.map((w) => w.ft) ?? [],
      projector: h.spec?.projector ?? null,
      audio: h.spec?.audio ?? null,
      metro: h.spec?.metro ?? null,
      pictureNotes: visits.filter((v) => v.pictureVerdict).length,
      soundNotes: visits.filter((v) => v.soundVerdict).length,
    };
  });

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="eyebrow">Pick a screen</p>
        <h1>Halls, with the specs kept honest</h1>
        <p>
          Every hall in the log. Sizes are published figures, shown with their source. When sources disagree, both are
          shown. A hall with no published width says so.
        </p>
      </header>
      <HallBrowser halls={items} />
    </div>
  );
}
