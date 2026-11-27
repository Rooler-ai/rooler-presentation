import type { QueryKey } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";

import type { SafetyChangedEvent } from "@/shared/realtime/types";

import { driversKeys } from "../api/query-keys";

/**
 * The drivers area of `safety:company-{id}`: `entity: "driver"`, `uuid` = the
 * driver, `kind` `driver.qualification_changed` (a compliance item raised,
 * sent to review or resolved) or `driver_safety_score.changed` (the list's
 * score column); `safety.bulk_changed` with no uuid for a burst.
 *
 * Returns the driver named (`null` = several / unknown), or `undefined` when
 * the signal isn't for the drivers.
 */
export const driversSignalTarget = (event: SafetyChangedEvent): string | null | undefined =>
  event.area === "drivers" ? (event.entity === "driver" ? event.uuid : null) : undefined;

/**
 * What to refetch for the drivers seen in one debounce window: the lists and
 * the qualification summary always; the named drivers' details (the
 * warnings banner), or every cached detail when one signal named none.
 */
export const driversKeysForSignals = (
  scopeKey: QueryScope,
  driverUuids: ReadonlySet<string | null>,
): QueryKey[] => {
  const keys: QueryKey[] = [
    driversKeys.lists(scopeKey),
    driversKeys.qualificationSummary(scopeKey),
  ];
  if (driverUuids.has(null)) return [...keys, [...driversKeys.all(scopeKey), "detail"]];
  for (const uuid of driverUuids) if (uuid) keys.push(driversKeys.detail(scopeKey, uuid));
  return keys;
};
