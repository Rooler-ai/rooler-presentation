import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { aiAutonomyApi } from "../api/ai-autonomy";
import { aiAutonomyKeys } from "../api/query-keys";
import type { Trigger, TriggerCreateBody, TriggerUpdateBody } from "../model/types";

/** Your triggers (`all` — the company's, for `ai_agent:manage`). */
export function useTriggersQuery({ all = false }: { all?: boolean } = {}) {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  const params = { all, limit: 100 };
  return useQuery({
    queryKey: aiAutonomyKeys.triggers(scopeKey, params),
    queryFn: () => aiAutonomyApi.listTriggers(params),
    enabled: canUse && Boolean(scopeKey),
  });
}

export function useTriggerQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: aiAutonomyKeys.trigger(scopeKey, uuid ?? ""),
    queryFn: () => aiAutonomyApi.getTrigger(uuid as string),
    enabled: canUse && Boolean(scopeKey) && Boolean(uuid),
  });
}

/** A trigger's recent runs (outcome, summary, tokens, delivery). */
export function useTriggerRunsQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: aiAutonomyKeys.triggerRuns(scopeKey, uuid ?? ""),
    queryFn: () => aiAutonomyApi.listTriggerRuns(uuid as string),
    enabled: canUse && Boolean(scopeKey) && Boolean(uuid),
  });
}

/** Every write answers with the trigger (or nothing, for delete): cache it and refresh lists. */
function useTriggerWrite<TArgs>(write: (args: TArgs) => Promise<Trigger | undefined>) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: write,
    onSuccess: (trigger) => {
      if (trigger)
        queryClient.setQueryData(aiAutonomyKeys.trigger(scopeKey, trigger.uuid), trigger);
      void queryClient.invalidateQueries({ queryKey: aiAutonomyKeys.triggerLists(scopeKey) });
    },
  });
}

export const useCreateTriggerMutation = () =>
  useTriggerWrite((data: TriggerCreateBody) => aiAutonomyApi.createTrigger(data));
export const useUpdateTriggerMutation = () =>
  useTriggerWrite(({ uuid, data }: { uuid: string; data: TriggerUpdateBody }) =>
    aiAutonomyApi.updateTrigger(uuid, data),
  );
export const useDeleteTriggerMutation = () =>
  useTriggerWrite((uuid: string) => aiAutonomyApi.deleteTrigger(uuid).then(() => undefined));
export const usePauseTriggerMutation = () =>
  useTriggerWrite((uuid: string) => aiAutonomyApi.pauseTrigger(uuid));
export const useResumeTriggerMutation = () =>
  useTriggerWrite((uuid: string) => aiAutonomyApi.resumeTrigger(uuid));
export const useRenewTriggerMutation = () =>
  useTriggerWrite((uuid: string) => aiAutonomyApi.renewTrigger(uuid));
export const useRunTriggerNowMutation = () =>
  useTriggerWrite((uuid: string) => aiAutonomyApi.runTriggerNow(uuid));
