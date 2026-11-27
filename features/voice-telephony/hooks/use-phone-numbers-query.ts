"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceTelephonyApi } from "../api/requests";
import { voiceTelephonyKeys } from "../api/query-keys";
import { mapApiPhoneNumberToRow } from "../model/phone-number-row";

export function usePhoneNumbersQuery() {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: voiceTelephonyKeys.phoneNumbers(scopeKey),
    queryFn: () => voiceTelephonyApi.listPhoneNumbers(),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => (query.data ?? []).map(mapApiPhoneNumberToRow), [query.data]);
  return { ...query, rows };
}
