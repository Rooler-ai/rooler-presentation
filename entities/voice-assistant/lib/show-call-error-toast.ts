import { getErrorMessage } from "@/shared/lib/errors";
import { showApiErrorToast, showErrorToast } from "@/shared/ui";

import { callErrorFallback } from "./call-error";
import { unwrapProviderError } from "./unwrap-provider-error";

/**
 * The error toast of a call / batch create. A provider failure (Vapi /
 * LiveKit) arrives as one long dump — only its `message` is worth showing;
 * anything else goes through the standard path, so the backend's sentence,
 * a plan gate and a company-selection refusal read like everywhere else.
 */
export function showCallErrorToast(error: unknown, fallback: string): void {
  const raw = getErrorMessage(error);
  const unwrapped = unwrapProviderError(raw);
  if (unwrapped && unwrapped !== raw) {
    showErrorToast(unwrapped);
    return;
  }
  showApiErrorToast(error, callErrorFallback(error, fallback));
}
