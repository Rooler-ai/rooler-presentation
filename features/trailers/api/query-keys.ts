/**
 * Trailers TanStack Query key factory — public contract.
 *
 * External code may import only this module to invalidate the feature's cache
 * without pulling UI or hooks.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("trailers");

/** Prefix over every vehicle-history query of one trailer, whatever its params. */
const vehicleHistoryAll = (scopeKey: QueryScope, trailerUuid: string) =>
  base.sub(scopeKey, "vehicle-history", trailerUuid);

/** Prefix over every company-assignment page of one trailer, whatever its params. */
const assignmentsAll = (scopeKey: QueryScope, trailerUuid: string) =>
  base.sub(scopeKey, "assignments", trailerUuid);

export const trailersKeys = {
  ...base,
  /**
   * Cross-scope prefix, for invalidation only — never a query key. An assign /
   * transfer moves the trailer between companies, so every selection's list
   * partition is stale, not only the page's own.
   */
  root: () => ["trailers"] as const,
  vehicleHistoryAll,
  assignmentsAll,
  /**
   * The trailer's company periods (`GET /trailers/{uuid}/assignments`). Filtered by
   * ACCESS, not by the selection — but keyed by scope like every key (one
   * small page refetched on a selection change).
   */
  assignments: <TParams>(scopeKey: QueryScope, trailerUuid: string, params: TParams) =>
    [...assignmentsAll(scopeKey, trailerUuid), params] as const,
  /**
   * Tab / footer counts over the whole filtered set (`GET /trailers/summary`).
   * Keyed by the filter fingerprint alone — the board asks for two of these
   * (with and without the active tab's filter) and they must not collide.
   */
  summary: (scopeKey: QueryScope, filterKey: string) => base.sub(scopeKey, "summary", filterKey),
  /** Assignment episodes (pickup → drop-off) of the drivers who ran this trailer. */
  vehicleHistory: <TParams>(scopeKey: QueryScope, trailerUuid: string, params: TParams) =>
    [...vehicleHistoryAll(scopeKey, trailerUuid), params] as const,
};
