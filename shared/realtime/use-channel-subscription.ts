"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { realtimeClient } from "./client";
import type { ChannelSubscriptionStatus } from "./channel-subscriptions";

export interface UseChannelSubscriptionOptions {
  /**
   * The client-side channel (`trackingLoadChannel(uuid)` from `./channels`).
   * `null` / `undefined` — nothing to subscribe to yet (the uuid is loading).
   */
  channel: string | null | undefined;
  /**
   * `false` keeps the hook off — pass the permission check here
   * (`can(PERMISSIONS.TRACKING_POSITION_READ)`), so a user who would only be
   * refused never asks for a token. Default `true`.
   */
  enabled?: boolean;
  /** One publication's body, untyped — narrow it with the payload's runtime guard. */
  onMessage: (data: unknown) => void;
  /**
   * The channel is live again after a drop: publications sent in between are
   * lost, so refetch (invalidate) what they would have changed.
   */
  onResubscribed?: () => void;
}

const getServerStatus = (): ChannelSubscriptionStatus => "idle";

/**
 * Live publications of one CLIENT-SIDE channel — a channel the connection
 * token does not grant, scoped to the record the page has open. Everything
 * else (company, org, inbox channels) is server-subscribed and consumed
 * through `realtimeEventBus`, never through this hook.
 *
 * Works from the first render: before the socket is up the subscription is
 * queued and opens with the connection. Several components may ask for the
 * same channel — they share one subscription, which ends with the last
 * unmount. The callbacks may be inline; a new identity never resubscribes.
 *
 * Returns the channel's status. `denied` (no access: 403 from the token
 * endpoint) and `failed` are terminal and already handled — show the page
 * without live updates, do not retry, do not toast.
 */
export function useChannelSubscription({
  channel,
  enabled = true,
  onMessage,
  onResubscribed,
}: UseChannelSubscriptionOptions): ChannelSubscriptionStatus {
  const active = enabled && channel ? channel : null;

  const onMessageRef = useRef(onMessage);
  const onResubscribedRef = useRef(onResubscribed);
  useLayoutEffect(() => {
    onMessageRef.current = onMessage;
    onResubscribedRef.current = onResubscribed;
  });

  useEffect(() => {
    if (!active) return;
    return realtimeClient.subscribeChannel(active, {
      onPublication: (data) => onMessageRef.current(data),
      onResubscribed: () => onResubscribedRef.current?.(),
    });
  }, [active]);

  return useSyncExternalStore(
    realtimeClient.subscribeChannelStatus,
    () => (active ? realtimeClient.getChannelStatus(active) : "idle"),
    getServerStatus,
  );
}
