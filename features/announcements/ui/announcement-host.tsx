"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { AnnouncementEventCreateEvent } from "@/shared/api/generated/models";

import { useActiveAnnouncements } from "../hooks/use-active-announcements";
import { useAnnouncementEvents } from "../hooks/use-announcement-events";
import { endsShowing, pickAnnouncement, showingKey } from "../model/announcement";
import { HtmlAnnouncement } from "./html-announcement";
import { TemplateAnnouncement } from "./template-announcement";

/**
 * The app's one announcement slot. It shows the first announcement the backend
 * says is due and reports what the person does with it; it decides nothing
 * about who sees what or how often. One at a time: the next appears after the
 * current one is closed, followed or acknowledged (an announcement that asks
 * for an acknowledgement stays after a follow). An announcement that leaves the
 * backend's answer (withdrawn, its window ended) leaves the screen.
 */
export function AnnouncementHost() {
  const announcements = useActiveAnnouncements();
  const report = useAnnouncementEvents();
  // Closed in this visit: gone at once, without waiting for the list to be asked again.
  const [closedShowings, setClosedShowings] = useState<ReadonlySet<string>>(new Set());

  const announcement = pickAnnouncement(announcements, closedShowings);
  const key = announcement ? showingKey(announcement) : null;

  // `shown` once per showing — not again when a theme switch redraws the same content.
  const shownShowing = useRef<string | null>(null);
  useEffect(() => {
    if (!announcement || !key || shownShowing.current === key) return;
    shownShowing.current = key;
    void report(announcement, "shown");
    // The showing is its key: the same announcement object re-created by a refetch is not a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, report]);

  const act = useCallback(
    (event: Exclude<AnnouncementEventCreateEvent, "shown">, href?: string) => {
      if (!announcement || !key) return;
      if (endsShowing(event, announcement.requiresAcknowledgement)) {
        setClosedShowings((previous) => new Set(previous).add(key));
      }
      void report(announcement, event, href);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, report],
  );

  const dismiss = useCallback(() => act("dismissed"), [act]);
  const follow = useCallback((href: string) => act("followed", href), [act]);
  const acknowledge = useCallback(() => act("acknowledged"), [act]);

  // The author's timer: the container closes itself, which counts as a dismissal.
  const autoCloseSeconds = announcement?.autoCloseSeconds ?? null;
  useEffect(() => {
    if (!key || autoCloseSeconds === null) return;
    const timer = window.setTimeout(dismiss, autoCloseSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [key, autoCloseSeconds, dismiss]);

  if (!announcement || !key) return null;

  const handlers = { onDismiss: dismiss, onFollow: follow, onAcknowledge: acknowledge };

  return announcement.kind === "template" ? (
    <TemplateAnnouncement key={key} announcement={announcement} {...handlers} />
  ) : (
    <HtmlAnnouncement key={key} announcement={announcement} {...handlers} />
  );
}
