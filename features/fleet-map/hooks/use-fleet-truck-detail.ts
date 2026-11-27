import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetMapApi } from "../api/fleet-map";
import { fleetMapKeys } from "../api/query-keys";
import { mapFleetTruckDetail } from "../model/mappers";

/** The open truck's detail readouts (`GET /fleet/map/{truck_uuid}`), fetched only while one is open. */
export function useFleetTruckDetail(truckUuid: string | null) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: fleetMapKeys.detail(scopeKey, truckUuid ?? ""),
    queryFn: () => fleetMapApi.getFleetTruckDetail(truckUuid!),
    enabled: Boolean(scopeKey && truckUuid),
  });
  const detail = useMemo(() => (query.data ? mapFleetTruckDetail(query.data) : null), [query.data]);
  return { detail, isLoading: query.isLoading };
}
