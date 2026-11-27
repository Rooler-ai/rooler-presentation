import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("accounting", "sync");

export const accountingSyncKeys = {
  ...base,

  /** The accounting connections each selected company can sync with. */
  targets: (scopeKey: QueryScope) => base.sub(scopeKey, "targets"),

  /** One sync's job while it runs — the plain read beside its stream. */
  job: (scopeKey: QueryScope, jobUuid: string) => base.sub(scopeKey, "job", jobUuid),

  /**
   * A finished sync's job, read for its result. Its own key: the running read
   * above may still hold a snapshot from the middle of the job.
   */
  jobResult: (scopeKey: QueryScope, jobUuid: string) => base.sub(scopeKey, "job-result", jobUuid),
};

/**
 * The root of every Sync mutation's key (`[...root, document]`): one sync at a
 * time on a screen is told by counting what runs under it.
 */
export const ACCOUNTING_SYNC_MUTATION_KEY = ["accounting", "sync"] as const;
