"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { isVoiceCallActive } from "@/entities/voice-assistant";

import { voiceCallsApi } from "../api/requests";
import { voiceCallsKeys } from "../api/query-keys";

export function useCallDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: voiceCallsKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => voiceCallsApi.get(uuid!),
    enabled: Boolean(scopeKey && uuid),
    // Poll while the call is still active — status/summary/extracted stream in.
    refetchInterval: (q) => {
      const data = q.state.data;
      if (!data) return 2000;
      return isVoiceCallActive(data) ? 3000 : false;
    },
  });
}
