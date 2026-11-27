"use client";

import { isDriverRow } from "@/shared/lib";
import { useEffect, useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { driversListDrivers } from "@/shared/api/generated/drivers/drivers";
import type { DriverRead } from "@/shared/api/generated/models";

import { driverContractKeys } from "../api/query-keys";

export interface DriverOption {
  uuid: string;
  name: string;
}

const LIMIT = 100;

/**
 * Backend `DriverContractRead` only carries `driver_uuid` — no embedded driver
 * summary — so the table has to resolve names through a separate `drivers`
 * call and join client-side. Until the backend embeds a summary on contracts
 * (tracked in the HR follow-ups doc), we fetch all pages here so contracts of
 * drivers past the first 100 still get a name.
 *
 * Name resolution prefers `driver.full_name` (canonical computed field) before
 * falling back to user-name parts and email.
 */
const resolveDriverName = (d: DriverRead): string => {
  const fullName = d.full_name?.trim();
  if (fullName) return fullName;

  const userName = [d.user?.first_name, d.user?.last_name].filter(Boolean).join(" ").trim();
  if (userName) return userName;

  return d.user?.email ?? "Unnamed driver";
};

export const useDriverOptionsQuery = (opts?: { enabled?: boolean }) => {
  const scopeKey = useScopeKey();
  const queryParams = { limit: LIMIT };

  const query = useInfiniteQuery({
    queryKey: driverContractKeys.driverOptions(scopeKey, queryParams),
    queryFn: ({ pageParam = 1 }) =>
      driversListDrivers({ ...queryParams, page: pageParam as number }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta?.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: opts?.enabled !== undefined ? opts.enabled : Boolean(scopeKey),
  });

  // Auto-walk all pages so the uuid → name map is complete by the time the
  // table renders. The `drivers` list is small (hundreds, not thousands), so
  // this is cheap and runs once per session.
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => (page.items ?? []).filter(isDriverRow)) ?? [],
    [query.data],
  );

  const options: DriverOption[] = useMemo(
    () => items.map((d) => ({ uuid: d.uuid, name: resolveDriverName(d) })),
    [items],
  );

  return { ...query, options };
};
