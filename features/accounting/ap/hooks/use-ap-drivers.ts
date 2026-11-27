import { isDriverRow } from "@/shared/lib";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages } from "@/shared/api/pagination";
import { driversListDrivers } from "@/shared/api/generated/drivers/drivers";

export interface DriverOption {
  uuid: string;
  name: string;
}

const driverName = (first?: string | null, last?: string | null, email?: string): string => {
  const full = [first, last].filter(Boolean).join(" ").trim();
  return full || email || "Unnamed driver";
};

/**
 * Driver directory (uuid → display name) for joining names onto driver-keyed
 * rows (e.g. the driver-balances list). Pulled directly from the generated
 * drivers client — AP resolves drivers this way to avoid a feature→feature dep.
 */
export function useDriverDirectory() {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: ["accounting", "ap", "drivers-directory", scopeKey],
    // A directory join needs EVERY driver — the backend caps `limit` at 100,
    // so exhaust the pages instead of silently truncating at one.
    queryFn: () => fetchAllPages((pagination) => driversListDrivers(pagination)),
    enabled: Boolean(scopeKey),
    staleTime: 5 * 60_000,
  });

  const byUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of (query.data ?? []).filter(isDriverRow)) {
      map.set(d.uuid, driverName(d.user?.first_name, d.user?.last_name, d.user?.email));
    }
    return map;
  }, [query.data]);

  return { ...query, byUuid };
}

/** Driver options for a search-as-you-type selector (e.g. the create form). */
export function useDriverSearchOptions(search: string) {
  const scopeKey = useScopeKey();
  const trimmed = search.trim();

  const query = useQuery({
    queryKey: ["accounting", "ap", "drivers-search", scopeKey, trimmed],
    queryFn: () => driversListDrivers({ search: trimmed || undefined, limit: 50 }),
    enabled: Boolean(scopeKey),
  });

  const options: DriverOption[] = useMemo(
    () =>
      (query.data?.items ?? []).filter(isDriverRow).map((d) => ({
        uuid: d.uuid,
        name: driverName(d.user?.first_name, d.user?.last_name, d.user?.email),
      })),
    [query.data?.items],
  );

  return { ...query, options };
}
