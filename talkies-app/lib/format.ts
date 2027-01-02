import type { EvidenceStatus, RowZone, Screening, SourceType } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Dates are shown only as precisely as the log knows them. */
export function formatDate(s: Pick<Screening, "date" | "datePrecision">): string {
  const [y, m, d] = s.date.split("-").map(Number);
  if (s.datePrecision === "year" || !m) return `${y}, date not recorded`;
  const month = MONTHS[m - 1] ?? "";
  if (s.datePrecision === "month" || !d) return `${month} ${y}`;
  return `${d} ${month} ${y}`;
}

export function formatMonth(s: Pick<Screening, "date" | "datePrecision" | "year">): string {
  const m = Number(s.date.split("-")[1]);
  if (s.datePrecision === "year" || !m) return String(s.year);
  return `${MONTHS[m - 1]} ${s.year}`;
}

export const ROW_ZONE_LABEL: Record<RowZone, string> = {
  "front-rows": "Front rows",
  "mid-rows": "Middle rows",
  "upper-rows": "Back rows",
  "lower-balcony": "Lower balcony",
  "upper-balcony": "Upper balcony",
  balcony: "Balcony",
  recliner: "Recliner",
  unknown: "Row not recorded",
};

export const SOURCE_LABEL: Record<SourceType, string> = {
  email_receipt: "Booking email",
  physical_ticket: "Paper ticket",
  kiosk_receipt: "Kiosk receipt",
  sms_confirmation: "Confirmation SMS",
  m_ticket_screenshot: "M-ticket",
  shared_link: "Shared link",
  manual_log: "Written log",
};

export const EVIDENCE_LABEL: Record<EvidenceStatus, string> = {
  confirmed: "Confirmed",
  claimed: "Claimed",
};

export function hallName(s: Pick<Screening, "venue" | "screen" | "auditoriumId">): string {
  if (s.auditoriumId === "unknown") return "Hall not recorded";
  return `${s.venue}, ${s.screen}`;
}

export function ft(n: number): string {
  return `${Number.isInteger(n) ? n : n.toFixed(1)} ft`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
