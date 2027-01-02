"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { HallSeal } from "./Badges";

export type HallItem = {
  auditoriumId: string;
  venue: string;
  screen: string;
  city: string;
  visits: number;
  eceoApprovedHall: boolean;
  widths: number[];
  projector: string | null;
  audio: string | null;
  metro: { station: string; walkMeters: number } | null;
  pictureNotes: number;
  soundNotes: number;
};

type Care = "any" | "picture" | "sound" | "scale" | "metro";

const CARE: { id: Care; label: string }[] = [
  { id: "any", label: "Any hall" },
  { id: "picture", label: "Picture notes" },
  { id: "sound", label: "Sound notes" },
  { id: "scale", label: "Published width" },
  { id: "metro", label: "Metro walk" },
];

export function HallBrowser({ halls }: { halls: HallItem[] }) {
  const id = useId();
  const [care, setCare] = useState<Care>("any");
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = halls.filter((h) => {
      if (q && !`${h.venue} ${h.screen} ${h.city} ${h.projector ?? ""} ${h.audio ?? ""}`.toLowerCase().includes(q)) return false;
      if (care === "picture") return h.pictureNotes > 0;
      if (care === "sound") return h.soundNotes > 0;
      if (care === "scale") return h.widths.length > 0;
      if (care === "metro") return h.metro !== null;
      return true;
    });
    if (care === "scale") list.sort((a, b) => Math.max(...b.widths) - Math.max(...a.widths));
    if (care === "metro") list.sort((a, b) => a.metro!.walkMeters - b.metro!.walkMeters);
    return list;
  }, [halls, care, query]);

  return (
    <>
      <div className="filters">
        <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
          <legend className="label" style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.4rem" }}>
            What do you care about?
          </legend>
          <div className="filter-row">
            {CARE.map((c) => (
              <button key={c.id} type="button" className="button" aria-pressed={care === c.id} onClick={() => setCare(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label htmlFor={`${id}-q`}>Search halls, projectors or sound</label>
          <input id={`${id}-q`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </div>
        {care === "metro" ? (
          <p className="muted small" style={{ margin: 0 }}>
            Walking distance from the nearest metro station exit, as recorded in the project notes. Straight-line guesses
            are not used, and no distance starts from anyone&rsquo;s home.
          </p>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="muted">
        {shown.length} of {halls.length} halls
      </p>
      {shown.length === 0 ? (
        <p>No hall matches.</p>
      ) : (
        <ul className="hall-grid">
          {shown.map((h) => (
            <li key={h.auditoriumId}>
              <Link className="hall-card" href={`/halls/${h.auditoriumId}`}>
                <span className="venue">{h.venue}</span>
                <span className="muted small">
                  {h.screen} · {h.city}
                </span>
                <span className="metric">{h.widths.length ? h.widths.map((w) => `${w} ft`).join(" or ") : "Width unverified"}</span>
                <span className="small muted">
                  {[h.projector, h.audio].filter(Boolean).join(" · ") || "Specs not recorded"}
                </span>
                {h.metro ? (
                  <span className="small">
                    Metro, then a walk of <span className="metric">{h.metro.walkMeters} m</span> from {h.metro.station}
                  </span>
                ) : null}
                <span className="poster-meta">
                  <span className="muted">{h.visits} {h.visits === 1 ? "visit" : "visits"}</span>
                  {h.eceoApprovedHall ? <HallSeal visits={h.visits} /> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
