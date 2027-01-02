import { Reviews } from "./Reviews";
import { SceneThreads } from "./SceneThreads";

export function CommunitySection({ titleId, filmTitle }: { titleId: string; filmTitle: string }) {
  return (
    <>
      <section className="section" aria-labelledby="reviews-title">
        <div className="section-head">
          <h2 id="reviews-title">Member reviews</h2>
          <p>Reviews of {filmTitle} from Talkies members, with picture and sound kept apart.</p>
        </div>
        <Reviews titleId={titleId} />
      </section>
      <section className="section" aria-labelledby="threads-title">
        <div className="section-head">
          <h2 id="threads-title">Favourite scenes</h2>
          <p>Threads stay closed until you open them, because most talk about what happens.</p>
        </div>
        <SceneThreads titleId={titleId} />
      </section>
    </>
  );
}
