"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getCallStatusInfo } from "@/entities/voice-assistant";

import { voiceCallsApi } from "../api/requests";
import { voiceCallsKeys } from "../api/query-keys";
import type { CallStatus } from "../model/types";

/**
 * Load the conversation turns for a call. Polls while the call is still active
 * — new turns stream in — then stops once the call is terminal.
 */
export function useCallTranscriptQuery(uuid: string | null, status: CallStatus | undefined) {
  const scopeKey = useScopeKey();
  const isActive = status ? getCallStatusInfo(status).isActive : false;
  return useQuery({
    queryKey: [...voiceCallsKeys.detail(scopeKey, uuid ?? ""), "transcript"] as const,
    queryFn: () => voiceCallsApi.transcript(uuid!),
    enabled: Boolean(scopeKey && uuid),
    refetchInterval: isActive ? 3000 : false,
  });
}
