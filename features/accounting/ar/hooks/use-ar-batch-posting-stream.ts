"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { useTaskStore } from "@/entities/task/model/task-store";
import type { ArBatchStatus } from "@/shared/api/generated/models";
import { breadcrumb, reportError } from "@/shared/lib";
import { useScopeKeyOptional } from "@/shared/tenancy";

import { broadcastArBatchChange } from "../lib/ar-batch-sync-channel";
import {
  invalidateArBatchPostingQueries,
  patchArBatchPostingInCache,
} from "../lib/patch-ar-batch-posting-cache";
import { subscribeArBatchPostStatusSse } from "../model/ar-batch-post-status-stream";

const AR_BATCH_STATUS_LABEL: Partial<Record<ArBatchStatus, string>> = {
  posting: "Posting…",
  posted: "Posted",
  delivery_failed: "Delivery failed",
};

/** Product copy for a lost stream — the transport's own message goes to `errorDetail`. */
const STREAM_LOST_MESSAGE =
  "Lost the connection while following the batch posting. Refresh the batch to see its current status.";

/**
 * Subscribes to an `ar-batch` background task SSE and syncs TanStack Query + {@link useTaskStore}.
 * Mount via {@link ARBatchTaskSync} in the root layout.
 */
export function useArBatchPostingStream(taskId: string): void {
  const task = useTaskStore((state) => state.tasks[taskId]);
  const updateTask = useTaskStore((state) => state.updateTask);
  const queryClient = useQueryClient();
  // Mounted by the root layout, so it also renders outside `/[org]`: no scope
  // there means nothing to follow (the caches are keyed on it) until the user
  // is back on a tenant page.
  const scopeKey = useScopeKeyOptional();

  const meta = task?.type === "ar-batch" && task.arBatch?.streamUrl ? task.arBatch : null;

  const updateTaskRef = useRef(updateTask);
  updateTaskRef.current = updateTask;

  useEffect(() => {
    if (!meta || !scopeKey) return;

    const { batchUuid, streamUrl, streamTaskId } = meta;
    let lastStatus: ArBatchStatus | null = null;

    updateTaskRef.current(taskId, { status: "running" });

    return subscribeArBatchPostStatusSse({
      streamUrlHint: streamUrl,
      taskId: streamTaskId,
      batchUuid,
      handlers: {
        onBatchStatus: (payload) => {
          lastStatus = payload.status;
          patchArBatchPostingInCache(queryClient, scopeKey, batchUuid, payload);
          broadcastArBatchChange(batchUuid);
          updateTaskRef.current(taskId, {
            status: "running",
            message: AR_BATCH_STATUS_LABEL[payload.status] ?? `Status: ${payload.status}`,
          });
        },
        onFinished: () => {
          void (async () => {
            try {
              await invalidateArBatchPostingQueries(queryClient, scopeKey, batchUuid);
              broadcastArBatchChange(batchUuid);
            } catch (error) {
              // The batch IS posted on the server — only our cache refresh failed.
              // Finalise the card regardless (F108); the report says why the
              // lists may be stale until the next refetch.
              reportError(error, {
                tags: { flow: "ar_batch_posting" },
                extra: { batchUuid, taskId, streamTaskId, stage: "finalise" },
              });
            } finally {
              updateTaskRef.current(taskId, {
                status: lastStatus === "delivery_failed" ? "failed" : "completed",
                progress: 100,
                message:
                  (lastStatus ? AR_BATCH_STATUS_LABEL[lastStatus] : null) ?? "Posting finished",
              });
            }
          })();
        },
        onStreamFatalError: (error) => {
          // Already reported by the stream (SseClient / failStream) — here we only
          // decide what the user sees. `ui.toast` crumb keeps the copy on the event.
          updateTaskRef.current(taskId, {
            status: "failed",
            message: STREAM_LOST_MESSAGE,
            errorDetail: error.message || undefined,
          });
          breadcrumb("ui.toast", STREAM_LOST_MESSAGE, { batchUuid, taskId }, "error");
          showErrorToast(STREAM_LOST_MESSAGE);
        },
      },
    });
    // Intentionally depending on stable scalar fields of `meta` instead of the
    // object itself — otherwise SSE reconnects on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, meta?.batchUuid, meta?.streamUrl, meta?.streamTaskId, scopeKey, queryClient]);
}
