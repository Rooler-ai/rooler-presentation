/**
 * Live-board TanStack Query key factory — **public contract of the feature**.
 *
 * External code (websocket provider, other features via `widgets`, tests)
 * may import *only* this module to read/invalidate the feature's cache
 * without pulling UI or hooks. Keeps cross-feature coupling to the thinnest
 * possible surface.
 *
 * Conventions:
 *   - all keys are `as const` tuples → type-narrow `queryClient.*` calls;
 *   - first segment is the feature name (`"live-board"`), second — scope
 *     (`useScopeKey()`'s `<orgUuid>|all` / `<orgUuid>|a,b`, `"none"` off-tenant), then sub-key.
 *
 * Note: the legacy `list` key has no `"list"` segment (it is
 * `[scope, scopeKey, params]`), so it is grafted via `base.sub` instead of
 * the factory's canonical `list`.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("live-board");

/**
 * Positional order of the segments inside the infinite key's `filtersKey`
 * (built in `useInfiniteLiveBoardQuery`, joined with `|`). The realtime layer
 * reads it back to invalidate ONLY the filtered variants whose filter mentions
 * a dimension that actually changed — keep the two in lockstep through this
 * one list.
 */
export const LIVE_BOARD_FILTER_KEY_FIELDS = [
  "dispatcher_uuid",
  "driver_uuid",
  "truck_uuid",
  "trailer_uuid",
  "broker_uuid",
  "contract_type",
  "status",
  // Appended, never inserted: the realtime layer addresses these by position.
  "team_uuid",
  "load_uuid",
  "place_uuid",
  "on_time",
] as const;

export const liveBoardKeys = {
  /** Root — invalidates every live-board query for the given company. */
  all: base.all,

  /** Single-page list (legacy `useLiveBoardQuery`). */
  list: <TParams>(scopeKey: QueryScope, params: TParams) => base.sub(scopeKey, params),

  /** Infinite list — keyed by page size + the canonical all-filters string
   *  (see `useInfiniteLiveBoardQuery`'s `filtersKey`), then the week its
   *  rows' events cover (`start:end`). The week comes AFTER `filtersKey`: the
   *  realtime layer reads `filtersKey` by its position. */
  infinite: (scopeKey: QueryScope, limit: number, filtersKey: string, week = "") =>
    base.sub(scopeKey, "infinite", limit, filtersKey, week),

  /**
   * A load's stops with their manual-ETA windows, for the Appointment editor.
   * Sourced from the load detail because the editor needs EVERY stop of the
   * load, while the board's payload only describes the row's one current stop
   * (whose `manual_eta_*` it does carry — the BAC-386 gap is closed).
   */
  loadWaypoints: (scopeKey: QueryScope, loadUuid: string) =>
    base.sub(scopeKey, "load-waypoints", loadUuid),

  /** Aggregate stats (driver totals + status counts), per filter set. */
  stats: (scopeKey: QueryScope, params: Record<string, unknown> = {}) =>
    base.sub(scopeKey, "stats", params),
};
