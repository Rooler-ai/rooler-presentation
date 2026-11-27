"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fuelCardsList } from "@/shared/api/generated/fuel-cards/fuel-cards";
import { tollDevicesList } from "@/shared/api/generated/toll-devices/toll-devices";
import type { FuelCardRead, TollDeviceRead } from "@/shared/api/generated/models";
import { isUuid } from "@/shared/lib/uuid";

import { trucksKeys } from "../api/query-keys";

/**
 * Neither a fuel card nor a transponder is referenced from the truck record —
 * both are found the other way round, by filtering their own list on the
 * assignment they carry (`current_truck`), the way `useDriverFuelCardQuery`
 * does for a driver.
 */
const byCurrentTruckFilter = (truckUuid: string) =>
  JSON.stringify({ "current_truck.uuid": { $eq: truckUuid } });

/** The fuel card currently assigned to the truck (null when none is). */
export function useTruckFuelCardQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();
  const enabled = Boolean(scopeKey) && isUuid(truckUuid);

  return useQuery({
    queryKey: [...trucksKeys.detail(scopeKey, truckUuid ?? ""), "fuel-card"],
    queryFn: async (): Promise<FuelCardRead | null> => {
      const page = await fuelCardsList({ filters: byCurrentTruckFilter(truckUuid!), limit: 1 });
      return page.items?.[0] ?? null;
    },
    enabled,
  });
}

/** The toll transponder currently mounted on the truck (null when none is). */
export function useTruckTollDeviceQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();
  const enabled = Boolean(scopeKey) && isUuid(truckUuid);

  return useQuery({
    queryKey: [...trucksKeys.detail(scopeKey, truckUuid ?? ""), "toll-device"],
    queryFn: async (): Promise<TollDeviceRead | null> => {
      const page = await tollDevicesList({ filters: byCurrentTruckFilter(truckUuid!), limit: 1 });
      return page.items?.[0] ?? null;
    },
    enabled,
  });
}
