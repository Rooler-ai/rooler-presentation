"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { trackingLoadChannel, trackingTruckChannel } from "@/shared/realtime/channels";
import { isRoadAlertEvent } from "@/shared/realtime/types";
import { useChannelSubscription } from "@/shared/realtime/use-channel-subscription";
import { useScopeKey } from "@/shared/tenancy";

import { roadAlertKeys } from "../api/query-keys";
import { mergeRoadAlertRows, roadAlertFromEvent, roadAlertLiveFollowUp } from "../model/road-alert";
import type { RoadAlertOwner, RoadAlertRow } from "../model/road-alert";
import { useCanSeeRoadAlerts } from "./use-road-alerts-query";

/**
 * How long after a row new to the list its REST-only fields are read. Trailing
 * and coalescing: a burst of alerts costs one request.
 */
const NEW_ROW_REFETCH_DELAY_MS = 1_500;

const channelOf = (owner: RoadAlertOwner): string =>
  owner.type === "load" ? trackingLoadChannel(owner.uuid) : trackingTruckChannel(owner.uuid);

/**
 * Keeps one record's road alert list live: subscribes to its client-side
 * channel (`tracking:load-{uuid}` / `tracking:truck-{uuid}`) and merges every
 * `road_alert` message into the cache by `uuid`.
 *
 * Mount it ONCE per page for a record (the load page does, for its tab, map
 * and badge together; the truck's card does for itself) — the subscription
 * would be shared anyway, but each mount refetches on (re)subscribe.
 *
 * The list is refetched when the channel goes live — both the first time
 * (an alert published between the REST read and the subscribe would otherwise
 * be missed) and after every drop, since the socket does not replay: resends,
 * offline flushes and anything sent while it was down exist only in the list.
 * A merge never leaves the cache behind the server: a read in flight when a
 * message lands is restarted (it may predate the row and would overwrite it),
 * and a row new to the list is followed by a short debounced read for the
 * fields only the list carries (`is_default_truck`, `truck_profile`).
 *
 * A refused channel (no access, a pool truck) or a failed one just means no
 * live updates: nothing is shown, nothing retried. Returns the channel status.
 */
export function useRoadAlertsLive(
  owner: RoadAlertOwner | null,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const canSee = useCanSeeRoadAlerts();
  const type = owner?.type ?? "load";
  const uuid = owner?.uuid ?? "";
  const active = enabled && canSee && Boolean(scopeKey) && Boolean(uuid);
  const channel = active ? channelOf({ type, uuid }) : null;

  // `invalidateQueries` cancels a read in flight and starts a new one.
  const refetch = () =>
    void queryClient.invalidateQueries({
      queryKey: roadAlertKeys.byOwner(scopeKey, { type, uuid }),
    });
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  });

  // The pending "read the new row's REST-only fields" — dropped with the channel.
  const followUpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelFollowUp = () => {
    if (followUpTimer.current === null) return;
    clearTimeout(followUpTimer.current);
    followUpTimer.current = null;
  };
  useEffect(() => cancelFollowUp, [channel]);

  const status = useChannelSubscription({
    channel,
    onMessage: (data) => {
      if (!isRoadAlertEvent(data)) return;
      const key = roadAlertKeys.byOwner(scopeKey, { type, uuid });
      // Nothing cached yet (the first read is still on its way and may have
      // been taken before this alert was stored): ask again rather than seed
      // the cache with one row and have it pass for the whole history.
      const cached = queryClient.getQueryData<RoadAlertRow[]>(key);
      if (cached === undefined) {
        cancelFollowUp();
        refetch();
        return;
      }
      const followUp = roadAlertLiveFollowUp(
        cached,
        data.uuid,
        queryClient.getQueryState(key)?.fetchStatus === "fetching",
      );
      // Merge first, so the row shows at once whatever follows.
      queryClient.setQueryData<RoadAlertRow[]>(key, (rows) =>
        rows ? mergeRoadAlertRows(rows, roadAlertFromEvent(data)) : rows,
      );
      if (followUp === "now") {
        cancelFollowUp();
        refetch();
      } else if (followUp === "soon") {
        cancelFollowUp();
        followUpTimer.current = setTimeout(() => {
          followUpTimer.current = null;
          refetchRef.current();
        }, NEW_ROW_REFETCH_DELAY_MS);
      }
    },
    onResubscribed: () => {
      cancelFollowUp();
      refetch();
    },
  });

  // First time live on this channel: close the gap between the REST read and
  // the subscribe. Later returns are `onResubscribed`'s — but only while the
  // subscription is kept: once the hook is switched off (the load finished)
  // and on again (it was reopened), the registry starts a new subscription
  // that has no "re" in it, so the catch-up is owed again.
  const caughtUpChannel = useRef<string | null>(null);
  useEffect(() => {
    if (!channel) {
      caughtUpChannel.current = null;
      return;
    }
    if (status !== "subscribed" || caughtUpChannel.current === channel) return;
    caughtUpChannel.current = channel;
    refetchRef.current();
  }, [status, channel]);

  return status;
}
