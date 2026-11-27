/**
 * Usage reports and the audit export — pure helpers for the Reports tab
 * (`docs/guides/fleet/05-insurance-notices-and-reports.md`): labels, the
 * period the "Generate report" form starts from, the policy years of the
 * audit export, file names and the ACORD 129 layout of a report's rows.
 */
import type {
  AcordField,
  InsurancePolicyRead,
  PolicyRead,
  ReportRead,
  ReportSendIn,
} from "@/shared/api/generated/models";
import {
  formatDate,
  formatMiles,
  formatMoney,
  parseIsoDate,
  toIsoDate,
  capitalize,
} from "@/shared/lib/format";

import type { InsuranceTone, ReportFrequency } from "../model/types";

// ── Labels ──────────────────────────────────────────────────────────────────

/** Where a report's (or a row's) miles came from. `mixed` = the rows differ. */
const MILES_SOURCE_LABEL: Record<string, string> = {
  eld: "from ELD",
  odometer: "from fuel odometer",
  mixed: "mixed",
  ifta: "from IFTA",
};

export const milesSourceLabel = (source: string | null | undefined): string | null =>
  source ? (MILES_SOURCE_LABEL[source] ?? source) : null;

export const REPORT_STATUS: Record<string, { label: string; tone: InsuranceTone }> = {
  generated: { label: "Generated", tone: "info" },
  sent: { label: "Sent", tone: "info" },
  endorsement_received: { label: "Endorsement received", tone: "warn" },
  invoiced: { label: "Invoiced", tone: "warn" },
  reconciled: { label: "Reconciled", tone: "ok" },
};

export const reportStatusOf = (status: string) =>
  REPORT_STATUS[status] ?? { label: status, tone: "muted" as const };

/** "Progressive · Physical damage · PD-1". */
export const reportCoverageLabel = (coverage: ReportRead["coverage"]): string =>
  coverage
    ? [coverage.insurer, coverage.label, coverage.policy_number].filter(Boolean).join(" · ")
    : "";

/**
 * "Nirvana · NV-1": the policy a report belongs to, falling back to its
 * coverage for a report with no policy, and "—" when neither is left.
 */
export const reportPolicyLabel = (report: Pick<ReportRead, "policy" | "coverage">): string => {
  const { policy, coverage } = report;
  const parts = policy
    ? [policy.insurer_name, policy.policy_number]
    : [coverage?.insurer, coverage?.policy_number];
  return parts.filter(Boolean).join(" · ") || "—";
};

// ── What can be done with a report ─────────────────────────────────────────

/** Past these two the insurer has billed: the backend refuses a rebuild (409). */
const NOT_BILLED_STATUSES: readonly string[] = ["generated", "sent"];

/** The insurer has billed this period, so generating it again is refused. */
export const isReportBilled = (status: string): boolean => !NOT_BILLED_STATUSES.includes(status);

/** The backend's own sentence, shown before the request would be refused. */
export const REPORT_ALREADY_BILLED_MESSAGE =
  "The insurer already billed this period. Its report can't be rebuilt.";

const hasBilledNumbers = (
  report: Pick<ReportRead, "billed_units" | "billed_miles" | "billed_amount">,
): boolean =>
  report.billed_units != null || report.billed_miles != null || report.billed_amount != null;

export interface ReportActions {
  send: boolean;
  recordBilled: boolean;
  reconcile: boolean;
  downloadPdf: boolean;
  downloadDrivers: boolean;
}

/**
 * Which buttons a report shows. `ReportRead` has no `actions`, so this mirrors
 * the backend's guards (`services/reports.py`):
 * - Send needs the coverage, whose kind and contact the email is built from.
 * - Billed numbers: refused while `generated` and once `reconciled`.
 * - Reconcile: only from `endorsement_received` / `invoiced`, and only when a
 *   number was entered (the backend checks the status alone, so a file with no
 *   numbers would pass it with nothing to compare).
 * - PDF: built from the coverage too, so the backend fails without one (CSV doesn't need it).
 * - The driver schedule: its own permission, and a report that has one.
 */
export function reportActions(
  report: Pick<
    ReportRead,
    | "status"
    | "coverage"
    | "drivers_on_schedule"
    | "billed_units"
    | "billed_miles"
    | "billed_amount"
  >,
  { canManage, canReadDrivers }: { canManage: boolean; canReadDrivers: boolean },
): ReportActions {
  const { status } = report;
  return {
    send: canManage && Boolean(report.coverage),
    recordBilled: canManage && status !== "generated" && status !== "reconciled",
    reconcile:
      canManage &&
      (status === "endorsement_received" || status === "invoiced") &&
      hasBilledNumbers(report),
    downloadPdf: Boolean(report.coverage),
    downloadDrivers: canReadDrivers && report.drivers_on_schedule != null,
  };
}

// ── Billed numbers ─────────────────────────────────────────────────────────

export const REPORT_DIFFERENCE_LABEL: Record<string, string> = {
  units: "Units",
  miles: "Miles",
};

/** "+1" / "-1,000.5" / "0" / "—": the sign says which way the insurer's number moved. */
export function formatReportDifference(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  const text = amount.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return amount > 0 ? `+${text}` : text;
}

/** "1,234.5" / "—" for a reported or billed quantity. */
export function formatReportQuantity(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? amount.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : String(value);
}

export const RECONCILE_OUTCOME_LABEL: Record<string, string> = {
  accepted: "Accepted the bill",
  task: "Asked the agent to fix the bill",
};

export const reconcileOutcomeLabel = (outcome: string | null | undefined): string | null =>
  outcome ? (RECONCILE_OUTCOME_LABEL[outcome] ?? outcome) : null;

// ── Sending ────────────────────────────────────────────────────────────────

type RecipientPolicy = Pick<
  PolicyRead,
  "report_recipient_email" | "notice_contact_name" | "notice_contact_email"
>;
type RecipientCoverage = Pick<
  InsurancePolicyRead,
  "notice_contact_name" | "notice_contact_email" | "claims_email"
>;

const contactLabel = (name: string | null | undefined, email: string): string =>
  name ? `${name} <${email}>` : email;

/**
 * Who a blank "To" goes to: the policy's report recipient, else the notice
 * contact, else the coverage's claims email. Null when nobody is known.
 */
export function reportDefaultRecipient(
  policy: RecipientPolicy | null | undefined,
  coverage: RecipientCoverage | null | undefined,
): string | null {
  if (policy?.report_recipient_email) return policy.report_recipient_email;
  if (coverage?.notice_contact_email) {
    return contactLabel(coverage.notice_contact_name, coverage.notice_contact_email);
  }
  if (policy?.notice_contact_email) {
    return contactLabel(policy.notice_contact_name, policy.notice_contact_email);
  }
  return coverage?.claims_email ?? null;
}

/**
 * The send request. `include_drivers` is always stated: left out it means the
 * policy's setting, which answers 403 for someone without the driver-schedule
 * permission, so they send `false` and the report still goes out.
 */
export function reportSendBody({
  to,
  includeDrivers,
  canSendDrivers,
}: {
  to: readonly string[];
  includeDrivers: boolean;
  canSendDrivers: boolean;
}): ReportSendIn {
  return {
    ...(to.length > 0 ? { to: [...to] } : {}),
    include_drivers: canSendDrivers && includeDrivers,
  };
}

/** The picker label of a coverage row (insurance policy). */
export const coverageOptionLabel = (
  coverage: Pick<InsurancePolicyRead, "insurer_name" | "kind" | "policy_number">,
  kindLabel: (kind: string) => string,
): string =>
  [coverage.insurer_name, kindLabel(coverage.kind), coverage.policy_number]
    .filter(Boolean)
    .join(" · ");

// ── Periods ────────────────────────────────────────────────────────────────

const lastDayOfMonth = (year: number, monthIndex: number) =>
  new Date(year, monthIndex + 1, 0).getDate();

/**
 * The period that closed last before `today` — the previous calendar month,
 * or the previous calendar quarter for a quarterly coverage. The backend's
 * job builds exactly this period on its own; the form prefills it so a
 * manual run (a re-generate, or a period the job missed) starts there.
 */
export function lastClosedPeriod(
  frequency: ReportFrequency | string | null | undefined,
  today: Date,
): { start: string; end: string } {
  const year = today.getFullYear();
  const month = today.getMonth();
  if (frequency === "quarterly") {
    const quarterStart = Math.floor(month / 3) * 3;
    const start = new Date(year, quarterStart - 3, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 3, 0);
    return { start: toIsoDate(start), end: toIsoDate(end) };
  }
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

/** "September 2026", "Q3 2026", else "Sep 3, 2026 – Oct 2, 2026". */
export function reportPeriodLabel(start: string, end: string): string {
  const from = parseIsoDate(start);
  const to = parseIsoDate(end);
  if (!from || !to) return `${formatDate(start)} – ${formatDate(end)}`;
  const wholeMonths =
    from.getDate() === 1 && to.getDate() === lastDayOfMonth(to.getFullYear(), to.getMonth());
  const months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth() + 1;
  if (wholeMonths && months === 1) {
    return from.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  if (wholeMonths && months === 3 && from.getMonth() % 3 === 0) {
    return `Q${from.getMonth() / 3 + 1} ${from.getFullYear()}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

/** The list filter for reports of exactly this period. */
export const reportPeriodFilters = (start: string, end: string): string =>
  JSON.stringify({ period_start: { $eq: start }, period_end: { $eq: end } });

/**
 * The report generating this coverage's period would replace. There is one
 * report per policy and period, so another coverage of the same policy counts.
 */
export const findReportForPeriod = (
  reports: readonly ReportRead[],
  coverage: Pick<InsurancePolicyRead, "uuid" | "policy_uuid">,
  start: string,
  end: string,
): ReportRead | null =>
  reports.find(
    (report) =>
      (coverage.policy_uuid
        ? report.policy?.uuid === coverage.policy_uuid
        : report.coverage?.uuid === coverage.uuid) &&
      report.period_start === start &&
      report.period_end === end,
  ) ?? null;

/** Reports are built only for a coverage with a basis (units / miles / both) and the units it covers. */
export const canReportOn = (
  coverage: Pick<InsurancePolicyRead, "report_basis" | "covers_units">,
): boolean => Boolean(coverage.report_basis) && Boolean(coverage.covers_units);

/** The audit export needs only `covers_units` (422 otherwise). */
export const canAuditExport = (coverage: Pick<InsurancePolicyRead, "covers_units">): boolean =>
  Boolean(coverage.covers_units);

// ── Policy years (audit export) ─────────────────────────────────────────────

/**
 * The first day of the policy year that starts in `year`: the month and day
 * of `effective_from`, else January 1 (Feb 29 falls back to Feb 28).
 */
export function policyYearStart(effectiveFrom: string | null | undefined, year: number): string {
  const from = effectiveFrom ? parseIsoDate(effectiveFrom) : undefined;
  if (!from) return `${year}-01-01`;
  const month = from.getMonth();
  const day = Math.min(from.getDate(), lastDayOfMonth(year, month));
  return toIsoDate(new Date(year, month, day));
}

/** The last day of that policy year (the day before the next one starts). */
export function policyYearEnd(effectiveFrom: string | null | undefined, year: number): string {
  const next = parseIsoDate(policyYearStart(effectiveFrom, year + 1))!;
  return toIsoDate(new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1));
}

/** The policy year `today` falls in, as its starting calendar year. */
export function currentPolicyYear(effectiveFrom: string | null | undefined, today: Date): number {
  const year = today.getFullYear();
  return toIsoDate(today) < policyYearStart(effectiveFrom, year) ? year - 1 : year;
}

/**
 * The policy years to offer, newest first: the current one and up to
 * `count - 1` before it, never before the coverage's `effective_from` year
 * nor 2000 (the endpoint's floor).
 */
export function policyYearOptions(
  effectiveFrom: string | null | undefined,
  today: Date,
  count = 6,
): { value: string; label: string }[] {
  const current = currentPolicyYear(effectiveFrom, today);
  const fromYear = effectiveFrom ? parseIsoDate(effectiveFrom)?.getFullYear() : undefined;
  const floor = Math.max(2000, fromYear ?? 2000);
  const options: { value: string; label: string }[] = [];
  for (let year = current; year > current - count && year >= floor; year -= 1) {
    options.push({ value: String(year), label: policyYearLabel(effectiveFrom, year) });
  }
  return options;
}

/** "2026 (Jan 1, 2026 – Dec 31, 2026)". */
export const policyYearLabel = (effectiveFrom: string | null | undefined, year: number): string =>
  `${year} (${formatDate(policyYearStart(effectiveFrom, year))} – ${formatDate(
    policyYearEnd(effectiveFrom, year),
  )})`;

// ── File names ──────────────────────────────────────────────────────────────

const slug = (value: string | null | undefined): string =>
  (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** `usage-report-progressive-pd-1-2026-09-01_2026-09-30.csv`. */
export const reportFilename = (report: ReportRead, extension: "csv" | "pdf"): string =>
  [
    "usage-report",
    slug(report.coverage?.insurer ?? report.policy?.insurer_name),
    slug(report.coverage?.policy_number ?? report.policy?.policy_number) ||
      slug(report.coverage?.label),
    `${report.period_start}_${report.period_end}`,
  ]
    .filter(Boolean)
    .join("-") + `.${extension}`;

/** `driver-schedule-nirvana-nv-1-2026-09-01_2026-09-30.csv`. */
export const driverScheduleFilename = (report: ReportRead): string =>
  [
    "driver-schedule",
    slug(report.policy?.insurer_name ?? report.coverage?.insurer),
    slug(report.policy?.policy_number ?? report.coverage?.policy_number),
    `${report.period_start}_${report.period_end}`,
  ]
    .filter(Boolean)
    .join("-") + ".csv";

/** `audit-export-progressive-pd-1-2026.csv`. */
export const auditExportFilename = (
  coverage: Pick<InsurancePolicyRead, "insurer_name" | "policy_number" | "kind">,
  year: number | string,
): string =>
  [
    "audit-export",
    slug(coverage.insurer_name),
    slug(coverage.policy_number) || slug(coverage.kind),
    String(year),
  ]
    .filter(Boolean)
    .join("-") + ".csv";

// ── Report rows (ACORD 129 order + usage columns) ───────────────────────────

/** The ACORD 129 order, for when `GET /acord-fields` hasn't answered (labels from the keys). */
export const ACORD_FIELD_KEYS = [
  "vin",
  "year",
  "make",
  "model",
  "body_type",
  "gross_vehicle_weight",
  "garaging_address",
  "garaging_zip",
  "registration_state",
  "radius_miles",
  "use",
  "cost_new",
  "stated_value",
  "coverage",
  "deductible",
  "effective_date",
  "lienholder_name",
  "lienholder_address",
  "unit_number",
] as const;

/** What usage rows add after the ACORD columns (`fleet_dates_fallback` folds into "Dates from"). */
export const USAGE_ROW_FIELDS: readonly AcordField[] = [
  { key: "on_date", label: "On" },
  { key: "off_date", label: "Off" },
  { key: "dates_from", label: "Dates from" },
  { key: "unit_days", label: "Unit-days" },
  { key: "miles", label: "Miles" },
  { key: "miles_source", label: "Miles from" },
];

const keyLabel = (key: string) => {
  const words = key.replace(/_/g, " ");
  return capitalize(words);
};

/** The columns of a report's rows table: the ACORD fields in their order, then the usage columns. */
export function reportRowColumns(acordFields: readonly AcordField[] | undefined): AcordField[] {
  const acord =
    acordFields && acordFields.length > 0
      ? acordFields
      : ACORD_FIELD_KEYS.map((key) => ({ key, label: keyLabel(key) }));
  const usageKeys = new Set(USAGE_ROW_FIELDS.map((field) => field.key));
  return [...acord.filter((field) => !usageKeys.has(field.key)), ...USAGE_ROW_FIELDS];
}

const DATE_KEYS = new Set(["on_date", "off_date", "effective_date"]);
const MONEY_KEYS = new Set(["cost_new", "stated_value", "deductible"]);
const DATES_FROM_LABEL: Record<string, string> = {
  notice: "Notice",
  schedule: "Vehicle schedule",
  fleet: "Fleet records",
};

/** One cell of a report row, as text ("—" when empty). */
export function formatReportRowValue(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value === null || value === undefined || value === "") return "—";
  if (DATE_KEYS.has(key) && typeof value === "string") return formatDate(value);
  if (MONEY_KEYS.has(key) && (typeof value === "string" || typeof value === "number")) {
    return formatMoney(value);
  }
  if (key === "miles" && (typeof value === "string" || typeof value === "number")) {
    return formatMiles(value);
  }
  if (key === "miles_source" && typeof value === "string") {
    return milesSourceLabel(value) ?? "—";
  }
  if (key === "dates_from" && typeof value === "string") {
    const label = DATES_FROM_LABEL[value] ?? value;
    // No notice / schedule date for the unit: its fleet dates stood in.
    return row.fleet_dates_fallback === true ? `${label} (fallback)` : label;
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return value.toLocaleString("en-US");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** A row's key for React: VIN + unit number + on date, else its index. */
export const reportRowKey = (row: Record<string, unknown>, index: number): string =>
  [row.vin, row.unit_number, row.on_date, index].map((part) => String(part ?? "")).join("|");

/** "1,234 mi · from ELD" / "—" for a report's miles cell. */
export function reportMilesLabel(report: Pick<ReportRead, "miles" | "miles_source">): {
  miles: string;
  source: string | null;
} {
  return { miles: formatMiles(report.miles), source: milesSourceLabel(report.miles_source) };
}

// ── Sorting ─────────────────────────────────────────────────────────────────

/**
 * column.id → backend sort field. The reports list sorts by `period_start`,
 * `period_end`, `created_at` and `sent_at` (backend answer 7); the Period
 * column sorts by its start, the Status column by when the report was sent.
 * Only what `query-config.sortable` lists becomes sortable.
 */
export const REPORT_SORT_FIELDS: Record<string, string> = {
  period: "period_start",
  status: "sent_at",
};

/** Newest period first. */
export const DEFAULT_REPORTS_SORT = "period_start:desc";

/**
 * The `sort` the reports list sends: the picked column, else newest period
 * first (once query-config lists `period_start`), else the server's order.
 */
export function reportsSortParam(
  picked: string | undefined,
  sortable: readonly string[] | undefined,
): string | undefined {
  if (picked) return picked;
  return sortable?.includes("period_start") ? DEFAULT_REPORTS_SORT : undefined;
}
