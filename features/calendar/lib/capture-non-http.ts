import { httpStatusOf, isCanceledError, isNetworkFailure, logger } from "@/shared/lib";

/**
 * Capture for a `catch` around a TanStack `mutateAsync` in this feature: an HTTP
 * failure (any status, network, cancel) is already reported by the axios
 * interceptor and the MutationCache, so only a local throw — date math, payload
 * building, state updates after the await — is new information (F053, F056).
 * `reportError` is idempotent anyway; the guard just keeps the dev console echo
 * out of the ordinary "backend said no" path.
 */
export const captureNonHttp = (error: unknown, source: string): void => {
  if (httpStatusOf(error) !== undefined || isNetworkFailure(error) || isCanceledError(error)) {
    return;
  }
  logger.captureException(error, { source });
};
