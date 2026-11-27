"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceAiAssistantOptions } from "@/shared/api/generated/voice-ai/voice-ai";

import type { VoiceAiOptionsResponse } from "../model/catalog-types";

/**
 * Curated model + voice catalog from the backend. Powers the two dropdowns
 * in the assistant form so a typo can't 502 the call at trigger time.
 */
export function useVoiceAiOptionsQuery() {
  const scopeKey = useScopeKey();
  return useQuery<VoiceAiOptionsResponse>({
    queryKey: ["voice-ai-options", scopeKey] as const,
    queryFn: () => voiceAiAssistantOptions() as Promise<VoiceAiOptionsResponse>,
    enabled: Boolean(scopeKey),
    staleTime: 5 * 60 * 1000,
  });
}
