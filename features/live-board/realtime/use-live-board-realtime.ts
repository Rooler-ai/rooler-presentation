"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { ChannelContext } from "@/shared/realtime/event-bus";
import { appendToListCache, patchListCache } from "@/shared/api/query-cache-mutators";
import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { LIVE_BOARD_FILTER_KEY_FIELDS, liveBoardKeys } from "../api/query-keys";
import type { LiveBoardEntry } from "@/features/live-board/model/types";
import {
  getDriverEventUuid,
  type CompanyUpdateEventMap,
  type OrgUpdateEventMap,
} from "@/shared/realtime/types";
import { refetchBoard, removeDriverRow } from "./live-board-realtime-cache";
import {
  changedFilterDimensions,
  channelCompanyOf,
  entryHasDriver,
  entryHasTruck,
  entryHasLoad,
  mergeUpsertedEntry,
  normalizeLiveBoardChangedEntry,
  patchDriverStateChanged,
  patchDriverUpdated,
  patchLoadCurrentWaypointChanged,
  patchLoadStateChanged,
  patchLoadStatusChangeRequested,
  patchLoadStatusChangeResolved,
  patchTrailerUnassigned,
  patchTripStateChanged,
  patchTruckDeviation,
  patchTruckLocationUpdated,
  patchTruckUnassigned,
  patchWaypointETAUpdated,
  patchWaypointStateChanged,
  weekLoadsChanged,
} from "./live-board-realtime-patchers";

/** The infinite key's `filtersKey` segment (see `liveBoardKeys.infinite`). */
const filtersKeyOf = (query: { queryKey: readonly unknown[] }): string | null => {
  const filtersKey = query.queryKey[4];
  return typeof filtersKey === "string" ? filtersKey : null;
};

/** All-empty segments (`"||…|"`) = no server filter applied. */
const isFilteredKey = (filtersKey: string): boolean => /[^|]/.test(filtersKey);

/**
 * Refetch the ACTIVE server-filtered board variants — the one thing an
 * in-place patch cannot do is change a row's membership in a filtered
 * variant. With `dimensions`, only the variants whose filter actually
 * mentions one of the changed dimensions refetch (positions per
 * `LIVE_BOARD_FILTER_KEY_FIELDS`); without, every filtered variant does.
 * The unfiltered board never refetches — it is patched.
 */
const invalidateFilteredVariants = (
  qc: QueryClient,
  scopeKey: ScopeKey,
  dimensions?: ReadonlySet<number>,
): void => {
  if (dimensions && dimensions.size === 0) return;
  void qc.invalidateQueries({
    queryKey: [...liveBoardKeys.all(scopeKey), "infinite"],
    refetchType: "active",
    predicate: (query) => {
      const filtersKey = filtersKeyOf(query);
      if (filtersKey === null || !isFilteredKey(filtersKey)) return false;
      if (!dimensions) return true;
      const segments = filtersKey.split("|");
      return [...dimensions].some((index) => (segments[index] ?? "") !== "");
    },
  });
};

/** `filtersKey` positions of the truck / trailer filters (see `LIVE_BOARD_FILTER_KEY_FIELDS`). */
const TRUCK_DIMENSION: ReadonlySet<number> = new Set([
  LIVE_BOARD_FILTER_KEY_FIELDS.indexOf("truck_uuid"),
]);
const TRAILER_DIMENSION: ReadonlySet<number> = new Set([
  LIVE_BOARD_FILTER_KEY_FIELDS.indexOf("trailer_uuid"),
]);

/** The infinite key's week segment — set only on the Merged Board's lists. */
const weekKeyOf = (query: { queryKey: readonly unknown[] }): string =>
  typeof query.queryKey[5] === "string" ? query.queryKey[5] : "";

/**
 * Refetch the ACTIVE Merged Board lists (the ones carrying a week), filtered
 * or not — for what no patch can supply: the week's `events`, which the
 * realtime row never carries. The plain board's lists are left alone.
 */
const refetchWeekBoards = (qc: QueryClient, scopeKey: ScopeKey): void => {
  void qc.invalidateQueries({
    queryKey: [...liveBoardKeys.all(scopeKey), "infinite"],
    refetchType: "active",
    predicate: (query) => weekKeyOf(query) !== "",
  });
};

/**
 * Coalescing window for board patches. Every Centrifugo message arrives in
 * its own macrotask, so without this a burst of N messages ran N full
 * patch→remap→render cascades (~3 board renders each) and starved clicks.
 * Buffering and applying the whole window in ONE synchronous pass costs one
 * React commit total; ≤500ms of realtime staleness is invisible on a board
 * (loads realtime already debounces at 300ms). User-initiated mutations do
 * not go through this path and stay instant.
 */
const COALESCE_MS = 500;

/**
 * Realtime bridge of the board: ops-channel events → patches of every cache
 * entry under `liveBoardKeys.all(scopeKey)`. The bus names the channel's
 * company; the cache is keyed on the page's scope key (`<orgUuid>|all` /
 * `<orgUuid>|a,b`), which the handlers close over instead — a selection
 * change re-subscribes under the new key.
 */
export const useLiveBoardRealtime = (): void => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  useEffect(() => {
    // Non-sliding window: the timer starts with the first buffered event, so
    // a steady stream still flushes every COALESCE_MS instead of never.
    let pending: Array<() => void> = [];
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      flushTimer = null;
      const batch = pending;
      pending = [];
      // One synchronous pass = one React commit for the whole window.
      for (const apply of batch) apply();
    };
    const enqueue = (apply: () => void) => {
      pending.push(apply);
      flushTimer ??= setTimeout(flush, COALESCE_MS);
    };
    /**
     * `onCompanyEvent`, but the handler's cache writes join the window. The
     * channel's `ctx` rides along (a row's company comes from it); an org
     * publication with no `onOrgEvent` handler arrives here too — a pool
     * driver's `driver_updated`, pool trucks' `truck_location_updated` —
     * and patches its pool row like any other.
     */
    const onCoalesced = <K extends keyof CompanyUpdateEventMap>(
      eventType: K,
      handler: (qc: QueryClient, data: CompanyUpdateEventMap[K], ctx: ChannelContext) => void,
    ): (() => void) =>
      realtimeEventBus.onCompanyEvent(eventType, (qc, _scopeKey, data, ctx) =>
        enqueue(() => handler(qc, data, ctx)),
      );
    /** `onOrgEvent` (the organization's pool, never selection-filtered), coalesced the same way. */
    const onOrgCoalesced = <K extends keyof OrgUpdateEventMap>(
      eventType: K,
      handler: (qc: QueryClient, data: OrgUpdateEventMap[K]) => void,
    ): (() => void) =>
      realtimeEventBus.onOrgEvent(eventType, (qc, _scopeKey, data) =>
        enqueue(() => handler(qc, data)),
      );

    const unbind = [
      // 1. Driver Created (new row - full invalidate)
      onCoalesced("driver_created", (qc) => {
        void qc.invalidateQueries({
          queryKey: liveBoardKeys.all(scopeKey),
        });
      }),

      // 2. Driver Updated
      onCoalesced("driver_updated", (qc, data) => {
        const driverUuid = getDriverEventUuid(data);
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasDriver(entry, driverUuid),
          (entry) => patchDriverUpdated(entry, data),
        );
      }),

      // 3. Driver State Changed
      onCoalesced("driver_state_changed", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasDriver(entry, data.driver_uuid),
          (entry) => patchDriverStateChanged(entry, data),
        );
        // FRONTEND-127: `status` is a server-side filter now, and the patch
        // above only rewrites rows in place — it can't drop a row that no
        // longer matches an active status filter, nor add one that newly
        // does. Refetch the FILTERED infinite variants so their membership
        // stays honest; the unfiltered board keeps the cheap patch-only path.
        invalidateFilteredVariants(qc, scopeKey);
      }),

      // 3a. Live Board Driver Changed — row-level remove / full-row upsert
      // (the backend's companion to driver_updated since 2026-09-04; also the
      // only event carrying `current_waypoint.manual_eta_*`, so it is what
      // keeps the Appointment column live across sessions).
      onCoalesced("live_board_driver_changed", (qc, data, ctx) => {
        if (data.action === "remove") {
          // A removed row (e.g. the driver's contract deactivated) must
          // disappear from EVERY variant — removal is correct under any
          // filter, so this stays a pure patch with no refetch.
          removeDriverRow(qc, scopeKey, data.driver_uuid);
          return;
        }
        if (data.action !== "upsert") return;
        // A wire row without a `company` block takes its channel's company.
        const incoming = normalizeLiveBoardChangedEntry(data.entry, channelCompanyOf(ctx));
        if (!incoming) return;

        // Replace in place wherever the row is cached; remember the previous
        // state to work out which filterable dimensions actually moved.
        let previous: LiveBoardEntry | null = null;
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasDriver(entry, data.driver_uuid),
          (entry) => {
            previous ??= entry;
            return mergeUpsertedEntry(entry, incoming);
          },
          { listKey: "drivers" },
        );

        if (previous) {
          invalidateFilteredVariants(qc, scopeKey, changedFilterDimensions(previous, incoming));
          // A load assigned, finished or queued changes the row's week cards.
          if (weekLoadsChanged(previous, incoming)) refetchWeekBoards(qc, scopeKey);
          return;
        }

        // Not cached yet (e.g. the contract re-activated): append to the
        // UNFILTERED variants — display order is client-sorted
        // (`sortDispatchesByStatusOrder`), so position in the cached pages
        // doesn't matter, and the grid dedupes by row id if server pagination
        // later re-delivers it. Filtered variants refetch: the client can't
        // evaluate a server filter against the new row.
        appendToListCache<LiveBoardEntry>(
          qc,
          {
            queryKey: [...liveBoardKeys.all(scopeKey), "infinite"],
            predicate: (query) => {
              const filtersKey = filtersKeyOf(query);
              return filtersKey !== null && !isFilteredKey(filtersKey);
            },
          },
          incoming,
          {
            listKey: "drivers",
            isSame: (item) => entryHasDriver(item as LiveBoardEntry, data.driver_uuid),
          },
        );
        invalidateFilteredVariants(qc, scopeKey);
        // The appended row has no week yet (`events` aren't on the wire).
        refetchWeekBoards(qc, scopeKey);
      }),

      // 4. Load State Changed
      onCoalesced("load_state_changed", (qc, data) => {
        const loadUuid = data.load.load_uuid;
        const isCancellationOrCompletion =
          data.status === "cancelled" || data.status === "completed";
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) =>
            entryHasLoad(entry, loadUuid) ||
            (isCancellationOrCompletion &&
              entry?.reserved_loads?.some((rl) => rl.uuid === loadUuid)),
          (entry) => patchLoadStateChanged(entry, data),
        );
      }),

      // 5. Trip State Changed
      onCoalesced("trip_state_changed", (qc, data) => {
        if (!data.load) return;
        const loadUuid = data.load.load_uuid;
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasLoad(entry, loadUuid),
          (entry) => patchTripStateChanged(entry, data),
        );
      }),

      // 6. Waypoint State Changed
      onCoalesced("waypoint_state_changed", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasLoad(entry, data.load_uuid),
          (entry) => patchWaypointStateChanged(entry, data),
        );
      }),

      // 7. Load Current Waypoint Changed
      onCoalesced("load_current_waypoint_changed", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasLoad(entry, data.load_uuid),
          (entry) => patchLoadCurrentWaypointChanged(entry, data),
        );
      }),

      // 7a. Driver Status Change Requested (pending approval badge on)
      onCoalesced("load_status_change_requested", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasDriver(entry, data.driver_uuid),
          (entry) => patchLoadStatusChangeRequested(entry, data),
        );
      }),

      // 7b. Driver Status Change Resolved (badge off — clears by request_uuid)
      onCoalesced("load_status_change_resolved", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasDriver(entry, data.driver_uuid),
          (entry) => patchLoadStatusChangeResolved(entry, data),
        );
      }),

      // 8. Truck Location Updated
      onCoalesced("truck_location_updated", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => !!entry.truck && data.trucks.some((t) => t.truck_uuid === entry.truck?.uuid),
          (entry) => patchTruckLocationUpdated(entry, data),
        );
      }),

      // 9. Waypoint ETA Updated
      onCoalesced("waypoint_eta_updated", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) =>
            !!entry.load && data.waypoints.some((wp) => wp.load.load_uuid === entry.load?.uuid),
          (entry) => patchWaypointETAUpdated(entry, data),
        );
      }),

      // 10. Truck Deviation (FRONTEND-123: row-highlight while off route)
      onCoalesced("truck_deviation", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasDriver(entry, data.driver_uuid),
          (entry) => patchTruckDeviation(entry, data),
        );
      }),

      // 11. Company assignment (doc 12 §2.16). Assign = `*_pool_left` (org) +
      // `*_assigned`; unassign = `*_unassigned` + `*_pool_entered` (org);
      // transfer = `*_unassigned` on A + `*_assigned` on B, nothing on the org
      // channel — and the two channels have no order between them. The bus
      // drops the company half for a company outside the selection.

      // 11a. A driver joined a selected company: a new row, or a row whose
      // company changed — refetch (its place is the server's to say).
      onCoalesced("driver_assigned", (qc) => refetchBoard(qc, scopeKey)),

      // 11b. A driver left company A: drop the row while it still shows A
      // (a transfer's B-side refetch may have landed first). A transfer to a
      // selected B re-adds it through 11a.
      onCoalesced("driver_unassigned", (qc, data) =>
        removeDriverRow(qc, scopeKey, data.driver_uuid, data.company_uuid),
      ),

      // 11c. The server clears an unassigned truck's / trailer's current
      // pointers: rows of that company lose the cell, and the variants
      // filtered by truck / trailer refetch (membership changed).
      // `truck_assigned` / `trailer_assigned` need no handler — a rig reaches
      // the board through `driver_updated.current_truck` / `current_trailer`.
      onCoalesced("truck_unassigned", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entryHasTruck(entry, data.truck_uuid),
          (entry) => patchTruckUnassigned(entry, data),
        );
        invalidateFilteredVariants(qc, scopeKey, TRUCK_DIMENSION);
      }),
      onCoalesced("trailer_unassigned", (qc, data) => {
        patchListCache<LiveBoardEntry>(
          qc,
          liveBoardKeys.all(scopeKey),
          (entry) => entry.trailer?.uuid === data.trailer_uuid,
          (entry) => patchTrailerUnassigned(entry, data),
        );
        invalidateFilteredVariants(qc, scopeKey, TRAILER_DIMENSION);
      }),

      // 11d. The pool (org channel, never selection-filtered): a driver
      // entering or leaving it adds or removes a pool row ("Unassigned"), and
      // is the only signal when the company half was outside the selection.
      // Refetch — the server decides whether pool rows are on the board.
      // Truck / trailer pool moves change no row: a row is a driver's, and its
      // rig is cleared by 11c.
      onOrgCoalesced("driver_pool_entered", (qc) => refetchBoard(qc, scopeKey)),
      onOrgCoalesced("driver_pool_left", (qc) => refetchBoard(qc, scopeKey)),
    ];

    return () => {
      unbind.forEach((fn) => fn());
      if (flushTimer) clearTimeout(flushTimer);
      pending = [];
    };
  }, [scopeKey, queryClient]);
};
