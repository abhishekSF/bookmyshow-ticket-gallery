import Link from "next/link";
import { ArrakisScale, type ScaleEntry } from "@/components/ArrakisScale";
import { EvidenceBadge, HallSeal } from "@/components/Badges";
import { PosterCard } from "@/components/Poster";
import { archive, summary } from "@/lib/archive";
import { DUNE_ASPECT, TENTH_WATCH_PLAN, duneRun } from "@/lib/dune";
import { ROW_ZONE_LABEL, formatDate, ft } from "@/lib/format";
import { area } from "@/lib/scale";

export default function HomePage() {
  const { titles, halls, screenings } = archive();
  const totals = summary(screenings);
  const run = duneRun();

  const entries: ScaleEntry[] = run.halls.flatMap((hall): ScaleEntry[] => {
    const name = `${hall.venue}, ${hall.screen}`;
    if (hall.widths.length === 0) {
      return [
        {
          key: hall.auditoriumId,
          auditoriumId: hall.auditoriumId,
          name,
          sub: "Width unverified",
          widthFt: null,
          drawn: null,
          label: `${name}: width unverified, not drawn to scale.`,
        },
      ];
    }
    return hall.widths.map((w) => {
      const d = w.drawn;
      const size = w.heightFt ? `${ft(w.ft)} × ${ft(w.heightFt)}` : ft(w.ft);
      return {
        key: `${hall.auditoriumId}-${w.ft}-${w.heightFt ?? ""}`,
        auditoriumId: hall.auditoriumId,
        name,
        sub: hall.widths.length > 1 ? `${size}, one of two claims` : size,
        widthFt: w.ft,
        drawn: d,
        label: d
          ? `${name}, ${size} wall. The ${DUNE_ASPECT} picture is about ${ft(Math.round(d.imageWidthFt * 10) / 10)} by ${ft(Math.round(d.imageHeightFt * 10) / 10)}.`
          : `${name}: not drawn.`,
      };
    });
  });

  const pcx = run.halls.find((h) => h.widths.length > 1 && h.widths[0]?.drawn);
  const smallest = run.halls
    .flatMap((h) => h.widths.map((w) => ({ hall: h, drawn: w.drawn })))
    .filter((x) => x.drawn)
    .sort((a, b) => a.drawn!.imageWidthFt * a.drawn!.imageHeightFt - b.drawn!.imageWidthFt * b.drawn!.imageHeightFt)[0];
  const favourite = run.watches.find((w) => w.auditoriumId === smallest?.hall.auditoriumId);

  const approvedHalls = halls.filter((h) => h.eceoApprovedHall).slice(0, 8);
  const recent = titles.slice(0, 12);

  return (
    <>
      <section className="hero wrap" aria-labelledby="hero-title">
        <p className="eyebrow">Arrakis, to scale</p>
        <div className="hero-grid">
          <div>
            <h1 id="hero-title">
              Nine nights of <em>Dune: Part Three</em>, on eight screens
            </h1>
            <p className="lede">
              The same film, drawn at the same scale on every screen it played on, with a 6 ft figure at the foot of
              each wall. The picture is {DUNE_ASPECT}, so it does not fill every screen the same way.
            </p>
          </div>
          <dl className="facts">
            <div>
              <dt>Watches</dt>
              <dd>{run.watches.length}</dd>
            </div>
            <div>
              <dt>Screens</dt>
              <dd>{run.halls.length}</dd>
            </div>
            <div>
              <dt>Run</dt>
              <dd>16–30 Dec 2026</dd>
            </div>
            <div>
              <dt>Picture</dt>
              <dd>{DUNE_ASPECT}</dd>
            </div>
          </dl>
        </div>

        <ArrakisScale entries={entries} />

        {pcx && smallest?.drawn && pcx.widths[0]?.drawn ? (
          <p className="lede" style={{ marginTop: "1.5rem" }}>
            At {pcx.widths[0].ft} ft, the {DUNE_ASPECT} picture at {pcx.venue} covers about{" "}
            <span className="metric">{area(pcx.widths[0].drawn.imageWidthFt, pcx.widths[0].drawn.imageHeightFt)} sq ft</span>.
            On the {ft(smallest.drawn.widthFt)} wall at {smallest.hall.venue} it covers about{" "}
            <span className="metric">{area(smallest.drawn.imageWidthFt, smallest.drawn.imageHeightFt)} sq ft</span>, roughly{" "}
            {Math.round(
              (pcx.widths[0].drawn.imageWidthFt * pcx.widths[0].drawn.imageHeightFt) /
                (smallest.drawn.imageWidthFt * smallest.drawn.imageHeightFt),
            )}{" "}
            times less area.
            {favourite?.pictureVerdict ? ` That smaller screen is where the log says: “${favourite.pictureVerdict}”.` : ""}
          </p>
        ) : null}
        <p className="muted small">
          Sizes come from bada-screen.{" "}
          {run.halls
            .filter((h) => h.widths.length > 1)
            .map((h) => `${h.venue} ${h.screen} has two published widths, ${h.widths.map((w) => ft(w.ft)).join(" and ")}, and both are drawn.`)
            .join(" ")}{" "}
          {run.unverified.map((h) => `${h.venue} ${h.screen}`).join(", ")}{" "}
          {run.unverified.length === 1 ? "has" : "have"} no published width, so{" "}
          {run.unverified.length === 1 ? "it is" : "they are"} named and not drawn. A calculated height is the width
          divided by the listed shape.
        </p>

        <ol className="watch-strip" aria-label="The nine watches in order">
          {run.watches.map((w) => (
            <li className="watch-card" key={w.screeningId}>
              <span className="n">
                Watch {w.watchNumber} · <span className="metric">{formatDate(w)}</span>
              </span>
              <h3>
                <Link href={`/halls/${w.auditoriumId}`}>
                  {w.venue}, {w.screen}
                </Link>
              </h3>
              <span className="small muted">
                {w.formatAsShown} · {ROW_ZONE_LABEL[w.rowZone]}
              </span>
              <EvidenceBadge status={w.evidenceStatus} source={w.sourceType} />
              {w.pictureVerdict || w.soundVerdict ? (
                <dl style={{ margin: "0.3rem 0 0", display: "grid", gap: "0.25rem" }}>
                  {w.pictureVerdict ? (
                    <div className="verdict">
                      <dt>Picture</dt>
                      <dd>{w.pictureVerdict}</dd>
                    </div>
                  ) : null}
                  {w.soundVerdict ? (
                    <div className="verdict">
                      <dt>Sound</dt>
                      <dd>{w.soundVerdict}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </li>
          ))}
          <li className="watch-card">
            <span className="n">Watch 10 · planned</span>
            <h3>{TENTH_WATCH_PLAN}</h3>
            <span className="chip unverified">Planned, not counted</span>
          </li>
        </ol>
        <p style={{ marginTop: "1rem" }}>
          <Link href="/films/dune-part-three">Every Dune: Part Three stub</Link>
        </p>
      </section>

      <section className="section" aria-labelledby="pick-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="pick-title">Pick a screen</h2>
            <p>
              Halls Abhishek has sat in, with the picture and sound notes kept apart. Filter by picture, sound, size or
              the walk from the nearest metro station.
            </p>
          </div>
          <ul className="hall-grid">
            {approvedHalls.map((h) => (
              <li key={h.auditoriumId}>
                <Link className="hall-card" href={`/halls/${h.auditoriumId}`}>
                  <span className="venue">{h.venue}</span>
                  <span className="muted small">{h.screen}</span>
                  <span className="metric">
                    {h.spec?.widths.length ? h.spec.widths.map((w) => ft(w.ft)).join(" or ") : "Width unverified"}
                  </span>
                  <HallSeal visits={h.visits} />
                </Link>
              </li>
            ))}
          </ul>
          <p style={{ marginTop: "1.25rem" }}>
            <Link className="button" href="/halls">
              See all {totals.halls} halls
            </Link>
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="archive-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="archive-title">The archive</h2>
            <p>
              {totals.titles} films across {totals.screenings} visits since {totals.firstYear}. One poster per film;
              repeat watches stack behind it, and {totals.approvedFilms} films carry the #ECEOApproved seal.
            </p>
          </div>
          <ul className="shelf" aria-label="Recently watched films">
            {recent.map((t) => (
              <li key={t.titleId}>
                <PosterCard title={t} />
              </li>
            ))}
          </ul>
          <p style={{ marginTop: "1.25rem" }}>
            <Link className="button" href="/films">
              Open the full archive
            </Link>
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="community-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="community-title">Community</h2>
            <p>
              Reviews with picture and sound kept apart, and favourite-scene threads that stay hidden until you choose to
              read them.
            </p>
          </div>
          <Link className="button" href="/community">
            Go to the community
          </Link>
        </div>
      </section>
    </>
  );
}
