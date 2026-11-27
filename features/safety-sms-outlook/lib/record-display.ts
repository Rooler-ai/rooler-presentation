import { format } from "date-fns";

import type { SafetyTone } from "@/entities/safety";
import type {
  CategoryViolationRow,
  CompanyCrashRow,
  CrashWindowSummary,
  DisputeKind,
  InspectionWindowSummary,
  SmsCategoryCard,
} from "@/shared/api/generated/models";

import { parseDay } from "./outlook-dates";
import { capitalize } from "@/shared/lib/format";

/* ------------------------------------------------------- category status */

/** A chip: the words and the tone they are coloured in. */
export interface RecordChip {
  label: string;
  tone: SafetyTone;
}

const CATEGORY_STATUS_CHIPS: Record<string, RecordChip> = {
  over_threshold: { label: "Over threshold", tone: "danger" },
  under_threshold: { label: "Under threshold", tone: "success" },
  not_enough_data: { label: "Not enough data", tone: "neutral" },
  no_violations: { label: "No violations", tone: "success" },
  not_applicable: { label: "Not applicable", tone: "neutral" },
  percentile_hidden: { label: "Percentile hidden", tone: "neutral" },
};

const humanize = (value: string): string => {
  const words = value.replace(/_/g, " ").trim();
  return words ? capitalize(words) : "Unknown";
};

/** `SmsCategoryCard.status` → its chip; an unknown status reads as its own words, neutral. */
export const categoryStatusChip = (status: string | null | undefined): RecordChip =>
  (status && CATEGORY_STATUS_CHIPS[status]) || { label: humanize(status ?? ""), tone: "neutral" };

/** The card draws the percentile + threshold bar (otherwise it shows the server's `note`). */
export const hasPercentile = (
  card: Pick<SmsCategoryCard, "percentile" | "status">,
): card is { percentile: number; status: string } =>
  typeof card.percentile === "number" &&
  (card.status === "over_threshold" || card.status === "under_threshold");

/** Percent widths for the bar: the fill and the threshold tick, clamped to 0–100. */
export const percentileBar = (percentile: number, threshold: number) => {
  const clamp = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
  return { fill: clamp(percentile), tick: clamp(threshold) };
};

/* ------------------------------------------------------------- measures */

/** "7.66"; "—" when FMCSA has none. */
export const formatMeasure = (value: number | null | undefined): string =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(2) : "—";

/**
 * The card's "+0.91 vs Aug": the change since the previous monthly measure,
 * against the month of `measure_delta_since` (the day the change was seen in
 * FMCSA's data; "vs last month" without it). Up is worse (red), down is better
 * (green). Null when there is no delta.
 */
export function measureDeltaLabel(
  delta: number | null | undefined,
  since: string | null | undefined,
): { text: string; tone: SafetyTone } | null {
  if (typeof delta !== "number" || !Number.isFinite(delta)) return null;
  const rounded = Math.round(delta * 100) / 100;
  const value =
    rounded > 0
      ? `+${rounded.toFixed(2)}`
      : rounded < 0
        ? `−${Math.abs(rounded).toFixed(2)}`
        : "0.00";
  const day = parseDay(since);
  const against = day ? `vs ${format(day, "MMM")}` : "vs last month";
  const tone: SafetyTone = rounded > 0 ? "danger" : rounded < 0 ? "success" : "neutral";
  return { text: `${value} ${against}`, tone };
}

/** "9 of 41 inspections with violations"; the count alone when the total is unknown. */
export function inspectionsWithViolationLabel(
  count: number | null | undefined,
  total: number | null | undefined,
): string | null {
  if (typeof count !== "number") return null;
  if (typeof total === "number" && total > 0)
    return `${count} of ${total} inspections with violations`;
  return `${count} ${count === 1 ? "inspection" : "inspections"} with violations`;
}

/* ------------------------------------------------------- violation rows */

/** "7 + 2" (severity + the out-of-service weight); "7" without OOS; "—" unknown. */
export const severityLabel = (
  row: Pick<CategoryViolationRow, "severity_weight" | "oos_weight">,
): string => {
  if (typeof row.severity_weight !== "number") return "—";
  const oos = row.oos_weight ?? 0;
  return oos > 0 ? `${row.severity_weight} + ${oos}` : String(row.severity_weight);
};

/** The detail table's row, every cell already written. */
export interface PointsTableRow {
  id: string;
  date: string;
  driverUuid: string | null;
  driverName: string;
  /** "Unit 208 · PA". */
  where: string;
  code: string;
  description: string;
  outOfService: boolean;
  severity: string;
  /** "×3". */
  timeWeight: string;
  points: number;
  capped: boolean;
  inspectionUuid: string | null;
  violationUuid: string | null;
  reportNumber: string | null;
  dispute: DisputeRefView | null;
  canChallenge: boolean;
  challengeNote: string | null;
}

/** "Sep 2, 2026"; "" when missing. */
export const recordDay = (value: string | null | undefined): string => {
  const day = parseDay(value);
  return day ? format(day, "MMM d, yyyy") : "";
};

/**
 * `top_violations[]` → the table rows, in the server's order (points, then
 * newest — the UI never re-sorts). A row is challengeable only when it is ours
 * (both uuids) and the server says so.
 */
export function pointsTableRows(rows: readonly CategoryViolationRow[]): PointsTableRow[] {
  return rows.map((row, index) => {
    const where = [row.unit, row.report_state].filter(Boolean).join(" · ");
    return {
      // The same violation can come back more than once (e.g. once per unit), so
      // the position keeps the row's key — and which row is open — unique.
      id: `${row.violation_uuid ?? `${row.fmcsa_inspection_id}-${row.code ?? ""}`}-${index}`,
      date: recordDay(row.inspection_date),
      driverUuid: row.driver?.uuid ?? null,
      driverName: row.driver?.full_name?.trim() || "Driver not matched",
      where,
      code: row.code ?? "—",
      description: row.description ?? "",
      outOfService: Boolean(row.out_of_service),
      severity: severityLabel(row),
      timeWeight: `×${row.time_weight}`,
      points: row.points,
      capped: Boolean(row.inspection_capped),
      inspectionUuid: row.inspection_uuid ?? null,
      violationUuid: row.violation_uuid ?? null,
      reportNumber: row.report_number ?? null,
      dispute: readDisputeRef(row.dispute),
      canChallenge: Boolean(row.can_challenge && row.inspection_uuid && row.violation_uuid),
      challengeNote: row.challenge_note ?? null,
    };
  });
}

/* ------------------------------------------------------------ disputes */

/** The `{uuid, number, kind, status, title}` a violation or crash row carries. */
export interface DisputeRefView {
  uuid: string;
  number: string | null;
  kind: string | null;
  status: string;
  title: string | null;
}

const str = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;

/** Reads a row's dispute (typed on violations, an untyped object on crashes); null without a uuid. */
export function readDisputeRef(value: unknown): DisputeRefView | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const uuid = str(record.uuid);
  if (!uuid) return null;
  return {
    uuid,
    number: str(record.number),
    kind: str(record.kind),
    status: str(record.status) ?? "open",
    title: str(record.title),
  };
}

const DISPUTE_STATUS_CHIPS: Record<string, RecordChip> = {
  open: { label: "In dispute", tone: "attention" },
  won: { label: "Won", tone: "success" },
  partly_won: { label: "Partly won", tone: "success" },
  lost: { label: "Lost", tone: "danger" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};

/** "In dispute · DSP-2026-015" (open) / "Won · DSP-…" — the row's dispute chip. */
export function disputeChip(dispute: DisputeRefView): RecordChip {
  const base = DISPUTE_STATUS_CHIPS[dispute.status] ?? {
    label: humanize(dispute.status),
    tone: "neutral" as const,
  };
  return { ...base, label: dispute.number ? `${base.label} · ${dispute.number}` : base.label };
}

/** A dispute's page. */
export const disputeHref = (scopeKey: string, uuid: string): string => `/safety/disputes/${uuid}`;

/**
 * The challenge pills' DataQs `grounds` → the dispute kind `POST /safety/disputes`
 * opens. "Data entry error" can't be a `wrong_code` (that needs the code it
 * should be), so it opens an `other` dispute the reviewer reads from the note.
 */
const GROUNDS_TO_KIND: Record<string, DisputeKind> = {
  wrong_carrier: "wrong_carrier",
  violation_not_committed: "not_committed",
  citation_dismissed: "citation",
  data_entry_error: "other",
  duplicate_inspection: "duplicate_inspection",
  wrong_driver: "other",
  other: "other",
};

export const challengeDisputeKind = (grounds: string): DisputeKind =>
  GROUNDS_TO_KIND[grounds] ?? "other";

/**
 * The `POST /safety/disputes` body for a row's challenge. The line is always
 * sent; for a whole-inspection kind (not ours) the server contests every line.
 */
export function challengeRequest(
  row: Pick<PointsTableRow, "inspectionUuid" | "violationUuid">,
  grounds: string,
  note: string,
) {
  return {
    inspection_uuid: row.inspectionUuid,
    violation_uuids: row.violationUuid ? [row.violationUuid] : [],
    kind: challengeDisputeKind(grounds),
    note: note.trim(),
  };
}

/* --------------------------------------------------------------- crashes */

const CPDP_CHIPS: Record<string, RecordChip> = {
  not_eligible: { label: "Not eligible", tone: "neutral" },
  wait_for_fmcsa: { label: "Waiting for FMCSA", tone: "neutral" },
  eligible: { label: "Eligible for review", tone: "attention" },
  drafted: { label: "Review drafted", tone: "info" },
  filed: { label: "Review filed", tone: "info" },
  not_preventable: { label: "Not preventable", tone: "success" },
  preventable: { label: "Found preventable", tone: "danger" },
};

/** `cpdp_status` → the crash's preventability chip; null = "Not reviewed". */
export const cpdpChip = (status: string | null | undefined): RecordChip =>
  (status && CPDP_CHIPS[status]) || {
    label: status ? humanize(status) : "Not reviewed",
    tone: "neutral",
  };

/** "Tow-away" / "Injury" / "Fatal" — the crash's severity word. */
export const crashSeverityLabel = (
  row: Pick<CompanyCrashRow, "fatalities" | "injuries" | "tow_away">,
): string => {
  if ((row.fatalities ?? 0) > 0) return "Fatal";
  if ((row.injuries ?? 0) > 0) return "Injury";
  if (row.tow_away) return "Tow-away";
  return "Crash";
};

/** "Columbus, OH" / "OH" / "". */
export const crashPlace = (row: Pick<CompanyCrashRow, "city" | "state" | "location">): string =>
  [row.city || row.location, row.state].filter(Boolean).join(", ");

/** What a crash row offers: the dispute it's in, the request, or why not. */
export type CrashAction =
  | { kind: "dispute"; dispute: DisputeRefView }
  | { kind: "request"; crashUuid: string }
  | { kind: "none"; reason: string | null };

export function crashAction(row: CompanyCrashRow, canWrite: boolean): CrashAction {
  const dispute = readDisputeRef(row.dispute);
  if (dispute) return { kind: "dispute", dispute };
  if (row.preventability_available && row.crash_uuid && canWrite)
    return { kind: "request", crashUuid: row.crash_uuid };
  return { kind: "none", reason: row.preventability_unavailable_reason ?? null };
}

/* -------------------------------------------------------- summary cards */

/** "56%"; "—" unknown. Rates arrive as percents. */
export const formatRate = (value: number | null | undefined): string =>
  typeof value === "number" && Number.isFinite(value) ? `${Math.round(value * 10) / 10}%` : "—";

export interface SummaryCardData {
  label: string;
  value: string;
  sub?: string;
}

/** The 5 count cards from `overview.inspections` (FMCSA's 24-month window). */
export function inspectionSummaryCards(
  s: InspectionWindowSummary | null | undefined,
): SummaryCardData[] {
  if (!s) return [];
  const clean = s.clean_inspections ?? Math.max(0, s.inspections - s.with_violations);
  return [
    {
      label: "Inspections · 24 months",
      value: String(s.inspections),
      sub: `${s.with_violations} with violations`,
    },
    {
      label: "Clean inspection rate",
      value: formatRate(s.clean_rate),
      sub: `${clean} of ${s.inspections} inspections clean`,
    },
    {
      label: "Violations",
      value: String(s.violations),
      sub: `Across ${s.with_violations} ${s.with_violations === 1 ? "inspection" : "inspections"}`,
    },
    {
      label: "Driver out-of-service rate",
      value: formatRate(s.driver_out_of_service_rate),
      sub: `${s.driver_out_of_service} of ${s.driver_inspections} driver inspections`,
    },
    {
      label: "Vehicle out-of-service rate",
      value: formatRate(s.vehicle_out_of_service_rate),
      sub: `${s.vehicle_out_of_service} of ${s.vehicle_inspections} vehicle inspections`,
    },
  ];
}

/** The 4 crash count cards from `overview.crashes`. */
export function crashSummaryCards(s: CrashWindowSummary | null | undefined): SummaryCardData[] {
  return [
    { label: "Total crashes", value: String(s?.crashes ?? 0) },
    { label: "Fatal", value: String(s?.fatal_crashes ?? 0) },
    { label: "Injury", value: String(s?.injury_crashes ?? 0) },
    { label: "Tow-away", value: String(s?.tow_away_crashes ?? 0) },
  ];
}
