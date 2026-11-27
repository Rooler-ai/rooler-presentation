import { isAxiosError } from "axios";

import { logger } from "./logger";

/**
 * A blob request's error body arrives as a Blob too, so its `detail` ("Signed
 * copies are available after signing.", "Your session ended…") would be lost to
 * the toast's fallback: parse it back into JSON in place, so
 * `showApiErrorToast` reads the backend's sentence. Call it in the `catch` of a
 * `responseType: "blob"` request, then rethrow.
 */
export async function readBlobErrorBody(error: unknown): Promise<void> {
  if (!isAxiosError(error) || !(error.response?.data instanceof Blob)) return;
  try {
    error.response.data = JSON.parse(await error.response.data.text());
  } catch (parseError) {
    logger.captureException(parseError, { source: "shared/read-blob-error-body" });
  }
}
