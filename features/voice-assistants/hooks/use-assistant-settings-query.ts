"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceAssistantsApi } from "../api/requests";
import { voiceAssistantsKeys } from "../api/query-keys";

/** Advanced tuning of one assistant — the detail's `/settings` sibling. */
export function useAssistantSettingsQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: voiceAssistantsKeys.settings(scopeKey, uuid ?? ""),
    queryFn: () => voiceAssistantsApi.getSettings(uuid!),
    enabled: Boolean(scopeKey && uuid),
  });
}
