"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  loadTasksCancelLoadTaskReminder,
  loadTasksCreateLoadTask,
  loadTasksDeleteLoadTask,
  loadTasksDeleteLoadTaskAttachment,
  loadTasksDownloadLoadTaskAttachment,
  loadTasksGetLoadTask,
  loadTasksListLoadTaskLabels,
  loadTasksListLoadTasks,
  loadTasksLoadTaskTotals,
  loadTasksSetLoadTaskReminder,
  loadTasksShareLoadTask,
  loadTasksUpdateLoadTask,
  loadTasksUploadLoadTaskAttachments,
} from "@/shared/api/generated/load-tasks/load-tasks";
import type {
  LoadTaskCreate,
  LoadTaskRead,
  LoadTaskShare,
  LoadTaskUpdate,
  PageLoadTaskRead,
} from "@/shared/api/generated/models";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { invalidateLoadTaskLists } from "../api/load-task-cache";
import { loadsKeys } from "../api/query-keys";
import { getAssigneeMembershipError } from "../model/load-task-errors";
import type { LoadTaskStatus } from "../model/load-task-status";

/** A load carries a handful of tasks; one page at the API's cap holds them all. */
const TASKS_LIMIT = 200;

const NO_TASKS: LoadTaskRead[] = [];
/* Module-level so the board gets the same array until the data really changes —
   `KanbanView` reseeds (and drops an in-flight drag) on a new `items`. */
const selectTasks = (page: PageLoadTaskRead) => page.items ?? NO_TASKS;

/** The load's tasks, in the office's `display_order` (the API's order). */
export function useLoadTasksQuery(loadUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.tasks(scopeKey, loadUuid),
    queryFn: () => loadTasksListLoadTasks(loadUuid, { limit: TASKS_LIMIT }),
    select: selectTasks,
    enabled: Boolean(scopeKey && loadUuid),
  });
}

/**
 * Add a load-wide task. The create body has no `status` — every new task
 * starts in To Do — so one made from another column is moved there right
 * after, in the same mutation.
 */
export function useCreateLoadTaskMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "tasks", "create"],
    mutationFn: async ({ status, ...body }: LoadTaskCreate & { status: LoadTaskStatus }) => {
      const task = await loadTasksCreateLoadTask(loadUuid, body);
      return task.status === status ? task : loadTasksUpdateLoadTask(task.uuid, { status });
    },
    // An assignee outside the load's company is the form's to show, on its field.
    onError: (error) => {
      if (!getAssigneeMembershipError(error))
        showApiErrorToast(error, "Could not create the task.");
    },
    // Settled, not success: a create whose follow-up move failed still made a task.
    onSettled: (_task, _error, { labels }) => {
      void invalidateLoadTaskLists(queryClient, scopeKey, loadUuid);
      // A label typed here is a suggestion on every other task now.
      if (labels?.length) {
        void queryClient.invalidateQueries({ queryKey: loadsKeys.taskLabels(scopeKey) });
      }
    },
  });
}

/**
 * One task as its dialog shows it (`GET /load-tasks/{uuid}`). Keyed under the
 * load's `tasks`, so a board change refreshes an open dialog too. Off while no
 * task is open.
 */
export function useLoadTaskQuery(loadUuid: string, taskUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.task(scopeKey, loadUuid, taskUuid ?? ""),
    queryFn: () => loadTasksGetLoadTask(taskUuid ?? ""),
    enabled: Boolean(scopeKey && loadUuid && taskUuid),
  });
}

/**
 * How many tasks the load has (`total`, every status) — the Tasks pill's badge,
 * shown before the tab is ever opened. Refetched with the board (see
 * `loadsKeys.taskTotals`), so it follows every create, move and delete.
 */
export function useLoadTaskTotalQuery(loadUuid: string) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.taskTotals(scopeKey, loadUuid),
    queryFn: () => loadTasksLoadTaskTotals(loadUuid),
    select: (totals) => totals.total,
    enabled: Boolean(scopeKey && loadUuid),
  });
}

/** Enough suggestions to scroll through; the picker's search narrows the rest. */
const LABEL_SUGGESTIONS_LIMIT = 50;

/**
 * Labels already used on the company's tasks, most used first — what the
 * labels picker suggests, so a label is reused rather than near-duplicated.
 * Fetched only while the picker is open.
 */
export function useLoadTaskLabelSuggestions(search: string, enabled: boolean) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.taskLabels(scopeKey, search),
    queryFn: () =>
      loadTasksListLoadTaskLabels({ search: search || null, limit: LABEL_SUGGESTIONS_LIMIT }),
    enabled: enabled && Boolean(scopeKey),
    // The list stays put while the next search loads, instead of blinking empty.
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/**
 * Edit one task. A `status` or `labels` change is applied to the cache at once
 * — a board drop would otherwise sit in its new column with nothing behind it
 * — and put back if the PATCH fails, which is what snaps the card home. The
 * PATCH answers with the whole task, which replaces the cached one, so an
 * inline edit that closes on success never shows the old value until the
 * refetch lands.
 */
export function useUpdateLoadTaskMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const queryKey = loadsKeys.tasks(scopeKey, loadUuid);

  return useMutation({
    mutationKey: ["loads", "tasks", "update"],
    mutationFn: ({ taskUuid, payload }: { taskUuid: string; payload: LoadTaskUpdate }) =>
      loadTasksUpdateLoadTask(taskUuid, payload),
    onMutate: async ({ taskUuid, payload }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<PageLoadTaskRead>(queryKey);
      const { status, labels } = payload;
      const patch: Partial<LoadTaskRead> = {
        ...(status ? { status } : {}),
        // `null` clears them, the same as `[]`.
        ...(labels !== undefined ? { labels: labels ?? [] } : {}),
      };
      const before = previous?.items?.find((task) => task.uuid === taskUuid);
      if (!previous || !before || Object.keys(patch).length === 0) return { before: undefined };
      queryClient.setQueryData<PageLoadTaskRead>(queryKey, {
        ...previous,
        items: previous.items?.map((task) =>
          task.uuid === taskUuid ? { ...task, ...patch } : task,
        ),
      });
      return { before };
    },
    onSuccess: (task) => {
      queryClient.setQueryData<PageLoadTaskRead>(queryKey, (page) =>
        page
          ? { ...page, items: page.items?.map((item) => (item.uuid === task.uuid ? task : item)) }
          : page,
      );
      // The same full task the dialog reads, so it shows the save at once too.
      queryClient.setQueryData(loadsKeys.task(scopeKey, loadUuid, task.uuid), task);
    },
    onError: (error, _vars, context) => {
      // Only the task applied ahead goes back — never the board as it was then,
      // which would undo another card's move that has landed since.
      const before = context?.before;
      if (before) {
        queryClient.setQueryData<PageLoadTaskRead>(queryKey, (page) =>
          page
            ? {
                ...page,
                items: page.items?.map((task) => (task.uuid === before.uuid ? before : task)),
              }
            : page,
        );
      }
      // An assignee outside the load's company is the caller's to show (the form's field).
      if (!getAssigneeMembershipError(error))
        showApiErrorToast(error, "Could not update the task.");
    },
    onSettled: (_task, _error, { payload }) => {
      void invalidateLoadTaskLists(queryClient, scopeKey, loadUuid);
      // A label typed here is a suggestion on every other task now.
      if (payload.labels !== undefined) {
        void queryClient.invalidateQueries({ queryKey: loadsKeys.taskLabels(scopeKey) });
      }
    },
  });
}

/** Remove a task. A soft delete on the API — it stays in the load's history. */
export function useDeleteLoadTaskMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "tasks", "delete"],
    mutationFn: (taskUuid: string) => loadTasksDeleteLoadTask(taskUuid),
    onError: (error) => showApiErrorToast(error, "Could not delete the task."),
    onSuccess: (_data, taskUuid) => {
      // Dropped, not refreshed: a stale copy would reopen from a `?task=` link
      // as if the task were still there, since a failed refetch keeps the data.
      queryClient.removeQueries({ queryKey: loadsKeys.task(scopeKey, loadUuid, taskUuid) });
      return invalidateLoadTaskLists(queryClient, scopeKey, loadUuid);
    },
  });
}

/**
 * Send a task to colleagues — each gets an in-app notification that opens it.
 * The API counts only the notifications it sent: the sender and anyone with
 * in-app notifications off are skipped, and the toast says so.
 */
export function useShareLoadTaskMutation() {
  return useMutation({
    mutationKey: ["loads", "tasks", "share"],
    mutationFn: ({ taskUuid, body }: { taskUuid: string; body: LoadTaskShare }) =>
      loadTasksShareLoadTask(taskUuid, body),
    onSuccess: ({ shared_with: sent }, { body }) => {
      const asked = body.user_uuids.length;
      const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
      showSuccessToast(
        sent === asked
          ? `Shared with ${people(sent)}`
          : `Shared with ${sent} of ${people(asked)} — the rest are you or have in-app notifications off`,
      );
    },
    onError: (error) => showApiErrorToast(error, "Could not share the task."),
  });
}

/**
 * Set or move the caller's own reminder (`PUT /load-tasks/{uuid}/reminder`),
 * `remind_at` ISO-8601 with an offset. Personal: the task's `reminder` is the
 * caller's, so the task is refetched rather than patched by hand.
 */
export function useSetLoadTaskReminderMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "tasks", "reminder", "set"],
    mutationFn: ({ taskUuid, remindAt }: { taskUuid: string; remindAt: string }) =>
      loadTasksSetLoadTaskReminder(taskUuid, { remind_at: remindAt }),
    onError: (error) => showApiErrorToast(error, "Could not set the reminder."),
    onSuccess: () => invalidateLoadTaskLists(queryClient, scopeKey, loadUuid),
  });
}

/** Cancel the caller's reminder — 204 whether or not there was one. */
export function useCancelLoadTaskReminderMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "tasks", "reminder", "cancel"],
    mutationFn: (taskUuid: string) => loadTasksCancelLoadTaskReminder(taskUuid),
    onError: (error) => showApiErrorToast(error, "Could not cancel the reminder."),
    onSuccess: () => invalidateLoadTaskLists(queryClient, scopeKey, loadUuid),
  });
}

/**
 * Attach files (up to 10 a request, 25 MB each; documents, images and
 * spreadsheets). The API checks every file before storing the first, so a
 * refused request attaches nothing — one toast says why. The detail's
 * `attachments` and the card's `attachment_count` both come back on refetch.
 */
export function useUploadLoadTaskAttachmentsMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "tasks", "attachments", "upload"],
    mutationFn: ({ taskUuid, files }: { taskUuid: string; files: File[] }) =>
      loadTasksUploadLoadTaskAttachments(taskUuid, { files }),
    onError: (error) => showApiErrorToast(error, "Could not attach the files."),
    onSuccess: () => invalidateLoadTaskLists(queryClient, scopeKey, loadUuid),
  });
}

/** Remove an attachment (soft-deleted row, stored object removed). */
export function useDeleteLoadTaskAttachmentMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "tasks", "attachments", "delete"],
    mutationFn: ({ taskUuid, fileUuid }: { taskUuid: string; fileUuid: string }) =>
      loadTasksDeleteLoadTaskAttachment(taskUuid, fileUuid),
    onError: (error) => showApiErrorToast(error, "Could not remove the attachment."),
    onSuccess: () => invalidateLoadTaskLists(queryClient, scopeKey, loadUuid),
  });
}

/**
 * Open an attachment: a short-lived presigned link that downloads the file
 * under its original name, fetched on the click (it expires) and opened in a
 * new tab.
 */
export function useDownloadLoadTaskAttachmentMutation() {
  return useMutation({
    mutationKey: ["loads", "tasks", "attachments", "download"],
    mutationFn: ({ taskUuid, fileUuid }: { taskUuid: string; fileUuid: string }) =>
      loadTasksDownloadLoadTaskAttachment(taskUuid, fileUuid),
    onSuccess: ({ url }) => {
      window.open(url, "_blank", "noopener,noreferrer");
    },
    onError: (error) => showApiErrorToast(error, "Could not open the attachment."),
  });
}
