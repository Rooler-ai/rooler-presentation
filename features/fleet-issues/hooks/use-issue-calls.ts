"use client";

import { useMemo } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useOwnerVoiceCallsQuery, type VoiceCallRead } from "@/entities/voice-assistant";

import type { ShopPlaceRead, ShopSearchRead } from "../model/shop-types";
import { issueShopBook } from "../lib/shop-search";

export interface IssueCallsState {
  /** Newest first. */
  calls: VoiceCallRead[];
  /** `place_id` → shop, for naming the cards (the trigger stores it in `metadata`). */
  shopByPlaceId: Map<string, ShopPlaceRead>;
  isLoading: boolean;
  isError: boolean;
  /** `voice:read` — the same gate as Agents › Logs; without it the query never runs and the tab body explains why. Placing a call stays on `voice:call` (the Call button self-gates). */
  canViewCalls: boolean;
}

/**
 * The AI calls placed from this issue — what the rail's "Calls made" tab
 * shows. Server-filtered on `owner_type: "issue"` + `owner_uuid` (BAC-367),
 * so a call to the same shop from another issue does not leak in.
 *
 * Polling is inherited from `useOwnerVoiceCallsQuery` (4 s while any call is
 * live); a call triggered from this page invalidates the same key prefix, so
 * the new "Queued" card appears at once.
 */
export function useIssueCalls(issueUuid: string, searches: ShopSearchRead[]): IssueCallsState {
  const canViewCalls = useCan(PERMISSIONS.VOICE_READ);
  const shopByPlaceId = useMemo(() => issueShopBook(searches), [searches]);
  const query = useOwnerVoiceCallsQuery({
    ownerType: "issue",
    ownerUuid: issueUuid,
    enabled: canViewCalls,
  });
  return {
    calls: query.data ?? [],
    shopByPlaceId,
    isLoading: query.isLoading,
    isError: query.isError,
    canViewCalls,
  };
}
