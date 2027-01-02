import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { FILM_SEAL_TOOLTIP, FilmSeal } from "@/components/Badges";
import { PosterArt, hueFor } from "@/components/Poster";
import { Stub } from "@/components/Stub";
import { CommunitySection } from "@/components/community/CommunitySection";
import { archive, titleById } from "@/lib/archive";
import { plural } from "@/lib/format";

export function generateStaticParams() {
  return archive().titles.map((t) => ({ titleId: t.titleId }));
}

export async function generateMetadata({ params }: PageProps<"/films/[titleId]">): Promise<Metadata> {
  const { titleId } = await params;
  const title = titleById(titleId);
  return title ? { title: title.title, description: `${title.title}: ${plural(title.watches, "watch", "watches")} in the log.` } : {};
}

export default async function FilmPage({ params }: PageProps<"/films/[titleId]">) {
  const { titleId } = await params;
  const title = titleById(titleId);
  if (!title) notFound();

  const years = title.years;
  const span = years.length > 1 ? `${years[years.length - 1]}–${years[0]}` : String(years[0]);

  return (
    <div className="wrap">
      <header className="page-head two-col" style={{ alignItems: "start" }}>
        <div style={{ maxWidth: "16rem", "--hue": hueFor(title.titleId) } as CSSProperties}>
          <PosterArt title={title.title} kicker={title.language} foot={span} />
        </div>
        <div>
          <p className="eyebrow">
            <Link href="/films">Archive</Link>
          </p>
          <h1>{title.title}</h1>
          <p>
            {plural(title.watches, "watch", "watches")}
            {title.claimed ? `, ${title.claimed} claimed` : ""}. Language as logged: {title.language}.
          </p>
          {title.eceoApproved ? (
            <p>
              <FilmSeal watches={title.watches} /> <span className="seal-note">{FILM_SEAL_TOOLTIP}</span>
            </p>
          ) : null}
        </div>
      </header>

      <section className="section" aria-labelledby="visits-title">
        <div className="section-head">
          <h2 id="visits-title">{title.watches > 1 ? "Every visit, newest first" : "The visit"}</h2>
          <p>Redrawn stubs. Picture and sound are separate verdicts, and the row is only a zone.</p>
        </div>
        <ol className="stub-list">
          {title.visits.map((v) => (
            <li key={v.screeningId}>
              <Stub visit={v} />
            </li>
          ))}
        </ol>
      </section>

      <CommunitySection titleId={title.titleId} filmTitle={title.title} />
    </div>
  );
}
