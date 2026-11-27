import type { ThreadsListThreadsParams } from "@/shared/api/generated/models";

/**
 * Build flat query params for `threadsListThreads`, expanding the nested
 * `filter` object into `filter[key]=value` URL params expected by the backend.
 */
export function buildThreadsListParams(opts: {
  grant_uuid: string;
  page?: number;
  limit?: number;
  filter?: Record<string, unknown>;
}): ThreadsListThreadsParams {
  const params: Record<string, unknown> = {
    grant_uuid: opts.grant_uuid,
  };
  if (opts.page !== undefined) params.page = opts.page;
  if (opts.limit !== undefined) params.limit = opts.limit;
  if (opts.filter) {
    for (const [key, value] of Object.entries(opts.filter)) {
      if (value !== undefined && value !== null) {
        params[`filter[${key}]`] = value;
      }
    }
  }
  return params as ThreadsListThreadsParams;
}
