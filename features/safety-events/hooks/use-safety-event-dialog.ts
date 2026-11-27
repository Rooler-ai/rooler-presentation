"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { useScopedRouter } from "@/shared/ui";

/** The search param that holds the open event (`?event=<uuid>`). */
export const SAFETY_EVENT_PARAM = "event";

/**
 * The safety event dialog's URL state: `?event=<uuid>` on whatever page shows
 * events (Safety › Events, the driver's Events tab), every other param kept.
 * Opening and closing replace the entry and keep the scroll, so the list stays
 * where it was and Back leaves the page rather than stepping through events.
 */
export function useSafetyEventDialog(): {
  eventUuid: string | null;
  openEvent: (uuid: string) => void;
  closeEvent: () => void;
} {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const eventUuid = searchParams.get(SAFETY_EVENT_PARAM);

  const replaceWith = useCallback(
    (uuid: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (uuid) params.set(SAFETY_EVENT_PARAM, uuid);
      else params.delete(SAFETY_EVENT_PARAM);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const openEvent = useCallback((uuid: string) => replaceWith(uuid), [replaceWith]);
  const closeEvent = useCallback(() => replaceWith(null), [replaceWith]);

  return { eventUuid, openEvent, closeEvent };
}
