"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrFeedbackApi } from "../api/requests";
import { hrFeedbackKeys } from "../api/query-keys";

export function useFeedbackDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrFeedbackKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrFeedbackApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
