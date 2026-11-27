/**
 * Thin wrappers around the orval-generated accounting-sync endpoints: the sync
 * targets, and the job a worker runs for every sync — one document or many.
 * No UI, no toasts — the hooks own cache and feedback.
 */
import { apiClient } from "@/shared/api/client";
import {
  accountingSyncCancelSyncJob,
  accountingSyncCreateSyncJob,
  accountingSyncGetSyncJob,
  accountingSyncListSyncTargets,
} from "@/shared/api/generated/accounting-sync/accounting-sync";
import type { SyncJobCreate } from "@/shared/api/generated/models";
import { scopeHeader, type CompanySelection } from "@/shared/tenancy";

/**
 * A job's follow-up requests carry the companies it was started under
 * (`jobSelection` of its task), not the page's `?company=` — the task card
 * outlives the page, and a narrowed picker must not 404 a running sync.
 * `null` = no companies recorded: the request follows the URL.
 */
const under = (selection: CompanySelection | null | undefined) =>
  selection ? { headers: scopeHeader(selection) } : undefined;

export const accountingSyncApi = {
  /**
   * Per selected company, the accounting connections its documents can sync
   * with. Readable by anyone holding one of the Sync permissions — no
   * `integration:read` needed.
   */
  targets: () => accountingSyncListSyncTargets(),

  /**
   * Sync these documents in the background (202). Answers 404 with `missing`
   * for documents not found in the selected companies.
   */
  createJob: (body: SyncJobCreate) => accountingSyncCreateSyncJob(body),
  getJob: (jobUuid: string, selection?: CompanySelection | null) =>
    accountingSyncGetSyncJob(jobUuid, under(selection)),
  /** Stops before the next document; the one in flight finishes. */
  cancelJob: (jobUuid: string, selection?: CompanySelection | null) =>
    accountingSyncCancelSyncJob(jobUuid, under(selection)),

  /**
   * Raw SSE URL of a job's progress — `event: status` with the whole job each
   * time it changes, ending once it has finished. Same base-URL recipe as the
   * export and import streams.
   */
  jobStreamUrl: (jobUuid: string): string => {
    const baseUrl = apiClient.defaults.baseURL || "";
    const cleanBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    return `${cleanBaseUrl}accounting/accounting-sync/${jobUuid}/stream`;
  },
};
