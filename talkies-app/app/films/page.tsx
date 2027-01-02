import type { Metadata } from "next";
import { FILM_SEAL_TOOLTIP } from "@/components/Badges";
import { ArchiveBrowser, type ArchiveItem } from "@/components/ArchiveBrowser";
import { archive } from "@/lib/archive";

export const metadata: Metadata = {
  title: "Archive",
  description: "Every film in the log, one poster per title, with repeat watches stacked behind it.",
};

export default function FilmsPage() {
  const { titles, halls } = archive();
  const hallNames = new Map(halls.map((h) => [h.auditoriumId, `${h.venue}, ${h.screen}`]));
  const items: ArchiveItem[] = titles.map((t) => ({
    titleId: t.titleId,
    title: t.title,
    language: t.language,
    watches: t.watches,
    claimed: t.claimed,
    eceoApproved: t.eceoApproved,
    latestDate: t.latest.date,
    years: t.years,
    halls: t.halls,
    hallNames: t.halls.map((id) => hallNames.get(id) ?? "Hall not recorded"),
    formats: t.formats,
  }));
  const hallOptions = halls.map((h) => ({ id: h.auditoriumId, name: `${h.venue}, ${h.screen}` }));

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="eyebrow">Stacked poster archive</p>
        <h1>Every film, once</h1>
        <p>
          One poster per film. A film watched again stacks its visits behind the poster; open it to fan them out into
          redrawn stubs. A film watched twice or more carries #ECEOApproved. {FILM_SEAL_TOOLTIP}
        </p>
      </header>
      <ArchiveBrowser items={items} halls={hallOptions} />
    </div>
  );
}
