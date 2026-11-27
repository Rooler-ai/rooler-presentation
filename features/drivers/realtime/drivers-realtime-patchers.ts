import type { QueryClient } from "@tanstack/react-query";

import { removeFromListCache } from "@/shared/api/query-cache-mutators";
import type { DriverRead } from "@/shared/api/generated/models";
import type { ScopeKey } from "@/shared/tenancy";

import { driversKeys } from "../api/query-keys";

/**
 * Whether a cached list row still shows the driver at `companyUuid` — the
 * guard of `driver_unassigned`. A transfer A→B publishes `driver_unassigned`
 * on A and `driver_assigned` on B on two channels with no ordering between
 * them; with both companies selected B's refetch can land first, and the
 * A-side removal must then leave the row (now at B, or already in the pool)
 * alone. A row without the field (older cache) is taken as matching — the
 * same rule as the live board's `entryInCompany`.
 */
export const driverRowAtCompany = (
  row: Pick<DriverRead, "uuid" | "company">,
  driverUuid: string,
  companyUuid: string,
): boolean =>
  row.uuid === driverUuid &&
  (row.company === undefined || row.company?.uuid.toLowerCase() === companyUuid.toLowerCase());

/** Drops the driver's rows that still show `companyUuid` from the scope's lists. */
export function removeDriverFromCompanyLists(
  qc: QueryClient,
  scopeKey: ScopeKey,
  driverUuid: string,
  companyUuid: string,
): void {
  removeFromListCache<DriverRead>(
    qc,
    driversKeys.lists(scopeKey),
    (row) => driverRowAtCompany(row, driverUuid, companyUuid),
    { listKey: "items" },
  );
}
