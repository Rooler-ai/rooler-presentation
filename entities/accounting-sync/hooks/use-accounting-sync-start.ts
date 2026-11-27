import { useMutation } from "@tanstack/react-query";

import { useTaskStore } from "@/entities/task/model/task-store";
import {
  jobCompanies,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useScopeKey,
} from "@/shared/tenancy";

import { accountingSyncApi } from "../api/accounting-sync";
import { ACCOUNTING_SYNC_MUTATION_KEY } from "../api/query-keys";
import {
  isSyncJobFinished,
  syncJobBody,
  type AccountingSyncDialogRequest,
  type AccountingSyncItem,
  type AccountingSyncPlatform,
} from "../model/sync-run";
import {
  ACCOUNTING_SYNC_TASK_TYPE,
  accountingSyncTaskTitle,
  accountingSyncTaskUpdates,
  rememberAccountingSyncLabels,
  type AccountingSyncTaskMeta,
} from "../model/sync-task";

export interface AccountingSyncStartInput {
  request: Pick<AccountingSyncDialogRequest, "document" | "subject" | "invalidateKeys">;
  /** The documents the picked platform takes. */
  items: AccountingSyncItem[];
  platform: AccountingSyncPlatform;
  /** The checked documents that belong to another platform and are not sent. */
  leftOut: number;
}

/**
 * Starts a sync and hands it to the background tasks — the card in the bottom
 * corner, as an export does.
 *
 * Every sync is one job at the backend (`POST /accounting/accounting-sync`),
 * one document or many: a worker books each exactly as its own Sync endpoint
 * would, and the job outlives the page. This hook only starts it and adds its
 * task; `AccountingSyncTaskSync` (mounted once, in the root layout) follows the
 * job, moves the card and re-reads the lists when it ends.
 *
 * Rejects when the job cannot be started (a document not found in the selected
 * companies, no permission) — the mutation cache reports it and the caller
 * says why.
 */
export const useAccountingSyncStart = () => {
  const addTask = useTaskStore((state) => state.addTask);
  const updateTask = useTaskStore((state) => state.updateTask);
  const selection = useCompanySelection();
  const accessible = useKnownAccessibleCompanies();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: [...ACCOUNTING_SYNC_MUTATION_KEY, "start"],
    mutationFn: async ({ request, items, platform, leftOut }: AccountingSyncStartInput) => {
      const job = await accountingSyncApi.createJob(
        syncJobBody(request.document, items, platform.key),
      );

      const meta: AccountingSyncTaskMeta = {
        document: request.document,
        systemName: platform.systemName,
        leftOut,
        invalidateKeys: request.invalidateKeys.map((key) => [...key]),
        scopeKey,
      };
      rememberAccountingSyncLabels(job.uuid, items);
      addTask({
        id: job.uuid,
        type: ACCOUNTING_SYNC_TASK_TYPE,
        title: accountingSyncTaskTitle(request.subject),
        meta: {
          ...meta,
          // The job's companies travel with the task: its status checks carry
          // them, whatever `?company=` says by then.
          ...jobCompanies(selection, accessible),
        },
      });
      // Only how far it is. A job that is already over is closed by the
      // follower, which also re-reads the lists — never here.
      if (!isSyncJobFinished(job)) updateTask(job.uuid, accountingSyncTaskUpdates(job, meta));
      return job;
    },
  });
};
