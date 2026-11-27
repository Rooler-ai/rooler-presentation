import { isAxiosError } from "axios";

/**
 * The fixed sentence every guarded delete answers with while a legal hold is on
 * (safety handoff 08): "This record is under a legal hold, so it can't be
 * deleted until the hold is released (Safety · Claims, the incident file). If
 * it's wrong, correct it instead." Matched on its stable part.
 */
const LEGAL_HOLD_SENTENCE = /under a legal hold/i;

/**
 * A stored file still inside its retention period (safety handoff 18 §4):
 * "This document is kept until Mar 1, 2028 (…). It can't be deleted before then."
 * / "This document is kept while the driver works here (…). It can't be deleted yet."
 * Both parts must be there — apostrophes may be curly.
 */
const RETENTION_KEPT = /\bis kept (?:until|while)\b/i;
const RETENTION_CANT_DELETE = /can[’']t be deleted/i;

const conflictDetail = (error: unknown): string | null => {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string") return detail;
  if (typeof detail === "object" && detail !== null) {
    const message = (detail as Record<string, unknown>).message;
    if (typeof message === "string") return message;
  }
  return null;
};

/**
 * True for the app-wide legal-hold 409 on a delete. Show the server's sentence
 * as is; use this only to branch UI, e.g. to keep a row instead of rolling
 * back an optimistic removal.
 */
export const isLegalHoldConflict = (error: unknown): boolean => {
  const text = conflictDetail(error);
  return text !== null && LEGAL_HOLD_SENTENCE.test(text);
};

/** True for the 409 a file delete answers while the document's retention period runs. */
export const isRetentionConflict = (error: unknown): boolean => {
  const text = conflictDetail(error);
  return text !== null && RETENTION_KEPT.test(text) && RETENTION_CANT_DELETE.test(text);
};

/**
 * A delete the server refused because the record is kept on purpose — a legal
 * hold or a retention period. Not a failure to fix: the sentence says why and
 * until when, so it's shown as information (`showDeleteErrorToast`).
 */
export const isKeptRecordConflict = (error: unknown): boolean =>
  isLegalHoldConflict(error) || isRetentionConflict(error);
