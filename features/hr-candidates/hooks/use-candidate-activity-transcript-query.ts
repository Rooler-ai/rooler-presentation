"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceAiGetCallTranscript } from "@/shared/api/generated/voice-ai/voice-ai";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * One call's turns (`GET /voice/calls/{uuid}/transcript`), read only once its
 * card's "Show transcript" opens — a candidate can have dozens of calls.
 * Polls while the call is still live. `features/voice-calls` has the same
 * read but features don't import each other.
 */
export function useCandidateActivityTranscriptQuery(
  callUuid: string,
  { enabled, live }: { enabled: boolean; live: boolean },
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrCandidatesKeys.callTranscript(scopeKey, callUuid),
    queryFn: () => voiceAiGetCallTranscript(callUuid),
    enabled: Boolean(scopeKey) && enabled,
    refetchInterval: live ? 3000 : false,
  });
}
