import { getApiErrorMessage } from "@/shared/lib/errors";

/**
 * AR toast error resolver — now a thin alias of the shared helper so every
 * toast shows the backend's `message`/`detail` the same way (QF-26 sweep).
 * Kept as a named export because AR call sites predate the shared helper.
 */
export const resolveApiErrorMessage = (error: unknown, fallback: string): string =>
  getApiErrorMessage(error, fallback);
