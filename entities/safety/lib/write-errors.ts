import { isAxiosError } from "axios";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { showApiErrorToast, showDeleteErrorToast } from "@/shared/ui";

/** A 422 the open form should show inline (the backend's sentence), else null. */
export const inlineErrorOf = (error: unknown): string | null => {
  if (!isAxiosError(error) || error.response?.status !== 422) return null;
  return getApiErrorMessage(error, "Check the form and try again.");
};

/**
 * A form's write failed: a 422 goes inline under the form (`setInline`),
 * anything else is a toast.
 */
export const reportWriteError = (
  error: unknown,
  fallback: string,
  setInline?: (message: string) => void,
) => {
  const inline = inlineErrorOf(error);
  if (inline && setInline) setInline(inline);
  else showApiErrorToast(error, fallback);
};

/**
 * A delete failed. The legal-hold 409 (and a document's retention-period 409)
 * isn't a failure to fix: it says why the record stays and what to do instead,
 * so it's shown as information, as sent — `showDeleteErrorToast`.
 */
export const reportDeleteError = (error: unknown, fallback: string) =>
  showDeleteErrorToast(error, fallback);
