"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { exportsApi } from "@/shared/api/exports";
import { dataExportGetJob } from "@/shared/api/generated/data-export/data-export";
import type { CreateExportRequest, ExportJobOut } from "@/shared/api/generated/models";
import { useEffect, useMemo, useRef } from "react";
import { useSSEStream } from "@/shared/hooks/use-sse-stream";
import {
  breadcrumb,
  getApiErrorMessage,
  httpStatusOf,
  reportError,
  reportMessage,
} from "@/shared/lib";
import {
  useTaskStore,
  type BackgroundTask,
  type TaskStatus,
} from "@/entities/task/model/task-store";
import { jobSelection, scopeHeader, useScopeKeyOptional } from "@/shared/tenancy";

import { exportKeys } from "./query-keys";

/**
 * Fetch available tables for export
 */
export function useExportTablesQuery() {
  // One registry for every table — one gate covers every Export control.
  const canRead = useCan(PERMISSIONS.DATA_EXPORT_READ);
  // Mounted from the root layout too (see useCreateExportMutation): null off-tenant.
  const scopeKey = useScopeKeyOptional();
  return useQuery({
    queryKey: exportKeys.tables(scopeKey),
    queryFn: () => exportsApi.getTables(),
    staleTime: 1000 * 60 * 5, // 5 minutes
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * Create a new export job
 */
export function useCreateExportMutation() {
  const queryClient = useQueryClient();
  // The export dialog is mounted in the root layout (it opens from any page),
  // so this hook also renders on global routes like `/` — no organization there.
  const scopeKey = useScopeKeyOptional();

  return useMutation({
    mutationFn: ({ tableKey, request }: { tableKey: string; request: CreateExportRequest }) =>
      exportsApi.createJob(tableKey, request),
    onSuccess: () => {
      if (scopeKey) void queryClient.invalidateQueries({ queryKey: exportKeys.jobs(scopeKey) });
    },
  });
}

const DOWNLOAD_URL_POLL_MS = 2000;
const DOWNLOAD_URL_MAX_ATTEMPTS = 30;
/** Consecutive failed `GET /exports/{uuid}` checks before the task card gives up (F028). */
const STATUS_CHECK_MAX_FAILURES = 3;

/** Product copy for a status check that keeps failing; the backend's words go to `errorDetail`. */
const STATUS_CHECK_FAILED_MESSAGE = "Could not check the export status";

/**
 * A 404 on a status check. The check carries the job's OWN companies, so it
 * never means "outside the current selection" — the job is gone, or one of
 * its companies is no longer accessible.
 */
const EXPORT_JOB_NOT_FOUND_MESSAGE =
  "Export job not found — it expired or one of its companies is no longer accessible";

/**
 * `GET /exports/jobs/{uuid}` under the companies the job was created with
 * (recorded on the task, see `jobCompanies`): the card outlives the page
 * and the selection, so narrowing the picker mid-export must not 404 it. The
 * interceptor leaves a pre-set `X-Company-IDs` alone. A task persisted before
 * the companies were recorded follows the URL selection, as before.
 */
const getExportJob = (jobUuid: string): Promise<ExportJobOut> => {
  const selection = jobSelection(useTaskStore.getState().tasks[jobUuid]?.meta);
  return dataExportGetJob(jobUuid, selection ? { headers: scopeHeader(selection) } : undefined);
};

const mapStatusToTaskStatus = (apiStatus: string): TaskStatus => {
  if (apiStatus === "completed") return "completed";
  if (apiStatus === "failed") return "failed";
  if (apiStatus === "cancelled") return "cancelled";
  if (apiStatus === "pending") return "pending";
  return "running";
};

const isApiStatusTerminal = (status: string) =>
  status === "completed" || status === "failed" || status === "cancelled";

/** Completed on API without a file URL yet — keep task active until URL is ready. */
const resolveTaskStatusFromJob = (job: ExportJobOut): TaskStatus => {
  const mapped = mapStatusToTaskStatus(job.status);
  if (mapped === "completed" && !job.download_url) {
    return "running";
  }
  return mapped;
};

const resolveProgressFromJob = (job: ExportJobOut): number => {
  if (job.status === "completed") return 100;
  const totalRows = job.total_rows ?? 0;
  const exportedRows = job.exported_rows ?? 0;
  if (totalRows > 0) {
    return Math.round((exportedRows / totalRows) * 100);
  }
  return 0;
};

const resolveMessageFromJob = (job: ExportJobOut): string | undefined => {
  if (job.status === "completed" && !job.download_url) {
    return job.message || "Preparing download...";
  }
  return job.message || undefined;
};

const applyExportJobToTask = (
  jobUuid: string,
  job: ExportJobOut,
  updateTask: (id: string, updates: Partial<BackgroundTask>) => void,
  options?: {
    connectionStatus?: BackgroundTask["connectionStatus"];
    clearConnection?: boolean;
  },
) => {
  const status = resolveTaskStatusFromJob(job);
  const isTerminal = status === "completed" || status === "failed" || status === "cancelled";

  const progress = resolveProgressFromJob(job);
  const message = resolveMessageFromJob(job);
  const downloadUrl = job.download_url || undefined;
  const errorDetail = job.error_detail || undefined;

  const nextConnectionStatus =
    options?.clearConnection || isTerminal ? undefined : options?.connectionStatus;

  const current = useTaskStore.getState().tasks[jobUuid];
  // The job names its own companies (§2.13) — the card's "Companies:" line
  // follows them over the names recorded at start.
  const companyNames = job.companies?.length ? job.companies.map((c) => c.name) : null;
  const recordedNames = current?.meta?.companyNames;
  const namesChanged =
    companyNames !== null &&
    (!Array.isArray(recordedNames) || recordedNames.join("\n") !== companyNames.join("\n"));
  if (
    current &&
    current.status === status &&
    current.progress === progress &&
    current.message === message &&
    current.downloadUrl === downloadUrl &&
    current.errorDetail === errorDetail &&
    current.connectionStatus === nextConnectionStatus &&
    !namesChanged
  ) {
    return;
  }

  const updates: Partial<BackgroundTask> = {
    status,
    progress,
    message,
    downloadUrl,
    errorDetail,
    connectionStatus: nextConnectionStatus,
    ...(namesChanged && companyNames ? { meta: { ...current?.meta, companyNames } } : {}),
  };

  updateTask(jobUuid, updates);
};

/**
 * One failed status check (mount / reconnect / download-URL poll). A 404 means the job is
 * gone → failed at once. Anything else used to be swallowed and the card kept spinning
 * (F028): now it is a breadcrumb per attempt (the HTTP event itself is the interceptor's),
 * and the task fails after {@link STATUS_CHECK_MAX_FAILURES} consecutive failures.
 *
 * The download-URL stage is the exception: the job is already `completed` there, so a
 * transient failure must not downgrade it — that stage neither counts towards nor trips
 * the consecutive-failure cap; {@link DOWNLOAD_URL_MAX_ATTEMPTS} decides instead.
 * Returns `true` when the task was finalised.
 */
const noteExportStatusCheckFailure = (
  jobUuid: string,
  err: unknown,
  failures: { count: number },
  updateTask: (id: string, updates: Partial<BackgroundTask>) => void,
  stage: "mount" | "reconnect" | "download-url",
): boolean => {
  const status = httpStatusOf(err);
  if (status === 404) {
    updateTask(jobUuid, {
      status: "failed",
      message: EXPORT_JOB_NOT_FOUND_MESSAGE,
      // The backend's sentence ("Export job '<uuid>' not found"), for the card's details.
      errorDetail: getApiErrorMessage(err, "The server no longer has this export job."),
      connectionStatus: undefined,
    });
    return true;
  }

  const countsTowardsCap = stage !== "download-url";
  if (countsTowardsCap) failures.count += 1;
  breadcrumb(
    "export.status-check",
    `status check failed (${stage})`,
    { jobUuid, status: status ?? null, consecutive: countsTowardsCap ? failures.count : null },
    "warning",
  );
  // No-op for an HTTP error the interceptor already marked; the only report for a local throw.
  reportError(err, { tags: { flow: "export_status_check" }, extra: { jobUuid, stage } });

  if (!countsTowardsCap || failures.count < STATUS_CHECK_MAX_FAILURES) return false;

  reportMessage("Export status check gave up after consecutive failures", {
    tags: { flow: "export_status_check", http_status: status },
    fingerprint: ["export-status-check-exhausted", String(status ?? "none")],
    extra: { jobUuid, stage, consecutive: failures.count },
  });
  updateTask(jobUuid, {
    status: "failed",
    message: STATUS_CHECK_FAILED_MESSAGE,
    errorDetail: getApiErrorMessage(err, "The server did not answer the status request."),
    connectionStatus: undefined,
  });
  return true;
};

const isTaskAwaitingDownloadUrl = (task: BackgroundTask | undefined) => {
  if (!task || task.downloadUrl) return false;
  if (task.status === "completed") return true;
  return task.status === "running" && (task.progress ?? 0) >= 100;
};

/**
 * Hook to handle real-time updates via the /stream endpoint (SSE)
 * Synchronizes with the global background tasks store.
 */
export function useExportStream(jobUuid: string | null) {
  // Per-task selector: the store replaces `tasks[id]` immutably, so this only
  // re-renders when THIS job's task changes (not any other background task).
  const task = useTaskStore((s) => (jobUuid ? s.tasks[jobUuid] : null));
  const updateTask = useTaskStore((s) => s.updateTask);
  // Consecutive failed status checks for this job — reset by any successful check.
  const statusCheckFailuresRef = useRef({ count: 0 });
  const isTerminal =
    task?.status === "failed" ||
    task?.status === "cancelled" ||
    (task?.status === "completed" && Boolean(task.downloadUrl));

  // If the task has finished, we pass null to useSSEStream, which automatically shuts down the SseClient connection cleanly
  const streamUrl = jobUuid && !isTerminal ? exportsApi.getStreamUrl(jobUuid) : null;

  // The stream stays on the companies the job was created under (like
  // `getExportJob`): narrowing the picker mid-export must not 404 it.
  const companyIdsKey = JSON.stringify(task?.meta?.companyIds ?? null);
  // Keyed on the recorded companies (a string), not on every task update.
  const streamHeaders = useMemo(() => {
    const selection = jobSelection({ companyIds: JSON.parse(companyIdsKey) as unknown });
    return selection ? scopeHeader(selection) : undefined;
  }, [companyIdsKey]);
  const { data, error, errorDetail, connectionStatus } = useSSEStream<ExportJobOut>(streamUrl, {
    reconnectOnStreamEnd: false,
    headers: streamHeaders,
  });

  useEffect(() => {
    if (!jobUuid) return;

    const currentTask = useTaskStore.getState().tasks[jobUuid];
    if (!currentTask) return;

    const suppressConnectionStatus =
      currentTask.status === "failed" ||
      currentTask.status === "cancelled" ||
      (currentTask.status === "completed" && Boolean(currentTask.downloadUrl)) ||
      isTaskAwaitingDownloadUrl(currentTask);

    if (!suppressConnectionStatus) {
      if (currentTask.connectionStatus !== connectionStatus) {
        updateTask(jobUuid, { connectionStatus });
      }
    } else if (currentTask.connectionStatus !== undefined) {
      updateTask(jobUuid, { connectionStatus: undefined });
    }
  }, [connectionStatus, jobUuid, updateTask]);

  useEffect(() => {
    if (!jobUuid || !data) return;

    const currentTask = useTaskStore.getState().tasks[jobUuid];
    const suppressConnectionStatus = currentTask
      ? currentTask.status === "failed" ||
        currentTask.status === "cancelled" ||
        (currentTask.status === "completed" && Boolean(currentTask.downloadUrl)) ||
        isTaskAwaitingDownloadUrl(currentTask)
      : false;

    applyExportJobToTask(
      jobUuid,
      data,
      updateTask,
      suppressConnectionStatus ? { clearConnection: true } : { connectionStatus },
    );
  }, [data, connectionStatus, jobUuid, updateTask]);

  useEffect(() => {
    if (!jobUuid || !error) return;
    const currentTask = useTaskStore.getState().tasks[jobUuid];
    if (currentTask?.message !== error) {
      updateTask(jobUuid, { message: error, errorDetail: errorDetail ?? undefined });
    }
  }, [error, errorDetail, jobUuid, updateTask]);

  // 1. On Mount status check (handles fast jobs that finish before stream resolves)
  useEffect(() => {
    if (!jobUuid) return;

    void (async () => {
      try {
        const job = await getExportJob(jobUuid);
        statusCheckFailuresRef.current.count = 0;

        if (isApiStatusTerminal(job.status)) {
          applyExportJobToTask(jobUuid, job, updateTask, { clearConnection: true });
        }
      } catch (err) {
        noteExportStatusCheckFailure(
          jobUuid,
          err,
          statusCheckFailuresRef.current,
          updateTask,
          "mount",
        );
      }
    })();
  }, [jobUuid, updateTask]);

  // 2. Reconnect fallback status check (handles missed events and stuck tasks)
  useEffect(() => {
    if (!jobUuid) return;

    if (connectionStatus === "reconnecting" || connectionStatus === "error") {
      void (async () => {
        try {
          const job = await getExportJob(jobUuid);
          statusCheckFailuresRef.current.count = 0;

          if (isApiStatusTerminal(job.status)) {
            applyExportJobToTask(jobUuid, job, updateTask, { clearConnection: true });
          }
        } catch (err) {
          noteExportStatusCheckFailure(
            jobUuid,
            err,
            statusCheckFailuresRef.current,
            updateTask,
            "reconnect",
          );
        }
      })();
    }
  }, [connectionStatus, jobUuid, updateTask]);

  // Poll when API reports completed but presigned URL is not ready yet
  useEffect(() => {
    if (!jobUuid) return;
    const currentTask = task ?? undefined;
    if (!isTaskAwaitingDownloadUrl(currentTask)) return;

    let cancelled = false;
    let attempts = 0;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (cancelled) return;

      if (attempts >= DOWNLOAD_URL_MAX_ATTEMPTS) {
        updateTask(jobUuid, {
          status: "failed",
          message: "Download link unavailable",
          errorDetail: "Export finished on the server but no download URL was returned.",
          connectionStatus: undefined,
        });
        return;
      }

      attempts += 1;

      try {
        const job = await getExportJob(jobUuid);
        if (cancelled) return;
        statusCheckFailuresRef.current.count = 0;

        if (job.download_url) {
          applyExportJobToTask(jobUuid, job, updateTask, { clearConnection: true });
          return;
        }

        if (job.status === "failed" || job.status === "cancelled") {
          applyExportJobToTask(jobUuid, job, updateTask, { clearConnection: true });
          return;
        }

        if (job.status === "completed") {
          applyExportJobToTask(jobUuid, job, updateTask);
        }
      } catch (err) {
        if (cancelled) return;
        const finalised = noteExportStatusCheckFailure(
          jobUuid,
          err,
          statusCheckFailuresRef.current,
          updateTask,
          "download-url",
        );
        if (finalised) return;
      }

      if (!cancelled) {
        timeoutId = setTimeout(() => {
          void poll();
        }, DOWNLOAD_URL_POLL_MS);
      }
    };

    timeoutId = setTimeout(() => {
      void poll();
    }, DOWNLOAD_URL_POLL_MS);

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [jobUuid, task, updateTask]);

  return { status: data, error };
}
