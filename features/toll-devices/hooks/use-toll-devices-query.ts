"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { tollDevicesList } from "@/shared/api/generated/toll-devices/toll-devices";
import type { TollDeviceStatus, TollDevicesListParams } from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";

import { tollDeviceKeys } from "../api/query-keys";

export type TollDevicesQueryParams = Omit<TollDevicesListParams, "page" | "filters"> & {
  /** Status tab — omitted from the request when "all". */
  status?: TollDeviceStatus | "all";
  /** Pass-through from the QueryFilterPanel (panel wins on key conflict). */
  filters?: string | null;
};

const buildInternalFilters = (params: TollDevicesQueryParams): string | undefined => {
  const obj: Record<string, { $eq: string }> = {};
  if (params.status && params.status !== "all") obj.status = { $eq: params.status };
  return Object.keys(obj).length ? JSON.stringify(obj) : undefined;
};

/** Infinite toll-devices list over the unified `{ items, meta }` envelope. */
export const useInfiniteTollDevicesQuery = (params: TollDevicesQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const filters = mergeFiltersJson(buildInternalFilters(params), params.filters);
  const { status: _status, limit: _limit, filters: _external, ...rest } = params;
  void _status;
  void _limit;
  void _external;

  return useInfiniteListQuery({
    queryKey: tollDeviceKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) =>
      tollDevicesList({
        ...rest,
        filters,
        page,
        limit,
      }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
};
