"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  voiceAiListVoiceProviders,
  voiceAiListVoices,
} from "@/shared/api/generated/voice-ai/voice-ai";

import type { VoiceLibraryProvider, VoiceLibraryResponse } from "../model/catalog-types";

export interface VoiceLibraryQueryParams {
  provider: string;
  search?: string;
  gender?: string;
  language?: string;
  limit?: number;
  offset?: number;
}

/**
 * Both endpoints are `unknown` in the spec, so nothing pins the envelope —
 * accept a bare array or the common wrappers instead of trusting a cast
 * (`providers.map is not a function` in prod taught us that).
 */
function unwrapArray(raw: unknown, ...keys: string[]): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "object" && raw !== null) {
    for (const key of keys) {
      const inner = (raw as Record<string, unknown>)[key];
      if (Array.isArray(inner)) return inner;
    }
  }
  return [];
}

/** TTS providers that actually have voices, in picker order. */
export function useVoiceLibraryProvidersQuery() {
  const scopeKey = useScopeKey();
  return useQuery<VoiceLibraryProvider[]>({
    queryKey: ["voice-library-providers", scopeKey] as const,
    queryFn: async () => {
      const raw = await voiceAiListVoiceProviders();
      return unwrapArray(raw, "providers", "items") as VoiceLibraryProvider[];
    },
    enabled: Boolean(scopeKey),
    // The provider list changes on backend deploys, not at runtime.
    staleTime: 60 * 60 * 1000,
  });
}

/**
 * One provider's paged voice library. `keepPreviousData` so paging/searching
 * doesn't blank the picker between requests.
 */
export function useVoiceLibraryQuery(
  params: VoiceLibraryQueryParams,
  opts?: { enabled?: boolean },
) {
  const scopeKey = useScopeKey();
  return useQuery<VoiceLibraryResponse>({
    queryKey: [
      "voice-library",
      scopeKey,
      params.provider,
      params.search ?? "",
      params.gender ?? "",
      params.language ?? "",
      params.limit ?? 50,
      params.offset ?? 0,
    ] as const,
    queryFn: async () => {
      const raw = await voiceAiListVoices(params);
      // Expected: {items, total, ...}. A bare array (shape drift) still renders.
      if (Array.isArray(raw)) {
        return {
          items: raw,
          total: raw.length,
          limit: params.limit ?? 50,
          offset: params.offset ?? 0,
          provider: params.provider,
        } as VoiceLibraryResponse;
      }
      return raw as VoiceLibraryResponse;
    },
    enabled: Boolean(scopeKey) && Boolean(params.provider) && (opts?.enabled ?? true),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}
