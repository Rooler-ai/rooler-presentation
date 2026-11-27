import type { FuelTransactionRead } from "@/shared/api/generated/models";

/**
 * Attribution and chargeback are no longer enum columns. A purchase counts as
 * attributed once the matcher (or an operator) has pinned it to a driver, and
 * as charged once a driver balance exists for it — `charged` is the server's
 * flag for that. `billable` says who ends up bearing it.
 */
export const isFuelTransactionAttributed = (txn: FuelTransactionRead): boolean =>
  Boolean(txn.driver);

/**
 * A purchase with no company is UNASSIGNED — the card had no holder (or its
 * unit sat in the pool) on the purchase date, so nothing could file it. It is
 * visible org-wide whatever the selection says, and `/charge` and `/resolve`
 * answer 409 until `POST …/assign` files it; Void and the billable override
 * still work. Distinct from unattributed (a company, no driver).
 */
export const isFuelTransactionUnassigned = (txn: FuelTransactionRead): boolean =>
  txn.company == null;

export type FuelAttributionState = "unassigned" | "attributed" | "unattributed";

/** Unassigned wins: without a company there is no one to attribute to. */
export const fuelAttributionState = (txn: FuelTransactionRead): FuelAttributionState =>
  isFuelTransactionUnassigned(txn)
    ? "unassigned"
    : isFuelTransactionAttributed(txn)
      ? "attributed"
      : "unattributed";

export const FUEL_ATTRIBUTION_LABELS: Record<FuelAttributionState, string> = {
  unassigned: "Unassigned",
  attributed: "Attributed",
  unattributed: "Unattributed",
};

export const FUEL_ATTRIBUTION_ACCENTS: Record<FuelAttributionState, string> = {
  unassigned: "border-amber-500/40 text-amber-700 dark:text-amber-400",
  attributed: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
  unattributed: "border-rose-500/40 text-rose-700 dark:text-rose-400",
};

/** Chargeback outcome, read off `charged` + `billable`. */
export type FuelChargebackState = "charged" | "waived" | "pending";

export const fuelChargebackState = (txn: FuelTransactionRead): FuelChargebackState => {
  if (txn.charged) return "charged";
  return txn.billable ? "pending" : "waived";
};

export const FUEL_CHARGEBACK_LABELS: Record<FuelChargebackState, string> = {
  charged: "Charged",
  waived: "Company cost",
  pending: "Pending review",
};

export const FUEL_CHARGEBACK_ACCENTS: Record<FuelChargebackState, string> = {
  charged: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
  waived: "border-line text-label-tertiary",
  pending: "border-amber-500/40 text-amber-700 dark:text-amber-400",
};

/**
 * The chargeback override is tri-state on the wire (`billable_override`), so the
 * UI needs a string for a radio/select: `true` = bill the driver, `false` =
 * waive onto the company, `null` = follow the driver's contract. Read `billable`
 * separately — that's the computed effective answer, not the override.
 */
export type FuelOverrideValue = "contract" | "bill" | "waive";

export const overrideToValue = (override: boolean | null | undefined): FuelOverrideValue =>
  override === true ? "bill" : override === false ? "waive" : "contract";

export const valueToOverride = (value: FuelOverrideValue): boolean | null =>
  value === "bill" ? true : value === "waive" ? false : null;

export const FUEL_OVERRIDE_LABELS: Record<FuelOverrideValue, string> = {
  contract: "Follow the contract",
  bill: "Bill the driver",
  waive: "Waive — company pays",
};

/**
 * Toolbar views. Each names the `(field, operator)` pair its fragment needs, so
 * the table can check it against the endpoint's live `query-config` and hide
 * views the backend can't actually serve — the filterable set is runtime-only
 * (the OpenAPI spec types `filters` as an opaque JSON blob), so assuming would
 * mean shipping filters that silently return the wrong rows.
 */
export type FuelTransactionView = "all" | "unassigned" | "unattributed" | "pending" | "charged";

export type ViewDef = {
  label: string;
  /** `null` for the unfiltered view. */
  filter: Record<string, unknown> | null;
  /** Must all be supported by `query-config` for the view to be offered. */
  requires: { field: string; op: string }[];
};

export const FUEL_TRANSACTION_VIEWS: Record<FuelTransactionView, ViewDef> = {
  all: { label: "All purchases", filter: null, requires: [] },
  // The queue of purchases no company could be resolved for. The backend
  // filters it on the raw `company_id` column (`$isnull` / `$isnotnull` only —
  // `company.uuid $isnull` is unsupported), and its rows are the same under
  // every `?company=`: unassigned rows are org-wide until assigned.
  unassigned: {
    label: "Unassigned",
    filter: { company_id: { $isnull: true } },
    requires: [{ field: "company_id", op: "$isnull" }],
  },
  unattributed: {
    label: "Unattributed",
    filter: { "driver.uuid": { $isnull: true } },
    requires: [{ field: "driver.uuid", op: "$isnull" }],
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

export const FUEL_TRANSACTION_VIEW_ORDER: FuelTransactionView[] = [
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
export const parseFuelTransactionView = (raw: string | null | undefined): FuelTransactionView =>
  raw && (FUEL_TRANSACTION_VIEW_ORDER as readonly string[]).includes(raw)
    ? (raw as FuelTransactionView)
    : "all";
