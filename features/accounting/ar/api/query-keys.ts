/**
 * Root segment for load-board queries — must stay aligned with `loadsKeys.all`
 * from `@/features/loads` (partial invalidation; avoids cross-feature imports).
 */

import type { QueryScope } from "@/shared/api/create-query-keys";
export const arLoadsBoardRootKey = (scopeKey: QueryScope) => ["loads", scopeKey ?? "none"] as const;

/**
 * AR batches TanStack Query key factory — safe to import for invalidation only.
 */
export const arBatchesKeys = {
  all: (scopeKey: QueryScope) => ["accounting", "ar", "batches", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...arBatchesKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...arBatchesKeys.lists(scopeKey), params] as const,
  /** Scoped like the list: a batch outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, batchUuid: string) =>
    [...arBatchesKeys.all(scopeKey), "detail", batchUuid] as const,
  /**
   * Rendered email subject/body preview for a batch. `loadUuids` narrows the
   * preview to a subset of lines (`batch_load_count` / `batch_total_amount` then
   * describe only those) — it is part of the key because the whole-batch and
   * subset previews are different documents, and serving one for the other puts
   * the wrong figures in a customer's inbox. Sorted so selection order can't
   * fragment the cache.
   */
  emailTemplates: (scopeKey: QueryScope, batchUuid: string, loadUuids?: string[] | null) =>
    [
      ...arBatchesKeys.all(scopeKey),
      "email-templates",
      batchUuid,
      loadUuids?.length ? [...loadUuids].sort() : null,
    ] as const,
  loads: (scopeKey: QueryScope, batchUuid: string) =>
    [...arBatchesKeys.all(scopeKey), "loads", batchUuid] as const,
  loadsList: <TParams>(scopeKey: QueryScope, batchUuid: string, params: TParams) =>
    [...arBatchesKeys.loads(scopeKey, batchUuid), params] as const,
  /** Prefix — every single-invoice detail query, for blanket invalidation. */
  invoiceDetails: (scopeKey: QueryScope) =>
    [...arBatchesKeys.all(scopeKey), "invoice-detail"] as const,
  /**
   * One invoice line, keyed by its own uuid.
   *
   * Was `(batchUuid, loadUuid)` while the read lived at
   * `GET /batches/{b}/loads/{l}`. That endpoint is gone and the invoice's own
   * uuid is the identity now — which also means a **pending** line (no batch
   * yet) has a cache entry at all, where the batch-keyed form could not
   * address one.
   */
  invoiceDetail: (scopeKey: QueryScope, invoiceUuid: string) =>
    [...arBatchesKeys.invoiceDetails(scopeKey), invoiceUuid] as const,
};

/**
 * Company-wide invoice lines — TanStack Query key factory. Separate root from
 * {@link arBatchesKeys}: the rows are the same `ArBatchLoadRead` shape, but this list is not
 * scoped to a batch, so batch-scoped invalidation must not sweep it away (and vice versa).
 */
export const arInvoicesKeys = {
  all: (scopeKey: QueryScope) => ["accounting", "ar", "invoices", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...arInvoicesKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...arInvoicesKeys.lists(scopeKey), params] as const,
};

/**
 * AR fees per load — TanStack Query key factory.
 */
export const arLoadFeesKeys = {
  all: (scopeKey: QueryScope, loadUuid: string) =>
    ["accounting", "ar", "load-fees", scopeKey ?? "none", loadUuid] as const,
  lists: (scopeKey: QueryScope, loadUuid: string) =>
    [...arLoadFeesKeys.all(scopeKey, loadUuid), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, loadUuid: string, params: TParams) =>
    [...arLoadFeesKeys.lists(scopeKey, loadUuid), params] as const,
  detail: (scopeKey: QueryScope, loadUuid: string, feeUuid: string) =>
    [...arLoadFeesKeys.all(scopeKey, loadUuid), "detail", feeUuid] as const,
};

/**
 * AR payments per load — TanStack Query key factory.
 */
export const arLoadPaymentsKeys = {
  all: (scopeKey: QueryScope, loadUuid: string) =>
    ["accounting", "ar", "load-payments", scopeKey ?? "none", loadUuid] as const,
  lists: (scopeKey: QueryScope, loadUuid: string) =>
    [...arLoadPaymentsKeys.all(scopeKey, loadUuid), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, loadUuid: string, params: TParams) =>
    [...arLoadPaymentsKeys.lists(scopeKey, loadUuid), params] as const,
  detail: (scopeKey: QueryScope, loadUuid: string, paymentUuid: string) =>
    [...arLoadPaymentsKeys.all(scopeKey, loadUuid), "detail", paymentUuid] as const,
};

/**
 * AR reconciliation runs — TanStack Query key factory. Its own root: a run is not a batch
 * or an invoice line, so neither of those invalidations should sweep it.
 */
export const arReconciliationsKeys = {
  all: (scopeKey: QueryScope) =>
    ["accounting", "ar", "reconciliations", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...arReconciliationsKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...arReconciliationsKeys.lists(scopeKey), params] as const,
  /** One run — its header. Lines and report rows hang under it so one invalidation clears all three. */
  detail: (scopeKey: QueryScope, runUuid: string) =>
    [...arReconciliationsKeys.all(scopeKey), "detail", runUuid] as const,
  lines: <TParams>(scopeKey: QueryScope, runUuid: string, params: TParams) =>
    [...arReconciliationsKeys.detail(scopeKey, runUuid), "lines", params] as const,
  remittanceRows: <TParams>(scopeKey: QueryScope, runUuid: string, params: TParams) =>
    [...arReconciliationsKeys.detail(scopeKey, runUuid), "remittance-rows", params] as const,
};
