import { EVIDENCE_LABEL, SOURCE_LABEL } from "@/lib/format";
import type { EvidenceStatus, SourceType } from "@/lib/types";

export const FILM_SEAL_TOOLTIP = "Executive Cinema Experience Officer — Earned by going back a second time.";
export const HALL_SEAL_TOOLTIP = "Executive Cinema Experience Officer — Earned by returning to this hall.";

export function FilmSeal({ watches }: { watches: number }) {
  return (
    <span className="seal" title={FILM_SEAL_TOOLTIP}>
      <span aria-hidden="true">#ECEOApproved · {watches}×</span>
      <span className="visually-hidden">
        #ECEOApproved, watched {watches} times. {FILM_SEAL_TOOLTIP}
      </span>
    </span>
  );
}

export function HallSeal({ visits }: { visits: number }) {
  return (
    <span className="seal" title={HALL_SEAL_TOOLTIP}>
      <span aria-hidden="true">#ECEOApprovedHall · {visits}×</span>
      <span className="visually-hidden">
        #ECEOApprovedHall, visited {visits} times. {HALL_SEAL_TOOLTIP}
      </span>
    </span>
  );
}

export function EvidenceBadge({ status, source }: { status: EvidenceStatus; source?: SourceType }) {
  return (
    <span className={`chip ${status === "confirmed" ? "verified" : "claimed"}`}>
      {EVIDENCE_LABEL[status]}
      {source ? <span className="visually-hidden">, source:</span> : null}
      {source ? ` · ${SOURCE_LABEL[source]}` : null}
    </span>
  );
}

export function WidthBadge({ status }: { status: "reported" | "disputed" | "unverified" }) {
  if (status === "unverified") return <span className="chip unverified">Width unverified</span>;
  if (status === "disputed") return <span className="chip disputed">Two published widths</span>;
  return <span className="chip">Width reported</span>;
}
