import { retryNon4xx } from "@/shared/api/retry";

import { fmcsaErrorKind } from "../lib/fmcsa-error";
import { normalizeDot } from "../lib/dot";

/** Every carrier query hook takes this as its last argument. */
export interface CarrierQueryOptions {
  /**
   * `false` keeps the query idle — pass the section/popover's open state so a
   * section only fetches while it is shown. Defaults to `true`.
   */
  enabled?: boolean;
}

/**
 * FMCSA data changes daily at most and the backend caches it too; five minutes
 * keeps flipping between sections from re-asking FMCSA every time. A 503 "not
 * configured" is a standing condition — retrying it only delays the message.
 */
export const FMCSA_QUERY_DEFAULTS = {
  staleTime: 5 * 60_000,
  retry: (failureCount: number, error: unknown) =>
    fmcsaErrorKind(error) === "not_configured" ? false : retryNon4xx(failureCount, error),
} as const;

/** The digits-only DOT and whether the query may run. */
export function carrierQueryGate(
  scopeKey: string | null | undefined,
  dotNumber: string | number | null | undefined,
  { enabled = true }: CarrierQueryOptions,
): { dot: string; enabled: boolean } {
  const dot = normalizeDot(dotNumber);
  return { dot: dot ?? "", enabled: enabled && Boolean(scopeKey) && dot !== null };
}
