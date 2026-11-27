"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceAssistantsApi } from "../api/requests";
import { voiceAssistantsKeys } from "../api/query-keys";
import { mapApiAssistantToRow } from "../model/assistant-row";

export function useAssistantsQuery(search: string) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: voiceAssistantsKeys.list(scopeKey),
    queryFn: () => voiceAssistantsApi.list(),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => {
    const all = (query.data ?? []).map(mapApiAssistantToRow);
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.provider.toLowerCase().includes(q) ||
        r.goal.toLowerCase().includes(q),
    );
  }, [query.data, search]);

  return {
    ...query,
    /** Search-filtered. */
    rows,
    /**
     * How many the company has, ignoring `search` — so callers can tell an
     * empty company ("no assistants yet") from a search that matched nothing,
     * which need opposite UI.
     */
    total: query.data?.length ?? 0,
  };
}
