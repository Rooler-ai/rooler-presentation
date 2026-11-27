"use client";

import { useEffect, useState, useRef } from "react";
import { SseClient, resolveStreamUrlHint } from "@/shared/stream/sse-client";
import { waitForAccessToken, resetTokenAndPrepareForWait } from "@/shared/api/auth-token";
import { logger } from "@/shared/lib/logger";
import { AuthError } from "@/shared/lib/errors";
import { reportError, routeTemplate } from "@/shared/lib/monitoring";
import {
  COMPANY_IDS_HEADER,
  readScopeFromLocation,
  scopeHeader,
  useScopeKeyOptional,
} from "@/shared/tenancy";

/** Enough to see what the server sent; the full frame is customer data (F107). */
const RAW_PREVIEW_LENGTH = 200;

/**
 * Product copy for a stream the client gave up on — task cards show `error`
 * as-is, so the transport's own text ("SSE request failed: 404 …") is kept
 * apart as `errorDetail` (F108).
 */
export const STREAM_LOST_MESSAGE =
  "Lost the connection to the server — the status stopped updating.";

const hasCompanyIdsHeader = (headers: Record<string, string> | undefined): boolean =>
  Object.keys(headers ?? {}).some(
    (name) => name.toLowerCase() === COMPANY_IDS_HEADER.toLowerCase(),
  );

/**
 * A generic hook to consume Server-Sent Events (SSE) using SseClient.
 * Automatically handles authorization, the company scope, and reconnection with backoff.
 *
 * `options.headers` are sent after the defaults (memoise them — a new object
 * re-opens the stream). An `X-Company-IDs` among them replaces the page's
 * selection header: a stream that outlives the page (an export task card)
 * stays on the companies it was started under.
 */
export function useSSEStream<T>(
  url: string | null,
  options?: {
    activityTimeout?: number;
    reconnectOnStreamEnd?: boolean;
    headers?: Record<string, string>;
  },
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    "connecting" | "connected" | "reconnecting" | "error" | "idle"
  >("idle");
  // The stream re-opens when the scope changes (it must carry the new
  // `X-Company-IDs`); `null` on a global route. The header itself is read from
  // the URL at (re)connect time, like the axios interceptor, so a reconnect
  // never sends a stale selection.
  const scopeKey = useScopeKeyOptional();

  // Keep track of the active connection to clean up properly
  const clientRef = useRef<SseClient | null>(null);

  useEffect(() => {
    if (!url) {
      setData(null);
      setError(null);
      setErrorDetail(null);
      setConnectionStatus("idle");
      return;
    }

    setConnectionStatus("connecting");

    const initStream = async () => {
      const route = routeTemplate(resolveStreamUrlHint(url));
      // Initialize the robust SSE client with dynamic headers
      const client = new SseClient({
        url,
        activityTimeout: options?.activityTimeout,
        headers: async () => {
          const token = await waitForAccessToken(undefined, url);
          if (token === null) {
            // Used to send "Bearer null", 401, reset the token and loop through
            // backoff — each round waiting 10 s — with no trace that the token
            // never arrived. Close the client BEFORE throwing so the throw is an
            // abort, not a retryable transport error (F046).
            const authError = new AuthError("SSE access token did not arrive in time");
            reportError(authError, {
              tags: { sse: "token-timeout", auth: "auth-refresh-timeout", route },
              fingerprint: ["sse-token-timeout", route],
              extra: { url },
            });
            setError(STREAM_LOST_MESSAGE);
            setErrorDetail(authError.message);
            setConnectionStatus("error");
            client.disconnect();
            throw authError;
          }
          const extraHeaders = options?.headers;
          const scope = hasCompanyIdsHeader(extraHeaders) ? null : readScopeFromLocation();
          return {
            Authorization: `Bearer ${token}`,
            ...(scope?.orgSegment ? scopeHeader(scope.selection) : {}),
            ...extraHeaders,
          };
        },
        onUnauthorized: () => {
          // If we get 401, invalidate the global token so the next reconnect attempt gets a fresh one
          resetTokenAndPrepareForWait();
        },
        onOpen: () => {
          setError(null);
          setErrorDetail(null);
          setConnectionStatus("connected");
        },
        onReconnect: (attempt) => {
          logger.info(`[SSE] Reconnecting (attempt ${attempt})...`);
          setError(null);
          setErrorDetail(null);
          setConnectionStatus("reconnecting");
        },
        onMessage: (raw) => {
          try {
            if (!raw.trim()) return;
            const parsedData = JSON.parse(raw) as T;
            setData(parsedData);
            setError(null);
            setConnectionStatus("connected");
          } catch (e) {
            logger.error("[SSE] Failed to parse event data", e);
            logger.captureException(e, {
              url,
              rawLength: raw.length,
              raw: raw.slice(0, RAW_PREVIEW_LENGTH),
            });
          }
        },
        onError: (err, meta) => {
          // SseClient reported a fatal stream itself (one event per stream); a
          // transient attempt is a breadcrumb there and "reconnecting" follows.
          // This only decides what the user reads.
          setError(STREAM_LOST_MESSAGE);
          setErrorDetail(err.message || (meta.fatal ? `stream ${meta.kind ?? "lost"}` : null));
          setConnectionStatus("error");
        },
        reconnectOnStreamEnd: options?.reconnectOnStreamEnd,
        onStreamEnd: () => {
          setConnectionStatus("idle");
        },
      });

      clientRef.current = client;
      client.connect();
    };

    void initStream();

    return () => {
      if (clientRef.current) {
        clientRef.current.disconnect();
        clientRef.current = null;
      }
    };
  }, [url, scopeKey, options?.activityTimeout, options?.reconnectOnStreamEnd, options?.headers]);

  return { data, error, errorDetail, connectionStatus };
}
