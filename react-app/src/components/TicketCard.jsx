import React, { useState } from 'react';
import { formatShowDate, hallLabel } from '../utils/ticketHelpers.js';

function FilmFallback() {
  return (
    <div
      className="w-full h-full min-h-[220px] flex items-center justify-center bg-gradient-to-br from-zinc-950 via-neutral-900 to-black"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        className="w-16 h-16 text-amber-200/80"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <rect x="10" y="14" width="44" height="36" rx="4" />
        <circle cx="22" cy="32" r="6" />
        <path d="M32 24h18M32 32h18M32 40h12" />
      </svg>
    </div>
  );
}

export default function TicketCard({ ticket }) {
  const title = ticket.title || 'Untitled screening';
  const [brokenPoster, setBrokenPoster] = useState(false);
  const showFallback = brokenPoster || !ticket.poster_url;
  const details = [
    ['Format', ticket.format],
    ['Row', ticket.row_zone],
    ['Picture', ticket.picture_verdict],
    ['Sound', ticket.sound_verdict],
    ['Source', ticket.source_type],
  ].filter(([, value]) => value);

  return (
    <article className="overflow-hidden rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-amber-700/60 transition-colors shadow-lg">
      <div className="relative aspect-[2/3] bg-black">
        {showFallback ? (
          <FilmFallback />
        ) : (
          <img
            src={ticket.poster_url}
            alt=""
            className="w-full h-full object-cover"
            onError={() => setBrokenPoster(true)}
          />
        )}
        {ticket.evidence_status && (
          <span className="absolute top-3 left-3 text-[10px] uppercase tracking-wide px-2 py-1 rounded bg-amber-900/80 text-amber-100">
            {ticket.evidence_status}
          </span>
        )}
      </div>
      <div className="p-4 space-y-2">
        <p className="text-[10px] uppercase tracking-[0.2em] text-amber-500/80">Movie</p>
        <h2 className="text-lg font-semibold text-zinc-50 leading-snug">{title}</h2>
        <p className="text-sm text-zinc-300">{hallLabel(ticket)}</p>
        {ticket.auditorium && <p className="text-xs text-zinc-500">{ticket.auditorium}</p>}
        <p className="text-sm text-zinc-200">{formatShowDate(ticket)}</p>
        {details.length > 0 && (
          <dl className="pt-2 text-sm space-y-1">
            {details.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="text-zinc-500">{label}</dt>
                <dd className="text-zinc-300">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
}
