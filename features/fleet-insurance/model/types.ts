/**
 * Fleet insurance values the backend sends as plain strings, typed once
 * (`docs/guides/fleet/05`–`07`). Request bodies already carry typed enums in
 * the generated client; reads don't.
 */

export type CoverageKind =
  | "auto_liability"
  | "cargo"
  | "physical_damage"
  | "occupational_accident"
  | "workers_comp"
  | "trailer_interchange"
  | "general_liability"
  | "non_trucking_liability"
  | "excess"
  | "other";

export const COVERAGE_KIND_LABEL: Record<CoverageKind, string> = {
  auto_liability: "Auto liability",
  cargo: "Cargo",
  physical_damage: "Physical damage",
  occupational_accident: "Occupational accident",
  workers_comp: "Workers' comp",
  trailer_interchange: "Trailer interchange",
  general_liability: "General liability",
  non_trucking_liability: "Non-trucking liability",
  excess: "Excess liability",
  other: "Other",
};

export const coverageKindLabel = (kind: string | null | undefined): string =>
  kind ? (COVERAGE_KIND_LABEL[kind as CoverageKind] ?? kind) : "—";

/** listed = the insurer keeps a list of units; all_owned = every owned unit is covered. */
export type ScheduleType = "listed" | "all_owned";
export type CoversUnits = "trucks" | "trailers" | "both";
export type ReportFrequency = "none" | "monthly" | "quarterly";
export type ReportBasis = "units" | "miles" | "both";

/** A unit notice: draft → sent → waiting_for_insurer → confirmed; cancelled any time before confirmed. */
export type NoticeStatus = "draft" | "sent" | "waiting_for_insurer" | "confirmed" | "cancelled";

export const NOTICE_STATUS_LABEL: Record<NoticeStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  waiting_for_insurer: "Waiting for the insurer",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};

/** Unit coverage status on a truck / trailer (null when the coverage's terms aren't set). */
export type UnitCoverageState =
  "listed" | "pending" | "waiting_for_insurer" | "not_listed" | "all_owned" | "removed";

/** Policy document reading: reading → extracted / unreadable → confirmed. */
export type InsuranceDocumentStatus = "reading" | "extracted" | "unreadable" | "confirmed";
export type InsuranceDocumentKind = "declarations" | "vehicle_schedule" | "endorsement";

/** The backend's cap for a policy document upload (guide 06) — lower than the app's usual 50 MB. */
export const INSURANCE_DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;
/**
 * What the backend reads (guide 06): Excel / CSV export first; a scanned PDF or
 * a photo is the fallback. `.xls` is not read — kept out of this list on purpose.
 */
export const INSURANCE_DOCUMENT_ACCEPT = ".xlsx,.csv,.pdf,image/*";
/**
 * The dropzone's `accept`: the backend list plus `.xls`, so an old Excel file
 * can be picked and the form's schema answers "save it as .xlsx or CSV"
 * instead of the picker silently refusing it. Never uploaded — the schema
 * blocks it before the request.
 */
export const INSURANCE_DOCUMENT_PICKER_ACCEPT = `${INSURANCE_DOCUMENT_ACCEPT},.xls`;

/** FMCSA liability watch state (guide 07). `cancelled` and `lapsed` block every unit. */
export type LiabilityState =
  "active" | "cancellation_filed" | "cancelled" | "check" | "missing" | "lapsed" | "not_watched";

/** Tone → design-token classes, shared by every insurance pill. */
export type InsuranceTone = "bad" | "warn" | "ok" | "info" | "muted";

export const INSURANCE_TONE_PILL_CLASS: Record<InsuranceTone, string> = {
  bad: "border-accent-red text-accent-red",
  warn: "border-accent-orange text-accent-orange",
  ok: "border-accent-green text-accent-green",
  info: "border-accent-blue text-accent-blue",
  muted: "text-label-secondary",
};
