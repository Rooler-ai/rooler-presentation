"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { BOARD_STALE_MS } from "./use-task-board-query";

/**
 * One card as its dialog shows it (`GET /tasks/{uuid}`). Off while no card is
 * open. A card the caller may not see (an injury claim's, without
 * `claim:medical_read`) answers 404 — to them it does not exist.
 */
export function useTaskQuery(taskUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: taskBoardKeys.task(scopeKey, taskUuid ?? ""),
    queryFn: () => taskBoardApi.getTask(taskUuid ?? ""),
    enabled: Boolean(scopeKey && taskUuid),
    staleTime: BOARD_STALE_MS,
    refetchOnWindowFocus: true,
  });
}

/** Timeline entries one request holds — the API's newest; older ones are not paged in yet. */
const TIMELINE_LIMIT = 50;

/**
 * What happened to a card, newest first: its events (created, moved, promoted,
 * archived, unarchived) and its comments.
 */
export function useTaskTimelineQuery(taskUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: taskBoardKeys.timeline(scopeKey, taskUuid ?? ""),
    queryFn: () => taskBoardApi.getTimeline(taskUuid ?? "", { page: 1, limit: TIMELINE_LIMIT }),
    enabled: Boolean(scopeKey && taskUuid),
    staleTime: BOARD_STALE_MS,
    refetchOnWindowFocus: true,
  });
}

/** Enough suggestions to scroll through; the picker's search narrows the rest. */
const LABEL_SUGGESTIONS_LIMIT = 50;

/**
 * Labels already used on the company's board, most used first — what the
 * labels picker suggests, so a label is reused rather than near-duplicated.
 * Fetched only while a picker is open (a `LabelSuggestionsHook`).
 */
export function useTaskLabelSuggestions(search: string, enabled: boolean) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: taskBoardKeys.labels(scopeKey, search),
    queryFn: () =>
      taskBoardApi.listLabels({ search: search || null, limit: LABEL_SUGGESTIONS_LIMIT }),
    enabled: enabled && Boolean(scopeKey),
    // The list stays put while the next search loads, instead of blinking empty.
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
