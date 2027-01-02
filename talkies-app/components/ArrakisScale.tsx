"use client";

import Link from "next/link";
import { useState } from "react";
import type { DrawnHall } from "@/lib/scale";
import { ScaleWall } from "./ScaleWall";

export type ScaleEntry = {
  key: string;
  auditoriumId: string;
  name: string;
  sub: string;
  widthFt: number | null;
  drawn: DrawnHall | null;
  label: string;
};

export function ArrakisScale({ entries }: { entries: ScaleEntry[] }) {
  const [large, setLarge] = useState(false);
  const px = large ? 7 : 4.2;
  return (
    <div>
      <div className="filter-row" style={{ marginBottom: "0.75rem" }}>
        <button type="button" className="button" aria-pressed={large} onClick={() => setLarge((v) => !v)}>
          {large ? "Smaller scale" : "Larger scale"}
        </button>
        <p className="muted small" style={{ margin: 0 }}>
          Scroll sideways to see every screen. Each wall is drawn at the same scale.
        </p>
      </div>
      <div className="scale-scroll" tabIndex={0} role="region" aria-label="Dune screens drawn to scale">
        <div className="scale-row">
          {entries.map((e) => (
            <div className="scale-item" key={e.key}>
              {e.drawn ? (
                <ScaleWall drawn={e.drawn} px={px} label={e.label} />
              ) : (
                <div className="unverified-wall" role="img" aria-label={e.label}>
                  Width unverified.
                  <br />
                  Not drawn.
                </div>
              )}
              <div>
                <div className="name">
                  <Link href={`/halls/${e.auditoriumId}`}>{e.name}</Link>
                </div>
                <div className="sub metric">{e.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="scale-legend">
        <span>
          <i className="legend-swatch legend-wall" aria-hidden="true" />
          Screen wall
        </span>
        <span>
          <i className="legend-swatch" aria-hidden="true" />
          2.20:1 picture, fitted inside the wall
        </span>
        <span>Figure: 6 ft tall</span>
      </div>
    </div>
  );
}
