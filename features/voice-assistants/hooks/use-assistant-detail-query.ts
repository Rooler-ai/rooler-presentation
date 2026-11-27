"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceAssistantsApi } from "../api/requests";
import { voiceAssistantsKeys } from "../api/query-keys";

export function useAssistantDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: voiceAssistantsKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => voiceAssistantsApi.get(uuid!),
    enabled: Boolean(scopeKey && uuid),
  });
}
