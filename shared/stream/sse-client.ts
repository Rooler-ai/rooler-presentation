import { createParser, type EventSourceMessage } from "eventsource-parser";
import { env } from "@/shared/config/env";
import { logger } from "@/shared/lib/logger";
import { breadcrumb, reportError, routeTemplate } from "@/shared/lib/monitoring";

/**
 * Turns a `stream_url` from the API into an absolute URL.
 * Absolute `http(s)://` hints are unchanged.
 */
export function resolveStreamUrlHint(streamUrlHint: string): string {
  const hint = streamUrlHint.trim();
  if (!hint || /^https?:\/\//i.test(hint)) return hint;

  const baseRaw = env.baseUrl || (typeof window !== "undefined" ? window.location.origin : "");

  const base = (baseRaw || "").replace(/\/+$/, "");
  const path = hint.startsWith("/") ? hint : `/${hint}`;
  return base ? `${base}${path}` : path;
}

/** Appends query params to a stream URL hint (path or absolute URL). */
export function appendStreamUrlQueryParams(
  streamUrlHint: string,
  params: Record<string, string>,
): string {
  const hint = streamUrlHint.trim();
  if (!hint) return hint;

  const qs = new URLSearchParams(params).toString();
  if (!qs) return hint;

  const separator = hint.includes("?") ? "&" : "?";
  return `${hint}${separator}${qs}`;
}

export type SseHeaders = Record<string, string> | (() => Promise<Record<string, string>>);

/** Why the client gave up on a stream for good (mirrors the `sse` tag on the reported event). */
export type SseFailureKind = "fatal" | "session-expired" | "exhausted";

/**
 * Second argument of {@link SseClientOptions.onError}. `fatal: true` means the
 * client has already disconnected itself and will not retry — the consumer must
 * finalise whatever the stream was driving (a task card, a posting status);
 * `fatal: false` is a per-attempt failure that a reconnect follows.
 */
export interface SseErrorMeta {
  fatal: boolean;
  kind?: SseFailureKind;
  /** Last non-2xx status seen on this stream, if any. */
  status: number | null;
}

export interface SseClientOptions {
  url: string;
  /** Dynamic or static headers. Useful for refreshing Authorization tokens on reconnect. */
  headers?: SseHeaders;
  onMessage?: (data: string, event?: string) => void;
  /**
   * Every failure, transient or terminal; `meta.fatal` tells them apart (F026).
   * Existing single-argument callbacks keep working — `meta` is additive.
   */
  onError?: (error: Error, meta: SseErrorMeta) => void;
  onOpen?: () => void;
  onReconnect?: (attempt: number) => void;
  /** Called when the server returns 401 Unauthorized. Useful for invalidating tokens. */
  onUnauthorized?: () => void;
  /** Credentials mode for fetch. Defaults to 'same-origin'. */
  credentials?: RequestCredentials;
  /** Maximum number of reconnection attempts. Defaults to 10. */
  maxReconnectAttempts?: number;
  /** Initial delay for exponential backoff in ms. Defaults to 1000. */
  initialRetryDelay?: number;
  /**
   * Maximum time (ms) to wait for any activity (message/ping) before restarting connection.
   * Defaults to 45000 (45s). Set to 0 to disable.
   */
  activityTimeout?: number;
  /**
   * When the server closes the response body after all events were sent, retry the connection.
   * Disable for finite job streams (e.g. export) that end with a terminal payload.
   * @default true
   */
  reconnectOnStreamEnd?: boolean;
  /** Called when the stream ends cleanly and {@link reconnectOnStreamEnd} is false. */
  onStreamEnd?: () => void;
}

/** Kept verbatim for existing log/test assertions; consumers should read `meta.fatal`, not this text. */
const MAX_ATTEMPTS_MESSAGE = "Max reconnect attempts reached";

/**
 * A robust SSE client that uses fetch and ReadableStream.
 * Supports dynamic headers (Authorization) and automatic reconnection with exponential backoff.
 *
 * Monitoring (audit-sentry step 10.3): a transient failure is a breadcrumb, the
 * moments the stream is given up on — fatal 4xx, a session that stays 401 after
 * a token refresh, the retry budget running out — are one event each (F043, F044).
 */
export class SseClient {
  private controller: AbortController | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private activityTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private isClosed = false;
  private onlineListener: (() => void) | null = null;
  /** Last non-2xx status seen — the one detail that explains an exhausted retry budget. */
  private lastStatus: number | null = null;
  /** Consecutive 401s; a second one means the refreshed token was rejected too (F044). */
  private unauthorizedStreak = 0;

  constructor(private options: SseClientOptions) {}

  public connect() {
    this.isClosed = false;
    this.reconnectAttempts = 0;
    this.lastStatus = null;
    this.unauthorizedStreak = 0;

    // Listen for network recovery to reconnect immediately
    if (typeof window !== "undefined" && !this.onlineListener) {
      this.onlineListener = () => {
        if (!this.isClosed && this.reconnectTimeout) {
          logger.info("[SSE] Network is back online. Reconnecting immediately...");
          this.handleReconnect(true); // Force immediate
        }
      };
      window.addEventListener("online", this.onlineListener);
    }

    void this.start();
  }

  public disconnect() {
    this.isClosed = true;
    this.stop();
    if (typeof window !== "undefined" && this.onlineListener) {
      window.removeEventListener("online", this.onlineListener);
      this.onlineListener = null;
    }
  }

  private stop() {
    if (this.controller) {
      this.controller.abort();
      this.controller = null;
    }
    this.clearTimers();
  }

  private clearTimers() {
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    if (this.activityTimer) clearTimeout(this.activityTimer);
    this.reconnectTimeout = null;
    this.activityTimer = null;
  }

  private resetActivityTimer() {
    if (this.activityTimer) clearTimeout(this.activityTimer);

    const timeout = this.options.activityTimeout ?? 45000;
    if (timeout <= 0 || this.isClosed) return;

    this.activityTimer = setTimeout(() => {
      if (this.isClosed) return;
      logger.warn("[SSE] Activity timeout reached. Restarting connection...");
      breadcrumb(
        "sse",
        "activity timeout",
        { route: this.route(), url: this.options.url },
        "warning",
      );
      this.handleReconnect();
    }, timeout);
  }

  /** Stable per-endpoint key: task/job ids in the path must not split the grouping. */
  private route(): string {
    return routeTemplate(resolveStreamUrlHint(this.options.url));
  }

  /**
   * Gives up on the stream for good and tells the consumer once. `reportError`
   * dedupes on the error object, so passing the same instance to `onError`
   * cannot produce a second event downstream.
   */
  private fail(
    error: Error,
    kind: "fatal" | "session-expired" | "exhausted",
    context: Record<string, unknown>,
  ) {
    const route = this.route();
    reportError(error, {
      tags: {
        sse: kind,
        route,
        http_status: this.lastStatus ?? undefined,
        // A 401 that survives a refresh is a terminal auth failure (audit §4.1 rule 1).
        ...(kind === "session-expired" ? { auth: "auth-401-after-retry" } : {}),
      },
      fingerprint: ["sse", kind, route, String(this.lastStatus ?? "none")],
      extra: {
        url: this.options.url,
        attempts: this.reconnectAttempts,
        lastStatus: this.lastStatus,
        ...context,
      },
    });
    this.disconnect(); // Permanently shutdown
    this.options.onError?.(error, { fatal: true, kind, status: this.lastStatus });
  }

  private async start() {
    if (this.isClosed) return;

    this.stop();
    this.controller = new AbortController();

    const parser = createParser({
      onEvent: (event: EventSourceMessage) => {
        this.resetActivityTimer();
        try {
          this.options.onMessage?.(event.data, event.event);
        } catch (err) {
          // A consumer bug is not a transport error: letting it escape into the
          // outer catch turned one bad handler into a 20-attempt reconnect storm
          // that re-delivered the same event every time (F045).
          logger.error("[SSE] onMessage handler failed:", err);
          reportError(err, {
            tags: { sse: "handler", route: this.route() },
            extra: { url: this.options.url, event: event.event },
          });
        }
      },
    });

    try {
      const url = resolveStreamUrlHint(this.options.url);

      // Resolve dynamic headers (e.g. refresh token)
      const resolvedHeaders =
        typeof this.options.headers === "function"
          ? await this.options.headers()
          : this.options.headers;

      if (this.isClosed || !this.controller) return;

      const response = await fetch(url, {
        headers: {
          Accept: "text/event-stream",
          ...resolvedHeaders,
        },
        credentials: this.options.credentials ?? "same-origin",
        signal: this.controller.signal,
      });

      if (!response.ok) {
        this.lastStatus = response.status;
        const errorText = await response.text().catch(() => "");
        // The message becomes the Sentry event title and is never scrubbed, so
        // the body (FastAPI `detail` with ids/emails, an HTML 403 page) goes into
        // `extra.raw` instead, where the adapter truncates it.
        const errMsg = `SSE request failed: ${response.status} ${response.statusText}`.trim();
        const raw = errorText.slice(0, 200);

        if (response.status === 401) {
          this.unauthorizedStreak += 1;
          breadcrumb(
            "sse",
            "401 unauthorized",
            {
              route: this.route(),
              attempt: this.reconnectAttempts,
              streak: this.unauthorizedStreak,
            },
            "warning",
          );
          this.options.onUnauthorized?.();
          // The first 401 legitimately triggers a token reset + refresh; if the
          // reconnect with the refreshed token is rejected too, the session is
          // gone and retrying 20× only hides that (F044).
          if (this.unauthorizedStreak >= 2) {
            logger.error("[SSE] Still 401 after a token refresh. Disconnecting...");
            this.fail(new Error(errMsg), "session-expired", {
              unauthorizedStreak: this.unauthorizedStreak,
              raw,
            });
            return;
          }
        }

        // Fatal client-side error (4xx) - e.g. 404 Not Found (expired/completed task), 403 Forbidden.
        // Stop retrying and trigger error immediately.
        const isFatalStatus =
          response.status >= 400 &&
          response.status < 500 &&
          response.status !== 401 &&
          response.status !== 408 &&
          response.status !== 429;

        if (isFatalStatus) {
          logger.error(`[SSE] Fatal HTTP ${response.status} error. Disconnecting...`);
          this.fail(new Error(errMsg), "fatal", { statusText: response.statusText, raw });
          return;
        }

        throw new Error(errMsg);
      }

      this.options.onOpen?.();
      this.reconnectAttempts = 0;
      this.unauthorizedStreak = 0;
      this.resetActivityTimer();

      const reader = response.body?.getReader();
      if (!reader) throw new Error("Response body is not readable");

      const decoder = new TextDecoder();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          this.resetActivityTimer();
          parser.feed(decoder.decode(value, { stream: true }));
        }
      } finally {
        reader.releaseLock();
      }

      if (this.isClosed) return;

      if (this.options.reconnectOnStreamEnd ?? true) {
        this.handleReconnect();
      } else {
        this.options.onStreamEnd?.();
      }
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      // `headers()` may close the client itself (e.g. no token, F046) — then
      // its throw is the abort, not a transport failure to retry.
      if (this.isClosed) return;

      logger.error("[SSE] Connection error:", error);
      // Per-attempt failures are the story, not the event: one laptop sleeping
      // through a stream used to emit up to 20 captures (F043).
      breadcrumb(
        "sse",
        `connection error: ${(error as Error).message}`,
        {
          route: this.route(),
          url: this.options.url,
          attempt: this.reconnectAttempts,
          lastStatus: this.lastStatus,
        },
        "warning",
      );
      this.options.onError?.(error as Error, { fatal: false, status: this.lastStatus });
      this.handleReconnect();
    }
  }

  private handleReconnect(immediate = false) {
    if (this.isClosed) return;
    this.clearTimers();

    const maxAttempts = this.options.maxReconnectAttempts ?? 20; // Increased default
    if (this.reconnectAttempts >= maxAttempts) {
      logger.error(`[SSE] ${MAX_ATTEMPTS_MESSAGE}`, { url: this.options.url });
      // Giving up on an export/import/AR-posting stream is the moment worth an alert (F043).
      this.fail(new Error(MAX_ATTEMPTS_MESSAGE), "exhausted", { maxAttempts });
      return;
    }

    const delay = immediate
      ? 0
      : (this.options.initialRetryDelay ?? 1000) *
        Math.min(Math.pow(1.5, this.reconnectAttempts), 30);

    if (!immediate) {
      this.reconnectAttempts++;
    }

    breadcrumb("sse.reconnect", this.route(), {
      url: this.options.url,
      attempt: this.reconnectAttempts,
      delayMs: Math.round(delay),
    });
    this.options.onReconnect?.(this.reconnectAttempts);

    this.reconnectTimeout = setTimeout(() => void this.start(), delay);
  }
}
