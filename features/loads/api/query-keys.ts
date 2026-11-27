/**
 * Load-board TanStack Query key factory — **public contract of the feature**.
 *
 * External code (websocket providers, widgets, tests) may import *only* this
 * module to read/invalidate the feature's cache without pulling UI or hooks.
 *
 * Conventions:
 *   - all keys are `as const` tuples → type-narrow `queryClient.*` calls;
 *   - first segment is the feature name (`"loads"`), second — the scope key
 *     (`useScopeKey()`: org + company selection, or `"none"` off-tenant), then sub-key.
 */

import type { QueryScope } from "@/shared/api/create-query-keys";
import type { LoadsListParams } from "@/features/loads/model/types";

export type LoadsFilterKey = Pick<LoadsListParams, "search" | "sort" | "filters" | "include">;

export const loadsKeys = {
  /** Root — invalidates every load-board query of the given scope. */
  all: (scopeKey: QueryScope) => ["loads", scopeKey ?? "none"] as const,

  /** Single-page list. */
  list: (scopeKey: QueryScope, params: LoadsListParams) =>
    ["loads", scopeKey ?? "none", "list", params] as const,

  /** Infinite list — keyed by page-size + filter fingerprint. */
  infinite: (scopeKey: QueryScope, limit: number, filterKey: string) =>
    ["loads", scopeKey ?? "none", "infinite", limit, filterKey] as const,

  /**
   * Infinite list of loads addable to an AR batch (the
   * `/accounting/ar/batches/available-loads` endpoint). Kept under the `loads`
   * root but on its own sub-key so it invalidates independently of the general
   * load board.
   */
  arAvailableInfinite: (scopeKey: QueryScope, limit: number, filterKey: string) =>
    ["loads", scopeKey ?? "none", "ar-available", "infinite", limit, filterKey] as const,

  /** Root for all AR-available-loads queries — invalidate after batch attach/create. */
  arAvailableAll: (scopeKey: QueryScope) => ["loads", scopeKey ?? "none", "ar-available"] as const,

  /**
   * Money/mileage totals over the loads matching the SAME filters as the list
   * (`GET /loads/summary`). Keyed by that filter fingerprint, so the bar and
   * the table can never show numbers from different filter sets.
   */
  summary: (scopeKey: QueryScope, filterKey: string) =>
    ["loads", scopeKey ?? "none", "summary", filterKey] as const,

  /** Individual load detail. */
  detail: (scopeKey: QueryScope, loadId: string) =>
    ["loads", scopeKey ?? "none", "detail", loadId] as const,

  /** AR pointer of the load (`GET /loads/{uuid}/ar`) — invoice status/number/factoring. */
  ar: (scopeKey: QueryScope, loadId: string) =>
    ["loads", scopeKey ?? "none", "detail", loadId, "ar"] as const,

  /** End-to-end pipeline (`GET /loads/{uuid}/stages`) — the header stepper. */
  stages: (scopeKey: QueryScope, loadId: string) =>
    ["loads", scopeKey ?? "none", "detail", loadId, "stages"] as const,

  /** The load's tasks (`GET /loads/{uuid}/tasks`) — the Tasks tab board. */
  tasks: (scopeKey: QueryScope, loadId: string) =>
    ["loads", scopeKey ?? "none", "detail", loadId, "tasks"] as const,

  /**
   * The load's task counts per status (`GET /loads/{uuid}/tasks/totals`) — the
   * Tasks pill. Under `tasks`, so whatever refreshes the board refreshes these.
   */
  taskTotals: (scopeKey: QueryScope, loadId: string) =>
    ["loads", scopeKey ?? "none", "detail", loadId, "tasks", "totals"] as const,

  /** One task with its attachments (`GET /load-tasks/{uuid}`) — the task dialog. Under `tasks` too. */
  task: (scopeKey: QueryScope, loadId: string, taskId: string) =>
    ["loads", scopeKey ?? "none", "detail", loadId, "tasks", "item", taskId] as const,

  /**
   * The caller's load tasks across every load of the selection
   * (`GET /load-tasks?assignee=me`) — the "My tasks" tab — and their counts
   * per status (`GET /load-tasks/totals`). Under one prefix so a refresh
   * covers both.
   */
  myTasks: (scopeKey: QueryScope) => ["loads", scopeKey ?? "none", "my-tasks"] as const,
  myTaskTotals: (scopeKey: QueryScope) =>
    ["loads", scopeKey ?? "none", "my-tasks", "totals"] as const,

  /** The task labels picker's suggestions (`GET /load-tasks/labels`); no `search` → all of them. */
  taskLabels: (scopeKey: QueryScope, search?: string) =>
    [
      "loads",
      scopeKey ?? "none",
      "task-labels",
      ...(search === undefined ? [] : [search]),
    ] as const,

  /** Per-provider TMS push status (`GET /integrations/load-sync/loads/{uuid}`) — the Sync dialog. */
  sync: (scopeKey: QueryScope, loadId: string) =>
    ["loads", scopeKey ?? "none", "detail", loadId, "sync"] as const,

  /** Full place record — used to preview a newly selected waypoint place. */
  placeDetail: (scopeKey: QueryScope, placeUuid: string) =>
    ["loads", scopeKey ?? "none", "place-detail", placeUuid] as const,
  /** Manual pay/charge lines of a trip (Driver earnings panel). */
  tripFinancials: (scopeKey: QueryScope, tripUuid: string) =>
    ["loads", scopeKey ?? "none", "trip-financials", tripUuid] as const,

  /** Driver payroll line(s) the trip landed in (`GET /trips/{uuid}/settlement`) — Payroll card. */
  tripSettlement: (scopeKey: QueryScope, tripUuid: string) =>
    ["loads", scopeKey ?? "none", "trip-settlement", tripUuid] as const,

  /**
   * Rendered dispatch message the driver would receive
   * (`GET /trips/{uuid}/dispatch/preview`). Nothing is sent — it renders the
   * user's dispatch template against the trip, so it re-reads whenever the
   * trip or template could have moved.
   */
  dispatchPreview: (
    scopeKey: QueryScope,
    tripUuid: string,
    /** The send flags the preview was rendered under — a different pair is a
        different message, not a stale render of the same one. */
    includeFuelStops: boolean,
    includeRouteMap: boolean,
  ) =>
    [
      "loads",
      scopeKey ?? "none",
      "dispatch-preview",
      tripUuid,
      includeFuelStops,
      includeRouteMap,
    ] as const,

  /** The caller's Telegram attributes (chats) — the send-from picker of the dispatch dialog. */
  telegramAttributes: (scopeKey: QueryScope) =>
    ["loads", scopeKey ?? "none", "telegram-attributes"] as const,

  /**
   * The trip's live fuel plan plus the re-plans waiting for a dispatcher
   * (`GET /trips/{uuid}/fuel-plan`). Under the loads root, so a route save —
   * which re-plans fuel whenever the trip already had a plan — invalidates it,
   * and `realtime/use-trip-tracking-realtime.ts` invalidates it on
   * `fuel_plan_changed`.
   */
  tripFuelPlan: (scopeKey: QueryScope, tripUuid: string) =>
    ["loads", scopeKey ?? "none", "trip-fuel-plan", tripUuid] as const,

  /**
   * One truck's backend-resolved live position
   * (`GET /tracking/positions/current`). Keyed by truck, not trip: the same
   * truck can be on a second trip tab, and it is in one place either way.
   */
  truckPosition: (scopeKey: QueryScope, truckUuid: string) =>
    ["loads", scopeKey ?? "none", "truck-position", truckUuid] as const,

  /** Mileage-provider dropdown for the Routing page (`GET /trips/route-providers`). */
  routeProviders: (scopeKey: QueryScope) =>
    ["loads", scopeKey ?? "none", "route-providers"] as const,

  /**
   * Where the truck actually drove (`GET /trips/{uuid}/positions`) — the
   * breadcrumb trail plus its priced off-route excursions.
   *
   * This key and `tripSavedRoute` are read from **two** places that must agree
   * byte-for-byte: the hooks that fetch them, and
   * `realtime/use-trip-tracking-realtime.ts`, which writes a single GPS fix
   * straight into the cached trail. A drifted literal there does not throw —
   * it silently writes to a key nobody reads, and the map just stops moving.
   * That is why both live here rather than inline in their hooks.
   */
  tripPositions: (scopeKey: QueryScope, tripUuid: string) =>
    ["loads", scopeKey ?? "none", "trip-positions", tripUuid] as const,

  /** The trip's saved planned line (`GET /trips/{uuid}/route`, BAC-310). */
  tripSavedRoute: (scopeKey: QueryScope, tripUuid: string) =>
    ["loads", scopeKey ?? "none", "trip-saved-route", tripUuid] as const,

  /**
   * Read-only route preview — re-keyed per provider/no-tolls so it refetches on
   * change. The fuel inputs are part of the key too, as the exact body fields
   * they become: with the plan off the response carries no `fuel_plan` /
   * `fuel_optimized_index` at all, and a different MPG, network, tank level or
   * safety margin prices every stop differently, so each answer is different
   * data, not a stale view of the same data.
   */
  routePreview: (
    scopeKey: QueryScope,
    tripUuid: string,
    provider: string,
    avoidTolls: boolean,
    fuel: Record<string, unknown>,
  ) =>
    ["loads", scopeKey ?? "none", "route-preview", tripUuid, provider, avoidTolls, fuel] as const,

  /** Every route preview of the selection — what a route save leaves stale. */
  routePreviewAll: (scopeKey: QueryScope) =>
    ["loads", scopeKey ?? "none", "route-preview"] as const,

  /** Fuel chains a plan can be limited to (`GET /fuel/networks`). */
  fuelNetworks: (scopeKey: QueryScope) => ["loads", scopeKey ?? "none", "fuel-networks"] as const,
};
