import type { TollProvider, TollTransactionRead } from "@/shared/api/generated/models";

export const TOLL_PROVIDER_LABELS: Record<TollProvider, string> = {
  bestpass: "Bestpass",
  prepass: "PrePass",
};

/**
 * Attribution is derived, not stored. A toll is attributed once it is pinned to
 * a truck — matching is tag-first (the transponder's `device_number`) and falls
 * back to the photographed plate, and `POST /resolve` fixes the rest by naming
 * a truck. The driver follows from whoever held that truck at the crossing.
 *
 * Note the backend no longer distinguishes "no truck carries this plate" from
 * "several trucks share it": both now read as simply unattributed.
 */
export const isTollAttributed = (toll: TollTransactionRead): boolean => Boolean(toll.truck);

/**
 * A toll with no company is UNASSIGNED — neither its transponder nor its plate
 * resolved to a unit with a company on the crossing's day (an unregistered
 * device, a pool truck). It is visible org-wide whatever the selection says,
 * and `/charge` and `/resolve` answer 409 until `POST …/assign` files it; Void
 * and the billable override still work. Distinct from unattributed (a company,
 * no truck).
 */
export const isTollUnassigned = (toll: TollTransactionRead): boolean => toll.company == null;

export type TollAttributionState = "unassigned" | "attributed" | "unattributed";

/** Unassigned wins: without a company there is no one to attribute to. */
export const tollAttributionState = (toll: TollTransactionRead): TollAttributionState =>
  isTollUnassigned(toll) ? "unassigned" : isTollAttributed(toll) ? "attributed" : "unattributed";

export const TOLL_ATTRIBUTION_LABELS: Record<TollAttributionState, string> = {
  unassigned: "Unassigned",
  attributed: "Attributed",
  unattributed: "Unattributed",
};

export const TOLL_ATTRIBUTION_ACCENTS: Record<TollAttributionState, string> = {
  unassigned: "border-amber-500/40 text-amber-700 dark:text-amber-400",
  attributed: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
  unattributed: "border-rose-500/40 text-rose-700 dark:text-rose-400",
};

/** Chargeback outcome, read off `charged` + `billable`. */
export type TollChargebackState = "charged" | "waived" | "pending";

export const tollChargebackState = (toll: TollTransactionRead): TollChargebackState => {
  if (toll.charged) return "charged";
  return toll.billable ? "pending" : "waived";
};

export const TOLL_CHARGEBACK_LABELS: Record<TollChargebackState, string> = {
  charged: "Charged",
  waived: "Company cost",
  pending: "Pending review",
};

export const TOLL_CHARGEBACK_ACCENTS: Record<TollChargebackState, string> = {
  charged: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
  waived: "border-line text-label-tertiary",
  pending: "border-amber-500/40 text-amber-700 dark:text-amber-400",
};

/**
 * The chargeback override is tri-state on the wire (`billable_override`), so the
 * UI needs a string for a select: `true` = bill the driver, `false` = waive onto
 * the company, `null` = follow the driver's contract. Read `billable` separately
 * — that's the computed effective answer, not the override.
 */
export type TollOverrideValue = "contract" | "bill" | "waive";

export const overrideToValue = (override: boolean | null | undefined): TollOverrideValue =>
  override === true ? "bill" : override === false ? "waive" : "contract";

export const valueToOverride = (value: TollOverrideValue): boolean | null =>
  value === "bill" ? true : value === "waive" ? false : null;

export const TOLL_OVERRIDE_LABELS: Record<TollOverrideValue, string> = {
  contract: "Follow the contract",
  bill: "Bill the driver",
  waive: "Waive — company pays",
};

/**
 * Toolbar views. Each names the `(field, operator)` pairs its fragment needs so
 * the table can check them against the endpoint's live `query-config` and hide
 * views the backend can't serve — the filterable set is runtime-only, so a
 * hardcoded fragment could otherwise return the wrong rows silently.
 */
export type TollView = "all" | "unassigned" | "unattributed" | "pending" | "charged";

export type TollViewDef = {
  label: string;
  /** `null` for the unfiltered view. */
  filter: Record<string, unknown> | null;
  /** Must all be supported by `query-config` for the view to be offered. */
  requires: { field: string; op: string }[];
};

export const TOLL_VIEWS: Record<TollView, TollViewDef> = {
  all: { label: "All tolls", filter: null, requires: [] },
  // The queue of tolls no company could be resolved for. The backend filters
  // it on the raw `company_id` column (`$isnull` / `$isnotnull` only —
  // `company.uuid $isnull` is unsupported), and its rows are the same under
  // every `?company=`: unassigned rows are org-wide until assigned.
  unassigned: {
    label: "Unassigned",
    filter: { company_id: { $isnull: true } },
    requires: [{ field: "company_id", op: "$isnull" }],
  },
  unattributed: {
    label: "Unattributed",
    filter: { "truck.uuid": { $isnull: true } },
    requires: [{ field: "truck.uuid", op: "$isnull" }],
  },
  pending: {
    label: "Pending review",
    filter: { charged: { $eq: false }, billable: { $eq: true } },
    requires: [
      { field: "charged", op: "$eq" },
      { field: "billable", op: "$eq" },
    ],
  },
  charged: {
    label: "Charged",
    filter: { charged: { $eq: true } },
    requires: [{ field: "charged", op: "$eq" }],
  },
};

export const TOLL_VIEW_ORDER: TollView[] = [
  "all",
  "unassigned",
  "unattributed",
  "pending",
  "charged",
];

/**
 * The `?view=` param → a view; anything unknown (a stale link, a hand-typed
 * value) is "all". A known view the endpoint's query-config cannot serve still
 * falls back to "all" in the table, once the config is known.
 */
export const parseTollView = (raw: string | null | undefined): TollView =>
  raw && (TOLL_VIEW_ORDER as readonly string[]).includes(raw) ? (raw as TollView) : "all";
