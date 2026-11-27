"use client";

import { useEffect, useRef } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";

import { announcementsGetActiveAnnouncements } from "@/shared/api/generated/announcements/announcements";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { useRealtimeStatus } from "@/shared/realtime/use-realtime-status";
import { useScopeKey } from "@/shared/tenancy";

import { announcementsKeys } from "../api/query-keys";
import { toAnnouncements } from "../model/announcement";

/**
 * What the backend says this person should see now, in its order
 * (`GET /announcements/active`). Asked:
 *   - on entering the app (the mount) — a person may have been offline when an
 *     announcement went out;
 *   - on `announcement.changed` on the personal channel — the event carries no
 *     content, the read does; an announcement that left the answer leaves the screen;
 *   - when realtime comes back after a drop — events may have been missed;
 *   - when the theme flips — the theme only decides which HTML is returned, so
 *     the previous answer stays on screen until the new one lands.
 */
export function useActiveAnnouncements() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  // `resolvedTheme` is undefined until the theme is read on the client, and
  // "system" is already resolved in it — the backend takes only light / dark.
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : resolvedTheme === "light" ? "light" : null;

  const query = useQuery({
    queryKey: announcementsKeys.active(scopeKey, theme ?? "light"),
    queryFn: () => announcementsGetActiveAnnouncements({ theme: theme ?? "light" }),
    enabled: theme !== null,
    select: toAnnouncements,
    placeholderData: keepPreviousData,
    // Fresh until something says otherwise: the realtime event, a reconnect, a report.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  useEffect(
    () =>
      realtimeEventBus.onNotification("announcement.changed", (client) =>
        client.invalidateQueries({ queryKey: announcementsKeys.root() }),
      ),
    [],
  );

  const status = useRealtimeStatus();
  const wasDown = useRef(false);
  useEffect(() => {
    if (status === "disconnected" || status === "failed") {
      wasDown.current = true;
      return;
    }
    if (status === "connected" && wasDown.current) {
      wasDown.current = false;
      void queryClient.invalidateQueries({ queryKey: announcementsKeys.root() });
    }
  }, [status, queryClient]);

  return query.data ?? [];
}
