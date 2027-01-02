"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { plural } from "@/lib/format";
import { FilmSeal } from "./Badges";
import { PosterArt, hueFor } from "./Poster";

export type ArchiveItem = {
  titleId: string;
  title: string;
  language: string;
  watches: number;
  claimed: number;
  eceoApproved: boolean;
  latestDate: string;
  years: number[];
  halls: string[];
  hallNames: string[];
  formats: string[];
};

type Sort = "newest" | "title" | "watches";

const norm = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function ArchiveBrowser({ items, halls }: { items: ArchiveItem[]; halls: { id: string; name: string }[] }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");
  const [hall, setHall] = useState("");
  const [language, setLanguage] = useState("");
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("newest");

  const years = useMemo(() => [...new Set(items.flatMap((i) => i.years))].sort((a, b) => b - a), [items]);
  const languages = useMemo(() => [...new Set(items.map((i) => i.language))].sort(), [items]);

  const shown = useMemo(() => {
    const q = norm(query.trim());
    const list = items.filter((i) => {
      if (q && !norm(`${i.title} ${i.hallNames.join(" ")} ${i.formats.join(" ")} ${i.language}`).includes(q)) return false;
      if (year && !i.years.includes(Number(year))) return false;
      if (hall && !i.halls.includes(hall)) return false;
      if (language && i.language !== language) return false;
      if (repeatOnly && !i.eceoApproved) return false;
      return true;
    });
    if (sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "watches") list.sort((a, b) => b.watches - a.watches || b.latestDate.localeCompare(a.latestDate));
    return list;
  }, [items, query, year, hall, language, repeatOnly, sort]);

  const active = Boolean(query || year || hall || language || repeatOnly);

  return (
    <>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()} aria-label="Filter the archive">
        <div className="filter-row">
          <div className="field" style={{ flexBasis: "16rem" }}>
            <label htmlFor={`${id}-q`}>Search films, halls or formats</label>
            <input id={`${id}-q`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
          </div>
          <div className="field">
            <label htmlFor={`${id}-year`}>Year</label>
            <select id={`${id}-year`} value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Any year</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}-hall`}>Hall</label>
            <select id={`${id}-hall`} value={hall} onChange={(e) => setHall(e.target.value)}>
              <option value="">Any hall</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}-lang`}>Language</label>
            <select id={`${id}-lang`} value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="">Any language</option>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}-sort`}>Sort</label>
            <select id={`${id}-sort`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="newest">Newest first</option>
              <option value="title">Title A–Z</option>
              <option value="watches">Most watched</option>
            </select>
          </div>
        </div>
        <div className="filter-row">
          <label className="check">
            <input type="checkbox" checked={repeatOnly} onChange={(e) => setRepeatOnly(e.target.checked)} />
            Only #ECEOApproved films
          </label>
          {active ? (
            <button
              type="button"
              className="button"
              onClick={() => {
                setQuery("");
                setYear("");
                setHall("");
                setLanguage("");
                setRepeatOnly(false);
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </form>

      <p role="status" aria-live="polite" className="muted">
        {shown.length === items.length
          ? `${plural(items.length, "film")}`
          : `${shown.length} of ${plural(items.length, "film")}`}
      </p>

      {shown.length === 0 ? (
        <p>No film matches these filters.</p>
      ) : (
        <ul className="poster-grid">
          {shown.map((i) => {
            const span = i.years.length > 1 ? `${i.years[i.years.length - 1]}–${i.years[0]}` : String(i.years[0]);
            return (
              <li key={i.titleId}>
                <Link className="poster-link" href={`/films/${i.titleId}`}>
                  <div
                    className={i.watches > 1 ? "stack" : undefined}
                    data-depth={Math.min(i.watches, 3)}
                    style={{ "--hue": hueFor(i.titleId) } as CSSProperties}
                  >
                    <PosterArt title={i.title} kicker={i.language} foot={span} />
                  </div>
                  <span className="poster-meta">
                    <span className="name">{i.title}</span>
                    <span className="muted">{plural(i.watches, "watch", "watches")}</span>
                    {i.claimed ? <span className="chip claimed">{i.claimed} claimed</span> : null}
                    {i.eceoApproved ? <FilmSeal watches={i.watches} /> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
