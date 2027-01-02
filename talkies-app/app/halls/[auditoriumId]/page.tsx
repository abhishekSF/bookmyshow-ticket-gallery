import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HALL_SEAL_TOOLTIP, HallSeal, WidthBadge } from "@/components/Badges";
import { SpecTable } from "@/components/SpecTable";
import { Stub } from "@/components/Stub";
import { HallReviews } from "@/components/community/HallReviews";
import { SpecChallenge } from "@/components/community/SpecChallenge";
import { archive, hallById, visitsToHall } from "@/lib/archive";
import { plural } from "@/lib/format";

export function generateStaticParams() {
  return archive().halls.map((h) => ({ auditoriumId: h.auditoriumId }));
}

export async function generateMetadata({ params }: PageProps<"/halls/[auditoriumId]">): Promise<Metadata> {
  const { auditoriumId } = await params;
  const hall = hallById(auditoriumId);
  return hall ? { title: `${hall.venue}, ${hall.screen}`, description: `Specs and visits for ${hall.venue}, ${hall.screen}.` } : {};
}

export default async function HallPage({ params }: PageProps<"/halls/[auditoriumId]">) {
  const { auditoriumId } = await params;
  const hall = hallById(auditoriumId);
  if (!hall) notFound();
  const visits = visitsToHall(auditoriumId);
  const withVerdicts = visits.filter((v) => v.pictureVerdict || v.soundVerdict);
  const spec = hall.spec;
  const filmTitles = Object.fromEntries(
    [...new Map(visits.map((v) => [v.titleId, v.title]))].sort((a, b) => a[1].localeCompare(b[1])),
  );

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="eyebrow">
          <Link href="/halls">Pick a screen</Link>
        </p>
        <h1>
          {hall.venue}
          <br />
          <span className="muted" style={{ fontSize: "0.6em" }}>
            {hall.screen}
          </span>
        </h1>
        <p className="poster-meta">
          <span>
            {hall.city} · {plural(hall.visits, "visit")} in the log
          </span>
          {hall.eceoApprovedHall ? <HallSeal visits={hall.visits} /> : null}
          <WidthBadge status={spec?.widths.length ? (spec.widths.length > 1 ? "disputed" : "reported") : "unverified"} />
        </p>
        {hall.eceoApprovedHall ? <p className="seal-note">{HALL_SEAL_TOOLTIP}</p> : null}
      </header>

      <section className="section" aria-labelledby="specs-title">
        <div className="section-head">
          <h2 id="specs-title">Published specs</h2>
          <p>What sources say about the hall. These never change because of one person&rsquo;s visit.</p>
        </div>
        <SpecTable spec={spec} />
        {spec?.notes.length ? (
          <ul className="prose muted" style={{ marginTop: "1rem" }}>
            {spec.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="section" aria-labelledby="verdicts-title">
        <div className="section-head">
          <h2 id="verdicts-title">Verdicts from the log</h2>
          <p>One person&rsquo;s picture and sound notes, visit by visit. A verdict never changes a published spec.</p>
        </div>
        {withVerdicts.length ? (
          <ol className="stub-list">
            {withVerdicts.map((v) => (
              <li key={v.screeningId}>
                <Stub visit={v} showTitle />
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">No picture or sound verdict has been written for this hall yet.</p>
        )}
      </section>

      <section className="section" aria-labelledby="visits-title">
        <div className="section-head">
          <h2 id="visits-title">Visits</h2>
        </div>
        <ol className="stub-list">
          {visits.map((v) => (
            <li key={v.screeningId}>
              <Stub visit={v} showTitle />
            </li>
          ))}
        </ol>
      </section>

      <section className="section" aria-labelledby="challenge-title">
        <div className="section-head">
          <h2 id="challenge-title">Challenge a spec</h2>
          <p>
            Found a different figure? Send it with a source. A challenge is shown next to the published figure. It never
            replaces it, and only a reviewed check can mark a spec verified.
          </p>
        </div>
        <SpecChallenge auditoriumId={auditoriumId} />
      </section>

      <HallReviews auditoriumId={auditoriumId} filmTitles={filmTitles} />
    </div>
  );
}
