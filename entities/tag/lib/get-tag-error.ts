import { ApiError, getApiErrorMessage, normalizeError } from "@/shared/lib";

/** HTTP status of an API error, or undefined for non-API failures. */
export function getErrorStatus(error: unknown): number | undefined {
  const normalized = normalizeError(error);
  return normalized instanceof ApiError ? normalized.statusCode : undefined;
}

export const isDuplicateTagError = (error: unknown) => getErrorStatus(error) === 409;
export const isInvalidOwnerTypeError = (error: unknown) => getErrorStatus(error) === 400;

// Promoted to the shared query-client default (F052); re-exported so the
// existing tag hooks keep importing it from here.
export { retryNon4xx } from "@/shared/api/retry";

/** Friendly message for tag failures, mapping the two documented statuses. */
export function getTagErrorMessage(error: unknown, fallback: string): string {
  if (isDuplicateTagError(error)) return "A tag with that name already exists.";
  if (isInvalidOwnerTypeError(error)) return "This entity can't be tagged yet.";
  return getApiErrorMessage(error, fallback);
}
