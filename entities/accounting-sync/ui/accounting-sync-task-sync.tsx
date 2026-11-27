"use client";

import { useEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useTaskStore } from "@/entities/task/model/task-store";
import type { SyncJobRead } from "@/shared/api/generated/models";
import { useSSEStream } from "@/shared/hooks/use-sse-stream";
import { getApiErrorMessage, httpStatusOf, reportError, reportMessage } from "@/shared/lib";
import { jobSelection, scopeHeader, useScopeKeyOptional } from "@/shared/tenancy";

import { accountingSyncApi } from "../api/accounting-sync";
import { accountingSyncKeys } from "../api/query-keys";
import { isSyncJobFinished } from "../model/sync-run";
import {
  accountingSyncLabelsOf,
  accountingSyncTaskUpdates,
  isAccountingSyncCache,
  isAccountingSyncTaskActive,
  readAccountingSyncTaskMeta,
} from "../model/sync-task";

/**
 * A document may take a while (the provider is slow, the job waits for a
 * worker) and the stream only sends comment lines meanwhile — do not take
 * that for a dead connection too early.
 */
const STREAM_ACTIVITY_TIMEOUT_MS = 90_000;

/**
 * The job is also read by plain GET: often while the stream is lost, and now
 * and then while it is fine — a stream that ends early or stalls silently must
 * not leave the card running for ever.
 */
const POLL_WHILE_STREAM_LOST_MS = 2_500;
const SAFETY_POLL_MS = 10_000;

/** Failed reads in a row, with the stream lost too, before the card gives up. */
const MAX_FAILED_READS = 3;

const JOB_GONE_MESSAGE =
  "This sync is no longer available — the documents show its result on their lists.";
const LOST_TRACK_MESSAGE =
  "Lost track of this sync. It goes on at the server — the documents show its result on their lists.";
const UNREADABLE_TASK_MESSAGE =
  "This sync can no longer be followed here — the documents show its result on their lists.";

/** The later of two reads of one job: the finished one, else the one further along. */
const freshest = (
  a: SyncJobRead | null | undefined,
  b: SyncJobRead | null | undefined,
): SyncJobRead | null => {
  if (!b) return a ?? null;
  if (!a) return b;
  if (isSyncJobFinished(a) !== isSyncJobFinished(b)) return isSyncJobFinished(a) ? a : b;
  return b.done >= a.done ? b : a;
};

/**
 * Follows one sync and mirrors it into its task (drawn by
 * `BackgroundTasksMonitor`): progress from the job's stream, a plain read
 * beside it, and — when the job ends — the digest of what became of the
 * documents, with the caches the opener named (`meta.invalidateKeys`) re-read.
 */
function useAccountingSyncJob(jobUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKeyOptional();
  const updateTask = useTaskStore((state) => state.updateTask);

  // The companies the job was started under, as a string: the requests below
  // stay on them, and a progress tick does not re-open the stream.
  const companyIdsKey = useTaskStore((state) =>
    JSON.stringify(state.tasks[jobUuid]?.meta?.companyIds ?? null),
  );
  const selection = useMemo(
    () => jobSelection({ companyIds: JSON.parse(companyIdsKey) as unknown }),
    [companyIdsKey],
  );
  const streamHeaders = useMemo(
    () => (selection ? scopeHeader(selection) : undefined),
    [selection],
  );

  const stream = useSSEStream<SyncJobRead>(accountingSyncApi.jobStreamUrl(jobUuid), {
    reconnectOnStreamEnd: false,
    activityTimeout: STREAM_ACTIVITY_TIMEOUT_MS,
    headers: streamHeaders,
  });
  const streamLost = stream.connectionStatus === "error";
  const polled = useQuery({
    queryKey: accountingSyncKeys.job(scopeKey, jobUuid),
    queryFn: () => accountingSyncApi.getJob(jobUuid, selection),
    refetchInterval: streamLost ? POLL_WHILE_STREAM_LOST_MS : SAFETY_POLL_MS,
    retry: false,
    gcTime: 0,
  });

  const job = useMemo(() => {
    const ofThisJob = (read: SyncJobRead | null | undefined) =>
      read?.uuid === jobUuid ? read : null;
    return freshest(ofThisJob(stream.data), ofThisJob(polled.data));
  }, [jobUuid, stream.data, polled.data]);

  // The job, as the card says it; once it is over, the lists are re-read.
  useEffect(() => {
    if (!job) return;
    const task = useTaskStore.getState().tasks[jobUuid];
    const meta = readAccountingSyncTaskMeta(task?.meta);
    if (!task || !meta || !isAccountingSyncTaskActive(task)) return;

    const finished = isSyncJobFinished(job);
    updateTask(jobUuid, {
      ...accountingSyncTaskUpdates(job, meta, accountingSyncLabelsOf(jobUuid)),
      ...(finished ? { connectionStatus: undefined } : {}),
    });
    if (!finished) return;
    // The caches the opener named — under every company selection: the user
    // may have changed it while the job ran.
    void queryClient
      .invalidateQueries({
        predicate: (query) =>
          meta.invalidateKeys.some((key) =>
            isAccountingSyncCache(query.queryKey, key, meta.scopeKey),
          ),
      })
      .catch((error: unknown) =>
        reportError(error, { tags: { flow: "accounting_sync_task" }, extra: { jobUuid } }),
      );
  }, [job, jobUuid, updateTask, queryClient]);

  // A task whose record cannot be read (another version wrote it) would never
  // be closed by the effect above — end it rather than leave it running.
  useEffect(() => {
    const task = useTaskStore.getState().tasks[jobUuid];
    if (!isAccountingSyncTaskActive(task) || readAccountingSyncTaskMeta(task?.meta)) return;
    updateTask(jobUuid, {
      status: "failed",
      message: UNREADABLE_TASK_MESSAGE,
      connectionStatus: undefined,
    });
  }, [jobUuid, updateTask]);

  // The stream's state, as the card's little chip.
  useEffect(() => {
    const task = useTaskStore.getState().tasks[jobUuid];
    if (!isAccountingSyncTaskActive(task)) return;
    if (task?.connectionStatus !== stream.connectionStatus) {
      updateTask(jobUuid, { connectionStatus: stream.connectionStatus });
    }
  }, [stream.connectionStatus, jobUuid, updateTask]);

  // A job that cannot be read any more must not leave the card — and with it
  // every Sync button — waiting: gone at once on a 404, and after a few failed
  // reads in a row once the stream is lost as well.
  const failedReads = useRef({ count: 0, countedAt: 0 });
  useEffect(() => {
    if (polled.dataUpdatedAt > 0) failedReads.current.count = 0;
  }, [polled.dataUpdatedAt]);
  useEffect(() => {
    const error = polled.error;
    if (!error) return;
    if (!isAccountingSyncTaskActive(useTaskStore.getState().tasks[jobUuid])) return;

    // One count per failed read: this effect also runs when the stream's state
    // flips, with the same error still in hand.
    const failures = failedReads.current;
    if (polled.errorUpdatedAt !== failures.countedAt) {
      failures.countedAt = polled.errorUpdatedAt;
      failures.count += 1;
    }
    const gone = httpStatusOf(error) === 404;
    if (!gone && (!streamLost || failures.count < MAX_FAILED_READS)) return;

    if (!gone) {
      reportMessage("Accounting sync status check gave up after consecutive failures", {
        tags: { flow: "accounting_sync_task", http_status: httpStatusOf(error) },
        fingerprint: ["accounting-sync-status-check-exhausted"],
        extra: { jobUuid, consecutive: failures.count },
      });
    }
    updateTask(jobUuid, {
      status: "failed",
      message: gone ? JOB_GONE_MESSAGE : LOST_TRACK_MESSAGE,
      errorDetail: getApiErrorMessage(error, "The server did not answer the status request."),
      connectionStatus: undefined,
    });
  }, [polled.error, polled.errorUpdatedAt, streamLost, jobUuid, updateTask]);
}

function AccountingSyncJobWorker({ jobUuid }: { jobUuid: string }) {
  useAccountingSyncJob(jobUuid);
  return null;
}

/**
 * Headless: follows every sync that is on its way, so its card in the bottom
 * corner stays live on any page — and after a reload, since a running task is
 * kept. Mount once in the root layout, next to `ExportTaskSync`.
 */
export function AccountingSyncTaskSync() {
  const tasks = useTaskStore((state) => state.tasks);
  // Off-tenant (the sign-in pages) there is no organization to ask.
  const scopeKey = useScopeKeyOptional();

  const activeJobUuids = useMemo(
    () => Object.keys(tasks).filter((id) => isAccountingSyncTaskActive(tasks[id])),
    [tasks],
  );
  if (!scopeKey) return null;

  return (
    <>
      {activeJobUuids.map((jobUuid) => (
        <AccountingSyncJobWorker key={jobUuid} jobUuid={jobUuid} />
      ))}
    </>
  );
}
