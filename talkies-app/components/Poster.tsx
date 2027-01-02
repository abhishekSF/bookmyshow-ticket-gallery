import Link from "next/link";
import type { CSSProperties } from "react";
import type { Title } from "@/lib/archive";
import { plural } from "@/lib/format";
import { FilmSeal } from "./Badges";

/** A stable hue per title, so each typographic poster keeps its own colour. */
export function hueFor(titleId: string): number {
  let h = 0;
  for (const ch of titleId) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export function PosterArt({ title, kicker, foot }: { title: string; kicker: string; foot: string }) {
  return (
    <div className="poster" aria-hidden="true">
      <span className="kicker">{kicker}</span>
      <span className="title" lang="en">
        {title}
      </span>
      <span className="foot">
        <span>{foot}</span>
        <span>Talkies</span>
      </span>
    </div>
  );
}

export function PosterCard({ title }: { title: Title }) {
  const years = title.years;
  const span = years.length > 1 ? `${years[years.length - 1]}–${years[0]}` : String(years[0]);
  return (
    <Link className="poster-link" href={`/films/${title.titleId}`}>
      <div
        className={title.watches > 1 ? "stack" : undefined}
        data-depth={Math.min(title.watches, 3)}
        style={{ "--hue": hueFor(title.titleId) } as CSSProperties}
      >
        <PosterArt title={title.title} kicker={title.language} foot={span} />
      </div>
      <span className="poster-meta">
        <span className="name">{title.title}</span>
        <span className="muted">{plural(title.watches, "watch", "watches")}</span>
        {title.eceoApproved ? <FilmSeal watches={title.watches} /> : null}
      </span>
    </Link>
  );
}
