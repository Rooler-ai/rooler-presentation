"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { announcementsPostAnnouncementEvent } from "@/shared/api/generated/announcements/announcements";
import type { AnnouncementEventCreateEvent } from "@/shared/api/generated/models";
import { reportError } from "@/shared/lib";
import { captureProductEvent } from "@/shared/lib/posthog";

import { announcementsKeys } from "../api/query-keys";
import type { Announcement } from "../model/announcement";

/**
 * Reports what the person did with an announcement
 * (`POST /announcements/{uuid}/events`) — the backend remembers it per account
 * and counts it. A failed report is never the person's problem: no toast, the
 * error is reported, and the worst case is the announcement coming back once
 * more. After a close, a follow or an acknowledgement the list is asked again,
 * so the next announcement, if there is one, takes the place. `acknowledged` is
 * sent only for an announcement that asks for it (any other is a 422).
 */
export function useAnnouncementEvents() {
  const queryClient = useQueryClient();

  return useCallback(
    (
      announcement: Pick<Announcement, "id" | "placement">,
      event: AnnouncementEventCreateEvent,
      href?: string,
    ) => {
      captureProductEvent(`announcement ${event}`, {
        announcement_uuid: announcement.id,
        placement: announcement.placement,
        ...(href ? { href } : {}),
      });
      return announcementsPostAnnouncementEvent(announcement.id, {
        event,
        ...(href ? { href } : {}),
      })
        .catch((error: unknown) => {
          reportError(error, { tags: { announcements: event } });
        })
        .finally(() => {
          if (event === "shown") return;
          void queryClient.invalidateQueries({ queryKey: announcementsKeys.root() });
        });
    },
    [queryClient],
  );
}
