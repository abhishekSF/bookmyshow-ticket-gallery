import { ft } from "@/lib/format";
import type { HallSpec } from "@/lib/types";
import { WidthBadge } from "./Badges";

function checked(value: string) {
  return <span className="muted small">checked {value}</span>;
}

function Source({ name, url }: { name: string; url: string | null }) {
  return url ? (
    <a href={url} rel="noopener noreferrer">
      {name}
    </a>
  ) : (
    <span>{name}</span>
  );
}

/** Published specs only. Verdicts live in their own section. */
export function SpecTable({ spec }: { spec: HallSpec | null }) {
  if (!spec) {
    return (
      <div className="panel">
        <p>
          <WidthBadge status="unverified" />
        </p>
        <p className="muted">No published spec has been recorded for this hall yet.</p>
      </div>
    );
  }
  return (
    <table className="spec-table">
      <caption className="visually-hidden">Published hall specs</caption>
      <tbody>
        <tr>
          <th scope="row">Width</th>
          <td>
            {spec.widths.length === 0 ? (
              <>
                <WidthBadge status="unverified" />
                {spec.badaScreen ? (
                  <p className="small" style={{ margin: "0.4rem 0 0" }}>
                    bada-screen lists {spec.badaScreen.size} from <Source name={spec.badaScreen.source} url={spec.badaScreen.url} />.{" "}
                    {checked(spec.badaScreen.checked)}
                  </p>
                ) : null}
              </>
            ) : (
              <>
                {spec.widths.length > 1 ? (
                  <p style={{ margin: "0 0 0.4rem" }}>
                    <WidthBadge status="disputed" />
                  </p>
                ) : null}
                {spec.widths.map((w) => (
                  <div className="claim" key={`${w.ft}-${w.source}`}>
                    <strong className="metric">{ft(w.ft)}</strong>
                    <Source name={w.source} url={w.url} />
                    {checked(w.checked)}
                  </div>
                ))}
              </>
            )}
          </td>
        </tr>
        <tr>
          <th scope="row">Height</th>
          <td>
            {spec.heights?.length ? (
              spec.heights.map((h) => (
                <div className="claim" key={h.ft}>
                  <strong className="metric">{ft(h.ft)}</strong>
                  <span>{h.source}</span>
                  {checked(h.checked)}
                </div>
              ))
            ) : spec.height ? (
              <span className="metric">
                {ft(spec.height.ft)}{" "}
                <span className="muted small">
                  {spec.height.basis === "published" ? "published" : "calculated from the width and the listed shape"}
                </span>
              </span>
            ) : (
              <span className="muted">Not published</span>
            )}
          </td>
        </tr>
        <tr>
          <th scope="row">Listed shape</th>
          <td className="metric">{spec.shape ?? <span className="muted">Not recorded</span>}</td>
        </tr>
        <tr>
          <th scope="row">Projector</th>
          <td>{spec.projector ?? <span className="muted">Not recorded</span>}</td>
        </tr>
        <tr>
          <th scope="row">Sound</th>
          <td>{spec.audio ?? <span className="muted">Not recorded</span>}</td>
        </tr>
        <tr>
          <th scope="row">Metro</th>
          <td>
            {spec.metro ? (
              <>
                Metro, then a walk of <span className="metric">{spec.metro.walkMeters} m</span> from {spec.metro.station}
              </>
            ) : (
              <span className="muted">Not measured yet</span>
            )}
          </td>
        </tr>
        <tr>
          <th scope="row">Spec record</th>
          <td>
            {spec.source ? (
              <>
                <Source name={spec.source.name} url={spec.source.url} /> {checked(spec.source.checked)} ·{" "}
                <span className="muted">{spec.status}</span>
              </>
            ) : (
              <span className="muted">None</span>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
