import { isNotFoundError } from "@/shared/lib/errors";

/** What a 404 on a call / batch / schedule create means: the target left the selection. */
export const RECIPIENT_NOT_IN_SELECTION = "Recipient is not in the selected companies";

/**
 * The fallback line of a failed call / batch create. The backend answers a
 * target whose company is outside `?company=` with 404 ("driver not found",
 * "not found: driver <uuid>, …") — reachable only when the selection changed
 * after the pick, since the pickers search the selection. Its own sentence
 * still wins (`getApiErrorMessage`); this is what shows when it has none.
 */
export const callErrorFallback = (error: unknown, fallback: string): string =>
  isNotFoundError(error) ? RECIPIENT_NOT_IN_SELECTION : fallback;
