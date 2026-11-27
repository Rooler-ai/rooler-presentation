import { formatStatedMoney, type SafetyTone } from "@/entities/safety";
import type {
  CargoClockRead,
  ClaimRead,
  ClaimsSummaryRead,
  QueryConfig,
} from "@/shared/api/generated/models";
import { capitalize, formatMoney } from "@/shared/lib/format";

import { CLAIM_DIRECTION_OPTIONS } from "../model/claim-create-form";
import {
  CLAIM_COMPANY_FAULT_FIELD,
  CLAIM_COMPANY_FAULT_OPTIONS,
  CLAIM_TYPE_ALL,
  CLAIM_TYPE_LABELS,
} from "../model/claims-board";
import {
  CARGO_CLOCK_CHIP_OPTIONS,
  getClaimStageColor,
  getClaimStageLabel,
} from "../model/status-config";

/**
 * The claim's next action, read off `ClaimRead` rather than by the generated
 * name: the backend has a `NextActionRead` per module (claims, inspections),
 * so the generated name changes whenever a second one appears.
 */
type NextActionRead = NonNullable<ClaimRead["next_action"]>;

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A bare `yyyy-mm-dd` (`next_action.date`) is a calendar day — built in local
 * time, or west of UTC it would show the day before. Datetimes parse as-is.
 */
const parseDay = (value: string): Date | null => {
  const m = DATE_ONLY.exec(value);
  const date = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const shortFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const longFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** "Oct 21", with the year when it isn't this year ("May 6, 2025"); "—" when missing. */
export const formatClaimShortDate = (
  value: string | null | undefined,
  now: Date = new Date(),
): string => {
  if (!value) return "—";
  const date = parseDay(value);
  if (!date) return "—";
  return date.getFullYear() === now.getFullYear()
    ? shortFormatter.format(date)
    : longFormatter.format(date);
};

/**
 * Whether a next-action date is a day before today (local calendar days) — the
 * Next column shows it in red.
 */
export const isPastClaimDay = (
  value: string | null | undefined,
  now: Date = new Date(),
): boolean => {
  if (!value) return false;
  const date = parseDay(value);
  if (!date) return false;
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return day.getTime() < today.getTime();
};

/** "Oct 21, 2026" — the Incident date column always carries the year. */
export const formatClaimLongDate = (value: string | null | undefined): string => {
  if (!value) return "—";
  const date = parseDay(value);
  return date ? longFormatter.format(date) : "—";
};

/** `filters` JSON for the type select; undefined for "All types". */
export const claimTypeFilters = (claimType: string): string | undefined =>
  claimType && claimType !== CLAIM_TYPE_ALL
    ? JSON.stringify({ claim_type: { $eq: claimType } })
    : undefined;

/** "auto_liability" / "Auto Liability" → "Auto liability". */
const sentenceCase = (value: string): string => {
  const words = value
    .replace(/[_\s]+/g, " ")
    .trim()
    .toLowerCase();
  return capitalize(words);
};

/** The Type column: Rooler's label, or a legacy free-text type ("accident") in sentence case. */
export const claimTypeLabel = (claimType: string | null | undefined): string => {
  const raw = claimType?.trim() ?? "";
  return raw ? (CLAIM_TYPE_LABELS[raw] ?? sentenceCase(raw)) : "—";
};

const DIRECTION_LABELS: Record<string, string> = Object.fromEntries(
  CLAIM_DIRECTION_OPTIONS.map(({ value, label }) => [value, label]),
);

/** The Direction column, in the create form's words ("Claimed against us", "Our own loss"…). */
export const claimDirectionLabel = (direction: string | null | undefined): string =>
  direction ? (DIRECTION_LABELS[direction] ?? sentenceCase(direction)) : "—";

/** Part 3 S3's coverage kind (handoff 12 §7) — physical damage splits truck / trailer. */
const COVERAGE_KIND_LABELS: Record<string, string> = {
  auto_liability: "Auto liability",
  physical_damage_truck: "Physical damage (truck)",
  physical_damage_trailer: "Physical damage (trailer)",
  cargo: "Cargo",
  trailer_interchange: "Trailer interchange",
};

/** The Coverage column: null for a driver injury or a claim added before Rooler asked. */
export const claimCoverageKindLabel = (coverageKind: string | null | undefined): string =>
  coverageKind ? (COVERAGE_KIND_LABELS[coverageKind] ?? sentenceCase(coverageKind)) : "—";

const isOpen = (claim: Pick<ClaimRead, "closed_at">) => !claim.closed_at;

export interface ClaimMoneyValue {
  value: string;
  /** False for "Not stated" / "—": no figure, so the cell reads it as a blank. */
  stated: boolean;
}

export interface ClaimMoneyCells {
  claimed: ClaimMoneyValue;
  recovering: ClaimMoneyValue;
  netCost: ClaimMoneyValue;
}

const moneyValue = (value: string | null | undefined, notStated: boolean): ClaimMoneyValue => {
  const stated = value !== null && value !== undefined && value !== "";
  return {
    value: notStated ? formatStatedMoney(value ?? null) : formatMoney(value),
    stated,
  };
};

/**
 * The money figures. Claimed: "Not stated", never $0, while nothing is in
 * writing. To recover: what a recovery claim is after ("Not stated" before its
 * items exist); the other directions have none. Net cost: paid out − received −
 * charged to the driver — only once the claim is closed; an open claim's is
 * still moving, so it reads "—".
 */
export const claimMoneyCells = (
  claim: Pick<
    ClaimRead,
    "direction" | "amount_claimed" | "amount_recovering" | "net_cost" | "closed_at"
  >,
): ClaimMoneyCells => ({
  claimed: moneyValue(claim.amount_claimed, true),
  recovering: moneyValue(claim.amount_recovering, claim.direction === "recovery"),
  netCost: claim.closed_at ? moneyValue(claim.net_cost, false) : { value: "—", stated: false },
});

export interface ClaimAmountCell extends ClaimMoneyValue {
  /** "Paid by workers' comp" (injury), "To recover", "Claimed". */
  label: string | null;
}

/**
 * The Amount column (handoff 30): the row's `amount` — our cost on a driver
 * injury, what we're recovering on a recovery claim, else the amount claimed —
 * with the server's `amount_label` under it. "Not stated" while there is none.
 */
export const claimAmountCell = (
  claim: Pick<ClaimRead, "amount" | "amount_label">,
): ClaimAmountCell => ({
  ...moneyValue(claim.amount, true),
  label: claim.amount_label?.trim() || null,
});

export interface ClaimLastContactView {
  label: string;
  /** No outside contact for the company's days: the line reads as a warning. */
  overdue: boolean;
}

/** The Next column's second line: the server's "Last contact Oct 12, call · 20 days". */
export const claimLastContact = (
  claim: Pick<ClaimRead, "last_contact_label" | "contact_overdue_days" | "closed_at">,
): ClaimLastContactView | null => {
  if (claim.closed_at) return null;
  const label = claim.last_contact_label?.trim();
  if (!label) return null;
  return { label, overdue: (claim.contact_overdue_days ?? 0) > 0 };
};

export interface ClaimStageBadge {
  label: string;
  /** Dot colour, from the claim stage palette (`CLAIM_STAGE_OPTIONS`). */
  color: string;
}

/**
 * The Stage column's dot + label: the server's `stage_label` (a claim with its
 * own stages shows its current one), coloured by the `stage` key as the other
 * claims tables colour it; a closed claim takes the Closed colour whatever its
 * key. Null when the claim has neither a stage nor a label.
 */
export const claimStageBadge = (
  claim: Pick<ClaimRead, "stage" | "stage_label" | "closed_at">,
): ClaimStageBadge | null => {
  const key = claim.stage ?? "";
  const label = claim.stage_label?.trim() || (key ? getClaimStageLabel(key) : "");
  if (!label) return null;
  return { label, color: getClaimStageColor(isOpen(claim) ? key : "closed") };
};

export interface ClaimIncidentFileLink {
  label: string;
  /** Company-less path; prefix with `companyHref`. */
  path: string;
}

const FILE_KIND_LABELS: Record<string, string> = {
  crash: "Crash file",
  cargo: "Cargo file",
  injury: "Injury file",
};

/**
 * The Incident file column: the crash's file when the claim came from a
 * crash, else the claim's own incident file. Null when it has neither — the
 * load is a column of its own.
 */
export const claimIncidentFileLink = (
  incident: ClaimRead["incident"],
): ClaimIncidentFileLink | null => {
  if (incident?.crash_uuid) {
    return { label: "Crash file", path: `/safety/crashes/${incident.crash_uuid}/file` };
  }
  if (incident?.file_uuid) {
    return {
      label: FILE_KIND_LABELS[incident.file_kind ?? ""] ?? "Incident file",
      path: `/safety/incident-files/${incident.file_uuid}`,
    };
  }
  return null;
};

/**
 * The row's next action: the computed one, else the stored copy. None once
 * the claim is closed — a stale stored copy may outlive the close, and the
 * Closed column dates it instead.
 */
export const claimNextAction = (
  claim: Pick<ClaimRead, "closed_at" | "next_action" | "next_action_date" | "next_action_text">,
): NextActionRead | null => {
  if (claim.closed_at) return null;
  if (claim.next_action) return claim.next_action;
  if (claim.next_action_date) {
    return { date: claim.next_action_date, text: claim.next_action_text ?? null };
  }
  return null;
};

export interface CargoClockView {
  /** The chip as a dot + label (`CARGO_CLOCK_CHIP_OPTIONS`); null once closed. */
  chip: { label: string; color: string } | null;
  line: string | null;
}

/** The 49 CFR 370 clock of a cargo claim; null when the claim has none. */
export const cargoClockView = (clock: CargoClockRead | null | undefined): CargoClockView | null => {
  if (!clock) return null;
  const chip = CARGO_CLOCK_CHIP_OPTIONS.find((option) => option.value === clock.chip);
  return {
    chip: chip ? { label: chip.label, color: chip.color } : null,
    line: clock.line?.trim() || null,
  };
};

export interface ClaimsSummaryCardView {
  key: string;
  label: string;
  value: string;
  sub: string;
  tone: SafetyTone;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The five summary cards (design §3); `now` sets "this year" (UTC, as the backend counts it). */
export const claimsSummaryCards = (
  summary: ClaimsSummaryRead,
  now: Date = new Date(),
): ClaimsSummaryCardView[] => [
  {
    key: "open",
    label: "Open claims",
    value: String(summary.open),
    sub: `${summary.open_cargo} cargo · ${summary.open_from_crashes} from crashes · ${summary.open_injury ?? 0} injury`,
    tone: "neutral",
  },
  {
    key: "claimed",
    label: "Claimed against you",
    value: formatMoney(summary.claimed_against_open),
    sub:
      summary.not_stated_count > 0
        ? `on open claims · ${summary.not_stated_count} not stated yet`
        : "on open claims",
    tone: "warning",
  },
  {
    key: "recovering",
    label: "You’re recovering",
    value: formatMoney(summary.recovering_open),
    sub: "from other drivers’ insurers",
    tone: "success",
  },
  {
    key: "net",
    label: "Net cost this year",
    value: formatMoney(summary.net_cost_ytd),
    sub: `on claims closed in ${now.getUTCFullYear()}`,
    tone: "neutral",
  },
  {
    key: "days",
    label: "Days to close",
    value:
      summary.avg_days_to_close_12m === null || summary.avg_days_to_close_12m === undefined
        ? "—"
        : String(summary.avg_days_to_close_12m),
    sub: `${plural(summary.closed_12m, "claim", "claims")} closed in the last 12 months`,
    tone: "neutral",
  },
];

/** "Downloaded claims.csv, 12 rows" — without the count when `X-Row-Count` is missing. */
export const claimsCsvToast = (filename: string, rowCount: number | null): string =>
  rowCount === null
    ? `Downloaded ${filename}`
    : `Downloaded ${filename}, ${plural(rowCount, "row", "rows")}`;

/**
 * A summary figure split for `StatTrendCard`, which fades the currency sign:
 * "$3,420" → `{ valuePrefix: "$", value: "3,420" }`, "-$12" keeps the minus on
 * the faded part; anything else ("—", "4") passes through.
 */
export const splitCurrencyFigure = (figure: string): { valuePrefix?: string; value: string } => {
  const match = /^(-?\$)(.+)$/.exec(figure);
  return match ? { valuePrefix: match[1], value: match[2] ?? "" } : { value: figure };
};

/** The older fault field the backend still lists; the claims list's own `company_fault` replaces it. */
const LEGACY_COMPANY_FAULT_FIELD = "incident_file.company_fault";

/**
 * The claims list's query-config with one fault filter: `company_fault` as a
 * choice of Not decided / At fault / Not at fault / Shared (the backend lists it
 * as free text), and the older `incident_file.company_fault` left out so the
 * panel doesn't offer the same filter twice.
 */
export const withClaimFaultFilter = (config: QueryConfig | undefined): QueryConfig | undefined => {
  if (!config) return config;
  const filterable = Object.fromEntries(
    Object.entries(config.filterable ?? {}).filter(([key]) => key !== LEGACY_COMPANY_FAULT_FIELD),
  );
  const fault = filterable[CLAIM_COMPANY_FAULT_FIELD];
  if (fault)
    filterable[CLAIM_COMPANY_FAULT_FIELD] = {
      ...fault,
      kind: "select",
      values: CLAIM_COMPANY_FAULT_OPTIONS,
      operators: fault.operators.length > 0 ? fault.operators : ["$eq"],
    };
  const quickFilters = config.quick_filters?.filter(
    (field) => field !== LEGACY_COMPANY_FAULT_FIELD,
  );
  return { ...config, filterable, ...(quickFilters ? { quick_filters: quickFilters } : {}) };
};
