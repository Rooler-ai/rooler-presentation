/**
 * A sync as a background task — the card in the bottom corner, the same one
 * an export shows (`entities/task`): what the task remembers about its job,
 * and what a read of the job makes the card say. Words and rules only; the
 * job is followed by `AccountingSyncTaskSync`.
 */
import type { SyncJobRead } from "@/shared/api/generated/models";
import type { BackgroundTask } from "@/entities/task/model/task-store";

import type { AccountingSyncDocument } from "./accounting-sync";
import {
  isSyncJobFinished,
  runOfSyncJob,
  summarizeAccountingSyncRun,
  type AccountingSyncItem,
  type AccountingSyncLabels,
} from "./sync-run";

/** `BackgroundTask.type` of a sync. */
export const ACCOUNTING_SYNC_TASK_TYPE = "accounting-sync" as const;

/** What a sync's task keeps about its job (`BackgroundTask.meta`, persisted). */
export interface AccountingSyncTaskMeta {
  /** What every document of the job is — it decides the wording. */
  document: AccountingSyncDocument;
  /** "QuickBooks" — what sentences call the platform the job goes to. */
  systemName: string;
  /** The checked documents that belong to another platform and were not sent. */
  leftOut: number;
  /** The caches to invalidate when the job ends (`AccountingSyncDialogRequest.invalidateKeys`). */
  invalidateKeys: unknown[][];
  /**
   * The scope key those caches were named under — the company selection of the
   * moment the sync started. `null` on a record that kept none.
   */
  scopeKey: string | null;
}

const DOCUMENTS: readonly AccountingSyncDocument[] = [
  "bill",
  "settlement",
  "employee_statement",
  "invoice",
  "payment",
  "fuel",
  "toll",
  "work_order",
];

/** A task's meta as a sync's — `null` for another kind of task, or a damaged record. */
export const readAccountingSyncTaskMeta = (
  meta: Record<string, unknown> | undefined,
): AccountingSyncTaskMeta | null => {
  const document = DOCUMENTS.find((candidate) => candidate === meta?.document);
  if (!meta || !document || typeof meta.systemName !== "string") return null;
  return {
    document,
    systemName: meta.systemName,
    leftOut: typeof meta.leftOut === "number" ? meta.leftOut : 0,
    invalidateKeys: Array.isArray(meta.invalidateKeys)
      ? meta.invalidateKeys.filter((key): key is unknown[] => Array.isArray(key))
      : [],
    scopeKey: typeof meta.scopeKey === "string" ? meta.scopeKey : null,
  };
};

const sameKeyPart = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * Does a cached query show the documents of a sync? `recorded` is one of the
 * task's `invalidateKeys`, named under the company selection of the moment the
 * sync started (`scopeKey`). The user may be looking at another selection by
 * the time it ends — the documents changed all the same — so that one segment
 * matches any selection's.
 */
export const isAccountingSyncCache = (
  queryKey: readonly unknown[],
  recorded: readonly unknown[],
  scopeKey: string | null,
): boolean =>
  queryKey.length >= recorded.length &&
  recorded.every((part, index) =>
    scopeKey !== null && part === scopeKey
      ? typeof queryKey[index] === "string"
      : sameKeyPart(queryKey[index], part),
  );

/** The card's title: "Sync 3 invoices", "Sync BL-000013". */
export const accountingSyncTaskTitle = (subject: string): string => `Sync ${subject}`;

/** A sync is on its way: queued or running. */
export const isAccountingSyncTaskActive = (
  task: Pick<BackgroundTask, "type" | "status"> | undefined,
): boolean =>
  task?.type === ACCOUNTING_SYNC_TASK_TYPE &&
  (task.status === "pending" || task.status === "running");

export type AccountingSyncTaskUpdates = Pick<
  BackgroundTask,
  "status" | "progress" | "message" | "errorDetail"
>;

/**
 * What the card says for a read of its job. While it runs: how far it is.
 * Once over: the digest of what became of the documents — the card is red
 * when the job itself broke off, or when not one document ended where it
 * belongs; a sync the user stopped reads as finished, with what was not sent.
 */
export const accountingSyncTaskUpdates = (
  job: SyncJobRead,
  meta: Pick<AccountingSyncTaskMeta, "document" | "systemName">,
  labels?: AccountingSyncLabels,
): AccountingSyncTaskUpdates => {
  if (!isSyncJobFinished(job)) {
    const total = Math.max(job.total, 0);
    const done = Math.min(Math.max(job.done, 0), total);
    return {
      status: job.status === "queued" ? "pending" : "running",
      progress: total === 0 ? 0 : Math.round((done / total) * 100),
      message: job.cancel_requested
        ? "Stopping after this document…"
        : job.status === "queued"
          ? `Waiting to start — ${meta.systemName}`
          : `Syncing ${Math.min(done + 1, total)} of ${total} to ${meta.systemName}…`,
      errorDetail: undefined,
    };
  }

  const run = runOfSyncJob(job, meta.document, labels);
  const summary = summarizeAccountingSyncRun(run, meta.document, meta.systemName);
  const broke = job.status === "failed";
  // Documents were tried and not one ended where it belongs.
  const nothingWentThrough = run.entries.length > 0 && !summary.anySettled;
  return {
    status: broke || nothingWentThrough ? "failed" : "completed",
    progress: 100,
    message: summary.digest.text,
    errorDetail: broke ? job.error?.trim() || undefined : undefined,
  };
};

/* The labels of the documents a job was started with — "BL-000013" by uuid.
   Kept in this tab's memory, not with the task: five thousand labels do not
   belong in localStorage, rewritten on every progress tick. A reload loses
   them and the result names the documents by kind instead. */
const MAX_REMEMBERED_JOBS = 20;
const labelsByJob = new Map<string, AccountingSyncLabels>();

export const rememberAccountingSyncLabels = (
  jobUuid: string,
  items: readonly AccountingSyncItem[],
): void => {
  labelsByJob.set(jobUuid, new Map(items.map((item) => [item.uuid, item.label])));
  // The oldest go first — a Map keeps insertion order.
  for (const key of labelsByJob.keys()) {
    if (labelsByJob.size <= MAX_REMEMBERED_JOBS) break;
    labelsByJob.delete(key);
  }
};

export const accountingSyncLabelsOf = (jobUuid: string): AccountingSyncLabels | undefined =>
  labelsByJob.get(jobUuid);
