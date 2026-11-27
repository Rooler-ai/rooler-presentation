import { httpStatusOf } from "@/shared/lib";

/**
 * What a failed public-PTI call means for the page:
 * - `not-found` — 404: the link token is unknown or was replaced by a new one;
 * - `gone` — 410: the link expired;
 * - `locked` — 400: the inspection was already submitted/approved/rejected —
 *   the link is read-only from here on, but `GET` still works;
 * - `rate-limited` — 429: too many reads or writes from this link, wait a moment;
 * - `other` — network or server: retry.
 */
export type PtiPublicErrorKind = "not-found" | "gone" | "locked" | "rate-limited" | "other";

export function ptiPublicErrorKind(error: unknown): PtiPublicErrorKind {
  switch (httpStatusOf(error)) {
    case 404:
      return "not-found";
    case 410:
      return "gone";
    case 400:
      return "locked";
    case 429:
      return "rate-limited";
    default:
      return "other";
  }
}
