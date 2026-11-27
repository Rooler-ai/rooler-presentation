"use client";

/**
 * `ai.inbox.item` — a scheduled agent run reported (a result, a question, or a change
 * waiting for approval). Refreshes the badge and the inbox, and says so in a toast.
 * Mounted once, by the AI chat's provider around the app shell.
 */
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { showInfoToast } from "@/shared/ui";
import { aiAutonomyKeys } from "../api/query-keys";

export function useAiInboxRealtime({ enabled = true }: { enabled?: boolean } = {}) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  useEffect(() => {
    if (!enabled) return;
    return realtimeEventBus.onAi("ai.inbox.item", (_qc, _cid, data) => {
      void queryClient.invalidateQueries({ queryKey: aiAutonomyKeys.inboxCounts(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: aiAutonomyKeys.inboxLists(scopeKey) });
      showInfoToast(data.title, data.trigger?.name);
    });
  }, [scopeKey, enabled, queryClient]);
}
