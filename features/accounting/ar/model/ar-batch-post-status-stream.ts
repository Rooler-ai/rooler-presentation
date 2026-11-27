import type { ArBatchStatus, ArBatchSummaryRead } from "@/shared/api/generated/models";
import { breadcrumb, reportError, reportMessage, routeTemplate } from "@/shared/lib";
import {
  appendStreamUrlQueryParams,
  resolveStreamUrlHint,
  SseClient,
  type SseFailureKind,
} from "@/shared/stream";
import { waitForAccessToken, resetTokenAndPrepareForWait } from "@/shared/api/auth-token";
import { readScopeFromLocation, scopeHeader } from "@/shared/tenancy";

/** Enough to see what the server sent; the full frame is customer data (F107). */
const RAW_PREVIEW_LENGTH = 200;

const AR_BATCH_STATUSES: ReadonlySet<ArBatchStatus> = new Set([
  "pending",
  "posted",
  "posting",
  "paid",
  "delivery_failed",
]);

/** Terminal for posting SSE: disconnect client, stop reconnects. */
const POST_STREAM_TERMINAL_STATUSES = new Set<ArBatchStatus>(["posted", "delivery_failed"]);

function normalizeArBatchStatusToken(raw: string): ArBatchStatus | null {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, "_").replace(/-/g, "_");
  if (!AR_BATCH_STATUSES.has(normalized as ArBatchStatus)) return null;
  return normalized as ArBatchStatus;
}

/**
 * Snapshot fields from nested `batch` for cache/UI sync.
 * Never copies `batch.status` — authoritative status is root `batch_status` only.
 */
function parseNestedBatchSnapshotWithoutStatus(
  batch: unknown,
): Partial<Omit<ArBatchSummaryRead, "uuid" | "status">> | undefined {
  if (!batch || typeof batch !== "object") return undefined;
  const b = batch as Record<string, unknown>;
  const out: Partial<Omit<ArBatchSummaryRead, "uuid" | "status">> = {};

  if ("reference_number" in b) {
    const v = b.reference_number;
    if (v === null) out.reference_number = null;
    else if (typeof v === "string") out.reference_number = v;
  }
  for (const key of [
    "total_amount",
    "due_date",
    "posted_at",
    "paid_at",
    "created_at",
    "updated_at",
  ] as const) {
    if (!(key in b)) continue;
    const v = b[key];
    if (v === null) {
      (out as Record<string, unknown>)[key] = null;
    } else if (typeof v === "string") {
      (out as Record<string, unknown>)[key] = v;
    }
  }
  if ("load_count" in b && typeof b.load_count === "number") {
    out.load_count = b.load_count;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export type ArBatchPostingStreamStatusPayload = {
  uuid: string;
  /**
   * Always parsed from the SSE root field `batch_status` only — never from `batch.status`.
   */
  status: ArBatchStatus;
  /** Optional fields from nested `batch` (excluding its `status`). */
  batchSnapshot?: Partial<Omit<ArBatchSummaryRead, "uuid" | "status">>;
};

export function parseArBatchPostingBatchStatusPayload(
  raw: string,
): ArBatchPostingStreamStatusPayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as Record<string, unknown>;

    const rawBatchStatus = rec.batch_status;
    if (typeof rawBatchStatus !== "string" || !rawBatchStatus.trim()) {
      return null;
    }
    const status = normalizeArBatchStatusToken(rawBatchStatus);
    if (!status) return null;

    const fromRootUuid =
      typeof rec.batch_uuid === "string" && rec.batch_uuid.trim()
        ? rec.batch_uuid.trim()
        : typeof rec.uuid === "string" && rec.uuid.trim()
          ? rec.uuid.trim()
          : null;

    let nestedUuid: string | null = null;
    const batchObj = rec.batch;
    if (batchObj && typeof batchObj === "object") {
      const nu = (batchObj as Record<string, unknown>).uuid;
      if (typeof nu === "string" && nu.trim()) nestedUuid = nu.trim();
    }

    const uuid = fromRootUuid ?? nestedUuid;
    if (!uuid) return null;

    const batchSnapshot = parseNestedBatchSnapshotWithoutStatus(batchObj);

    return { uuid, status, batchSnapshot };
  } catch {
    return null;
  }
}

export type SubscribeArBatchPostStatusSseParams = {
  streamUrlHint: string | null | undefined;
  /** Background-task id (post-via-email); sent as `task_id` query param on GET stream. */
  taskId?: string;
  /** Expected batch id for incoming `batch_status` / `status` payloads. */
  batchUuid: string;
  handlers: {
    onBatchStatus: (payload: ArBatchPostingStreamStatusPayload) => void | Promise<void>;
    onFinished?: () => void;
    onStreamFatalError?: (error: Error) => void;
  };
  maxReconnectAttempts?: number;
  reconnectBaseDelayMs?: number;
};

/**
 * SSE for POST `/batches/{uuid}/post`: listens to `batch_status` and `status` events (same JSON body;
 * backend may emit either name). Payload status is root `batch_status` only.
 * URL is `stream_url` only (resolved with `NEXT_PUBLIC_BASE_URL`).
 * On `posted` or `delivery_failed`: disconnects the stream, no reconnect, then `onFinished` runs.
 */
export function subscribeArBatchPostStatusSse(
  params: SubscribeArBatchPostStatusSseParams,
): () => void {
  let finished = false;
  /** Once true, ignore further status payloads (prevents duplicate work after terminal). */
  let streamEnded = false;
  let lastDedupeKey: string | null = null;
  /** One "unparseable payload" event per stream, not one per frame (F063). */
  let parseFailureReported = false;
  /** Ids only — attached to every breadcrumb/event this stream produces. */
  const streamContext = { batchUuid: params.batchUuid, taskId: params.taskId };

  const streamUrlHint = params.taskId?.trim()
    ? appendStreamUrlQueryParams(params.streamUrlHint ?? "", {
        task_id: params.taskId.trim(),
      })
    : (params.streamUrlHint ?? "");

  const url = resolveStreamUrlHint(streamUrlHint);
  const route = routeTemplate(url);

  let client: SseClient | null = null;

  const stop = () => {
    if (finished) return;
    finished = true;
    client?.disconnect();
    client = null;
  };

  /**
   * The stream is gone for good: the task card must reach "failed" instead of
   * spinning on "Posting…" forever (F026). `SseClient` has already reported the
   * fatal error (and marked it), so `reportError` here is a no-op for those and
   * the only report for a local failure (missing URL) — the breadcrumb is what
   * ties the event to the batch/task ids either way.
   */
  const failStream = (error: Error, kind: SseFailureKind | "missing-url") => {
    if (finished) return;
    stop();
    breadcrumb("ar-batch.posting", `stream ${kind}`, { ...streamContext, route }, "error");
    reportError(error, {
      tags: { flow: "ar_batch_posting", sse: kind, route },
      extra: streamContext,
    });
    params.handlers.onStreamFatalError?.(error);
  };

  if (!url) {
    queueMicrotask(() => {
      failStream(
        new Error("Posting stream URL is missing from the server response."),
        "missing-url",
      );
    });
    return () => {
      finished = true;
    };
  }

  const handleBatchStatus = (raw: string) => {
    if (finished || streamEnded) return;
    // Heartbeats / empty frames are not payloads.
    if (!raw.trim()) return;
    const payload = parseArBatchPostingBatchStatusPayload(raw);
    if (!payload) {
      if (!parseFailureReported) {
        parseFailureReported = true;
        reportMessage("AR batch posting stream: status payload could not be parsed", {
          tags: { flow: "ar_batch_posting", sse: "parse", route },
          fingerprint: ["ar-batch-posting-parse", route],
          extra: {
            ...streamContext,
            rawLength: raw.length,
            raw: raw.slice(0, RAW_PREVIEW_LENGTH),
          },
        });
      }
      return;
    }
    if (payload.uuid !== params.batchUuid) {
      breadcrumb("ar-batch.posting", "status for another batch ignored", {
        ...streamContext,
        receivedBatchUuid: payload.uuid,
      });
      return;
    }

    const dedupeKey = `${payload.uuid}:${payload.status}:${raw}`;
    if (dedupeKey === lastDedupeKey) return;
    lastDedupeKey = dedupeKey;

    const isTerminal = POST_STREAM_TERMINAL_STATUSES.has(payload.status);
    if (isTerminal) {
      if (streamEnded) return;
      streamEnded = true;
      stop();
    }

    void (async () => {
      try {
        await Promise.resolve(params.handlers.onBatchStatus(payload));
      } catch (error) {
        // A consumer bug (cache patch, broadcast) — HTTP failures inside it are
        // already reported by the interceptor, so this is the only report for a
        // local throw (F027). The terminal transition below still runs.
        reportError(error, {
          tags: { flow: "ar_batch_posting", sse: "handler", route },
          extra: { ...streamContext, status: payload.status },
        });
      }
      if (isTerminal) {
        params.handlers.onFinished?.();
      }
    })();
  };

  client = new SseClient({
    url: streamUrlHint,
    headers: async () => {
      const token = await waitForAccessToken();
      // The selection of the live URL, read on every (re)connect — the same
      // rule as the axios interceptor and `useSSEStream`; no header off-tenant.
      const scope = readScopeFromLocation();
      return {
        Authorization: `Bearer ${token}`,
        ...(scope?.orgSegment ? scopeHeader(scope.selection) : {}),
      };
    },
    onUnauthorized: () => {
      resetTokenAndPrepareForWait();
    },
    maxReconnectAttempts: params.maxReconnectAttempts,
    initialRetryDelay: params.reconnectBaseDelayMs,
    onOpen: () => {
      lastDedupeKey = null;
    },
    onMessage: (data, eventName = "message") => {
      if (eventName === "batch_status" || eventName === "status" || eventName === "message") {
        handleBatchStatus(data);
      }
    },
    onError: (error, meta) => {
      // Transient attempts are breadcrumbs inside SseClient; only a terminal
      // failure (fatal 4xx, session expired, retries exhausted) ends the task.
      if (!meta.fatal) return;
      failStream(error, meta.kind ?? "fatal");
    },
  });

  client.connect();

  return () => {
    streamEnded = true;
    stop();
  };
}
