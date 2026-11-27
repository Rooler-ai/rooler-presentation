/**
 * The single adapter between application code and PostHog error tracking.
 *
 * Application code never imports `posthog-js` directly (ESLint
 * `no-restricted-imports`); it calls `logger.captureException` / `reportError`
 * / `breadcrumb` from here, so the noise policy (audit §4.1) lives in exactly
 * one place and the SDK can be swapped or disabled without touching call
 * sites (F009). Sentry was removed in the 2026-09 migration — the drop rules
 * that used to run in its `beforeSend` now run inline in `reportError`, and
 * `posthogBeforeSend` applies the same ignore list to the SDK's own
 * exception autocapture.
 *
 * Isomorphic module: no `window` access at module level. Capture itself is
 * client-only (dynamic `posthog-js` import behind a `typeof window` guard);
 * server errors flow through `onRequestError` (instrumentation.ts) and
 * `shared/lib/posthog-server.ts`.
 */
import axios from "axios";
import type { CaptureResult } from "posthog-js";

import { posthogEnv } from "@/shared/config/posthog-env";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Sentry's severity vocabulary, kept — call sites and dashboards use it. */
export type SeverityLevel = "fatal" | "error" | "warning" | "log" | "info" | "debug";

export type ReportTags = Record<string, string | number | boolean | undefined>;

export interface ReportContext {
  /** Indexed, searchable key/values (`http_status`, `route`, `company_scope`, …). */
  tags?: ReportTags;
  /** Free-form context; scrubbed by `scrubExtra` before it leaves the app. */
  extra?: Record<string, unknown>;
  /** Overrides stack-based grouping (`$exception_fingerprint`) — use `routeTemplate()` for stable keys. */
  fingerprint?: string[];
  level?: SeverityLevel;
}

/** Breadcrumb shape accepted by `logger.addBreadcrumb` (object form of `breadcrumb()`). */
export interface BreadcrumbInput {
  category: string;
  message: string;
  data?: Record<string, unknown>;
  level?: SeverityLevel;
}

// ---------------------------------------------------------------------------
// Noise policy constants (audit §4.1)
// ---------------------------------------------------------------------------

/**
 * Message/type patterns that are never worth an event (audit §4.1). Chunk-load
 * errors are intentionally NOT here — they are a real deploy-skew signal that
 * gets a stable fingerprint instead.
 */
export const SHARED_IGNORE_ERRORS: Array<string | RegExp> = [
  // Aborted/cancelled requests: navigation away, React StrictMode double effects (F038)
  "AbortError",
  "CanceledError",
  /ERR_CANCELED/,
  "The user aborted a request",
  // Next.js control-flow throws (F125)
  "NEXT_REDIRECT",
  "NEXT_NOT_FOUND",
  /NEXT_HTTP_ERROR_FALLBACK/,
  // Benign browser layout loop notices
  "ResizeObserver loop limit exceeded",
  "ResizeObserver loop completed with undelivered notifications",
  // `void promise()` sites reject with non-Error values; those sites migrate to `.catch(logger.captureException)`
  "Non-Error promise rejection captured",
];

/**
 * Statuses that are expected business responses, never exceptions (F007,
 * F015, F013). 402 is the plan gate of ADR 0005 §8 — the backend refusing a
 * feature the company has not paid for, answered by the upgrade prompt. 410 is
 * an expired or replaced public link (the candidate-facing `/hiring/*` pages).
 */
export const EXPECTED_HTTP_STATUSES: ReadonlySet<number> = new Set([
  401, 402, 403, 404, 405, 409, 410, 422,
]);

/** 401 events survive only with one of these `auth` tags (F013). */
const REPORTABLE_AUTH_TAGS = new Set(["auth-401-after-retry", "auth-refresh-timeout"]);

/** Statuses dropped outright (401/403 have their own branches). */
const DROPPED_HTTP_STATUSES = new Set([402, 404, 405, 409, 422]);

const CHUNK_LOAD_PATTERN =
  /Loading chunk [\d]+ failed|ChunkLoadError|Failed to fetch dynamically imported module/i;

/** Max events per fingerprint per minute on the client — map/chart render loops (F064). */
const CLIENT_FINGERPRINT_PER_MINUTE = 3;

// ---------------------------------------------------------------------------
// Reported-marker (dedupe between interceptor ↔ QueryCache ↔ boundaries)
// ---------------------------------------------------------------------------

const REPORTED_FLAG = "__monitoringReported";

export const isReported = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as Record<string, unknown>)[REPORTED_FLAG] === true;

/**
 * Non-enumerable so the flag never shows up in `extra`, JSON output or
 * `Object.keys` — the same error object flows through several layers (F006).
 */
export const markReported = (error: unknown): void => {
  if (typeof error !== "object" || error === null || isReported(error)) return;
  try {
    Object.defineProperty(error, REPORTED_FLAG, {
      value: true,
      enumerable: false,
      configurable: true,
    });
  } catch {
    // Frozen/sealed object: it simply stays unmarked and may be reported twice.
  }
};

// ---------------------------------------------------------------------------
// Error classification helpers
// ---------------------------------------------------------------------------

type ErrorLike = {
  name?: unknown;
  code?: unknown;
  message?: unknown;
  isAxiosError?: unknown;
  response?: { status?: unknown; statusText?: unknown; data?: unknown } | null;
  status?: unknown;
  statusCode?: unknown;
  config?: { url?: unknown; baseURL?: unknown; method?: unknown } | null;
  /** Set by the API client's interceptor from the response's `X-Request-ID`. */
  requestId?: unknown;
};

const asErrorLike = (error: unknown): ErrorLike | undefined =>
  typeof error === "object" && error !== null ? (error as ErrorLike) : undefined;

/** HTTP status from an AxiosError (`response.status`), `ApiError.statusCode` or a bare `status`. */
export const httpStatusOf = (error: unknown): number | undefined => {
  const e = asErrorLike(error);
  if (!e) return undefined;
  for (const candidate of [e.response?.status, e.statusCode, e.status]) {
    if (typeof candidate === "number" && candidate >= 100 && candidate <= 599) return candidate;
  }
  return undefined;
};

/** Request URL (baseURL + url) from an AxiosError, if any. */
export const axiosUrlOf = (error: unknown): string | undefined => {
  const config = asErrorLike(error)?.config;
  if (!config || typeof config.url !== "string") return undefined;
  return typeof config.baseURL === "string" && !/^[a-z][a-z0-9+.-]*:\/\//i.test(config.url)
    ? `${config.baseURL.replace(/\/$/, "")}/${config.url.replace(/^\//, "")}`
    : config.url;
};

/** HTTP method (upper-case) from an AxiosError, if any. */
export const axiosMethodOf = (error: unknown): string | undefined => {
  const method = asErrorLike(error)?.config?.method;
  return typeof method === "string" ? method.toUpperCase() : undefined;
};

/** `axios.isCancel` plus AbortController / `ERR_CANCELED` shapes from raw fetch (F038). */
export const isCanceledError = (error: unknown): boolean => {
  if (axios.isCancel(error)) return true;
  const e = asErrorLike(error);
  return e?.name === "AbortError" || e?.name === "CanceledError" || e?.code === "ERR_CANCELED";
};

/** Request timed out client-side (axios `ECONNABORTED`, our `TimeoutError`). */
export const isTimeoutError = (error: unknown): boolean => {
  const e = asErrorLike(error);
  return e?.name === "TimeoutError" || e?.code === "ECONNABORTED" || e?.code === "ETIMEDOUT";
};

/** No HTTP response at all: DNS/CORS/connection failure (axios `ERR_NETWORK`, fetch `TypeError`). */
export const isNetworkFailure = (error: unknown): boolean => {
  const e = asErrorLike(error);
  if (!e) return false;
  if (e.name === "NetworkError") return true;
  if (e.isAxiosError === true && !e.response) {
    return e.code === "ERR_NETWORK" || e.message === "Network Error";
  }
  return (
    error instanceof TypeError &&
    /failed to fetch|networkerror|load failed/i.test(String(e.message))
  );
};

/** Browser reports the device offline — a failed request then says nothing about our code. */
export const isOffline = (): boolean =>
  typeof navigator !== "undefined" && navigator.onLine === false;

/**
 * True for errors the data layer must NOT report as exceptions: expected
 * statuses, cancellations, and network/timeout failures while offline.
 * 429 is intentionally not "expected" — `reportError` turns it into a
 * rate-limited warning message (F041).
 */
export const isExpectedHttpError = (error: unknown): boolean => {
  const status = httpStatusOf(error);
  if (status !== undefined && EXPECTED_HTTP_STATUSES.has(status)) return true;
  if (isCanceledError(error)) return true;
  return isOffline() && (isNetworkFailure(error) || isTimeoutError(error));
};

/** Deploy skew: a stale tab requesting chunks that the new build no longer serves (F065). */
const isChunkLoadError = (error: unknown): boolean => {
  const e = asErrorLike(error);
  return Boolean(
    e && (CHUNK_LOAD_PATTERN.test(String(e.name)) || CHUNK_LOAD_PATTERN.test(String(e.message))),
  );
};

// ---------------------------------------------------------------------------
// Route templates
// ---------------------------------------------------------------------------

const UUID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NUMERIC_SEGMENT = /^\d+$/;
const URL_ORIGIN = /^[a-z][a-z0-9+.-]*:\/\/[^/]+/i;

/**
 * `/loads/8f1c…/stops/42?x=1` → `/loads/:id/stops/:id`. UUIDs and numeric ids
 * become `:id` so fingerprints group per endpoint, not per record (F016, F057).
 */
export const routeTemplate = (url: string | null | undefined): string => {
  if (!url) return "";
  const path = url.replace(URL_ORIGIN, "").split(/[?#]/)[0] ?? "";
  const templated = path
    .split("/")
    .map((segment) =>
      UUID_SEGMENT.test(segment) || NUMERIC_SEGMENT.test(segment) ? ":id" : segment,
    )
    .join("/");
  return templated || "/";
};

// ---------------------------------------------------------------------------
// Client-side rate limiting
// ---------------------------------------------------------------------------

const RATE_WINDOW_MS = 60_000;
const RATE_MAP_CAP = 500;
const rateWindows = new Map<string, { windowStart: number; count: number }>();

/**
 * Sliding-window counter; returns `true` once `key` has already been seen
 * `perMinute` times in the current minute — i.e. the caller should skip.
 * Module-level and dependency-free so it is safe in both bundles.
 */
export const rateLimited = (key: string, perMinute: number): boolean => {
  const now = Date.now();
  const entry = rateWindows.get(key);
  if (!entry || now - entry.windowStart >= RATE_WINDOW_MS) {
    // Coarse memory bound: a burst of distinct keys must not grow the map forever.
    if (rateWindows.size >= RATE_MAP_CAP) rateWindows.clear();
    rateWindows.set(key, { windowStart: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > perMinute;
};

// ---------------------------------------------------------------------------
// Scrubbing (audit §4.1 rule 5)
// ---------------------------------------------------------------------------

const STRIPPED_KEYS = /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key)$/i;
const FILTERED_KEYS = /password|ssn|license|dob|phone/i;
const SIGNED_URL_PARAMS = /([?&](?:token|signature)=)[^&#]*/gi;
const FILTERED = "[filtered]";
const RAW_MAX_LENGTH = 200;
const SCRUB_DEPTH = 5;

/**
 * Public pages whose path ends in the visitor's credential — a token or a QR
 * code, no login (`proxy.ts` PUBLIC_ROUTES). Anchored at the start of a path or
 * right after an origin, so a tenant page such as `/{org}/fleet/pti/…` is not
 * one. `/hiring/apply/{companyUuid}` and `/r/{code}` carry no credential.
 */
const CREDENTIAL_PATH =
  /^((?:[a-z][a-z0-9+.-]*:\/\/[^/?#]+)?\/(?:hiring\/(?:applications|consents|documents|pev|pev-response|adverse-actions|insurance-notices)|pti|binder|insurance\/unit-notice)\/)[^/?#]+/i;
const CREDENTIAL_PLACEHOLDER = "[token]";

/** True on a public page whose path holds the visitor's credential. */
export const isCredentialPath = (pathname: string): boolean => CREDENTIAL_PATH.test(pathname);

/** A URL or a path with the credential segment of a public link replaced by `[token]`. */
export const scrubCredentialPath = (url: string): string =>
  url.replace(CREDENTIAL_PATH, `$1${CREDENTIAL_PLACEHOLDER}`);

/** Every string of an analytics event's property bag, credential paths and signed params scrubbed. */
const scrubEventUrls = (bag: unknown): unknown => {
  if (typeof bag !== "object" || bag === null || Array.isArray(bag)) return bag;
  let next: Record<string, unknown> | null = null;
  for (const [key, value] of Object.entries(bag as Record<string, unknown>)) {
    if (typeof value !== "string") continue;
    const clean = scrubUrl(scrubCredentialPath(value));
    if (clean !== value) (next ??= { ...(bag as Record<string, unknown>) })[key] = clean;
  }
  return next ?? bag;
};

/** Signed download URLs carry `token=`/`signature=` — the signature IS the credential (F102). */
export const scrubUrl = (url: string): string => url.replace(SIGNED_URL_PARAMS, `$1${FILTERED}`);

const scrubValue = (key: string, value: unknown, depth: number): unknown => {
  if (FILTERED_KEYS.test(key)) return FILTERED;
  if (typeof value === "string") {
    const clean = scrubUrl(value);
    // SSE/import raw payloads can be whole documents (F107)
    return key === "raw" && clean.length > RAW_MAX_LENGTH
      ? `${clean.slice(0, RAW_MAX_LENGTH)}…`
      : clean;
  }
  if (Array.isArray(value)) {
    return depth > 0 ? value.map((item) => scrubValue("", item, depth - 1)) : "[array]";
  }
  if (typeof value === "object" && value !== null) {
    return depth > 0 ? scrubRecord(value as Record<string, unknown>, depth - 1) : "[object]";
  }
  return value;
};

/**
 * An AxiosError carries the request body (`config.data`), query (`config.params`)
 * and the response body — a failed driver POST would ship the whole form.
 * Only the routing facts survive (audit §4.1 rule 5).
 */
const AXIOS_CONFIG_KEYS = ["url", "baseURL", "method", "timeout"];
const AXIOS_RESPONSE_KEYS = ["status", "statusText"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const pickScrubbed = (
  source: Record<string, unknown>,
  keys: readonly string[],
  depth: number,
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (key in source) out[key] = scrubValue(key, source[key], depth);
  }
  return out;
};

const scrubRecord = (input: Record<string, unknown>, depth: number): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (STRIPPED_KEYS.test(key)) continue;
    if (key === "variables") {
      // Mutation variables carry driver/customer PII — keep only the shape (audit step 6.4)
      out.variableKeys =
        typeof value === "object" && value !== null ? Object.keys(value as object) : [];
      continue;
    }
    if (key === "config" && isRecord(value) && ("url" in value || "method" in value)) {
      out.config = pickScrubbed(value, AXIOS_CONFIG_KEYS, depth);
      continue;
    }
    if (key === "response" && isRecord(value) && "status" in value) {
      out.response = pickScrubbed(value, AXIOS_RESPONSE_KEYS, depth);
      continue;
    }
    // The XHR/ClientRequest object: nothing to debug from, and the sent body is inside
    if (key === "request" && isRecord(value)) continue;
    out[key] = scrubValue(key, value, depth);
  }
  return out;
};

/**
 * Deep-copies `extra` with secrets removed: auth headers dropped, PII-ish keys
 * replaced with `[filtered]`, signed URL params masked, `raw` truncated and
 * `variables` reduced to `variableKeys`. Returns `undefined` unchanged.
 */
export function scrubExtra<T extends Record<string, unknown> | undefined>(extra: T): T {
  if (!extra) return extra;
  return scrubRecord(extra, SCRUB_DEPTH) as T;
}

// ---------------------------------------------------------------------------
// PostHog capture plumbing
// ---------------------------------------------------------------------------

/**
 * Client-only capture: the dynamic import keeps `posthog-js` out of the server
 * module graph (this file is loaded by `proxy.ts` too). Server-side reports go
 * through `onRequestError` / `shared/lib/posthog-server.ts` instead.
 */
const posthogCapture = (input: unknown, properties: Record<string, unknown>): void => {
  if (typeof window === "undefined" || !posthogEnv.key) return;
  void import("posthog-js").then(({ default: posthog }) =>
    posthog.captureException(input, properties),
  );
};

const toProperties = ({ tags, extra, fingerprint, level }: ReportContext) => ({
  ...(tags ?? {}),
  ...(extra ? scrubExtra(extra) : {}),
  ...(level ? { level } : {}),
  ...(fingerprint?.length ? { $exception_fingerprint: fingerprint.join(":") } : {}),
});

const matchesIgnoreList = (name: string, message: string): boolean =>
  SHARED_IGNORE_ERRORS.some((pattern) =>
    typeof pattern === "string"
      ? name.includes(pattern) || message.includes(pattern)
      : pattern.test(name) || pattern.test(message),
  );

// ---------------------------------------------------------------------------
// Reporting API used by `logger` and the data layer
// ---------------------------------------------------------------------------

const DETAIL_MAX_CHARS = 300;

/**
 * The backend's own sentence from a failed response — FastAPI's `detail`
 * (a string, or the first `{msg}` of a validation list), else `message` /
 * `error`, else a bare string body. Truncated; `undefined` when there is none.
 */
const backendDetailOf = (error: unknown): string | undefined => {
  const data = asErrorLike(error)?.response?.data;
  let text: unknown;
  if (typeof data === "string") text = data;
  else if (data && typeof data === "object") {
    const body = data as { detail?: unknown; message?: unknown; error?: unknown };
    const first = Array.isArray(body.detail) ? body.detail[0] : undefined;
    text =
      typeof body.detail === "string"
        ? body.detail
        : first && typeof first === "object" && "msg" in first
          ? (first as { msg?: unknown }).msg
          : (body.message ?? body.error);
  }
  if (typeof text !== "string" || !text.trim()) return undefined;
  const trimmed = text.trim();
  return trimmed.length > DETAIL_MAX_CHARS ? `${trimmed.slice(0, DETAIL_MAX_CHARS)}…` : trimmed;
};

/**
 * What a failed request looks like as an issue: `PATCH /api/v1/trips/:id →
 * 400 Bad Request — Trip is locked`. The axios message ("Request failed with
 * status code 400") says nothing about which call failed or why, so every
 * capture path (the interceptor, the query/mutation caches, a `catch`) wraps
 * the failure in this before it leaves the app. The original error stays as
 * `cause`, so PostHog shows it under the wrapper, and the stack is the
 * original's, so the trace points at the call site.
 */
export class HttpRequestError extends Error {
  override name = "HttpRequestError";
}

interface HttpFailure {
  method: string;
  route: string;
  status: number | undefined;
  code: string | undefined;
  detail: string | undefined;
  requestId: string | undefined;
  path: string | undefined;
}

const isHttpFailure = (error: unknown): boolean => {
  const e = asErrorLike(error);
  return Boolean(e && (e.isAxiosError === true || httpStatusOf(error) !== undefined));
};

const describeHttpFailure = (error: unknown): HttpFailure => {
  const e = asErrorLike(error);
  const url = axiosUrlOf(error);
  return {
    method: axiosMethodOf(error) ?? "HTTP",
    route: routeTemplate(url) || "unknown",
    status: httpStatusOf(error),
    code: typeof e?.code === "string" ? e.code : undefined,
    detail: backendDetailOf(error),
    requestId: typeof e?.requestId === "string" ? e.requestId : undefined,
    path: url ? (url.replace(URL_ORIGIN, "").split(/[?#]/)[0] ?? undefined) : undefined,
  };
};

const httpFailureMessage = (error: unknown, failure: HttpFailure): string => {
  const e = asErrorLike(error);
  const statusText =
    typeof e?.response?.statusText === "string" && e.response.statusText
      ? ` ${e.response.statusText}`
      : "";
  const outcome =
    failure.status !== undefined
      ? `${failure.status}${statusText}`
      : `no response (${failure.code ?? "network"})`;
  return `${failure.method} ${failure.route} → ${outcome}${failure.detail ? ` — ${failure.detail}` : ""}`;
};

/** The wrapper plus the context every HTTP failure carries, whatever the call site passed. */
const readableHttpFailure = (
  error: unknown,
  context: ReportContext,
): { error: HttpRequestError; context: ReportContext } => {
  const failure = describeHttpFailure(error);
  const wrapped = new HttpRequestError(httpFailureMessage(error, failure), { cause: error });
  const stack = (error as { stack?: unknown }).stack;
  if (typeof stack === "string") wrapped.stack = stack;
  return {
    error: wrapped,
    context: {
      ...context,
      tags: {
        http_method: failure.method,
        route: failure.route,
        http_status: failure.status,
        ...context.tags,
      },
      extra: {
        request_path: failure.path,
        request_id: failure.requestId,
        response_detail: failure.detail,
        error_code: failure.code,
        ...context.extra,
      },
      fingerprint: context.fingerprint?.length
        ? context.fingerprint
        : [
            "http",
            failure.method,
            failure.route,
            String(failure.status ?? failure.code ?? "no-response"),
          ],
    },
  };
};

/**
 * Reports an exception once. A second call with the same error object (or a
 * later re-capture by an error boundary) is a no-op via the reported marker.
 * The drop rules that used to live in Sentry's `beforeSend` (audit §4.1) run
 * inline here — this funnel is the only entry point for handled errors, so
 * inline is the pipeline. An HTTP failure goes out as `HttpRequestError`.
 */
export const reportError = (error: unknown, context: ReportContext = {}): void => {
  if (isReported(error)) return;
  markReported(error);

  // Rule 2: cancellations are user navigation, not failures.
  if (isCanceledError(error)) return;

  // Rule 1: expected HTTP statuses.
  const status = httpStatusOf(error);
  if (status !== undefined) {
    const route = routeTemplate(axiosUrlOf(error)) || "unknown";
    if (status === 401) {
      // Only the terminal auth failures are signal; the first 401 is a normal refresh trigger (F013)
      if (!REPORTABLE_AUTH_TAGS.has(String(context.tags?.auth))) return;
    } else if (status === 403) {
      // RBAC denials are UI state, not bugs (F015)
      return;
    } else if (DROPPED_HTTP_STATUSES.has(status)) {
      return;
    } else if (status === 429) {
      // A throttled endpoint is a capacity signal, not a stack trace: one warning per route per minute (F041)
      if (!rateLimited(`rate-limited:${route}`, 1)) {
        reportMessage(`Rate limited: ${route}`, {
          level: "warning",
          fingerprint: ["rate-limited", route],
          tags: { route, http_status: 429 },
        });
      }
      return;
    }
  }

  let effective = context;

  // Rule 3: network failures while offline say nothing about our code.
  if (isNetworkFailure(error) || isTimeoutError(error)) {
    if (isOffline()) return;
    effective = {
      ...effective,
      tags: { ...effective.tags, network: isTimeoutError(error) ? "timeout" : "unreachable" },
    };
  }

  // A failed request reads as "METHOD /route → status — backend detail" (see
  // HttpRequestError): the same issue title and context from every call site.
  let captured: unknown = error;
  if (isHttpFailure(error)) {
    const readable = readableHttpFailure(error, effective);
    captured = readable.error;
    effective = readable.context;
  }

  const e = asErrorLike(captured);
  const name = String(e?.name ?? "");
  const message = String(e?.message ?? captured ?? "");
  if (matchesIgnoreList(name, message)) return;

  // Deploy skew groups under one stable issue instead of one per chunk (F065).
  if (isChunkLoadError(error)) {
    effective = {
      ...effective,
      fingerprint: ["chunk-load-error"],
      tags: { ...effective.tags, deploy_skew: "true" },
    };
  }

  // Rule 6: render/effect loops must not flood the project (F064).
  const key = effective.fingerprint?.length
    ? effective.fingerprint.join("␟")
    : `${name}:${message}`;
  if (rateLimited(`event:${key}`, CLIENT_FINGERPRINT_PER_MINUTE)) return;

  rememberClientError(name, message);
  posthogCapture(captured, toProperties(effective));
};

/** How many of the last reported errors a bug report carries (`recentClientErrors`). */
const RECENT_CLIENT_ERRORS = 10;
const recentErrors: string[] = [];

const rememberClientError = (name: string, message: string): void => {
  const line = [name, message].filter(Boolean).join(": ").slice(0, 500);
  if (!line) return;
  recentErrors.push(line);
  if (recentErrors.length > RECENT_CLIENT_ERRORS) recentErrors.shift();
};

/**
 * The last errors `reportError` let through (oldest first, at most ten, each
 * cut at 500 chars) — the `client_errors` of a user's bug report, so the
 * team sees what the page caught before the user wrote in. Only what was
 * reported: the dropped statuses, cancellations and ignored names never land.
 */
export const recentClientErrors = (): string[] => [...recentErrors];

/**
 * Message event (default level `warning`) for abnormal-but-not-exceptional
 * states. PostHog has no captureMessage — a string exception groups by
 * message, the same shape Sentry gave these events.
 */
export const reportMessage = (message: string, context: ReportContext = {}): void => {
  posthogCapture(message, toProperties({ ...context, level: context.level ?? "warning" }));
};

/** One issue for every "both scope headers" / "not a uuid" 400 — a frontend bug in a sender (ADR 0007). */
export const COMPANY_HEADER_MISUSE_FINGERPRINT = ["company-header-misuse"] as const;

/**
 * A 400 that says the scope header was sent wrong (`getCompanySelectionError`
 * → `header-misuse`) must be seen as ONE issue, whichever endpoint answered
 * it. A message event rather than `reportError`: by the time the toast reads
 * the error, the mutation / query cache has usually captured and marked it
 * under its own per-key fingerprint, and `reportError` would be a no-op.
 * Capped like any fingerprint, so a page re-sending the header in a loop
 * does not flood the project.
 */
export const reportCompanyHeaderMisuse = (error: unknown): void => {
  const route = routeTemplate(axiosUrlOf(error)) || "unknown";
  const fingerprint = [...COMPANY_HEADER_MISUSE_FINGERPRINT];
  if (rateLimited(`event:${fingerprint.join("␟")}`, CLIENT_FINGERPRINT_PER_MINUTE)) return;
  reportMessage(`Company scope header misuse: ${route}`, {
    level: "error",
    fingerprint,
    tags: {
      route,
      http_method: axiosMethodOf(error),
      http_status: httpStatusOf(error),
    },
    extra: { message: String(asErrorLike(error)?.message ?? "") },
  });
};

/**
 * Breadcrumbs have no PostHog equivalent — the story around an exception is
 * carried by session replay (with console capture on) instead. Kept as a
 * dev-console trail so call sites keep annotating the moments that matter;
 * in production it is a deliberate no-op.
 */
export const breadcrumb = (
  category: string,
  message: string,
  data?: Record<string, unknown>,
  level: SeverityLevel = "info",
): void => {
  if (process.env.NODE_ENV !== "production") {
    // eslint-disable-next-line no-console -- dev-only trail, stripped in prod
    console.debug(`[crumb:${category}]`, level, message, data ?? "");
  }
};

// ---------------------------------------------------------------------------
// SDK exception-autocapture filter (instrumentation-client.ts `before_send`)
// ---------------------------------------------------------------------------

type ExceptionEntry = { type?: unknown; value?: unknown };

const STALE_ACTION_PATTERN = /UnrecognizedActionError|Server Action "[0-9a-f]+" was not found/;
const STALE_ACTION_MESSAGE =
  "Stale tab after a deploy: this page was loaded before the last deploy and called a server action (AuthKit's token refresh, a form action) whose id the new build no longer has. The user needs to reload the page; nothing is wrong with the code that ran.";

/**
 * The funnel's drop rules for the SDK's own captures (window.onerror,
 * unhandledrejection, replay console errors): the ignore list, the deploy-skew
 * fingerprint and the per-issue rate limit — applied in `posthog.init`'s
 * `before_send`. Every event first loses the credential of a public link from
 * its URLs (`$current_url`, `$pathname`, `$referrer`, the person's initial
 * URLs): the token in `/hiring/…/{token}` or `/pti/{token}` opens that page to
 * anyone who can read the analytics project. Other than that, non-exception
 * events (pageviews, replay) pass untouched.
 */
export const posthogBeforeSend = (event: CaptureResult | null): CaptureResult | null => {
  if (!event) return event;
  const properties = scrubEventUrls(event.properties) as CaptureResult["properties"];
  const set = scrubEventUrls(event.$set) as CaptureResult["$set"];
  const setOnce = scrubEventUrls(event.$set_once) as CaptureResult["$set_once"];
  if (properties !== event.properties) event.properties = properties;
  if (set !== event.$set) event.$set = set;
  if (setOnce !== event.$set_once) event.$set_once = setOnce;
  if (event.event !== "$exception") return event;
  const list = (event.properties?.["$exception_list"] as ExceptionEntry[] | undefined) ?? [];
  const text = list.map((e) => `${String(e.type ?? "")}:${String(e.value ?? "")}`).join(" ");

  if (matchesIgnoreList(text, text)) return null;

  if (CHUNK_LOAD_PATTERN.test(text)) {
    event.properties = { ...event.properties, $exception_fingerprint: "chunk-load-error" };
    return event;
  }

  // Next's "Server Action … was not found": a tab loaded before the last deploy
  // calls an action id the new build no longer has (for us: AuthKit's token
  // refresh). One issue, worded for the reader, not one per action hash.
  if (STALE_ACTION_PATTERN.test(text)) {
    event.properties = {
      ...event.properties,
      $exception_list: list.map((entry, index) =>
        index === 0 ? { ...entry, value: STALE_ACTION_MESSAGE } : entry,
      ),
      $exception_fingerprint: "stale-tab-after-deploy",
      deploy_skew: "true",
    };
    return event;
  }

  if (rateLimited(`event:${text}`, CLIENT_FINGERPRINT_PER_MINUTE)) return null;
  return event;
};
