"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceAiListCalls } from "@/shared/api/generated/voice-ai/voice-ai";

import { voiceCallsBaseKeys } from "../api/query-keys";
import type { VoiceCallRead } from "../model/types";
import { getCallStatusInfo } from "../model/call-status-config";

/** Backend caps `limit` at 100 — one page is a record's whole recent history. */
const OWNER_CALLS_PAGE_LIMIT = 100;

/** Still in flight — worth polling while any such call is present. */
export function isVoiceCallActive(call: Pick<VoiceCallRead, "status">): boolean {
  return getCallStatusInfo(call.status).isActive;
}

export interface OwnerVoiceCallsParams {
  /** The `owner_type` the trigger sent — "issue", "driver", "candidate", … */
  ownerType: string;
  /** The record's uuid, as sent in `TriggerCallRequest.owner_uuid`. */
  ownerUuid: string | null | undefined;
  enabled?: boolean;
}

/**
 * One record's AI calls, newest first — read from the entity layer so any
 * detail page (an issue's "Calls made" tab, a driver's call history) can show
 * its own slice without importing `features/voice-calls`.
 *
 * Filtered server-side on `owner_type` + `owner_uuid` (`GET /voice/calls`
 * unified envelope, BAC-367); the response is unwrapped to its `items`.
 *
 * Keyed on `voiceCallsBaseKeys.list` — the factory `features/voice-calls`
 * spreads and `useTriggerCallMutation` invalidates — so a call placed from
 * the page appears here at once.
 */
export function useOwnerVoiceCallsQuery({
  ownerType,
  ownerUuid,
  enabled = true,
}: OwnerVoiceCallsParams) {
  const scopeKey = useScopeKey();
  const filters = JSON.stringify({
    owner_type: { $eq: ownerType },
    owner_uuid: { $eq: ownerUuid },
  });
  return useQuery({
    queryKey: voiceCallsBaseKeys.list(scopeKey, { filters }),
    queryFn: async () => {
      const page = await voiceAiListCalls({
        filters,
        sort: "started_at:desc,created_at:desc",
        limit: OWNER_CALLS_PAGE_LIMIT,
      });
      return page.items ?? [];
    },
    enabled: Boolean(scopeKey) && Boolean(ownerUuid) && enabled,
    // Poll while any call is still in flight; back off once everything settled.
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      return data.some(isVoiceCallActive) ? 4000 : false;
    },
  });
}
