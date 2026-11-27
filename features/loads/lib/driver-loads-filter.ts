// Straight from the slice's model rather than its barrel — same reason as
// `tab-status-filter`: the barrel drags JSX into the node-environment tests.
import { supportsFilter } from "@/shared/ui/query-filters/model/field";
import type { QueryConfig } from "@/shared/ui/query-filters/model/types";

/**
 * Candidate `query-config` fields that scope `GET /loads` to one driver, best
 * first. `drivers.uuid` matches either seat of a team; `trip.first_driver.uuid`
 * only the primary, so it is the fallback rather than the default.
 */
export const LOAD_DRIVER_FILTER_FIELDS = ["drivers.uuid", "trip.first_driver.uuid"] as const;

/**
 * The `filters` fragment scoping the loads list to one driver, or `undefined`
 * when `query-config` advertises none of the candidate fields (including while
 * it is still loading).
 *
 * `GET /loads` has no `driver_uuid` query param — it never rejected one either,
 * it just ignored it, which is how a driver panel ends up listing the whole
 * company board. Callers must therefore treat `undefined` as "cannot scope yet"
 * and keep the query disabled rather than firing it unscoped.
 */
export function buildLoadDriverFilter(
  driverUuid: string | null | undefined,
  config: QueryConfig | undefined,
): string | undefined {
  if (!driverUuid) return undefined;
  const field = LOAD_DRIVER_FILTER_FIELDS.find((candidate) =>
    supportsFilter(config, candidate, "$eq"),
  );
  return field ? JSON.stringify({ [field]: { $eq: driverUuid } }) : undefined;
}
