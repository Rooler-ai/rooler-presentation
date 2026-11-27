/**
 * Realtime event bus (Centrifugo).
 *
 * The client emits one stream of publications scoped by channel. The bus routes
 * each publication by **channel family** (live-board / tracking / gross-board /
 * edi / notifications / chat / ai / hiring / safety / fleet), unwraps with the appropriate discriminator, and
 * dispatches to feature handlers:
 *
 *  - `onCompanyEvent(eventType, h)` — ops channels (live-board, tracking,
 *    gross-board, edi); discriminator `event_type`, payload `data`.
 *  - `onOrgEvent(eventType, h)` — `live-board:org-{id}` (the organization's
 *    pool: `*_pool_entered` / `*_pool_left`); same envelope and handler shape.
 *    An org publication with no `onOrgEvent` handler falls back to the
 *    `onCompanyEvent` table, because the backend also publishes a pool driver's
 *    `driver_updated` and pool trucks' `truck_location_updated` there.
 *  - `onNotification(type, h)` — `notifications:user-{id}`; discriminator `type`,
 *    payload is the publication body itself.
 *  - `onChat(type, h)` — `chat:user-{id}`; discriminator `type`, payload is the
 *    publication body (every chat payload carries `channel_uuid`).
 *  - `onAi(eventType, h)` — `ai:user-{id}` (deep-agent stream, docs/guides/deep-agent-api.md
 *    §4); discriminator `event_type`, payload `data` — but unlike the other
 *    families the envelope also carries `conversation_uuid`/`run_uuid`/`seq`,
 *    which handlers need for per-run filtering, so `onAi` hands those through
 *    as a 4th `meta` argument instead of just `data`.
 *  - `onHiring(type, h)` — `hiring:company-{id}` (refetch signals, granted with
 *    `hiring_case:read`); discriminator `type`, payload is the publication body.
 *  - `onSafety(type, h)` — `safety:company-{id}`; discriminator `type`, payload is
 *    the publication body itself (`safety.changed` refetch signals, see
 *    docs/guides/safety/handoff/00). Its own table: the namespace is
 *    permission-gated server-side, and its `type` values must not collide with
 *    the inbox ones.
 *  - `onFleet(type, h)` — `fleet:company-{id}` (granted with `truck:read` or
 *    `trailer:read`); discriminator `type`, payload is the publication body
 *    (`document_slots.changed`: refetch a truck's / trailer's Documents tab).
 *
 * `edi:company-{id}` is its own namespace (permission-gated on `edi_transaction:read`
 * — not every office user gets it, unlike `live-board:`), but the envelope shape
 * is identical (`{ event_type, data }`), so it shares `onCompanyEvent` rather than
 * a bespoke dispatch path. See docs/guides/edi.md.
 *
 * THE HANDLER CONTRACT (docs/guides/realtime.md "Handler contract"; decided once
 * for every family, M7 `rt-handler-signature-contract`):
 *
 *  1. `scopeKey` (2nd argument, historically `cid`) is the scope key the
 *     provider bound the bus to — `<orgUuid>|all` / `<orgUuid>|a,b`, exactly
 *     what `useScopeKey()` returns on the page. Build EVERY query key from it
 *     (`fooKeys.all(scopeKey)`), so a patch lands in the caches on screen.
 *  2. `ctx: ChannelContext` (LAST argument, additive — a handler that ignores it
 *     compiles unchanged) names the channel's own scope: `ctx.id` is the
 *     company uuid of a `…:company-{uuid}` channel, the org id of
 *     `live-board:org-{id}`, the user id of an inbox. Read a company IDENTITY
 *     from it (a row's company badge, an assign / transfer target) — never
 *     build a key from it: under `?company=a,b` or all no query is keyed on
 *     one company, so `fooKeys.all(ctx.id)` patches a cache nobody reads.
 *  3. The socket is per user + organization (`realtimeClient.connect(orgUuid)`,
 *     the provider's socket effect keyed on `[userId, orgUuid]`); a
 *     `?company=` change re-binds only this bus (`init` with the new key).
 *  4. SELECTION FILTER: the token grants every accessible company's channels
 *     whatever is selected, so a `…:company-{uuid}` ops publication whose
 *     company is outside `?company=` is dropped here (breadcrumb only — it is
 *     expected traffic). All companies selected → everything passes. The org
 *     channel is never filtered (the pool is visible org-wide), and neither
 *     are the per-user inboxes.
 *
 * `ai:user-{id}` publications carry no company (the AI envelope has none) and
 * are never filtered by the selection: a run started before a selection change
 * still finishes into its buffer; handlers demux by `conversation_uuid`.
 */

import type { QueryClient } from "@tanstack/react-query";
import { realtimeClient } from "./client";
import { logger } from "@/shared/lib/logger";
import { breadcrumb, rateLimited, reportError, reportMessage } from "@/shared/lib/monitoring";
import type { CompanySelection, ScopeKey } from "@/shared/tenancy";
import type {
  AIStreamEventMap,
  AIStreamMeta,
  ChatEventMap,
  CompanyUpdateEventMap,
  FleetEventMap,
  HiringEventMap,
  NotificationEventMap,
  OrgUpdateEventMap,
  SafetyEventMap,
} from "./types";

/** The channel families the backend publishes on (`<family>:<scope>-<id>`, or `driver:<user id>`). */
export type ChannelFamily =
  "live-board" | "tracking" | "edi" | "gross-board" | "notifications" | "chat" | "ai" | "driver";

/**
 * Where a publication came from, parsed from its channel name: the family and
 * the channel's own scope — `company` (`live-board:company-{uuid}`), `org`
 * (`live-board:org-{id}`), `user` (`notifications:user-{id}`) or `driver`
 * (`driver:{user_id}`). `scope` / `id` are `null` for a name that does not
 * parse, `family` is `null` for an unknown family.
 */
export interface ChannelContext {
  channel: string;
  family: ChannelFamily | null;
  scope: "company" | "org" | "user" | "driver" | null;
  id: string | null;
}

const CHANNEL_FAMILIES: readonly ChannelFamily[] = [
  "live-board",
  "tracking",
  "edi",
  "gross-board",
  "notifications",
  "chat",
  "ai",
  "driver",
];

const SCOPED_CHANNEL_ID = /^(company|org|user)-(.+)$/;

/** Split a channel name into its family and scope (exported for tests and handler fixtures). */
export function parseChannel(channel: string): ChannelContext {
  const colon = channel.indexOf(":");
  const familyName = colon === -1 ? channel : channel.slice(0, colon);
  const rest = colon === -1 ? "" : channel.slice(colon + 1);
  const family = (CHANNEL_FAMILIES as readonly string[]).includes(familyName)
    ? (familyName as ChannelFamily)
    : null;
  if (family === "driver" && rest) return { channel, family, scope: "driver", id: rest };
  const match = SCOPED_CHANNEL_ID.exec(rest);
  if (!family || !match) return { channel, family, scope: null, id: null };
  return { channel, family, scope: match[1] as "company" | "org" | "user", id: match[2]! };
}

/** Envelope fields beside the payload — the server's send time, when it sent one. */
export interface RealtimeEventMeta {
  timestamp: string | null;
}

/**
 * A bus handler. `scopeKey` is the page's scope key (`<orgUuid>|all` /
 * `<orgUuid>|a,b`) — build every query key from it, never from a company
 * uuid. `ctx` is the channel's own scope: a company identity comes from
 * `ctx.id` (or the payload). See the module header. `meta` (5th, optional)
 * carries the envelope fields beside the payload — read it when the payload
 * has no time of its own (`truck_location_updated` stamps only the envelope);
 * wrappers that re-invoke a handler (a coalescing window) may drop it.
 */
export type EventBusHandler<T = unknown> = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  data: T,
  ctx: ChannelContext,
  meta?: RealtimeEventMeta,
) => void;

/** `onAi` handler shape — `meta` carries the envelope fields `data` doesn't (see class docstring). */
export type AiEventBusHandler<T = unknown> = (
  queryClient: QueryClient,
  scopeKey: ScopeKey,
  data: T,
  meta: AIStreamMeta,
  ctx: ChannelContext,
) => void;

const OPS_CHANNEL_PREFIXES = ["live-board:", "tracking:", "gross-board:", "edi:"];
const NOTIFICATIONS_PREFIX = "notifications:";
const CHAT_PREFIX = "chat:";
const AI_PREFIX = "ai:";
const HIRING_PREFIX = "hiring:";
const SAFETY_PREFIX = "safety:";
const FLEET_PREFIX = "fleet:";

type AnyHandler = EventBusHandler<unknown>;
type AnyAiHandler = AiEventBusHandler<unknown>;

function readStringField(value: unknown, field: string): string | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = (value as Record<string, unknown>)[field];
  return typeof raw === "string" ? raw : null;
}

/** `live-board:company-<uuid>` → `live-board:` — tags/fingerprints must not carry per-tenant ids. */
const channelFamily = (channel: string): string => `${channel.split(":")[0]}:`;

/** Key list only: payloads carry customer data, keys are enough to see what shape threw. */
const keysOf = (value: unknown): string[] =>
  typeof value === "object" && value !== null ? Object.keys(value) : [typeof value];

/** What the bus is bound to: the page's cache scope and the selection it was built from. */
export interface EventBusScope {
  /** `useScopeKey()` — handed to every handler as its 2nd argument. */
  scopeKey: ScopeKey;
  /** `useCompanySelection()` — company-channel publications outside it are dropped. */
  selection: CompanySelection;
}

/**
 * Whether a company belongs to a selection: everything under `all`, the listed
 * ids otherwise (case-insensitive — the selection is canonical lower case, a
 * channel name or payload may not be). A missing uuid passes: fail open, a
 * publication we cannot place is better patched than silently lost.
 */
export function selectionAccepts(
  selection: CompanySelection,
  companyUuid: string | null | undefined,
): boolean {
  if (selection.kind === "all" || !companyUuid) return true;
  const id = companyUuid.toLowerCase();
  return selection.ids.some((x) => x.toLowerCase() === id);
}

/** The selection as a breadcrumb value — `all` or a count, never the id list. */
const selectionTag = (selection: CompanySelection | null): string | number =>
  !selection || selection.kind === "all" ? "all" : selection.ids.length;

/**
 * The ops envelope is `{ event_type, data: {...} }`, but the employment events
 * (`driver_/truck_/trailer_assigned`, `…_unassigned`, `…_pool_entered/left`)
 * arrive flat — `{ event_type, driver_uuid, company_uuid, … }`. Without `data`
 * the body itself (minus `event_type`) is the payload, so those handlers get
 * their fields instead of `undefined`.
 */
function opsPayload(data: unknown, field: "data"): unknown {
  const body = data as Record<string, unknown>;
  if (body[field] !== undefined) return body[field];
  const { event_type: _eventType, ...rest } = body;
  return rest;
}

class RealtimeEventBus {
  private companyHandlers = new Map<string, Set<AnyHandler>>();
  private orgHandlers = new Map<string, Set<AnyHandler>>();
  private notificationHandlers = new Map<string, Set<AnyHandler>>();
  private chatHandlers = new Map<string, Set<AnyHandler>>();
  private aiHandlers = new Map<string, Set<AnyAiHandler>>();
  private hiringHandlers = new Map<string, Set<AnyHandler>>();
  private safetyHandlers = new Map<string, Set<AnyHandler>>();
  private fleetHandlers = new Map<string, Set<AnyHandler>>();
  private queryClient: QueryClient | null = null;
  private scopeKey: ScopeKey | null = null;
  private selection: CompanySelection | null = null;

  /**
   * Bind the bus to the active scope. Returns a teardown callback. The
   * provider re-runs it on every selection change — there is no other
   * selection store: the URL is the single source.
   */
  init(queryClient: QueryClient, { scopeKey, selection }: EventBusScope): () => void {
    logger.debug(`[RealtimeEventBus] Initializing for scope: ${scopeKey}`);
    this.queryClient = queryClient;
    this.scopeKey = scopeKey;
    this.selection = selection;

    const unbind = realtimeClient.onPublication((channel, data) => {
      if (!this.queryClient || !this.scopeKey) return;
      this.route(channel, data);
    });

    return () => {
      logger.debug(`[RealtimeEventBus] Cleaning up event bus`);
      unbind();
      this.queryClient = null;
      this.scopeKey = null;
      this.selection = null;
    };
  }

  /**
   * Whether a company is inside the bound selection — for a handler that reads
   * a company from a payload rather than a channel (an org-channel or inbox
   * event naming a company). `true` while unbound or for a missing uuid.
   */
  isInSelection(companyUuid: string | null | undefined): boolean {
    return this.selection ? selectionAccepts(this.selection, companyUuid) : true;
  }

  private route(channel: string, data: unknown) {
    if (OPS_CHANNEL_PREFIXES.some((p) => channel.startsWith(p))) {
      this.routeOps(channel, data);
      return;
    }
    if (channel.startsWith(NOTIFICATIONS_PREFIX)) {
      this.dispatch((key) => this.notificationHandlers.get(key), channel, data, "type", null);
      return;
    }
    if (channel.startsWith(CHAT_PREFIX)) {
      this.dispatch((key) => this.chatHandlers.get(key), channel, data, "type", null);
      return;
    }
    if (channel.startsWith(AI_PREFIX)) {
      // Never selection-filtered: the AI envelope carries no company.
      this.dispatchAi(channel, data);
      return;
    }
    if (channel.startsWith(HIRING_PREFIX)) {
      this.dispatch((key) => this.hiringHandlers.get(key), channel, data, "type", null);
      return;
    }
    if (channel.startsWith(SAFETY_PREFIX)) {
      this.dispatch((key) => this.safetyHandlers.get(key), channel, data, "type", null);
      return;
    }
    if (channel.startsWith(FLEET_PREFIX)) {
      this.dispatch((key) => this.fleetHandlers.get(key), channel, data, "type", null);
      return;
    }
    logger.debug("[RealtimeEventBus] Unrouted channel:", channel);
  }

  /**
   * Ops channels: `…:company-{uuid}` is selection-filtered, `live-board:org-{id}`
   * goes to `onOrgEvent` handlers (falling back to the company table for a key
   * nobody registered on the org table — never both), and a name that does not
   * parse is reported once per family and still dispatched (fail open: a
   * renamed channel must not silently drop everything).
   */
  private routeOps(channel: string, data: unknown) {
    const ctx = parseChannel(channel);
    if (ctx.scope === "company") {
      if (!this.isInSelection(ctx.id)) {
        breadcrumb("realtime.event", "dropped: outside selection", {
          channel,
          eventType: readStringField(data, "event_type"),
          selection: selectionTag(this.selection),
        });
        return;
      }
    } else if (ctx.scope === "org") {
      this.dispatch(
        (key) => this.orgHandlers.get(key) ?? this.companyHandlers.get(key),
        channel,
        data,
        "event_type",
        "data",
      );
      return;
    } else {
      this.reportUnparsedChannel(channel);
    }
    this.dispatch((key) => this.companyHandlers.get(key), channel, data, "event_type", "data");
  }

  private reportUnparsedChannel(channel: string) {
    const family = channelFamily(channel);
    logger.warn(`[RealtimeEventBus] Unparsed ops channel: ${channel}`);
    if (rateLimited(`realtime-unparsed-channel:${family}`, 1)) return;
    reportMessage(`Realtime ops channel on ${family} does not name its scope`, {
      tags: { realtime: "unparsed-channel", channel: family },
      fingerprint: ["realtime-unparsed-channel", family],
      extra: { channel },
    });
  }

  /**
   * A publication without its discriminator is a backend contract drift the
   * UI silently ignores — one warning per family+discriminator per minute is
   * enough to notice it (F106).
   */
  private reportMissingDiscriminator(channel: string, discriminator: string, envelope: unknown) {
    // Keys only, in the log line too: the console breadcrumb would carry the
    // object (chat text, driver names) into every later event's trail.
    const envelopeKeys = keysOf(envelope);
    logger.warn(
      `[RealtimeEventBus] ${channel}: missing \`${discriminator}\` (keys: ${envelopeKeys.join(",")})`,
    );
    const family = channelFamily(channel);
    if (rateLimited(`realtime-malformed:${family}:${discriminator}`, 1)) return;
    reportMessage(`Realtime publication on ${family} is missing \`${discriminator}\``, {
      tags: { realtime: "malformed-publication", channel: family },
      fingerprint: ["realtime-malformed-publication", family, discriminator],
      extra: { channel, discriminator, envelopeKeys },
    });
  }

  /**
   * Handler exceptions used to be `console.error` only, and a rejected promise
   * (e.g. `void qc.invalidateQueries`) never reached the catch at all (F061).
   */
  private reportHandlerError(err: unknown, channel: string, eventType: string, payload: unknown) {
    logger.error(`[RealtimeEventBus] Handler error for ${eventType}:`, err);
    reportError(err, {
      tags: { realtime: "handler", channel: channelFamily(channel), eventType },
      extra: { channel, payloadKeys: keysOf(payload) },
    });
  }

  private runHandler(run: () => void, channel: string, eventType: string, payload: unknown) {
    try {
      // Handlers are typed `void`, but an `async` handler is assignable to that —
      // its rejection would otherwise vanish, which is exactly F061's blind spot.
      const result = run() as unknown;
      if (result instanceof Promise) {
        result.catch((err: unknown) => this.reportHandlerError(err, channel, eventType, payload));
      }
    } catch (err) {
      this.reportHandlerError(err, channel, eventType, payload);
    }
  }

  /**
   * Resolve discriminator → fan out to handlers. When `payloadField` is null
   * the entire publication body is passed to handlers (inbox channels).
   */
  private dispatch(
    lookup: (key: string) => Set<AnyHandler> | undefined,
    channel: string,
    data: unknown,
    discriminator: "event_type" | "type",
    payloadField: "data" | null,
  ) {
    const key = readStringField(data, discriminator);
    if (key === null) {
      this.reportMissingDiscriminator(channel, discriminator, data);
      return;
    }
    const handlers = lookup(key);
    if (!handlers) return;

    const payload = payloadField === null ? data : opsPayload(data, payloadField);
    const ctx = parseChannel(channel);
    const meta: RealtimeEventMeta = { timestamp: readStringField(data, "timestamp") };

    logger.debug(`[RealtimeEventBus] ${channel} → ${key}`);
    // The event trail is what makes a later handler error explainable (F061).
    breadcrumb("realtime.event", `${channelFamily(channel)} ${key}`, {
      channel,
      eventType: key,
      handlers: handlers.size,
      scope: ctx.scope,
      scopeId: ctx.id,
      selection: selectionTag(this.selection),
    });
    handlers.forEach((handler) => {
      this.runHandler(
        () => handler(this.queryClient!, this.scopeKey!, payload, ctx, meta),
        channel,
        key,
        payload,
      );
    });
  }

  /**
   * `ai:` publications don't fit the shared `dispatch()` shape: the
   * discriminator (`event_type`) sits on the envelope like ops channels, but
   * `conversation_uuid`/`run_uuid`/`seq` need to reach handlers too (for
   * per-run filtering), not just `data` — so this builds a `meta` object and
   * passes it as a 4th argument instead of just forwarding `data`.
   */
  private dispatchAi(channel: string, envelope: unknown) {
    const eventType = readStringField(envelope, "event_type");
    if (eventType === null) {
      this.reportMissingDiscriminator(channel, "event_type", envelope);
      return;
    }
    const handlers = this.aiHandlers.get(eventType);
    if (!handlers) return;

    const env = envelope as Record<string, unknown>;
    const meta: AIStreamMeta = {
      conversation_uuid: readStringField(env, "conversation_uuid") ?? "",
      run_uuid: readStringField(env, "run_uuid") ?? "",
      seq: typeof env.seq === "number" ? env.seq : 0,
      timestamp: readStringField(env, "timestamp") ?? "",
    };
    const data = env.data;
    const ctx = parseChannel(channel);

    logger.debug(`[RealtimeEventBus] ${channel} → ${eventType}`);
    breadcrumb("realtime.event", `${channelFamily(channel)} ${eventType}`, {
      channel,
      eventType,
      handlers: handlers.size,
      scope: ctx.scope,
      scopeId: ctx.id,
      selection: selectionTag(this.selection),
      run_uuid: meta.run_uuid,
      seq: meta.seq,
    });
    handlers.forEach((handler) => {
      this.runHandler(
        () => handler(this.queryClient!, this.scopeKey!, data, meta, ctx),
        channel,
        eventType,
        data,
      );
    });
  }

  // ── Public subscription APIs ───────────────────────────────────────────────

  /**
   * Subscribe to an ops `event_type` (live-board / tracking / gross-board /
   * edi). Only publications of companies inside the selection arrive; an org
   * publication of the same key arrives too when no `onOrgEvent` handler
   * claims it (`ctx.scope === "org"` then).
   */
  onCompanyEvent<K extends keyof CompanyUpdateEventMap>(
    eventType: K,
    handler: EventBusHandler<CompanyUpdateEventMap[K]>,
  ): () => void {
    return this.register(this.companyHandlers, eventType, handler as AnyHandler);
  }

  /**
   * Subscribe to an `event_type` on `live-board:org-{id}` (the organization's
   * pool). Never selection-filtered. `ctx.scope === "org"` and `ctx.id` is the
   * org id from the channel name (a backend id — do not compare it with the
   * org uuid in `scopeKey`). Registering a key here takes it off the
   * `onCompanyEvent` fallback for org publications.
   */
  onOrgEvent<K extends keyof OrgUpdateEventMap>(
    eventType: K,
    handler: EventBusHandler<OrgUpdateEventMap[K]>,
  ): () => void {
    return this.register(this.orgHandlers, eventType, handler as AnyHandler);
  }

  /** Subscribe to a `type` on `notifications:user-{id}`. */
  onNotification<K extends keyof NotificationEventMap>(
    type: K,
    handler: EventBusHandler<NotificationEventMap[K]>,
  ): () => void {
    return this.register(this.notificationHandlers, type, handler as AnyHandler);
  }

  /** Subscribe to a `type` on `chat:user-{id}`. */
  onChat<K extends keyof ChatEventMap>(
    type: K,
    handler: EventBusHandler<ChatEventMap[K]>,
  ): () => void {
    return this.register(this.chatHandlers, type, handler as AnyHandler);
  }

  /**
   * Subscribe to an `event_type` on `ai:user-{id}` (deep-agent stream).
   * `handler`'s 4th argument carries `conversation_uuid`/`run_uuid`/`seq` — filter
   * by `conversation_uuid` yourself, every event on this channel shares it
   * regardless of which conversation/tab it belongs to.
   */
  onAi<K extends keyof AIStreamEventMap>(
    eventType: K,
    handler: AiEventBusHandler<AIStreamEventMap[K]>,
  ): () => void {
    return this.register(this.aiHandlers, eventType, handler as AnyAiHandler);
  }

  /**
   * Subscribe to a `type` on `hiring:company-{id}` — `hiring.changed` refetch
   * signals (entity, uuid, case_uuid, kind). Filter by the uuids your screen
   * shows; a `hiring.bulk_changed` kind means refetch everything hiring.
   */
  onHiring<K extends keyof HiringEventMap>(
    type: K,
    handler: EventBusHandler<HiringEventMap[K]>,
  ): () => void {
    return this.register(this.hiringHandlers, type, handler as AnyHandler);
  }

  /** Subscribe to a `type` on `safety:company-{id}` (refetch signals, no record data). */
  onSafety<K extends keyof SafetyEventMap>(
    type: K,
    handler: EventBusHandler<SafetyEventMap[K]>,
  ): () => void {
    return this.register(this.safetyHandlers, type, handler as AnyHandler);
  }

  /** Subscribe to a `type` on `fleet:company-{id}` (Documents-tab refetch signals, no record data). */
  onFleet<K extends keyof FleetEventMap>(
    type: K,
    handler: EventBusHandler<FleetEventMap[K]>,
  ): () => void {
    return this.register(this.fleetHandlers, type, handler as AnyHandler);
  }

  private register<H>(table: Map<string, Set<H>>, key: string, handler: H): () => void {
    if (!table.has(key)) table.set(key, new Set());
    table.get(key)!.add(handler);
    return () => {
      const handlers = table.get(key);
      if (!handlers) return;
      handlers.delete(handler);
      if (handlers.size === 0) table.delete(key);
    };
  }
}

export const realtimeEventBus = new RealtimeEventBus();
