import { withAuth } from "@workos-inc/authkit-nextjs";
import { headers } from "next/headers";

import { API_CONFIG } from "@/shared/config";
import { ApiError } from "@/shared/lib/errors";
import { captureServerMessage } from "@/shared/lib/posthog-server";

/**
 * Failure carries what the caller needs to throw a meaningful error: the
 * status when the backend answered, the URL that was called, and the original
 * error. `undefined` used to stand for "anonymous", "401", "5xx", "DNS" and
 * "bad JSON" at once (F003).
 */
export type AuthApiServerFailure = { ok: false; status?: number; url?: string; cause: unknown };

export type AuthApiServerResult<T> = { ok: true; data: T } | AuthApiServerFailure;

// A relative BASE_URL only breaks server-side fetch (F088) — report the
// misconfiguration once per process, not on every page load.
let reportedRelativeBaseUrl = false;

/**
 * A log line, not a capture: the callers throw `AuthMeUnavailableError`
 * (cause = this ApiError, carrying status/url) into `onRequestError`, which is
 * the one event. Capturing here as well produced two issues per backend blip.
 * `console.warn` lands in the server (Railway) logs for correlation.
 */
const recordFailure = (
  path: string,
  error: ApiError,
  meta: { status?: number; url?: string; hasToken: boolean },
): void => {
  console.warn(
    `[auth] ${path} failed: ${error.message}`,
    JSON.stringify({ status: meta.status, url: meta.url, has_token: meta.hasToken }),
  );
};

/**
 * The longest one attempt may take. This fetch runs in the layout of every
 * page: without a limit a hung backend held the render until the platform's
 * own timeout — a white page instead of the error boundary. The browser's
 * axios gives a request 30 s; a server render is given less.
 */
const AUTH_FETCH_TIMEOUT_MS = 8_000;

const isTimeout = (error: unknown): boolean =>
  error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");

/** How long a transient resolver miss is given before the second try. */
const NETWORK_RETRY_DELAY_MS = 250;

/**
 * One retry, only for a failure below HTTP — `fetch failed` (DNS, reset,
 * refused). An HTTP answer, whatever its status, is returned as is: it is the
 * backend's decision and repeating the question would not change it.
 */
const fetchWithOneRetry = async (input: string, init: RequestInit): Promise<Response> => {
  const attempt = () =>
    fetch(input, { ...init, signal: AbortSignal.timeout(AUTH_FETCH_TIMEOUT_MS) });
  try {
    return await attempt();
  } catch (error) {
    // A backend that took the connection and went silent is not a resolver
    // miss: asking again only doubles the wait.
    if (isTimeout(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, NETWORK_RETRY_DELAY_MS));
    try {
      return await attempt();
    } catch {
      throw error;
    }
  }
};

/**
 * Server-side GET of a bearer-only `/auth/me/*` endpoint with the AuthKit
 * access token — the one plumbing behind `fetchAuthMeServer` and
 * `fetchMyOrganizationsServer`. No company header: these answers are the
 * organization's (or the account's) and serve any selection. `source` tags
 * the relative-base-url report so the two callers stay separable.
 */
export const fetchAuthApiServer = async <T>(
  path: string,
  source: string,
): Promise<AuthApiServerResult<T>> => {
  let token: string | undefined;
  let url: string | undefined;
  let status: number | undefined;

  try {
    const headersList = await headers();
    const authHeader = headersList.get("authorization");
    token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : undefined;

    if (!token) {
      const auth = await withAuth();
      token = auth.accessToken;
    }

    if (!token) {
      // Callers only get here with a live AuthKit session, so a missing access
      // token is a cookie/refresh problem — not an anonymous visitor.
      const error = new ApiError(`No access token available for ${path}`);
      recordFailure(path, error, { hasToken: false });
      return { ok: false, cause: error };
    }

    if (!API_CONFIG.BASE_URL && !reportedRelativeBaseUrl) {
      reportedRelativeBaseUrl = true;
      captureServerMessage("server API base url is relative", {
        level: "error",
        source,
      });
    }

    /* Server-to-server goes over the platform's private network when
       `API_INTERNAL_BASE_URL` is set (Railway: `http://backend.railway.internal:PORT`)
       — the public hostname is what the browser uses, and its DNS answered empty
       from inside the frontend container for seconds at a time, which is what
       every "Something went wrong" on a fresh page load was (F-2026-09-27). */
    const rawBase = process.env.API_INTERNAL_BASE_URL || API_CONFIG.BASE_URL;
    const baseUrl = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    const endpoint = path.startsWith("/") ? path : `/${path}`;
    url = `${baseUrl}${endpoint}`;

    const res = await fetchWithOneRetry(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
    status = res.status;

    if (!res.ok) {
      const error = new ApiError(`GET ${path} responded ${res.status}`, res.status);
      recordFailure(path, error, { status: res.status, url, hasToken: true });
      return { ok: false, status: res.status, url, cause: error };
    }

    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (error) {
    // Network / DNS / JSON-parse / AuthKit cookie failures land here. Wrapping
    // in ApiError keeps the original as `originalError` while the tags make
    // "backend down" and "server cannot reach the API" separable.
    const wrapped = new ApiError(
      error instanceof Error ? error.message : `Failed to fetch ${path}`,
      status,
      undefined,
      error,
    );
    recordFailure(path, wrapped, { status, url, hasToken: Boolean(token) });
    return { ok: false, status, url, cause: wrapped };
  }
};
