/**
 * Realtime client — Centrifugo.
 *
 * Connection lifecycle:
 * 1. `GET /api/v1/realtime/connection-token` (the WorkOS bearer is attached by
 *    the API client; the token covers every accessible company whatever is
 *    selected, so no company header is sent) → `{ token, url, channels }`.
 * 2. Connect to the returned `url` with the JWT (`NEXT_PUBLIC_CENTRIFUGO_URL`
 *    env overrides the url when set). Token refresh re-calls the endpoint via
 *    `getToken`; reconnect/backoff is built into centrifuge-js.
 * 3. Subscriptions are SERVER-SIDE: the JWT auto-subscribes the connection to
 *    the user's channels, so the client makes no subscribe calls for them —
 *    publications arrive on the client instance itself, scoped by `ctx.channel`.
 * 4. The exception is a channel scoped to ONE record a page has open
 *    (`tracking:load-{uuid}`, `tracking:truck-{uuid}`): it is not in the JWT
 *    and is subscribed CLIENT-SIDE with its own token — `subscribeChannel`
 *    below, kept in `channel-subscriptions.ts`. Those publications go to the
 *    subscriber directly and never through `onPublication` / the event bus.
 *
 * The dispatcher is a single low-level hook: `onPublication((channel, data) => …)`.
 * Routing by channel family (live-board/tracking/gross-board/notifications/chat)
 * and unwrapping by the appropriate discriminator (`event_type` vs `type`) is
 * done in the event bus, not here.
 *
 * Monitoring (audit-sentry step 10.1): every lifecycle transition leaves a
 * `realtime` breadcrumb, and the two ways the connection can die for good —
 * the token handshake failing and centrifuge giving up with a terminal code —
 * become a reported event plus the `"failed"` status, which the banner turns
 * into a Reload CTA instead of an eternal "Reconnecting…" (F023, F025).
 *
 * Access changes (M5, `rt-4001-force-token-refetch`): the channel set is
 * granted by the JWT and the backend never pushes an unsubscribe — when the
 * user's role or company access changes it force-disconnects the connection
 * with code 4001 "access changed". centrifuge-js reconnects on its own but
 * with the CACHED token (see `handleAccessChanged`), so the client blanks it
 * first; the reconnect then refetches the token and arrives with the new
 * channel set, and `onAccessChanged` lets the provider refetch the auth
 * context in parallel (the reconnect's resync then skips it —
 * `ReconnectContext.afterAccessChange`).
 */

import { Centrifuge, UnauthorizedError, disconnectedCodes } from "centrifuge";
import { env } from "@/shared/config/env";
import { logger } from "@/shared/lib/logger";
import {
  breadcrumb,
  httpStatusOf,
  isCanceledError,
  rateLimited,
  reportError,
  reportMessage,
} from "@/shared/lib/monitoring";
import { realtimeGetConnectionToken } from "@/shared/api/generated/realtime/realtime";
import {
  ChannelSubscriptions,
  type ChannelSubscriptionHandlers,
  type ChannelSubscriptionStatus,
} from "./channel-subscriptions";

const URL_OVERRIDE = env.centrifugoUrl?.replace(/\/$/, "");

/** Token-handshake retries after the first failure: 1 s → 2 s → 4 s (F023). */
const CONNECT_TOKEN_MAX_RETRIES = 3;
const CONNECT_TOKEN_RETRY_BASE_MS = 1000;

/**
 * Statuses the token endpoint answers deterministically — a malformed request
 * (a stray company header: the token takes none), the session is gone, the
 * role lacks the permission, or the route does not exist. Retrying would only delay the terminal status by 7 s and add
 * three identical events.
 */
const CONNECT_TOKEN_NO_RETRY_STATUSES = new Set([400, 401, 403, 404]);

/**
 * centrifuge `error` types that mean "we cannot authenticate/configure", as
 * opposed to a transport blip it will retry on its own (F024).
 */
const AUTH_ERROR_TYPES = new Set(["connectToken", "refreshToken", "configuration"]);

/**
 * Disconnect codes after which centrifuge-js stops reconnecting: its own
 * unauthorized/badProtocol/messageSizeLimit, plus the server-advice ranges it
 * treats as "do not reconnect" (3500–3999, 4500–4999). Anything else is a
 * transient drop it keeps retrying (F025).
 */
const isTerminalDisconnectCode = (code: number): boolean =>
  code === disconnectedCodes.unauthorized ||
  code === disconnectedCodes.badProtocol ||
  code === disconnectedCodes.messageSizeLimit ||
  (code >= 3500 && code < 4000) ||
  (code >= 4500 && code < 5000);

/**
 * Server disconnect "access changed": the backend's `force_reconnect` after a
 * role / company-access change (doc 14 §1.7). Outside centrifuge's no-reconnect
 * ranges on purpose — it is a signal to come back with a fresh token, not an
 * outage, so it must never become `failed`.
 */
export const ACCESS_CHANGED_CODE = 4001;

/**
 * What a reconnect handler is told. `afterAccessChange`: this reconnect
 * follows a 4001 — the provider already refetched the auth context at the
 * disconnect, so its resync must leave that query alone or the context is
 * fetched twice (an `invalidateQueries` refetch ignores `staleTime`, and the
 * second one cancels the first).
 */
export type ReconnectContext = { readonly afterAccessChange: boolean };

/** `live-board:company-<uuid>` → `live-board:` — a tag must not carry per-tenant ids. */
const channelFamily = (channel: string): string => `${channel.split(":")[0]}:`;

export type PublicationHandler = (channel: string, data: unknown) => void;
/**
 * `failed` is terminal: nothing in this module will retry after it (token
 * handshake exhausted, or centrifuge stopped on a terminal code). Only a page
 * reload / re-login recovers — consumers must not present it as "reconnecting".
 */
export type RealtimeStatus = "idle" | "connecting" | "connected" | "disconnected" | "failed";

class RealtimeClient {
  private centrifuge: Centrifuge | null = null;
  private publicationHandlers = new Set<PublicationHandler>();
  private sessionKey: string | null = null;
  /** Guards the async connect against a session switch mid-flight. */
  private connectAttempt = 0;
  private status: RealtimeStatus = "idle";
  private statusListeners = new Set<() => void>();
  private reconnectHandlers = new Set<(ctx: ReconnectContext) => void>();
  private accessChangedHandlers = new Set<() => void>();
  /** True once the current session has been connected at least once. */
  private hadConnected = false;
  /**
   * Set by a 4001 until the reconnect that follows it has settled: the
   * reconnect reply omits the channels no longer granted and centrifuge emits
   * `unsubscribed` for each — expected there, not an incident.
   */
  private accessChangeInFlight = false;
  /**
   * Set when `getToken` already reported the auth failure that is about to
   * surface as a `disconnected(unauthorized)` event — one incident, one event.
   */
  private authFailureReported = false;
  /** Client-side channels (`subscribeChannel`); outlives every `Centrifuge` instance. */
  private channels = new ChannelSubscriptions({
    sessionKey: () => this.sessionKey,
    isAccessChangeInFlight: () => this.accessChangeInFlight,
  });

  /**
   * Connect for one organization — the provider passes the organization uuid
   * (its socket effect is keyed on `[userId, orgUuid]`); it is never sent, only
   * tagged as `organization_id` on the reports below. The same uuid is a
   * no-op; a different one tears the connection down and re-runs the token
   * handshake. The token covers the organization's channel plus every
   * accessible company whatever `?company=` says (doc 12 §2.16), so a
   * selection change never reaches here — only the event bus re-binds.
   */
  connect(sessionKey: string) {
    if (this.centrifuge && this.sessionKey === sessionKey) return;
    if (this.centrifuge) this.disconnect();

    this.sessionKey = sessionKey;
    this.authFailureReported = false;
    this.setStatus("connecting");
    const attempt = ++this.connectAttempt;

    void this.fetchConnectionToken(sessionKey, attempt, 0);
  }

  /**
   * Token handshake with a bounded retry budget. Without it a single 5xx
   * after a switch left the session silently without live updates: status
   * stuck at `connecting`, banner never armed (F023).
   */
  private async fetchConnectionToken(sessionKey: string, attempt: number, retry: number) {
    const isStale = () => attempt !== this.connectAttempt || this.sessionKey !== sessionKey;
    try {
      /* No company header of its own: the token is selection-independent
         (every accessible company, doc 12 §2.16). Under `/[org]` the axios
         interceptor adds `X-Company-IDs` from the URL, which the endpoint
         ignores; on a tenant-less path (`/callback`, `/forbidden`) no header
         goes out, which the endpoint reads as every accessible company. */
      const auth = await realtimeGetConnectionToken();
      if (isStale()) return;
      const url = URL_OVERRIDE || auth.url;
      if (!url || !auth.token) {
        // A 200 without url/token is a backend contract regression, not a
        // transient — the response shape is the whole diagnosis.
        reportMessage("Realtime connection-token returned no url/token", {
          level: "error",
          tags: { realtime: "connect-token", organization_id: sessionKey },
          fingerprint: ["realtime-connect-token-empty"],
          extra: {
            responseKeys: Object.keys(auth ?? {}),
            hasUrl: Boolean(auth.url),
            hasToken: Boolean(auth.token),
            hasUrlOverride: Boolean(URL_OVERRIDE),
            channelCount: Array.isArray(auth.channels) ? auth.channels.length : null,
          },
        });
        logger.error("[Realtime] connection-token returned no url/token.");
        this.setStatus("failed");
        return;
      }
      logger.debug("[Realtime] Server-side channels:", auth.channels);
      this.setup(url, auth.token);
    } catch (err) {
      if (isStale() || isCanceledError(err)) return;
      const status = httpStatusOf(err);
      breadcrumb(
        "realtime",
        `connection-token failed (try ${retry + 1})`,
        { http_status: status, retry },
        "warning",
      );
      const canRetry =
        retry < CONNECT_TOKEN_MAX_RETRIES &&
        !(status !== undefined && CONNECT_TOKEN_NO_RETRY_STATUSES.has(status));
      if (canRetry) {
        logger.warn("[Realtime] Failed to fetch connection token, retrying:", err);
        await new Promise((resolve) =>
          setTimeout(resolve, CONNECT_TOKEN_RETRY_BASE_MS * 2 ** retry),
        );
        if (isStale()) return;
        await this.fetchConnectionToken(sessionKey, attempt, retry + 1);
        return;
      }
      logger.error("[Realtime] Failed to fetch connection token, giving up:", err);
      // Wrapped on purpose: `beforeSend` drops raw 401/403/404 axios errors as
      // "expected UI state", but for the realtime handshake they are the outage.
      reportError(
        new Error(`Realtime connection-token failed after ${retry + 1} attempt(s)`, {
          cause: err,
        }),
        {
          tags: { realtime: "connect-token", organization_id: sessionKey, http_status: status },
          fingerprint: ["realtime-connect-token", String(status ?? "network")],
          extra: { attempts: retry + 1 },
        },
      );
      // Nothing retries past this point, so "disconnected" would promise a
      // reconnect that never comes — and the banner only arms after a first
      // successful connect anyway. `failed` is what actually happened.
      this.setStatus("failed");
    }
  }

  private setup(url: string, initialToken: string) {
    this.centrifuge = new Centrifuge(url, {
      token: initialToken,
      getToken: () => this.refreshConnectionToken(),
    });

    this.centrifuge.on("connected", (ctx) => {
      logger.info("[Realtime] Connected", ctx.client);
      const isReconnect = this.hadConnected;
      // Read before the window closes: the handlers below run in this event.
      const afterAccessChange = this.accessChangeInFlight;
      this.hadConnected = true;
      this.setStatus("connected");
      if (this.accessChangeInFlight) {
        // centrifuge emits `connected` and THEN diffs the server subscriptions
        // in the same call (`_connectResponse`, index.mjs:5134 → 5136 →
        // `unsubscribed` at :5181), so the window must outlive this event by
        // one tick or the expected drops would be reported after all.
        queueMicrotask(() => {
          this.accessChangeInFlight = false;
        });
        // The new access may grant a client-side channel refused before.
        this.channels.retryDenied();
      }
      if (isReconnect) {
        logger.info("[Realtime] Reconnected — notifying resync handlers");
        this.reconnectHandlers.forEach((handler) => {
          try {
            handler({ afterAccessChange });
          } catch (err) {
            logger.error("[Realtime] Reconnect handler failed:", err);
            // A failed post-reconnect resync leaves caches stale after an outage (F096).
            reportError(err, {
              tags: { realtime: "reconnect-resync", organization_id: this.sessionKey ?? undefined },
            });
          }
        });
      }
    });
    this.centrifuge.on("connecting", (ctx) => {
      breadcrumb("realtime", `connecting: ${ctx.reason}`, { code: ctx.code });
      // A server disconnect with reconnect advice (4001 included) surfaces
      // HERE, not as `disconnected`: `_disconnect` moves the state to
      // Connecting and emits `connecting` with the server's code and reason
      // (index.mjs:4905-4923).
      if (ctx.code === ACCESS_CHANGED_CODE) {
        this.handleAccessChanged(ctx.reason);
        return;
      }
      this.setStatus("connecting");
    });
    this.centrifuge.on("disconnected", (ctx) => {
      logger.info("[Realtime] Disconnected:", ctx.reason);
      if (ctx.code === ACCESS_CHANGED_CODE) {
        // Defensive: a build of centrifuge that reports 4001 as `disconnected`
        // must still come back with a fresh token.
        this.handleAccessChanged(ctx.reason);
        return;
      }
      if (!isTerminalDisconnectCode(ctx.code)) {
        breadcrumb("realtime", `disconnected: ${ctx.reason}`, { code: ctx.code }, "warning");
        this.setStatus("disconnected");
        return;
      }
      // centrifuge stops reconnecting on these codes; previously this was an
      // info log and the banner said "Reconnecting…" forever (F025).
      this.accessChangeInFlight = false;
      if (!this.authFailureReported) {
        reportError(new Error(`Realtime disconnected permanently: ${ctx.reason}`), {
          tags: {
            realtime: "terminal-disconnect",
            organization_id: this.sessionKey ?? undefined,
            code: ctx.code,
          },
          fingerprint: ["realtime-terminal-disconnect", String(ctx.code)],
          extra: { reason: ctx.reason },
        });
      }
      this.setStatus("failed");
    });
    this.centrifuge.on("error", (ctx) => {
      const code = (ctx.error as { code?: unknown }).code;
      // Was `logger.debug` — silenced in production, and `ctx.type` (transport
      // blip vs. auth failure) was thrown away (F024).
      breadcrumb(
        "realtime",
        `error: ${ctx.type}`,
        { type: ctx.type, code, message: ctx.error.message, transport: ctx.transport },
        "warning",
      );
      logger.debug("[Realtime] Error:", ctx.type, ctx.error.message);
      if (!AUTH_ERROR_TYPES.has(ctx.type)) return;
      // centrifuge retries refreshToken indefinitely — one message per type per minute.
      if (rateLimited(`realtime-error:${ctx.type}`, 1)) return;
      reportMessage(`Realtime ${ctx.type} error: ${ctx.error.message}`, {
        tags: { realtime: ctx.type, organization_id: this.sessionKey ?? undefined },
        fingerprint: ["realtime-error", ctx.type],
        extra: { code, transport: ctx.transport },
      });
    });

    // Server-side subscriptions: confirmation + publications come on the client
    // instance (no Subscription objects involved).
    this.centrifuge.on("subscribed", (ctx) => {
      logger.debug("[Realtime] Server-side subscribed:", ctx.channel);
      breadcrumb("realtime", `subscribed ${channelFamily(ctx.channel)}`, { channel: ctx.channel });
    });
    this.centrifuge.on("subscribing", (ctx) => {
      breadcrumb("realtime", `subscribing ${channelFamily(ctx.channel)}`, {
        channel: ctx.channel,
      });
    });
    this.centrifuge.on("unsubscribed", (ctx) => {
      // At the client level this fires only when the SERVER dropped the channel
      // (unsubscribe push, or missing from the reconnect reply) — a disconnect
      // moves server subs to `subscribing` instead. The channel stays silent
      // while the status stays green, so it is worth an event (F060).
      // centrifuge strips the unsubscribe code before emitting, so the
      // "unauthorized" cause cannot be told apart here.
      const family = channelFamily(ctx.channel);
      if (this.accessChangeInFlight) {
        // The reconnect after a 4001 carries the NEW channel set; a channel the
        // user just lost is missing from it by design (there is no unsubscribe
        // push for revocation), so only the trail records it.
        breadcrumb("realtime", `unsubscribed ${family} (access changed)`, {
          channel: ctx.channel,
        });
        logger.debug("[Realtime] Channel dropped after access change:", ctx.channel);
        return;
      }
      breadcrumb("realtime", `unsubscribed ${family}`, { channel: ctx.channel }, "warning");
      logger.warn("[Realtime] Server-side unsubscribed:", ctx.channel);
      if (rateLimited(`realtime-unsubscribed:${family}`, 1)) return;
      reportMessage(`Realtime channel unsubscribed by server: ${family}`, {
        tags: {
          realtime: "unsubscribed",
          channel: family,
          organization_id: this.sessionKey ?? undefined,
        },
        fingerprint: ["realtime-unsubscribed", family],
        extra: { channel: ctx.channel },
      });
    });
    this.centrifuge.on("publication", (ctx) => {
      const channel = ctx.channel;
      const data = ctx.data;
      this.publicationHandlers.forEach((handler) => {
        try {
          handler(channel, data);
        } catch (err) {
          logger.error("[Realtime] Publication handler failed:", err);
          // The event bus is the only handler; a throw here is a bus bug (F096).
          logger.captureException(err, { channel });
        }
      });
    });

    // Client-side channels asked for before this instance existed (a page
    // mounts faster than the token handshake) or kept from the previous one.
    // Before `connect()`: centrifuge holds the subscribes until the transport
    // opens and sends them with the first frame after it.
    this.channels.attach(this.centrifuge);

    this.centrifuge.connect();
  }

  /**
   * 4001 "access changed": blank the token so the reconnect refetches it.
   *
   * Verified in centrifuge 5.7.4 (`node_modules/centrifuge/build/index.mjs`):
   * `_handleDisconnect` (:5348-5357) keeps reconnecting for 4001 — only
   * 3500-3999 / 4500-4999 stop; `_disconnect` emits the event synchronously
   * (:4920) BEFORE it closes the transport and schedules the reconnect
   * (:4930, :4939); `_startReconnecting` (:4564) calls `getToken` only when
   * `this._refreshRequired || this._token === ''` (:4579-4580), and those are
   * set solely by 3014 `stateInvalidated` (:4872-4873) or a 109 "token
   * expired" connect error (:4669). Without `setToken("")` (:3912-3915) the
   * socket comes back with the OLD JWT and the OLD channel grants until the
   * JWT expires — the user keeps a revoked company's events and misses a newly
   * granted one. With it, the existing `getToken` → `refreshConnectionToken`
   * path runs: a 401/403 there is terminal (`UnauthorizedError` → `failed`).
   *
   * Not terminal here: status `disconnected` keeps the banner on
   * "Reconnecting…", and the `connected` that follows fires `onReconnect`, so
   * active queries refetch as after any drop.
   */
  private handleAccessChanged(reason: string) {
    breadcrumb("realtime", "access changed (4001)", { reason }, "warning");
    logger.info("[Realtime] Access changed — reconnecting with a fresh token");
    this.centrifuge?.setToken("");
    this.accessChangeInFlight = true;
    this.setStatus("disconnected");
    this.accessChangedHandlers.forEach((handler) => {
      try {
        handler();
      } catch (err) {
        logger.error("[Realtime] Access-changed handler failed:", err);
        // A failed resync leaves permissions / the company list stale for up
        // to the auth-me staleTime — the revocation would not "take effect
        // immediately" (doc 14 §1.7).
        reportError(err, {
          tags: {
            realtime: "access-changed-resync",
            organization_id: this.sessionKey ?? undefined,
          },
        });
      }
    });
  }

  /**
   * `getToken` for centrifuge. On 401/403 the endpoint will keep answering the
   * same way, and centrifuge would keep asking forever (debug-logged, F062) —
   * `UnauthorizedError` is its documented "stop, this is terminal" signal.
   * Anything else rethrows so its own backoff handles a transient failure.
   */
  private async refreshConnectionToken(): Promise<string> {
    try {
      const { token } = await realtimeGetConnectionToken();
      if (!token) {
        // centrifuge treats '' as unauthorized and closes the connection unreported.
        reportMessage("Realtime refresh-token returned an empty token", {
          level: "error",
          tags: { realtime: "refresh-token", organization_id: this.sessionKey ?? undefined },
          fingerprint: ["realtime-refresh-token", "empty"],
        });
        this.authFailureReported = true;
        throw new UnauthorizedError("Realtime refresh-token returned an empty token");
      }
      return token;
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      const status = httpStatusOf(err);
      if (status !== 401 && status !== 403) throw err;
      // Wrapped: `beforeSend` drops raw 401/403 as expected UI state, but a
      // rejected refresh is why live updates are about to stop.
      reportError(new Error(`Realtime refresh-token rejected with ${status}`, { cause: err }), {
        tags: {
          realtime: "refresh-token",
          organization_id: this.sessionKey ?? undefined,
          http_status: status,
        },
        fingerprint: ["realtime-refresh-token", String(status)],
      });
      this.authFailureReported = true;
      throw new UnauthorizedError(`Realtime refresh-token rejected with ${status}`);
    }
  }

  private setStatus(next: RealtimeStatus) {
    if (this.status === next) return;
    const previous = this.status;
    this.status = next;
    // The status trail is the context every later realtime event needs (F127).
    breadcrumb("realtime", `status ${previous} → ${next}`, { from: previous, to: next });
    this.statusListeners.forEach((listener) => listener());
  }

  /** Current connection status (stable getter for `useSyncExternalStore`). */
  getStatus = (): RealtimeStatus => this.status;

  /** Subscribe to status changes; returns an unsubscribe function. */
  subscribeStatus = (listener: () => void): (() => void) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  /**
   * Register a callback fired when the connection is RE-established after a
   * drop (not on the first connect). Use to re-sync state that may have missed
   * publications while offline; `ctx.afterAccessChange` says the drop was a
   * 4001, whose context refetch already ran. Returns an unsubscribe function.
   */
  onReconnect(handler: (ctx: ReconnectContext) => void): () => void {
    this.reconnectHandlers.add(handler);
    return () => this.reconnectHandlers.delete(handler);
  }

  /**
   * Register a callback fired when the server disconnects with 4001 "access
   * changed" — the user's role or company access moved. Fires at the
   * disconnect, not after the reconnect: the access already changed
   * server-side, so the auth context can refetch while the socket comes back.
   * Returns an unsubscribe function.
   */
  onAccessChanged(handler: () => void): () => void {
    this.accessChangedHandlers.add(handler);
    return () => this.accessChangedHandlers.delete(handler);
  }

  /**
   * Low-level subscription to every publication. The event bus is the only
   * intended caller — features should use bus APIs (`onCompanyEvent`,
   * `onNotification`, `onChat`).
   */
  onPublication(handler: PublicationHandler): () => void {
    this.publicationHandlers.add(handler);
    return () => this.publicationHandlers.delete(handler);
  }

  /**
   * Subscribe to a CLIENT-SIDE channel — one the connection JWT does not
   * grant, scoped to a record the page has open (`tracking:load-{uuid}`).
   * React code uses `useChannelSubscription`; this is the seam under it.
   *
   * Callable at any time (before the socket exists, while it reconnects);
   * several subscribers of one channel share one centrifuge subscription, and
   * it is removed when the last returned function has been called. No access
   * (403 from the token endpoint) is the silent `denied` status, never a
   * report. Never use it for a channel the JWT already carries.
   */
  subscribeChannel(channel: string, handlers: ChannelSubscriptionHandlers): () => void {
    return this.channels.subscribe(channel, handlers);
  }

  /** Status of one client-side channel (stable getter for `useSyncExternalStore`). */
  getChannelStatus = (channel: string): ChannelSubscriptionStatus =>
    this.channels.getStatus(channel);

  /** Fires when any client-side channel changes status; returns an unsubscribe function. */
  subscribeChannelStatus = (listener: () => void): (() => void) =>
    this.channels.subscribeStatus(listener);

  disconnect() {
    this.connectAttempt++; // invalidate any in-flight async connect
    if (this.centrifuge) {
      this.centrifuge.disconnect();
      this.centrifuge = null;
    }
    // The instance's subscriptions die with it; the intents re-open on the next one.
    this.channels.detach();
    this.sessionKey = null;
    this.hadConnected = false; // deliberate teardown — next connect is not a "reconnect"
    this.authFailureReported = false;
    this.accessChangeInFlight = false;
    this.setStatus("idle");
  }

  isConnected(): boolean {
    return this.centrifuge?.state === "connected";
  }
}

export const realtimeClient = new RealtimeClient();
