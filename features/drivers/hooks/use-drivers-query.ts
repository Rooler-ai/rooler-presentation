import { isDriverRow } from "@/shared/lib";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { driversListDrivers } from "@/shared/api/generated/drivers/drivers";
import { driversKeys } from "../api/query-keys";
import { mapApiDriverToRow, mapDriversListItemToRow } from "../model/driver";
import type { DriversListDriversParams } from "@/shared/api/generated/models";

export type DriversQueryParams = DriversListDriversParams;

export function useDriversQuery(params: DriversQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: driversKeys.list(scopeKey, params),
    queryFn: () => driversListDrivers(params),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(
    () => query.data?.items?.filter(isDriverRow).map(mapApiDriverToRow) ?? [],
    [query.data],
  );

  return {
    ...query,
    rows,
    total: query.data?.meta?.total ?? 0,
    totalPages: query.data?.meta?.total_pages ?? 0,
    hasNext: query.data?.meta?.has_next ?? false,
  };
}

/**
 * The drivers board. With `include: "qualification"` the list may mix in
 * onboarding hiring cases (`group` all / attention / onboarding); those become
 * `rowKind: "hiring_case"` rows. Without it only drivers come back.
 */
export function useInfiniteDriversQuery(params: DriversQueryParams = {}) {
  const scopeKey = useScopeKey();
  const withQualification = Boolean(params.include);

  return useInfiniteListQuery({
    queryKey: driversKeys.list(scopeKey, params),
    queryFn: (page) => driversListDrivers({ ...params, page }),
    mapPage: (p) =>
      withQualification
        ? (p.items ?? []).map(mapDriversListItemToRow)
        : (p.items ?? []).filter(isDriverRow).map(mapApiDriverToRow),
    enabled: Boolean(scopeKey),
  });
}
