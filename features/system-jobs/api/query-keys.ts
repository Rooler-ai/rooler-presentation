/**
 * System jobs TanStack Query key factory — public contract of the feature
 * (Administration › General › System jobs, `GET /core/system-jobs`).
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("system-jobs");

export const systemJobsKeys = {
  ...base,
  /** `GET /core/system-jobs` — every always-on job (one list, no params). */
  jobs: (scopeKey: QueryScope) => base.sub(scopeKey, "jobs"),
};
