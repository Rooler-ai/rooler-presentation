import { httpStatusOf } from "@/shared/lib/monitoring";

/**
 * Query `retry` predicate: never retry client errors (4xx) — a 403/404 won't
 * become a 200 on the next try, and retrying just leaves the UI stuck loading
 * (and, once reported, fires the same failure several times — F052).
 * Installed as `defaultOptions.queries.retry` in `query-client.ts`; per-hook
 * `retry:` overrides are no longer needed.
 */
export const retryNon4xx = (failureCount: number, error: unknown): boolean => {
  const status = httpStatusOf(error);
  if (status !== undefined && status >= 400 && status < 500) return false;
  return failureCount < 2;
};
