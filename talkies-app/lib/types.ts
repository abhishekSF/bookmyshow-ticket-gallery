export type RowZone =
  | "front-rows"
  | "mid-rows"
  | "upper-rows"
  | "lower-balcony"
  | "upper-balcony"
  | "balcony"
  | "recliner"
  | "unknown";

export type EvidenceStatus = "confirmed" | "claimed";

export type SourceType =
  | "email_receipt"
  | "physical_ticket"
  | "kiosk_receipt"
  | "sms_confirmation"
  | "m_ticket_screenshot"
  | "shared_link"
  | "manual_log";

/** One row of data/screenings.public.json. The schema's allow-list is the whole record. */
export type Screening = {
  screeningId: string;
  titleId: string;
  title: string;
  date: string;
  datePrecision: "day" | "month" | "year";
  year: number;
  auditoriumId: string;
  venue: string;
  screen: string;
  city: string;
  formatAsShown: string;
  language: string;
  rowZone: RowZone;
  pictureVerdict: string | null;
  soundVerdict: string | null;
  evidenceStatus: EvidenceStatus;
  sourceType: SourceType;
  watchNumber: number;
  totalWatchesOfTitle: number;
  totalVisitsToAuditorium: number;
  eceoApprovedFilm: boolean;
  eceoApprovedHall: boolean;
  eceoBadges: string[];
};

export type Dataset = {
  schemaVersion: string;
  generatedAt: string;
  systemOfRecord: "git";
  privacyPolicy: string;
  screenings: Screening[];
};

export type WidthClaim = {
  ft: number;
  source: string;
  url: string | null;
  checked: string;
};

export type HallSpec = {
  listedAs: string | null;
  widths: WidthClaim[];
  height: { ft: number; basis: "published" | "calculated" } | null;
  shape: string | null;
  projector: string | null;
  audio: string | null;
  status: "reported" | "disputed" | "unverified";
  source: { name: string; url: string | null; checked: string } | null;
  metro: { station: string; walkMeters: number } | null;
  notes: string[];
  /** Competing published heights, shown side by side and never averaged. */
  heights?: { ft: number; source: string; checked: string }[];
  /** A size bada-screen lists for a hall whose project record still has no width. */
  badaScreen?: { size: string; source: string; url: string | null; checked: string };
};

export type Hall = {
  auditoriumId: string;
  venue: string;
  screen: string;
  city: string;
  visits: number;
  eceoApprovedHall: boolean;
  spec: HallSpec | null;
};
