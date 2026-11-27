/**
 * A failed save's 422 → messages for the form's fields.
 *
 * FastAPI answers a validation failure in two shapes: a list
 * `detail: [{ loc: ["body", "field", 0, "sub"], msg }]` (the body's own
 * validation) or a string `detail` (a business rule). This file reads both out
 * of whatever the mutation threw — the raw axios error, or an app error that
 * keeps it as `originalError` — and hands each one to the caller, who decides
 * which of the form's fields it belongs to. The reading is shared; the mapping
 * is the slice's own, because forms differ (a flat field, a row of a list, a
 * keyed record).
 *
 * The text shown is always the backend's: nothing here invents a message.
 */

type ResponseLike = { status?: number; data?: unknown };

/** The axios response behind an error (raw axios error, or an app error's `originalError`). */
export const apiErrorResponseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? apiErrorResponseOf(original) : undefined;
};

/** Pydantic prefixes a validator's own message with this; it says nothing to a user. */
export const stripValueErrorPrefix = (raw: string): string =>
  raw.replace(/^Value error,\s*/i, "").trim();

export type ApiFieldErrorReaders<E> = {
  /**
   * One item of a list `detail`. `loc` is the item's path as the backend sent
   * it (still starting with `"body"`), or `null` when the item has none.
   * Answer `null` to drop the item.
   */
  issue: (loc: readonly unknown[] | null, message: string) => E | null;
  /**
   * A non-blank string `detail`, untrimmed. Left out, a string `detail` reads
   * as nothing (`[]`).
   */
  text?: (detail: string) => E | null;
};

/**
 * The 422's messages, each mapped by the caller. `null` = not a 422 (show the
 * usual toast); `[]` = a 422 with nothing readable. List items that are not
 * objects or whose `msg` is not a string are skipped.
 */
export function readApiFieldErrors<E>(
  error: unknown,
  readers: ApiFieldErrorReaders<E>,
): E[] | null {
  const response = apiErrorResponseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;

  if (typeof detail === "string" && detail.trim()) {
    const read = readers.text?.(detail) ?? null;
    return read === null ? [] : [read];
  }
  if (!Array.isArray(detail)) return [];
  return detail.flatMap((item): E[] => {
    if (typeof item !== "object" || item === null) return [];
    const { loc, msg } = item as { loc?: unknown; msg?: unknown };
    if (typeof msg !== "string") return [];
    const read = readers.issue(Array.isArray(loc) ? loc : null, msg);
    return read === null ? [] : [read];
  });
}

/**
 * The form field for the first part of a `loc` that is a key of `fieldForApi`
 * (backend field → form field), wherever it stands in the path. `null` when no
 * part is known.
 */
export const apiFieldInLoc = <F>(
  loc: readonly unknown[] | null,
  fieldForApi: Readonly<Record<string, F>>,
): F | null => {
  const api = loc?.find(
    (part): part is string => typeof part === "string" && Object.hasOwn(fieldForApi, part),
  );
  return api === undefined ? null : fieldForApi[api]!;
};

/**
 * The form field for the first key of `fieldForApi` (in its own order) that a
 * message spells out — "fault_decision_due_days must be 1–365". `null` when it
 * names none.
 */
export const apiFieldNamedIn = <F>(
  text: string,
  fieldForApi: Readonly<Record<string, F>>,
): F | null => {
  const api = Object.keys(fieldForApi).find((key) => text.includes(key));
  return api === undefined ? null : fieldForApi[api]!;
};
