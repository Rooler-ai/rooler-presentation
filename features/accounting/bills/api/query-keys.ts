/**
 * Accounting — Bills TanStack Query key factories (public contract of the slice).
 *
 * First segment is always `["accounting", "bills", <domain>]`; the scope key
 * (`useScopeKey()`, or `"none"`) follows so a change of organization or
 * company selection never reuses another scope's cache — a bill outside the
 * selection is a 404, never the cached copy. Child keys are scoped by the
 * scope key and the parent bill uuid.
 */

import type { QueryScope } from "@/shared/api/create-query-keys";

/** Bill batches (top-level, one per vendor). */
export const billsBatchesKeys = {
  all: (scopeKey: QueryScope) => ["accounting", "bills", "batches", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...billsBatchesKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...billsBatchesKeys.lists(scopeKey), params] as const,
  detail: (scopeKey: QueryScope, batchUuid: string) =>
    [...billsBatchesKeys.all(scopeKey), "detail", batchUuid] as const,
  /** Bills inside a batch. */
  bills: (scopeKey: QueryScope, batchUuid: string) =>
    [...billsBatchesKeys.all(scopeKey), "bills", batchUuid] as const,
  billsList: <TParams>(scopeKey: QueryScope, batchUuid: string, params: TParams) =>
    [...billsBatchesKeys.bills(scopeKey, batchUuid), params] as const,
  /** Candidate vendors for a period — the create screen's own picker, not persisted. */
  vendors: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...billsBatchesKeys.all(scopeKey), "vendors", params] as const,
};

/** A single bill (carries its children inline from GET). */
export const billsKeys = {
  all: (scopeKey: QueryScope) => ["accounting", "bills", "bill", scopeKey ?? "none"] as const,
  detail: (scopeKey: QueryScope, billUuid: string) =>
    [...billsKeys.all(scopeKey), "detail", billUuid] as const,
  totals: (scopeKey: QueryScope, billUuid: string) =>
    [...billsKeys.all(scopeKey), "totals", billUuid] as const,
};

// ── Bill child key factories — scoped by the scope key and the parent bill
//    uuid. List endpoints return bare arrays, so no params segment is needed. ──

export const billLineItemsKeys = {
  all: (scopeKey: QueryScope, billUuid: string) =>
    ["accounting", "bills", "line-items", scopeKey ?? "none", billUuid] as const,
  list: (scopeKey: QueryScope, billUuid: string) =>
    [...billLineItemsKeys.all(scopeKey, billUuid), "list"] as const,
};

export const billDeductionsKeys = {
  all: (scopeKey: QueryScope, billUuid: string) =>
    ["accounting", "bills", "deductions", scopeKey ?? "none", billUuid] as const,
  list: (scopeKey: QueryScope, billUuid: string) =>
    [...billDeductionsKeys.all(scopeKey, billUuid), "list"] as const,
};

/** Unbilled line items + deductions waiting to be attached — not persisted. */
export const billUnbilledCandidatesKeys = {
  all: (scopeKey: QueryScope, billUuid: string) =>
    ["accounting", "bills", "unbilled-candidates", scopeKey ?? "none", billUuid] as const,
};

export const billStatementLinksKeys = {
  all: (scopeKey: QueryScope, billUuid: string) =>
    ["accounting", "bills", "statement-links", scopeKey ?? "none", billUuid] as const,
  list: (scopeKey: QueryScope, billUuid: string) =>
    [...billStatementLinksKeys.all(scopeKey, billUuid), "list"] as const,
};

export const billBalanceLinksKeys = {
  all: (scopeKey: QueryScope, billUuid: string) =>
    ["accounting", "bills", "balance-links", scopeKey ?? "none", billUuid] as const,
  list: (scopeKey: QueryScope, billUuid: string) =>
    [...billBalanceLinksKeys.all(scopeKey, billUuid), "list"] as const,
  /** Candidate open balances for the "apply a balance" picker — not persisted. */
  candidates: (scopeKey: QueryScope, billUuid: string) =>
    [...billBalanceLinksKeys.all(scopeKey, billUuid), "candidates"] as const,
};

/** Bill submissions — the send-for-approval delivery log, scoped by (bill, vendor). */
export const billSubmissionsKeys = {
  all: (scopeKey: QueryScope, billUuid: string) =>
    ["accounting", "bills", "submissions", scopeKey ?? "none", billUuid] as const,
  lookup: (scopeKey: QueryScope, billUuid: string, vendorUuid: string) =>
    [...billSubmissionsKeys.all(scopeKey, billUuid), "lookup", vendorUuid] as const,
};
