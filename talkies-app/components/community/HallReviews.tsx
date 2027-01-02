import { Reviews } from "./Reviews";

export function HallReviews({ auditoriumId, filmTitles }: { auditoriumId: string; filmTitles: Record<string, string> }) {
  return (
    <section className="section" aria-labelledby="hall-reviews-title">
      <div className="section-head">
        <h2 id="hall-reviews-title">Member reviews of this hall</h2>
      </div>
      <Reviews auditoriumId={auditoriumId} filmTitles={filmTitles} />
    </section>
  );
}
