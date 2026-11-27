"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceAiListAssistants } from "@/shared/api/generated/voice-ai/voice-ai";

import type { VoiceAssistantSummary } from "../model/types";
import { voiceAssistantSelectorKeys } from "../api/query-keys";

/**
 * Lightweight list hook for selectors. Fetches the tenant-visible assistants
 * only (`/voice/assistants`) — the backend returns any accessible globals it
 * decides to surface via that endpoint, so we never call the super-admin
 * `/voice/system-call-types` from the tenant UI.
 */
export function useAssistantsListForSelector() {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: voiceAssistantSelectorKeys.list(scopeKey),
    queryFn: () => voiceAiListAssistants(),
    enabled: Boolean(scopeKey),
  });

  const items = useMemo<VoiceAssistantSummary[]>(() => query.data ?? [], [query.data]);
  return { items, isLoading: query.isLoading, isError: query.isError };
}
