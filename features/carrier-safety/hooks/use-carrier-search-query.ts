import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { CarriersSearchCarriersParams } from "@/shared/api/generated/models";

import { carrierSafetyApi } from "../api/carriers";
import { carrierSafetyKeys } from "../api/query-keys";
import type { CarrierSearchQuery } from "../lib/search-query";
import { FMCSA_QUERY_DEFAULTS, type CarrierQueryOptions } from "./query-defaults";

/**
 * §1 `GET /carriers/search`. `query` comes from `parseCarrierSearchField`
 * (already debounced by the caller); `null` keeps it idle. `limit` / `offset`
 * apply to name search only.
 */
export function useCarrierSearchQuery(
  query: CarrierSearchQuery | null,
  paging: Pick<CarriersSearchCarriersParams, "limit" | "offset"> = {},
  { enabled = true }: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const params: CarriersSearchCarriersParams | null = query
    ? { [query.by]: query.value, ...(query.by === "name" ? paging : {}) }
    : null;
  return useQuery({
    queryKey: carrierSafetyKeys.search(scopeKey, params),
    queryFn: () => carrierSafetyApi.search(params ?? {}),
    enabled: enabled && Boolean(scopeKey) && params !== null,
    placeholderData: keepPreviousData,
    ...FMCSA_QUERY_DEFAULTS,
  });
}
