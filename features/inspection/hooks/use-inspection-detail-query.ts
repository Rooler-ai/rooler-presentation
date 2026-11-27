import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { inspectionsGetInspection } from "@/shared/api/generated/inspections/inspections";

import { inspectionsKeys } from "../api/query-keys";

/** Single inspection (detail page) — `GET /api/v1/safety/inspections/{uuid}`. */
export const useInspectionDetailQuery = (uuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: inspectionsKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => inspectionsGetInspection(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
};
