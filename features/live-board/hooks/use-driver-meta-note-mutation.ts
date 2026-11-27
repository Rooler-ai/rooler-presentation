"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { driversUpdateExistingDriver } from "@/shared/api/generated/drivers/drivers";

import { liveBoardKeys } from "../api/query-keys";
import type { DriverMetaNoteKey } from "../model/driver-meta";
import { writeDriverNote } from "../model/driver-meta-writes";

export interface SetDriverMetaNoteInput {
  note: string;
  primary: { uuid: string; meta: string | null };
  /** Team rows mirror the note into the co-driver's meta so both stay in sync. */
  coDriver?: { uuid: string; meta: string | null } | null;
}

/**
 * A no-load row's inline note — Origin/Delivery or Appointment, picked by
 * `metaKey` — written into the primary driver's `meta` (`PATCH /drivers/{uuid}`)
 * and mirrored to the co-driver's. Each driver's merge starts from their own
 * current meta — the freshest this tab knows (`writeDriverNote`) — so unrelated
 * keys survive on both, also when two notes of a row are saved back to back.
 *
 * The board also learns about the write over the wire (`driver_updated`
 * patches `meta` in place); the invalidation is the dropped-socket fallback,
 * and the cell holds its own optimistic value while the round-trip is in
 * flight — same shape as `useSetCurrentWaypointMutation`.
 */
export function useSetDriverMetaNoteMutation(metaKey: DriverMetaNoteKey) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async ({ note, primary, coDriver }: SetDriverMetaNoteInput) => {
      await Promise.all(
        [primary, ...(coDriver ? [coDriver] : [])].map((driver) =>
          // Not from `driver.meta` alone: the row's copy lags behind a note
          // this tab has just saved, and building on it wipes that note.
          writeDriverNote(driver, metaKey, note, (driverUuid, meta) =>
            driversUpdateExistingDriver(driverUuid, { meta }),
          ),
        ),
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: liveBoardKeys.all(scopeKey) });
    },
  });
}
