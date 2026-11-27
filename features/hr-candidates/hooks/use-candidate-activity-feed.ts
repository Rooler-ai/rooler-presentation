"use client";

import { useCallback, useMemo } from "react";

import { useOwnerVoiceCallsQuery } from "@/entities/voice-assistant";
import type { StepRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { mergeActivityFeed } from "../lib/activity-feed";
import type { CandidateActivityEntry } from "../model/candidate-activity";
import {
  useCandidateActivityQuery,
  useCandidateEventLogQuery,
  useCandidateInboundMessagesQuery,
} from "./use-candidate-activity-query";
import { useCandidateTasksQuery } from "./use-candidate-tasks-query";

export interface CandidateActivityFeed {
  entries: CandidateActivityEntry[];
  isLoading: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
  /** `task:read` — without it the tab shows no tasks, nor the Tasks filter. */
  tasksVisible: boolean;
}

/**
 * The Activity tab's feed: the case's audit rows (paged), the candidate's
 * event log, the AI calls on the candidate (polled while one is live), the
 * texts and email replies that came in on the case and the case's tasks,
 * merged newest first (`mergeActivityFeed`).
 * Each source needs its own read permission and is simply absent without it;
 * without `task:read` no task shows at all (`tasksVisible`).
 * `steps` (from the hiring case) name the step a record is about.
 */
export function useCandidateActivityFeed(
  candidateUuid: string,
  steps: readonly StepRead[] | undefined,
): CandidateActivityFeed {
  const canReadCalls = useCan(PERMISSIONS.VOICE_READ);
  const canReadTasks = useCan(PERMISSIONS.TASK_READ);
  const activity = useCandidateActivityQuery(candidateUuid);
  const eventLogs = useCandidateEventLogQuery(candidateUuid);
  const inbound = useCandidateInboundMessagesQuery(candidateUuid);
  const tasks = useCandidateTasksQuery(candidateUuid);
  const calls = useOwnerVoiceCallsQuery({
    ownerType: "candidate",
    ownerUuid: candidateUuid,
    enabled: canReadCalls,
  });

  const entries = useMemo(
    () =>
      mergeActivityFeed({
        rows: activity.data?.pages.flatMap((page) => page.items ?? []) ?? [],
        hasMoreRows: Boolean(activity.hasNextPage),
        tasks: canReadTasks ? (tasks.data ?? []) : [],
        calls: calls.data ?? [],
        inboundMessages: inbound.data ?? [],
        eventLogs: eventLogs.data ?? [],
        steps,
      }),
    [
      activity.data,
      activity.hasNextPage,
      canReadTasks,
      tasks.data,
      calls.data,
      inbound.data,
      eventLogs.data,
      steps,
    ],
  );

  const { fetchNextPage } = activity;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  return {
    entries,
    // `isLoading`, not `isPending`: a source switched off by a permission stays pending.
    isLoading:
      activity.isLoading ||
      eventLogs.isLoading ||
      inbound.isLoading ||
      tasks.isLoading ||
      calls.isLoading,
    hasMore: Boolean(activity.hasNextPage),
    isLoadingMore: activity.isFetchingNextPage,
    loadMore,
    tasksVisible: canReadTasks,
  };
}
