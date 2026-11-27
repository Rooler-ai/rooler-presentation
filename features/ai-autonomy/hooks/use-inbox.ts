import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { aiAutonomyApi } from "../api/ai-autonomy";
import { aiAutonomyKeys } from "../api/query-keys";
import type { InboxKind } from "../model/types";

/** The inbox, newest first; optionally one kind / status. */
export function useInboxQuery({ kind, status }: { kind?: InboxKind; status?: string } = {}) {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  // Querykit filters are JSON: `{"kind": {"$eq": "review"}}`.
  const filters: Record<string, { $eq: string }> = {};
  if (kind) filters.kind = { $eq: kind };
  if (status) filters.status = { $eq: status };
  const params = {
    limit: 50,
    ...(Object.keys(filters).length ? { filters: JSON.stringify(filters) } : {}),
  };
  return useQuery({
    queryKey: aiAutonomyKeys.inbox(scopeKey, params),
    queryFn: () => aiAutonomyApi.listInbox(params),
    enabled: canUse && Boolean(scopeKey),
  });
}

/** The badge — refreshed by `ai.inbox.item` (`useAiInboxRealtime`). */
export function useInboxCountsQuery() {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: aiAutonomyKeys.inboxCounts(scopeKey),
    queryFn: () => aiAutonomyApi.inboxCounts(),
    enabled: canUse && Boolean(scopeKey),
  });
}

function useInboxWrite(write: (uuid: string) => Promise<unknown>) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: write,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: aiAutonomyKeys.inboxLists(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: aiAutonomyKeys.inboxCounts(scopeKey) });
    },
  });
}

export const useMarkInboxReadMutation = () => useInboxWrite((uuid) => aiAutonomyApi.markRead(uuid));
export const useMarkInboxDoneMutation = () => useInboxWrite((uuid) => aiAutonomyApi.markDone(uuid));
export const useIgnoreInboxItemMutation = () => useInboxWrite((uuid) => aiAutonomyApi.ignore(uuid));
