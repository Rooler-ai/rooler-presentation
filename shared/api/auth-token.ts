import { logger } from "@/shared/lib/logger";
import { routeTemplate } from "@/shared/lib/monitoring";

let accessToken: string | null = null;
let tokenResolve: ((token: string | null) => void) | null = null;

const createTokenPromise = () => {
  return new Promise<string | null>((resolve) => {
    tokenResolve = resolve;
  });
};

let initialTokenPromise = createTokenPromise();

/**
 * One `refresh()` per expiry: N requests failing with the same stale token
 * used to trigger N refreshes, so a refresh failure was reported N times (F037).
 * Time-bound rather than a plain flag so a refresh that never settles (AuthKit
 * hung) can still be asked again after the wait window.
 */
const REFRESH_DEDUPE_MS = 10_000;
let refreshRequestedAt: number | null = null;

export const setGlobalAccessToken = (token: string | null) => {
  accessToken = token;
  refreshRequestedAt = null;
  if (tokenResolve) {
    tokenResolve(token);
    tokenResolve = null;
  }
};

export const getGlobalAccessToken = () => {
  return accessToken;
};

let refreshListener: (() => void) | null = null;

export const setOnRefreshListener = (fn: (() => void) | null) => {
  refreshListener = fn;
};

const requestRefresh = () => {
  const now = Date.now();
  if (refreshRequestedAt !== null && now - refreshRequestedAt < REFRESH_DEDUPE_MS) return;
  refreshRequestedAt = now;
  refreshListener?.();
};

export const resetTokenAndPrepareForWait = () => {
  if (tokenResolve) {
    // A wait is already pending: join it instead of starting a second promise.
    requestRefresh();
    return;
  }

  accessToken = null;
  initialTokenPromise = createTokenPromise();
  requestRefresh();
};

const TIMED_OUT = Symbol("access-token-wait-timed-out");

/** Once per page load: every request on a broken session would otherwise repeat it (F014). */
let timeoutReported = false;

/**
 * Resolves with the current token, or `null` once `timeoutMs` passes — the
 * caller then sends the request unauthenticated. `url` only labels the report.
 */
export const waitForAccessToken = async (
  timeoutMs = 10000,
  url?: string,
): Promise<string | null> => {
  if (accessToken) return accessToken;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => resolve(TIMED_OUT), timeoutMs);
  });

  const result = await Promise.race([initialTokenPromise, timeout]);
  clearTimeout(timer);
  if (result !== TIMED_OUT) return result;

  // "Token never arrived" is otherwise indistinguishable from "backend slow":
  // the request goes out bare, 401s, and waits again (F014).
  if (!timeoutReported) {
    timeoutReported = true;
    logger.captureMessage("access token wait timed out", {
      timeoutMs,
      url: url ? routeTemplate(url) : undefined,
    });
  }
  return null;
};
