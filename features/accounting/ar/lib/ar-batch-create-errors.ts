import { isAxiosError } from "axios";

const NO_DEFAULT_FACTOR = /no default factor/i;

/**
 * The 422 `POST /accounting/ar/batches` answers when the field was omitted and the
 * loads' company has no default factor ("This company has no default factor; name a
 * factor for the batch"). An AR batch always bills through a factor, so this refusal
 * is final on the backend's side: the only remedy is a factor pick, and the caller
 * opens the factor dialog on it instead of toasting. Returns the backend's sentence,
 * or `null` for any other error (a structured 422 — FastAPI's validation list, the
 * company-selection refusal — never reads as this one).
 */
export const getArBatchNoDefaultFactorError = (error: unknown): string | null => {
  if (!isAxiosError(error) || error.response?.status !== 422) return null;
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "string" || !NO_DEFAULT_FACTOR.test(detail)) return null;
  return detail.trim();
};
