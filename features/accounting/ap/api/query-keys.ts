/**
 * Accounting — Accounts Payable (driver payroll) TanStack Query key factories.
 *
 * Public contract of the `accounting/ap` feature: external code may import only
 * these factories to invalidate the cache without pulling in UI or hooks.
 *
 * First segment is always `["accounting", "ap", <domain>]`; the scope key
 * (`useScopeKey()`: `<orgUuid>|all` / `<orgUuid>|a,b`, or `"none"`) follows so a
 * change of organization or company selection never reuses another scope's
 * cache — detail and child keys included: a row outside the selection is a
 * 404, never the cached copy. A zero-argument `root()` is the cross-scope
 * prefix for writes that reshape rows they do not hold the scope of.
 */

import type { QueryScope } from "@/shared/api/create-query-keys";

/** Payroll runs (top-level settlement batch per pay period). */
export const apPayrollRunsKeys = {
  all: (scopeKey: QueryScope) => ["accounting", "ap", "payroll-runs", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...apPayrollRunsKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apPayrollRunsKeys.lists(scopeKey), params] as const,
  detail: (scopeKey: QueryScope, runUuid: string) =>
    [...apPayrollRunsKeys.all(scopeKey), "detail", runUuid] as const,
  totals: (scopeKey: QueryScope, runUuid: string) =>
    [...apPayrollRunsKeys.all(scopeKey), "totals", runUuid] as const,
  /** Prefix matching every eligible-trips query of the scope (any params). */
  eligibleTripsAll: (scopeKey: QueryScope) =>
    [...apPayrollRunsKeys.all(scopeKey), "eligible-trips"] as const,
  /** Eligible trips for a candidate period (create-run preview). */
  eligibleTrips: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apPayrollRunsKeys.eligibleTripsAll(scopeKey), params] as const,
  /** Drivers selectable when adding to a draft run. */
  driverOptions: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apPayrollRunsKeys.all(scopeKey), "driver-options", params] as const,
};

/** Driver payroll lines (per-driver settlement inside a run). */
export const apDriverPayrollLinesKeys = {
  all: (scopeKey: QueryScope) =>
    ["accounting", "ap", "driver-payroll-lines", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...apDriverPayrollLinesKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apDriverPayrollLinesKeys.lists(scopeKey), params] as const,
  detail: (scopeKey: QueryScope, dplUuid: string) =>
    [...apDriverPayrollLinesKeys.all(scopeKey), "detail", dplUuid] as const,
  totals: (scopeKey: QueryScope, dplUuid: string) =>
    [...apDriverPayrollLinesKeys.all(scopeKey), "totals", dplUuid] as const,
};

/** Driver balances (per-driver running balance; AP domain). */
export const apDriverBalancesKeys = {
  /**
   * Shared prefix for **every** driver-balance query of every scope (lists,
   * detail, summary, per-driver aggregates). Invalidate this after an action
   * that moves balances server-side (settle/recall/un-review/void).
   */
  root: () => ["accounting", "ap", "driver-balances"] as const,
  all: (scopeKey: QueryScope) => [...apDriverBalancesKeys.root(), scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...apDriverBalancesKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apDriverBalancesKeys.lists(scopeKey), params] as const,
  detail: (scopeKey: QueryScope, balanceUuid: string) =>
    [...apDriverBalancesKeys.all(scopeKey), "detail", balanceUuid] as const,
  /** Drivers with outstanding balances, aggregated per driver. */
  driversList: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apDriverBalancesKeys.all(scopeKey), "drivers", params] as const,
  /** Vendors with outstanding balances, aggregated per vendor. */
  vendorsList: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apDriverBalancesKeys.all(scopeKey), "vendors", params] as const,
  /** Aggregate totals across all balances (optionally by status). */
  summary: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apDriverBalancesKeys.all(scopeKey), "summary", params] as const,
};

/** Submissions (delivery of a source artifact to a recipient; AP domain). */
export const apSubmissionsKeys = {
  /** Every scope's submissions — the cross-scope invalidation prefix. */
  root: () => ["accounting", "ap", "submissions"] as const,
  all: (scopeKey: QueryScope) => [...apSubmissionsKeys.root(), scopeKey ?? "none"] as const,
  /** The single submission for a (source, recipient) pair. */
  lookup: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apSubmissionsKeys.all(scopeKey), "lookup", params] as const,
  /** Dispute ops queue. */
  disputes: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apSubmissionsKeys.all(scopeKey), "disputes", params] as const,
};

// ── Phase 3: settlement child-line key factories ──────────────────────────────
// Each is scoped by the scope key and its parent driver-payroll-line (dpl) so
// a mutation can invalidate exactly that settlement's list. Owners: do NOT
// edit these once a section is in flight — they're the shared contract
// between sections.

/** Load lines (trips attached to a settlement). */
export const apLoadLinesKeys = {
  all: (scopeKey: QueryScope, dplUuid: string) =>
    ["accounting", "ap", "load-lines", scopeKey ?? "none", dplUuid] as const,
  list: <TParams>(scopeKey: QueryScope, dplUuid: string, params: TParams) =>
    [...apLoadLinesKeys.all(scopeKey, dplUuid), "list", params] as const,
  detail: (scopeKey: QueryScope, dplUuid: string, pllUuid: string) =>
    [...apLoadLinesKeys.all(scopeKey, dplUuid), "detail", pllUuid] as const,
};

/** Charge lines (money charged FROM the driver — advances / recurring /
 * penalties / other). Scoped by parent settlement uuid so a mutation can
 * invalidate exactly that section's list. */
export const apChargeLinesKeys = {
  /** Domain-wide prefix — invalidate when a sweep may raise lines on any settlement. */
  root: () => ["accounting", "ap", "charge-lines"] as const,
  all: (scopeKey: QueryScope, dplUuid: string) =>
    [...apChargeLinesKeys.root(), scopeKey ?? "none", dplUuid] as const,
  list: <TParams>(scopeKey: QueryScope, dplUuid: string, params: TParams) =>
    [...apChargeLinesKeys.all(scopeKey, dplUuid), "list", params] as const,
  detail: (scopeKey: QueryScope, dplUuid: string, lineUuid: string) =>
    [...apChargeLinesKeys.all(scopeKey, dplUuid), "detail", lineUuid] as const,
};

/** Pay lines (money paid TO the driver — bonuses / reimbursements / other). */
export const apPayLinesKeys = {
  all: (scopeKey: QueryScope, dplUuid: string) =>
    ["accounting", "ap", "pay-lines", scopeKey ?? "none", dplUuid] as const,
  list: <TParams>(scopeKey: QueryScope, dplUuid: string, params: TParams) =>
    [...apPayLinesKeys.all(scopeKey, dplUuid), "list", params] as const,
  detail: (scopeKey: QueryScope, dplUuid: string, lineUuid: string) =>
    [...apPayLinesKeys.all(scopeKey, dplUuid), "detail", lineUuid] as const,
};

/** Accessory lines (top-level per load+driver; included into a settlement). */
export const apAccessoryLinesKeys = {
  all: (scopeKey: QueryScope) =>
    ["accounting", "ap", "accessory-lines", scopeKey ?? "none"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...apAccessoryLinesKeys.all(scopeKey), "list", params] as const,
  detail: (scopeKey: QueryScope, lineUuid: string) =>
    [...apAccessoryLinesKeys.all(scopeKey), "detail", lineUuid] as const,
};

/** Installments — the planned repayment / accrual schedule behind a driver balance. */
export const apInstallmentsKeys = {
  /** Every installment read, scope-agnostic — for writes elsewhere (a balance
   * edit, a charge line) that reshape a schedule they don't hold the id of. */
  root: () => ["accounting", "ap", "installments"] as const,
  all: (scopeKey: QueryScope) => [...apInstallmentsKeys.root(), scopeKey ?? "none"] as const,
  forBalance: (scopeKey: QueryScope, balanceUuid: string) =>
    [...apInstallmentsKeys.all(scopeKey), "balance", balanceUuid] as const,
  includable: (scopeKey: QueryScope, driverUuid: string) =>
    [...apInstallmentsKeys.all(scopeKey), "includable", driverUuid] as const,
};

/**
 * The settlement a trip's money landed in (`GET /trips/{uuid}/settlement`).
 *
 * A trips-domain read, keyed under AP because only AP asks it: the load page's
 * Recalculate needs the driver payroll line behind a trip, and `features/loads`
 * may not reach into this feature to get it.
 */
export const apTripSettlementKeys = {
  all: (scopeKey: QueryScope) =>
    ["accounting", "ap", "trip-settlement", scopeKey ?? "none"] as const,
  forTrip: (scopeKey: QueryScope, tripUuid: string) =>
    [...apTripSettlementKeys.all(scopeKey), tripUuid] as const,
};
