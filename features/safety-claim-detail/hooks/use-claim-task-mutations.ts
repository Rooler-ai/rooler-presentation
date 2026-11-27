"use client";

import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  claimsCompleteClaimTask,
  claimsCreateClaimTask,
  claimsDeleteClaimTask,
  claimsGetClaim,
  claimsPutInjury,
  claimsRecordWorkStatus,
  claimsReportClaimToInsurer,
  claimsUpdateClaimTask,
} from "@/shared/api/generated/claims/claims";
import type {
  ClaimTaskCreate,
  ClaimTaskRead,
  ClaimTaskUpdate,
  InjuryUpdate,
  InsurerReportIn,
  OshaEntryUpdate,
  TaskCompleteIn,
  WorkStatusIn,
} from "@/shared/api/generated/models";
import {
  oshaRecordkeepingGetOshaEntry,
  oshaRecordkeepingPutOshaEntry,
} from "@/shared/api/generated/osha-recordkeeping/osha-recordkeeping";
import { logger } from "@/shared/lib";
import { useScopeKey } from "@/shared/tenancy";

import { claimDetailKeys } from "../api/query-keys";
import { applyTaskPatch } from "../lib/claim-tasks";
import { useClaimMutation, useClaimRefresh } from "./use-claim-mutation";

/**
 * After a write whose answer isn't the claim detail (a task PATCH, the
 * injury forms): `GET /claims/{uuid}` first — the detail is where the backend
 * checks off the tasks whose fact is now in (handoff 28) — then the rest of
 * the claim (its tasks list included) from that settled state.
 */
const useRefreshDetailFirst = (claimUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const refresh = useClaimRefresh(claimUuid);
  return useCallback(async () => {
    const detail = await queryClient.fetchQuery({
      queryKey: claimDetailKeys.detail(scopeKey, claimUuid),
      queryFn: ({ signal }) => claimsGetClaim(claimUuid, { signal }),
      staleTime: 0,
    });
    await refresh(detail);
  }, [queryClient, scopeKey, claimUuid, refresh]);
};

/*
 * The Tasks board's writes. Each lands in the tasks cache at once — a moved
 * card stays where it was dropped, a new one shows as the form closes — and
 * the rest of the claim (its detail, activity, the list) refreshes in the
 * background, not awaited: waiting on that refetch is what held a dropped card
 * and an open form for seconds. Toasts stay with the caller.
 */

const useTasksCache = (claimUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const queryKey = claimDetailKeys.tasks(scopeKey, claimUuid);
  const refresh = useRefreshDetailFirst(claimUuid);
  const set = (update: (tasks: ClaimTaskRead[]) => ClaimTaskRead[]) =>
    queryClient.setQueryData<ClaimTaskRead[]>(queryKey, (tasks) => (tasks ? update(tasks) : tasks));
  return {
    queryClient,
    queryKey,
    set,
    refreshLater: () => void refresh().catch(logger.captureException),
  };
};

/**
 * PATCH one task. Applied to the cache first and put back if it fails (only
 * that task — another card's move that landed since stays); the answer then
 * replaces it. `assigneeName` names a picked assignee for the moment between.
 */
export const useUpdateClaimTask = (claimUuid: string) => {
  const { queryClient, queryKey, set, refreshLater } = useTasksCache(claimUuid);
  return useMutation({
    mutationFn: ({
      taskUuid,
      body,
    }: {
      taskUuid: string;
      body: ClaimTaskUpdate;
      assigneeName?: string | null;
    }) => claimsUpdateClaimTask(claimUuid, taskUuid, body),
    onMutate: async ({ taskUuid, body, assigneeName }) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient
        .getQueryData<ClaimTaskRead[]>(queryKey)
        ?.find((t) => t.uuid === taskUuid);
      if (before)
        set((tasks) =>
          tasks.map((t) => (t.uuid === taskUuid ? applyTaskPatch(t, body, assigneeName) : t)),
        );
      return { before };
    },
    onSuccess: (task) => set((tasks) => tasks.map((t) => (t.uuid === task.uuid ? task : t))),
    onError: (_error, _vars, context) => {
      const before = context?.before;
      if (before) set((tasks) => tasks.map((t) => (t.uuid === before.uuid ? before : t)));
    },
    onSettled: refreshLater,
  });
};

/**
 * POST a task — straight into its column through `started` / `done` on the
 * create (BAC-469), one request — and add it to the board.
 */
export const useCreateClaimTask = (claimUuid: string) => {
  const { set, refreshLater } = useTasksCache(claimUuid);
  return useMutation({
    mutationFn: ({ body }: { body: ClaimTaskCreate }) => claimsCreateClaimTask(claimUuid, body),
    onSuccess: (task) => set((tasks) => [...tasks.filter((t) => t.uuid !== task.uuid), task]),
    // A refresh either way: the server's order and timestamps replace the optimistic row.
    onSettled: refreshLater,
  });
};

/** DELETE a task; it leaves the board at once and comes back if the call fails. */
export const useDeleteClaimTask = (claimUuid: string) => {
  const { queryClient, queryKey, set, refreshLater } = useTasksCache(claimUuid);
  return useMutation({
    mutationFn: (taskUuid: string) => claimsDeleteClaimTask(claimUuid, taskUuid),
    onMutate: async (taskUuid) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ClaimTaskRead[]>(queryKey);
      set((tasks) => tasks.filter((t) => t.uuid !== taskUuid));
      return { previous };
    },
    onError: (_error, taskUuid, context) => {
      const removed = context?.previous?.find((t) => t.uuid === taskUuid);
      if (removed) set((tasks) => [...tasks, removed]);
    },
    onSettled: refreshLater,
  });
};

/**
 * `POST …/tasks/{task_uuid}/complete` with the task's form block (or `{}`):
 * answers the claim detail, which goes straight into the cache.
 */
export const useCompleteClaimTask = (claimUuid: string) =>
  useClaimMutation(
    claimUuid,
    ({ taskUuid, body }: { taskUuid: string; body: TaskCompleteIn }) =>
      claimsCompleteClaimTask(claimUuid, taskUuid, body),
    { toDetail: (detail) => detail },
  );

/** `POST …/insurer-report` (handoff 31): answers the claim detail. */
export const useReportClaimToInsurer = (claimUuid: string) =>
  useClaimMutation(
    claimUuid,
    (body: InsurerReportIn) => claimsReportClaimToInsurer(claimUuid, body),
    { toDetail: (detail) => detail },
  );

/** A write that doesn't answer the detail, refreshed detail first. */
const useNonDetailWrite = <TVars, TResult>(
  claimUuid: string,
  mutationFn: (vars: TVars) => Promise<TResult>,
) => {
  const refresh = useRefreshDetailFirst(claimUuid);
  // Not awaited: a failed refetch must not turn a saved write into an error.
  return useMutation({
    mutationFn,
    onSuccess: () => void refresh().catch(logger.captureException),
  });
};

/** The claim's OSHA 300 log entry or Rooler's suggestion (terminal, next case number). */
export const useOshaEntryQuery = (claimUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();
  return useQuery({
    // Under the claim's key, so every claim write refreshes it too.
    queryKey: [...claimDetailKeys.detail(scopeKey, claimUuid), "osha_entry"] as const,
    queryFn: ({ signal }) => oshaRecordkeepingGetOshaEntry(claimUuid, { signal }),
    enabled: Boolean(scopeKey && claimUuid) && enabled,
    retry: false,
  });
};

/** `PUT …/osha-entry`. */
export const usePutOshaEntry = (claimUuid: string) =>
  useNonDetailWrite(claimUuid, (body: OshaEntryUpdate) =>
    oshaRecordkeepingPutOshaEntry(claimUuid, body),
  );

/** `POST …/work-status`. */
export const useRecordWorkStatus = (claimUuid: string) =>
  useNonDetailWrite(claimUuid, (body: WorkStatusIn) => claimsRecordWorkStatus(claimUuid, body));

/** `PUT …/injury` with only the fields the form sets (the backend keeps the rest). */
export const usePutInjuryFacts = (claimUuid: string) =>
  useNonDetailWrite(claimUuid, (body: InjuryUpdate) => claimsPutInjury(claimUuid, body));
