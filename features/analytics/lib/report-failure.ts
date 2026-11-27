/** The part of a TanStack query result a card needs to tell "failed" from "empty". */
export interface ReportQueryState {
  isError: boolean;
  error: unknown;
  data: unknown;
  refetch: () => unknown;
}

export interface ReportFailure {
  /** The first failure, for the card's message (a 403 reads differently). */
  error: unknown;
  /** Re-requests the failed queries only; the ones that answered keep their cache. */
  retry: () => void;
}

/**
 * What a card built over several requests shows when one of them failed:
 * `null` while every request has something to draw, otherwise the failure and
 * a retry.
 *
 * A query that failed on a background refresh but still holds its last answer
 * is NOT a failure here — the card keeps the figures it already had, as it did
 * before. Only "failed and nothing to show" counts, because that is the case
 * that used to read as "$0", an empty table or an endless skeleton.
 */
export function reportFailure(queries: readonly ReportQueryState[]): ReportFailure | null {
  const failed = queries.filter((query) => query.isError && query.data === undefined);
  const first = failed[0];
  if (!first) return null;
  return {
    error: first.error,
    retry: () => {
      for (const query of failed) void query.refetch();
    },
  };
}
