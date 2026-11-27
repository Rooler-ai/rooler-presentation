import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import { patchListCache } from "@/shared/api/query-cache-mutators";
import type {
  CompanySummary,
  EdiTransactionRead,
  PageEdiTransactionRead,
} from "@/shared/api/generated/models";
import type {
  EdiTransactionCreatedEventData,
  EdiTransactionUpdatedEventData,
} from "@/shared/realtime/types";
import type { ScopeKey } from "@/shared/tenancy";

import { ediTransactionsKeys } from "../api/query-keys";
import {
  applyTransactionUpdatedToRow,
  transactionRowFromCreatedEvent,
} from "./transactions-realtime-patchers";

type TransactionsInfiniteData = InfiniteData<PageEdiTransactionRead, number>;

const isTransactionsInfiniteData = (value: unknown): value is TransactionsInfiniteData =>
  typeof value === "object" &&
  value !== null &&
  Array.isArray((value as { pages?: unknown }).pages);

/**
 * `edi_transaction_created` — prepend the row. Without this the ledger only
 * changes on a manual refresh (guide's own words).
 */
export function applyTransactionCreated(
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  data: EdiTransactionCreatedEventData,
  occurredAt: string,
  company: CompanySummary,
): void {
  const row = transactionRowFromCreatedEvent(data, occurredAt, company);

  queryClient.setQueriesData<TransactionsInfiniteData>(
    { queryKey: ediTransactionsKeys.lists(scopeKey) },
    (prev) => {
      if (!isTransactionsInfiniteData(prev)) return prev;
      const [firstPage, ...rest] = prev.pages;
      if (!firstPage) return prev;
      const nextFirstPage: PageEdiTransactionRead = {
        ...firstPage,
        items: [row, ...(firstPage.items ?? [])],
        meta: { ...firstPage.meta, total: firstPage.meta.total + 1 },
      };
      return { ...prev, pages: [nextFirstPage, ...rest] };
    },
  );
}

/**
 * `edi_transaction_updated` — patch only the tracks named in `changed` so the
 * cell flashes rather than the whole row redrawing. Fires unprompted from the
 * reconcile sweep; a no-op poll publishes nothing, so absence isn't a signal.
 */
export function applyTransactionUpdated(
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  data: EdiTransactionUpdatedEventData,
): void {
  patchListCache<EdiTransactionRead>(
    queryClient,
    ediTransactionsKeys.lists(scopeKey),
    (item) => item.uuid === data.transaction_uuid,
    (item) => applyTransactionUpdatedToRow(item, data),
    { listKey: "items" },
  );
}
