import { PostHog } from "posthog-node";

import { posthogEnv } from "@/shared/config/posthog-env";

/**
 * Server-side PostHog client — the sink for errors raised outside the browser:
 * `onRequestError` (instrumentation.ts), the auth proxy, and server entry
 * points (route handlers, RSC layouts) that used to talk to Sentry directly.
 *
 * Server-only by construction: it imports `posthog-node`, so it must NEVER be
 * imported from shared/client code — the browser funnel is
 * `reportError`/`logger.captureException` (shared/lib/monitoring.ts).
 */

let client: PostHog | null = null;

export const getPosthogServer = (): PostHog | null => {
  if (!posthogEnv.key) return null;
  // Straight to the ingestion host (no ad-blockers server-side). An error must
  // not sit in a batch buffer through a crash — flush each one immediately.
  client ??= new PostHog(posthogEnv.key, {
    host: "https://us.i.posthog.com",
    flushAt: 1,
    flushInterval: 0,
  });
  return client;
};

/**
 * The person the browser identifies, read from the SDK's own cookie — so a
 * server-side error lands on the same PostHog person as the client events of
 * the session that triggered it.
 */
export const posthogDistinctIdFromCookie = (
  cookieHeader: string | string[] | null | undefined,
): string | undefined => {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join("; ") : cookieHeader;
  if (!raw || !posthogEnv.key) return undefined;
  const value = raw.match(new RegExp(`ph_${posthogEnv.key}_posthog=([^;]+)`))?.[1];
  if (!value) return undefined;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value));
    const id = (parsed as { distinct_id?: unknown }).distinct_id;
    return typeof id === "string" ? id : undefined;
  } catch {
    return undefined;
  }
};

/** Exception capture; non-Error inputs are wrapped so the SDK gets a stack. */
export function captureServerException(
  error: unknown,
  properties?: Record<string, unknown>,
  distinctId?: string,
): void {
  getPosthogServer()?.captureException(
    error instanceof Error ? error : new Error(String(error)),
    distinctId,
    properties,
  );
}

/**
 * Message-level event for abnormal-but-not-exceptional server states. PostHog
 * has no captureMessage — a string-derived exception groups by message, the
 * same shape Sentry gave these events.
 */
export function captureServerMessage(
  message: string,
  properties?: Record<string, unknown>,
  distinctId?: string,
): void {
  captureServerException(new Error(message), { level: "warning", ...properties }, distinctId);
}
