"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceTelephonyApi } from "../api/requests";
import { voiceTelephonyKeys } from "../api/query-keys";
import { mapApiTrunkToRow } from "../model/trunk-row";

export function useTrunksQuery() {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: voiceTelephonyKeys.trunks(scopeKey),
    queryFn: () => voiceTelephonyApi.listTrunks(),
    enabled: Boolean(scopeKey),
  });
  const rows = useMemo(() => (query.data ?? []).map(mapApiTrunkToRow), [query.data]);
  return { ...query, rows };
}
