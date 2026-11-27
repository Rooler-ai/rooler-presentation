/**
 * Client-side channel subscriptions — the channels the connection JWT does NOT
 * grant (`tracking:load-{uuid}`, `tracking:truck-{uuid}`): the page that needs
 * one asks for it, with a per-channel token from
 * `GET /api/v1/realtime/subscription-token?channel=…`.
 *
 * This registry is owned by `RealtimeClient` (`realtimeClient.subscribeChannel`)
 * and reached from React through `useChannelSubscription`. It exists because
 * the three things a caller would get wrong by calling centrifuge directly are
 * all silent:
 *
 * - **The instance comes and goes.** `Centrifuge` is created only after the
 *   connection-token fetch and replaced on an organization switch, so a
 *   subscribe at page mount usually finds none. The registry keeps the INTENT
 *   (channel → listeners) and attaches it to whichever instance is current
 *   (`attach` / `detach`).
 * - **One subscription per channel.** `newSubscription` throws on a channel
 *   that already has one, and two widgets of one page want the same channel
 *   (the Road alerts tab and the map). Listeners are ref-counted; the
 *   centrifuge subscription is removed when the last one leaves.
 * - **A `Subscription` with no `error` listener throws** on its first error
 *   (centrifuge's emitter, `index.mjs:150-165`).
 *
 * Publications are delivered to the channel's own listeners and NEVER to
 * `onPublication` / the event bus: the bus routes by channel family, and a
 * `tracking:load-…` body (`type`, no company scope) would be reported there
 * twice as malformed. centrifuge keeps the two worlds apart on its side too —
 * a client-side subscription's events fire on the `Subscription`, never on the
 * client instance (`_handlePublication` :5390, `_handleUnsubscribe` :5316), so
 * the "unsubscribed by server" report in `client.ts` cannot see these channels.
 *
 * No access is an answer, not an incident: a 403 from the token endpoint (no
 * permission, another company's row, an unknown uuid, a pool truck) ends the
 * subscription as `denied` — no retry, no report, connection status untouched.
 */

import { UnauthorizedError, type Centrifuge, type Subscription } from "centrifuge";
import { logger } from "@/shared/lib/logger";
import {
  breadcrumb,
  httpStatusOf,
  rateLimited,
  reportError,
  reportMessage,
} from "@/shared/lib/monitoring";
import { realtimeGetSubscriptionToken } from "@/shared/api/generated/realtime/realtime";

/**
 * - `idle` — nobody is subscribed to the channel.
 * - `subscribing` — wanted, not live yet: the socket is still connecting, the
 *   token is being fetched, or centrifuge is resubscribing after a drop.
 * - `subscribed` — live.
 * - `denied` — the backend refused the token (403). Terminal for this
 *   session: nothing retries until the user's access changes (4001) or every
 *   listener leaves and one comes back. Render the page without live updates.
 * - `failed` — terminal for another reason (a channel name the endpoint does
 *   not know, an empty token, a server-side refusal); reported once.
 */
export type ChannelSubscriptionStatus = "idle" | "subscribing" | "subscribed" | "denied" | "failed";

export interface ChannelSubscriptionHandlers {
  /** One publication's body, as sent — untyped: narrow it with a runtime guard. */
  onPublication: (data: unknown) => void;
  /**
   * The channel is live AGAIN after having been live before (socket drop,
   * 4001, server-requested resubscribe). Publications sent in between are
   * gone — refetch what they would have changed. Not fired on the first
   * subscribe.
   */
  onResubscribed?: () => void;
}

/** What the registry needs to know about the connection that owns it. */
export interface ChannelSubscriptionsHost {
  /** `organization_id` tag for reports. */
  sessionKey: () => string | null;
  /** True in the window after a 4001, where a dropped channel is expected. */
  isAccessChangeInFlight: () => boolean;
}

interface Entry {
  readonly channel: string;
  readonly listeners: Set<ChannelSubscriptionHandlers>;
  sub: Subscription | null;
  status: ChannelSubscriptionStatus;
  /** Was live at least once — the next `subscribed` is a RE-subscription. */
  subscribedOnce: boolean;
}

/** centrifuge `unsubscribedCodes` (codes.d.ts) — literals keep the test's module mock small. */
const UNSUBSCRIBE_CALLED = 0;
const UNSUBSCRIBE_UNAUTHORIZED = 1;

/**
 * Token-endpoint statuses that will not change on a retry and are OUR bug (a
 * malformed or unknown channel name), unlike a 403. Without this centrifuge
 * would re-ask every ≤20 s for as long as the page stays open.
 */
const TOKEN_TERMINAL_BUG_STATUSES = new Set([400, 404, 422]);

/** `tracking:load-<uuid>` → `tracking:` — a tag must not carry per-tenant ids. */
const channelFamily = (channel: string): string => `${channel.split(":")[0]}:`;

export class ChannelSubscriptions {
  private centrifuge: Centrifuge | null = null;
  private entries = new Map<string, Entry>();
  private statusListeners = new Set<() => void>();

  constructor(private readonly host: ChannelSubscriptionsHost) {}

  /**
   * Subscribe to a client-side channel. Safe at any time — before the socket
   * exists, while it reconnects, after a `denied`. Returns the function that
   * takes this listener off; the centrifuge subscription goes with the last one.
   */
  subscribe(channel: string, handlers: ChannelSubscriptionHandlers): () => void {
    let entry = this.entries.get(channel);
    if (!entry) {
      entry = {
        channel,
        listeners: new Set(),
        sub: null,
        status: "subscribing",
        subscribedOnce: false,
      };
      this.entries.set(channel, entry);
      if (this.centrifuge) this.open(entry, this.centrifuge);
      this.notifyStatus();
    }
    const joined = entry;
    joined.listeners.add(handlers);

    let released = false;
    return () => {
      if (released) return;
      released = true;
      joined.listeners.delete(handlers);
      if (joined.listeners.size > 0 || this.entries.get(channel) !== joined) return;
      this.entries.delete(channel);
      this.close(joined);
      this.notifyStatus();
    };
  }

  /** Stable getter for `useSyncExternalStore`. */
  getStatus = (channel: string): ChannelSubscriptionStatus =>
    this.entries.get(channel)?.status ?? "idle";

  /** Fires on every status change of any channel; returns an unsubscribe function. */
  subscribeStatus = (listener: () => void): (() => void) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  /** A new `Centrifuge` instance: open every channel somebody still wants. */
  attach(centrifuge: Centrifuge) {
    this.centrifuge = centrifuge;
    for (const entry of this.entries.values()) this.open(entry, centrifuge);
  }

  /**
   * The instance is being dropped (sign-out, organization switch). Its
   * subscriptions die with it; the intents stay and re-open on the next
   * `attach`. A refusal is forgotten — the next session may be another user.
   */
  detach() {
    this.centrifuge = null;
    let changed = false;
    for (const entry of this.entries.values()) {
      entry.sub = null;
      if (entry.status !== "subscribing") {
        entry.status = "subscribing";
        changed = true;
      }
    }
    if (changed) this.notifyStatus();
  }

  /**
   * The user's access just changed (the reconnect after a 4001): a channel
   * refused before may be granted now, so ask once more. The opposite
   * direction needs nothing — a revoked channel is refused at its next token
   * refresh.
   */
  retryDenied() {
    for (const entry of this.entries.values()) {
      if (entry.status !== "denied" || !entry.sub) continue;
      this.setStatus(entry, "subscribing");
      entry.sub.subscribe();
    }
  }

  private open(entry: Entry, centrifuge: Centrifuge) {
    const { channel } = entry;
    const family = channelFamily(channel);
    /* Every callback checks it still speaks for the live subscription: a
       removed one (last listener left, instance replaced) may still have a
       token request or an event in flight. */
    const isCurrent = () => entry.sub === sub && this.entries.get(channel) === entry;

    const sub = centrifuge.newSubscription(channel, {
      getToken: () => this.fetchToken(entry, isCurrent),
    });
    entry.sub = sub;

    sub.on("subscribing", (ctx) => {
      if (!isCurrent()) return;
      breadcrumb("realtime", `subscribing ${family} (client-side)`, { channel, code: ctx.code });
      this.setStatus(entry, "subscribing");
    });

    sub.on("subscribed", () => {
      if (!isCurrent()) return;
      const resubscribed = entry.subscribedOnce;
      entry.subscribedOnce = true;
      breadcrumb("realtime", `subscribed ${family} (client-side)`, { channel, resubscribed });
      this.setStatus(entry, "subscribed");
      if (!resubscribed) return;
      // Snapshot: a handler may unsubscribe (or subscribe) while we iterate.
      for (const listener of [...entry.listeners]) {
        if (!listener.onResubscribed) continue;
        try {
          listener.onResubscribed();
        } catch (err) {
          logger.error("[Realtime] Channel resubscribe handler failed:", err);
          // A failed resync leaves the list stale after an outage (F096).
          reportError(err, {
            tags: {
              realtime: "channel-resubscribe",
              channel: family,
              organization_id: this.host.sessionKey() ?? undefined,
            },
          });
        }
      }
    });

    sub.on("publication", (ctx) => {
      if (!isCurrent()) return;
      for (const listener of [...entry.listeners]) {
        try {
          listener.onPublication(ctx.data);
        } catch (err) {
          logger.error("[Realtime] Channel publication handler failed:", err);
          logger.captureException(err, { channel });
        }
      }
    });

    sub.on("unsubscribed", (ctx) => {
      if (!isCurrent()) return;
      if (ctx.code === UNSUBSCRIBE_CALLED) return; // our own `removeSubscription`
      if (ctx.code === UNSUBSCRIBE_UNAUTHORIZED) {
        // The token path: `fetchToken` already set `denied` or `failed` and
        // left the breadcrumb / report. Only an empty-handed arrival (a build
        // of centrifuge that gets here another way) still needs a status.
        if (entry.status !== "failed") this.setStatus(entry, "denied");
        return;
      }
      // The server ended it: an unsubscribe push, or a non-temporary subscribe
      // error (103 permission denied, 102 unknown channel). Nothing retries,
      // the channel stays silent while the connection stays green — the
      // client-side counterpart of "unsubscribed by server" (F060).
      this.setStatus(entry, "failed");
      if (this.host.isAccessChangeInFlight()) {
        breadcrumb("realtime", `unsubscribed ${family} (client-side, access changed)`, {
          channel,
          code: ctx.code,
        });
        return;
      }
      breadcrumb(
        "realtime",
        `unsubscribed ${family} (client-side)`,
        { channel, code: ctx.code, reason: ctx.reason },
        "warning",
      );
      logger.warn("[Realtime] Client-side channel unsubscribed by server:", channel, ctx.reason);
      if (rateLimited(`realtime-client-unsubscribed:${family}`, 1)) return;
      reportMessage(`Realtime client-side channel unsubscribed by server: ${family}`, {
        tags: {
          realtime: "client-unsubscribed",
          channel: family,
          organization_id: this.host.sessionKey() ?? undefined,
          code: ctx.code,
        },
        // Its own fingerprint: must not merge into the server-side
        // `realtime-unsubscribed` issue, which means a lost JWT grant.
        fingerprint: ["realtime-client-unsubscribed", family, String(ctx.code)],
        extra: { channel, reason: ctx.reason },
      });
    });

    // Mandatory: an `error` event with no listener THROWS inside centrifuge.
    sub.on("error", (ctx) => {
      if (!isCurrent()) return;
      const code = (ctx.error as { code?: unknown } | undefined)?.code;
      const message = (ctx.error as { message?: string } | undefined)?.message;
      // `subscribeToken`, `subscribe` (109 token expired included) and
      // `refreshToken` are retried by centrifuge with backoff — trail only.
      breadcrumb(
        "realtime",
        `channel error: ${ctx.type}`,
        { channel, type: ctx.type, code, message },
        "warning",
      );
      logger.debug("[Realtime] Channel error:", channel, ctx.type, message);
      if (ctx.type !== "configuration") return;
      if (rateLimited(`realtime-channel-error:${family}`, 1)) return;
      reportMessage(`Realtime client-side channel configuration error: ${message ?? "unknown"}`, {
        tags: {
          realtime: "channel-configuration",
          channel: family,
          organization_id: this.host.sessionKey() ?? undefined,
        },
        fingerprint: ["realtime-channel-error", family, "configuration"],
        extra: { channel, code },
      });
    });

    sub.subscribe();
  }

  private close(entry: Entry) {
    const { sub } = entry;
    entry.sub = null;
    if (!sub) return;
    try {
      // Unsubscribes if needed and frees the channel name for a later `newSubscription`.
      this.centrifuge?.removeSubscription(sub);
    } catch (err) {
      logger.captureException(err, { channel: entry.channel });
    }
  }

  /**
   * `getToken` for one subscription — centrifuge calls it on the first
   * subscribe, after a "token expired" answer and on the token's refresh
   * timer, so access is re-checked by the backend each time.
   * `UnauthorizedError` is centrifuge's "stop for good"; anything else
   * rethrows so its own backoff (0.5–20 s) handles a transient failure.
   */
  private async fetchToken(entry: Entry, isCurrent: () => boolean): Promise<string> {
    const { channel } = entry;
    const family = channelFamily(channel);
    const organization_id = this.host.sessionKey() ?? undefined;
    let token: string;
    try {
      ({ token } = await realtimeGetSubscriptionToken({ channel }));
    } catch (err) {
      const status = httpStatusOf(err);
      // Only 403 is "no access". A 401 that reaches this code is transient:
      // the axios interceptor signs out on a session that is really dead, so
      // what gets through is a token refresh that was rejected or timed out
      // (a laptop waking up) while the user is still signed in and still has
      // access. It falls through to the rethrow below and centrifuge asks
      // again; ending as `denied` would silence the channel for the page's life.
      if (status === 403) {
        // No access — an expected answer (RBAC, another company's row, a pool
        // truck). Never reported, and the connection status is not touched.
        if (isCurrent()) {
          breadcrumb("realtime", `subscription denied ${family}`, { channel, http_status: status });
          this.setStatus(entry, "denied");
        }
        throw new UnauthorizedError(`Realtime subscription-token refused with ${status}`);
      }
      if (status !== undefined && TOKEN_TERMINAL_BUG_STATUSES.has(status)) {
        if (isCurrent()) {
          this.setStatus(entry, "failed");
          // Wrapped: `beforeSend` drops a raw 404 as expected UI state, but
          // here it means the app asked for a channel that cannot exist.
          reportError(
            new Error(`Realtime subscription-token rejected with ${status}`, { cause: err }),
            {
              tags: {
                realtime: "subscription-token",
                channel: family,
                organization_id,
                http_status: status,
              },
              fingerprint: ["realtime-subscription-token", family, String(status)],
              extra: { channel },
            },
          );
        }
        throw new UnauthorizedError(`Realtime subscription-token rejected with ${status}`);
      }
      throw err;
    }
    if (!token) {
      // centrifuge treats '' as unauthorized and stops, unreported — a 200
      // without a token is a backend contract regression.
      if (isCurrent()) {
        this.setStatus(entry, "failed");
        reportMessage("Realtime subscription-token returned an empty token", {
          level: "error",
          tags: { realtime: "subscription-token", channel: family, organization_id },
          fingerprint: ["realtime-subscription-token", family, "empty"],
          extra: { channel },
        });
      }
      throw new UnauthorizedError("Realtime subscription-token returned an empty token");
    }
    return token;
  }

  private setStatus(entry: Entry, next: ChannelSubscriptionStatus) {
    if (entry.status === next) return;
    entry.status = next;
    this.notifyStatus();
  }

  private notifyStatus() {
    this.statusListeners.forEach((listener) => listener());
  }
}
