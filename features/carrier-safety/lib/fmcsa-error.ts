import { httpStatusOf } from "@/shared/lib";
import type { LiveStatus } from "@/shared/api/generated/models";

/**
 * How a failed carrier request should read. FMCSA trouble is never a 500
 * (handoff §0): a timeout is `504`, throttling `503`, anything else upstream
 * `502` — all of them "FMCSA isn't responding, try again", never a crash
 * screen. `/safety` and the live half of a profile answer `503` with a
 * "not configured" detail when this server has no FMCSA key; that is a
 * standing condition, not a blip, so it reads differently and is not retried.
 */
export type FmcsaErrorKind =
  "upstream" | "not_configured" | "not_found" | "forbidden" | "invalid" | "other";

const detailOf = (error: unknown): string | null => {
  if (typeof error !== "object" || error === null) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== "object" || data === null) return null;
  const detail = (data as { detail?: unknown }).detail;
  return typeof detail === "string" ? detail : null;
};

export function fmcsaErrorKind(error: unknown): FmcsaErrorKind {
  const status = httpStatusOf(error);
  if (status === 503 && /not configured/i.test(detailOf(error) ?? "")) return "not_configured";
  if (status === 502 || status === 503 || status === 504) return "upstream";
  if (status === 404) return "not_found";
  if (status === 403) return "forbidden";
  if (status === 422) return "invalid";
  return "other";
}

export interface FmcsaErrorCopy {
  title: string;
  description: string;
  /** Whether a "Try again" is worth offering. */
  retryable: boolean;
}

/** The backend's own 404 text when there is one ("No carrier with USDOT number 123."). */
export function fmcsaErrorCopy(error: unknown): FmcsaErrorCopy {
  switch (fmcsaErrorKind(error)) {
    case "upstream":
      return {
        title: "FMCSA isn't responding",
        description: "FMCSA's public data service didn't answer. Try again in a moment.",
        retryable: true,
      };
    case "not_configured":
      return {
        title: "Live FMCSA data isn't available here",
        description: "This environment isn't connected to FMCSA's live service.",
        retryable: false,
      };
    case "not_found":
      return {
        title: "Not found",
        description: detailOf(error) ?? "FMCSA has no record for this carrier.",
        retryable: false,
      };
    case "forbidden":
      return {
        title: "No access",
        description:
          "You don't have access to carrier records. Ask an owner or admin for the carrier:read permission.",
        retryable: false,
      };
    case "invalid":
      return {
        title: "Not a valid USDOT number",
        description: "Check the number and try again.",
        retryable: false,
      };
    default:
      return {
        title: "Couldn't load this section",
        description: "Something went wrong. Try again.",
        retryable: true,
      };
  }
}

/**
 * Why a profile's `live` block is empty (handoff §2). The profile itself always
 * loads; only the right-now part (allowed to operate, authority, insurance on
 * file, OOS rates) is missing. `null` when live data is there.
 */
export function liveStatusMessage(status: LiveStatus | null | undefined): string | null {
  switch (status) {
    case "not_configured":
      return "Live FMCSA status isn't available on this environment.";
    case "unavailable":
      return "FMCSA's live service didn't answer — live status is missing. Try again later.";
    case "not_found":
      return "FMCSA's live service has no record of this USDOT number.";
    default:
      return null;
  }
}
