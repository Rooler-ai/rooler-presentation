/**
 * Drivers TanStack Query key factory — public contract of the feature.
 *
 * External code (widgets, tests) may import only this module to
 * invalidate the feature's cache without pulling UI or hooks. Every key
 * carries the page's scope (`useScopeKey()`): a driver read under one
 * company selection is never served under another.
 */
import type { QueryScope } from "@/shared/api/create-query-keys";

export const driversKeys = {
  /**
   * Cross-scope prefix, for invalidation only — never a query key. An assign /
   * unassign / transfer moves the driver between companies, so every
   * selection's list partition is stale, not only the page's own.
   */
  root: () => ["drivers"] as const,

  /** Root — invalidates every drivers query for the given scope. */
  all: (scopeKey: QueryScope) => ["drivers", scopeKey ?? "none"] as const,

  /** Base for all list queries. */
  lists: (scopeKey: QueryScope) => [...driversKeys.all(scopeKey), "list"] as const,

  /** Paginated list (with sort/filter params). */
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...driversKeys.lists(scopeKey), params] as const,

  /**
   * `GET /drivers/qualification-summary` — banner, cards, pill counts. Under
   * `all`, so anything that invalidates the scope's drivers refreshes it.
   */
  qualificationSummary: (scopeKey: QueryScope) =>
    [...driversKeys.all(scopeKey), "qualification-summary"] as const,

  /** Single driver by UUID — under `all`, so one invalidation covers it. */
  detail: (scopeKey: QueryScope, uuid: string) =>
    [...driversKeys.all(scopeKey), "detail", uuid] as const,

  /** Driver compliance record (license/med-card). */
  compliance: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "compliance", driverUuid] as const,

  /** Governing driver contract shown on the detail page's Contract card. */
  contract: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "contract", driverUuid] as const,

  /** Open document requests the Rooler bot carries to the driver (`/drivers/{uuid}/document-requests`). */
  documentRequests: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "document-requests", driverUuid] as const,

  /** Emergency contact of the driver (`/core/contacts/{driver_uuid}`). */
  emergencyContact: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "emergency-contact", driverUuid] as const,

  /** Fuel card currently assigned to the driver. */
  fuelCard: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "fuel-card", driverUuid] as const,

  /** Assignment episodes (pickup → drop-off) across the driver's vehicles. */
  vehicleHistory: <TParams>(scopeKey: QueryScope, driverUuid: string, params: TParams) =>
    [...driversKeys.all(scopeKey), "vehicle-history", driverUuid, params] as const,

  /** Loads list scoped to a driver. */
  loads: <TParams>(scopeKey: QueryScope, driverUuid: string, params: TParams) =>
    [...driversKeys.all(scopeKey), "loads", driverUuid, params] as const,

  /** `GET /safety/drivers/{uuid}/home-terminal` — a company site with the `home_terminal` role. */
  homeTerminal: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "home-terminal", driverUuid] as const,

  /** The driver's newest stint (`/drivers/{uuid}/employments`) — whether Rehire applies, and where. */
  lastEmployment: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "last-employment", driverUuid] as const,

  /** Prefix over every employments page of one driver, whatever its params. */
  employmentsAll: (scopeKey: QueryScope, driverUuid: string) =>
    [...driversKeys.all(scopeKey), "employments", driverUuid] as const,

  /**
   * The driver's stints (`GET /drivers/{uuid}/employments`). Filtered by ACCESS,
   * not by the selection — keyed by scope like every key all the same.
   */
  employments: <TParams>(scopeKey: QueryScope, driverUuid: string, params: TParams) =>
    [...driversKeys.employmentsAll(scopeKey, driverUuid), params] as const,

  /** HR tab data, all scoped to one driver (leave, referrals, feedback, contracts). */
  hr: (scopeKey: QueryScope, driverUuid: string, section: string) =>
    [...driversKeys.all(scopeKey), "hr", driverUuid, section] as const,
};
