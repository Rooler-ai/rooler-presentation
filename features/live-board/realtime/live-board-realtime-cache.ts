import type { QueryClient } from "@tanstack/react-query";

import { removeFromListCache } from "@/shared/api/query-cache-mutators";
import type { ScopeKey } from "@/shared/tenancy";

import { liveBoardKeys } from "../api/query-keys";
import type { LiveBoardEntry } from "../model/types";
import { entryHasDriver, entryInCompany } from "./live-board-realtime-patchers";

/**
 * Drops a driver's row from every board variant under the page's scope key —
 * a removal is right under any filter, so no refetch. With `companyUuid`
 * (a "left company A" event) only a row still at that company goes: a
 * transfer's B-side refetch may already show the driver at B.
 */
export const removeDriverRow = (
  qc: QueryClient,
  scopeKey: ScopeKey,
  driverUuid: string,
  companyUuid?: string,
): void => {
  removeFromListCache<LiveBoardEntry>(
    qc,
    liveBoardKeys.all(scopeKey),
    (entry) =>
      entryHasDriver(entry, driverUuid) &&
      (companyUuid === undefined || entryInCompany(entry, companyUuid)),
    { listKey: "drivers" },
  );
};

/**
 * Refetches the mounted board (every variant under the scope key): for a row
 * that appears, or changes company, which no in-place patch can express — its
 * place in the sorted, paginated board is the server's to say.
 */
export const refetchBoard = (qc: QueryClient, scopeKey: ScopeKey): void => {
  void qc.invalidateQueries({ queryKey: liveBoardKeys.all(scopeKey), refetchType: "active" });
};
