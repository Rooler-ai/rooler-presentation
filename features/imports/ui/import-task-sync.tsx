"use client";

import { useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { importsListRuns } from "@/shared/api/generated/imports/imports";
import type { ImportCommitStats, ImportRunRead } from "@/shared/api/generated/models";
import { useSSEStream } from "@/shared/hooks/use-sse-stream";
import { breadcrumb, reportError, reportMessage } from "@/shared/lib";
import { useTaskStore } from "@/entities/task/model/task-store";

import { getImportStreamUrl } from "../hooks/use-imports";
import { unassignedSummary } from "../lib/unassigned-queue-href";

/** Product copy when the run's outcome could not be confirmed; the transport's words go to `errorDetail`. */
const LOST_TRACK_MESSAGE =
  "Lost track of this import. Check the imports list for its result before importing again.";

/**
 * The spec has no `GET /imports/runs/{uuid}` — the list endpoint filtered by uuid is the
 * one round trip we allow ourselves when the stream dies without a terminal status (F030).
 */
async function fetchImportRun(runUuid: string): Promise<ImportRunRead | null> {
  const page = await importsListRuns({
    filters: JSON.stringify({ uuid: { $eq: runUuid } }),
    limit: 1,
  });
  return page.items?.find((run) => run.uuid === runUuid) ?? null;
}

/** Defensive shape of one SSE event on `/imports/runs/{uuid}/stream` —
 * the stream is undeclared in the OpenAPI spec, so nothing here is trusted. */
interface ImportStreamEvent {
  status?: string;
  stats?: Partial<ImportCommitStats> | null;
  error?: string | null;
  progress?: number | null;
  processed?: number | null;
  total?: number | null;
}

function statsSummary(stats: Partial<ImportCommitStats>): string {
  const failed = stats.failed ?? 0;
  const parts = [
    `Created ${stats.created ?? 0} · Updated ${stats.updated ?? 0} · Skipped ${stats.skipped ?? 0}`,
  ];
  if (failed > 0) parts.push(`Failed ${failed}`);
  // fuel_stop-only counters (null for other kinds). Stops without coordinates
  // are geocoded from their address by a background job.
  if (stats.prices_recorded != null) parts.push(`Prices recorded ${stats.prices_recorded}`);
  if (stats.duplicate_in_sheet) parts.push(`Duplicates in sheet ${stats.duplicate_in_sheet}`);
  if (stats.without_location) parts.push(`${stats.without_location} without coordinates`);
  // fuel / toll rows no company could be resolved for — imported, not chargeable yet.
  const unassigned = unassignedSummary(stats.unassigned);
  if (unassigned) parts.push(unassigned);
  return parts.join(" · ");
}

/** Follows one async import run and mirrors its progress into the task store
 * (rendered by `BackgroundTasksMonitor`). On commit — invalidates the query
 * keys the opener stashed in `task.meta.invalidateKeys`. */
function useImportRunStream(runUuid: string) {
  const updateTask = useTaskStore((state) => state.updateTask);
  const queryClient = useQueryClient();
  /** Set once the stream has been open — an "idle" after that is the server closing it. */
  const wasConnectedRef = useRef(false);
  /** The one fallback GET per run, whichever failure mode triggers it first. */
  const fallbackStartedRef = useRef(false);

  const task = useTaskStore((state) => state.tasks[runUuid]);
  const isTerminal =
    task?.status === "completed" || task?.status === "failed" || task?.status === "cancelled";
  // A null URL makes useSSEStream close the connection cleanly.
  const streamUrl = !isTerminal ? getImportStreamUrl(runUuid) : null;

  const { data, error, errorDetail, connectionStatus } = useSSEStream<ImportStreamEvent>(
    streamUrl,
    {
      reconnectOnStreamEnd: false,
    },
  );

  useEffect(() => {
    const current = useTaskStore.getState().tasks[runUuid];
    if (!current || current.status === "completed" || current.status === "failed") return;
    if (current.connectionStatus !== connectionStatus) {
      updateTask(runUuid, { connectionStatus });
    }
  }, [connectionStatus, runUuid, updateTask]);

  useEffect(() => {
    if (!data) return;
    const current = useTaskStore.getState().tasks[runUuid];
    if (!current) return;

    if (data.status === "committed") {
      updateTask(runUuid, {
        status: "completed",
        progress: 100,
        message: data.stats ? statsSummary(data.stats) : "Import finished",
        connectionStatus: undefined,
      });
      const keys = (current.meta?.invalidateKeys as unknown[][] | undefined) ?? [];
      for (const queryKey of keys) {
        void queryClient.invalidateQueries({ queryKey }).catch((invalidateError: unknown) =>
          reportError(invalidateError, {
            tags: { flow: "import_run_stream" },
            extra: { runUuid },
          }),
        );
      }
    } else if (data.status === "failed") {
      updateTask(runUuid, {
        status: "failed",
        message: data.error ?? "Import failed",
        connectionStatus: undefined,
      });
    } else if (data.status === "processing" || data.status === "uploaded") {
      const progress =
        typeof data.progress === "number"
          ? data.progress
          : data.processed != null && data.total
            ? Math.round((data.processed / data.total) * 100)
            : current.progress;
      updateTask(runUuid, {
        status: "running",
        progress,
        message: data.status === "processing" ? "Importing rows…" : "Queued…",
      });
    }
  }, [data, runUuid, updateTask, queryClient]);

  useEffect(() => {
    if (!error) return;
    const current = useTaskStore.getState().tasks[runUuid];
    if (!current || current.status === "completed" || current.status === "failed") return;
    if (current.message !== error) {
      updateTask(runUuid, { message: error, errorDetail: errorDetail ?? undefined });
    }
  }, [error, errorDetail, runUuid, updateTask]);

  // Terminal transport states. `useSSEStream` keeps "error" only when SseClient gave
  // up for good (a transient failure is immediately followed by "reconnecting"), and
  // "idle" after "connected" means the server closed the stream — with
  // `reconnectOnStreamEnd: false` nothing reopens it. Either way the card used to
  // stay on "Importing rows…" forever (F030): confirm the outcome once via the API,
  // then finalise the task.
  useEffect(() => {
    if (connectionStatus === "connected") {
      wasConnectedRef.current = true;
      return;
    }
    const streamGone =
      connectionStatus === "error" || (connectionStatus === "idle" && wasConnectedRef.current);
    if (!streamGone || fallbackStartedRef.current) return;

    const current = useTaskStore.getState().tasks[runUuid];
    if (!current || current.status === "completed" || current.status === "failed") return;
    fallbackStartedRef.current = true;

    // The hook returns product copy as `error`; the transport text is the detail.
    const streamError = errorDetail ?? error;
    breadcrumb(
      "import.stream",
      `stream ${connectionStatus === "error" ? "failed" : "ended"} before a terminal status`,
      { runUuid, taskStatus: current.status },
      "warning",
    );

    void (async () => {
      let run: ImportRunRead | null = null;
      let fetchFailed = false;
      try {
        run = await fetchImportRun(runUuid);
      } catch (fetchError) {
        fetchFailed = true;
        // HTTP failures are the interceptor's event; this is the only report for a local throw.
        reportError(fetchError, { tags: { flow: "import_run_fallback" }, extra: { runUuid } });
      }

      const latest = useTaskStore.getState().tasks[runUuid];
      if (!latest || latest.status === "completed" || latest.status === "failed") return;

      if (run?.status === "committed") {
        updateTask(runUuid, {
          status: "completed",
          progress: 100,
          message: run.stats
            ? statsSummary(run.stats as Partial<ImportCommitStats>)
            : "Import finished",
          connectionStatus: undefined,
        });
        const keys = (latest.meta?.invalidateKeys as unknown[][] | undefined) ?? [];
        for (const queryKey of keys) {
          void queryClient.invalidateQueries({ queryKey }).catch((invalidateError: unknown) =>
            reportError(invalidateError, {
              tags: { flow: "import_run_fallback" },
              extra: { runUuid },
            }),
          );
        }
        return;
      }

      if (run?.status === "failed") {
        updateTask(runUuid, {
          status: "failed",
          message: "Import failed",
          connectionStatus: undefined,
        });
        return;
      }

      // Still `uploaded` / `processing` on the server, not found, or the check itself failed —
      // the stream is the only progress channel and it is gone, so the card cannot stay live.
      reportMessage("Import run stream lost without a terminal status", {
        tags: { flow: "import_run_fallback", stream_status: connectionStatus },
        fingerprint: [
          "import-run-stream-lost",
          run?.status ?? (fetchFailed ? "fetch-failed" : "not-found"),
        ],
        extra: { runUuid, runStatus: run?.status ?? null, fetchFailed, streamError },
      });
      updateTask(runUuid, {
        status: "failed",
        message: LOST_TRACK_MESSAGE,
        errorDetail: streamError ?? undefined,
        connectionStatus: undefined,
      });
    })();
  }, [connectionStatus, error, errorDetail, runUuid, updateTask, queryClient]);
}

function ImportStreamWorker({ runUuid }: { runUuid: string }) {
  useImportRunStream(runUuid);
  return null;
}

/**
 * Headless: keeps an SSE subscription per active async import so their
 * bottom-corner progress cards stay live. Mount once in the root layout,
 * next to `ExportTaskSync`.
 */
export function ImportTaskSync() {
  const tasks = useTaskStore((state) => state.tasks);

  const activeRunIds = useMemo(
    () =>
      Object.keys(tasks).filter((id) => {
        const task = tasks[id];
        return task?.type === "import" && (task.status === "pending" || task.status === "running");
      }),
    [tasks],
  );

  return (
    <>
      {activeRunIds.map((id) => (
        <ImportStreamWorker key={id} runUuid={id} />
      ))}
    </>
  );
}
