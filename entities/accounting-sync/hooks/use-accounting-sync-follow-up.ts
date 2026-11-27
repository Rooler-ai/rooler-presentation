import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { logger } from "@/shared/lib";

/**
 * When to look again after a write: the backend starts its own sync two seconds
 * after the write commits and the provider takes a few more, so the first look
 * catches the usual case and the second a slow one.
 */
const FOLLOW_UP_DELAYS_MS = [5_000, 12_000] as const;

/**
 * In automatic mode a document syncs on its own a few seconds AFTER the write
 * that posted, settled, recalled or changed it — the answer to that write, and
 * the refetch right behind it, still show the old state. Call the returned
 * function after such a write and the document's own read (`keys`) is asked
 * again a little later, so the new state shows up without a reload.
 *
 * Call it only for a document that is offered the sync
 * (`useAccountingSyncOffer`) — everywhere else there is nothing to wait for.
 * A second call restarts the wait; leaving the page drops it.
 */
export const useAccountingSyncFollowUp = (keys: readonly (readonly unknown[])[]) => {
  const queryClient = useQueryClient();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const latestKeys = useRef(keys);

  useEffect(() => {
    latestKeys.current = keys;
  });

  const cancel = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => cancel, [cancel]);

  return useCallback(() => {
    cancel();
    timers.current = FOLLOW_UP_DELAYS_MS.map((delay) =>
      setTimeout(() => {
        for (const queryKey of latestKeys.current) {
          void queryClient.invalidateQueries({ queryKey }).catch(logger.captureException);
        }
      }, delay),
    );
  }, [cancel, queryClient]);
};
