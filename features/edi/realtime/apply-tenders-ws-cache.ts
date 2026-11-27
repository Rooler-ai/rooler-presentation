import type { InfiniteData, QueryClient } from "@tanstack/react-query";

import { patchListCache } from "@/shared/api/query-cache-mutators";
import type {
  CompanySummary,
  EdiTenderRead,
  PageEdiTenderRead,
} from "@/shared/api/generated/models";
import type { EdiTenderEventData } from "@/shared/realtime/types";
import type { ScopeKey } from "@/shared/tenancy";

import { ediTendersKeys } from "../api/query-keys";
import { applyTenderDecidedToRow, tenderRowFromReceivedEvent } from "./tenders-realtime-patchers";

type TendersInfiniteData = InfiniteData<PageEdiTenderRead, number>;

const isTendersInfiniteData = (value: unknown): value is TendersInfiniteData =>
  typeof value === "object" &&
  value !== null &&
  Array.isArray((value as { pages?: unknown }).pages);

/**
 * `edi_tender_received` — prepend the card without a refetch (per the guide:
 * "the payload carries enough to render a row"). Only the first page grows;
 * later pages are untouched, matching how a fresh row would sort in a
 * newest-first list.
 */
export function applyTenderReceived(
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  data: EdiTenderEventData,
  occurredAt: string,
  company: CompanySummary,
): void {
  const row = tenderRowFromReceivedEvent(data, occurredAt, company);

  queryClient.setQueriesData<TendersInfiniteData>(
    { queryKey: ediTendersKeys.lists(scopeKey) },
    (prev) => {
      if (!isTendersInfiniteData(prev)) return prev;
      const [firstPage, ...rest] = prev.pages;
      if (!firstPage) return prev;
      const nextFirstPage: PageEdiTenderRead = {
        ...firstPage,
        items: [row, ...(firstPage.items ?? [])],
        meta: { ...firstPage.meta, total: firstPage.meta.total + 1 },
      };
      return { ...prev, pages: [nextFirstPage, ...rest] };
    },
  );
}

/**
 * `edi_tender_decided` — patch the row's status in place across every cached
 * page/filter variant (see `applyTenderDecidedToRow` for why this is a patch,
 * not a removal). Fires from a user action or the backend's expiry sweep;
 * either way there's nothing to do if the row isn't cached.
 */
export function applyTenderDecided(
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  data: EdiTenderEventData,
): void {
  patchListCache<EdiTenderRead>(
    queryClient,
    ediTendersKeys.lists(scopeKey),
    (item) => item.uuid === data.tender_uuid,
    (item) => applyTenderDecidedToRow(item, data),
    { listKey: "items" },
  );
}
