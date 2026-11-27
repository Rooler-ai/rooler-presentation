/**
 * Trucks TanStack Query key factory — public contract.
 *
 * External code may import only this module to invalidate the feature's cache
 * without pulling UI or hooks.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("trucks");

/** Prefix over every vehicle-history query of one truck, whatever its params. */
const vehicleHistoryAll = (scopeKey: QueryScope, truckUuid: string) =>
  base.sub(scopeKey, "vehicle-history", truckUuid);

/** Prefix over every company-assignment page of one truck, whatever its params. */
const assignmentsAll = (scopeKey: QueryScope, truckUuid: string) =>
  base.sub(scopeKey, "assignments", truckUuid);

/** Prefix over every truck's overview — invalidate when a write touches many trucks. */
const overviewAll = (scopeKey: QueryScope) => base.sub(scopeKey, "overview");

export const trucksKeys = {
  ...base,
  /**
   * Cross-scope prefix, for invalidation only — never a query key. An assign /
   * transfer moves the truck between companies, so every selection's list
   * partition is stale, not only the page's own.
   */
  root: () => ["trucks"] as const,
  vehicleHistoryAll,
  assignmentsAll,
  /**
   * The truck's company periods (`GET /trucks/{uuid}/assignments`). Filtered by
   * ACCESS, not by the selection — but keyed by scope like every key (one
   * small page refetched on a selection change).
   */
  assignments: <TParams>(scopeKey: QueryScope, truckUuid: string, params: TParams) =>
    [...assignmentsAll(scopeKey, truckUuid), params] as const,
  overviewAll,
  /** The page overview — header subline, banner, tab badges, Main-tab cards. */
  overview: (scopeKey: QueryScope, truckUuid: string) =>
    [...overviewAll(scopeKey), truckUuid] as const,
  /** IFTA decal records of one truck, newest year first. */
  iftaDecals: (scopeKey: QueryScope, truckUuid: string) =>
    base.sub(scopeKey, "ifta-decals", truckUuid),
  /** Every binder query (list, one truck's binder, its scans) — invalidate after a binder write. */
  bindersAll: (scopeKey: QueryScope) => base.sub(scopeKey, "binders"),
  /** Fleet · Binders list — the count cards and the rows for a status / search. */
  bindersList: (scopeKey: QueryScope, params: { status: string; search: string }) =>
    base.sub(scopeKey, "binders", "list", params),
  /** One truck's binder (groups, not-needed list, live QR). */
  binder: (scopeKey: QueryScope, truckUuid: string) =>
    base.sub(scopeKey, "binders", "detail", truckUuid),
  /** One truck's scan log, newest first. */
  binderScans: (scopeKey: QueryScope, truckUuid: string) =>
    base.sub(scopeKey, "binders", "scans", truckUuid),
  /** The truck's event log, mapped onto the Activity tab's cards (infinite). */
  activity: (scopeKey: QueryScope, truckUuid: string) => base.sub(scopeKey, "activity", truckUuid),
  /** Assignment episodes (pickup → drop-off) of the drivers who ran this truck. */
  vehicleHistory: <TParams>(scopeKey: QueryScope, truckUuid: string, params: TParams) =>
    [...vehicleHistoryAll(scopeKey, truckUuid), params] as const,
  /** Prefix over every status-strip figure — invalidate it with the lists. */
  summaryAll: (scopeKey: QueryScope) => base.sub(scopeKey, "summary"),
  /** The board's status strip (`GET /trucks/summary`), per filter set. */
  summary: (scopeKey: QueryScope, filterKey: string) => base.sub(scopeKey, "summary", filterKey),
};
