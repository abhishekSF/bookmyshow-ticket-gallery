import Link from "next/link";
import { ROW_ZONE_LABEL, formatDate, hallName } from "@/lib/format";
import type { Screening } from "@/lib/types";
import { EvidenceBadge } from "./Badges";

/** A redrawn ticket stub. It carries only the public fields of the log. */
export function Stub({ visit, showTitle = false }: { visit: Screening; showTitle?: boolean }) {
  const known = visit.auditoriumId !== "unknown";
  return (
    <article className="stub" aria-labelledby={`stub-${visit.screeningId}`}>
      <div className="stub-main">
        <h3 id={`stub-${visit.screeningId}`}>
          {showTitle ? (
            <Link href={`/films/${visit.titleId}`}>{visit.title}</Link>
          ) : (
            <>Watch {visit.watchNumber}</>
          )}
        </h3>
        <dl>
          <div>
            <dt>Date</dt>
            <dd className="metric">{formatDate(visit)}</dd>
          </div>
          <div>
            <dt>Hall</dt>
            <dd>{known ? <Link href={`/halls/${visit.auditoriumId}`}>{hallName(visit)}</Link> : hallName(visit)}</dd>
          </div>
          <div>
            <dt>Format as shown</dt>
            <dd>{visit.formatAsShown}</dd>
          </div>
          <div>
            <dt>Row zone</dt>
            <dd>{ROW_ZONE_LABEL[visit.rowZone]}</dd>
          </div>
        </dl>
        <dl className="verdict-pair">
          <div className="verdict">
            <dt>Picture</dt>
            <dd>{visit.pictureVerdict ?? <span className="muted">No verdict recorded</span>}</dd>
          </div>
          <div className="verdict">
            <dt>Sound</dt>
            <dd>{visit.soundVerdict ?? <span className="muted">No verdict recorded</span>}</dd>
          </div>
        </dl>
      </div>
      <div className="stub-side">
        <EvidenceBadge status={visit.evidenceStatus} source={visit.sourceType} />
        <span>{visit.city}</span>
        <span>{visit.language}</span>
      </div>
    </article>
  );
}
