"use client";

import { useCallback, useMemo } from "react";

import { TemplateAnnouncementCard } from "@/entities/announcement";

import { resolveOpenTarget } from "../model/html-frame";
import type { TemplateAnnouncement as TemplateAnnouncementData } from "../model/announcement";
import { AnnouncementContainer, useAnnouncementExit } from "./announcement-container";
import { useOpenAnnouncementTarget } from "./use-open-announcement-target";

export type TemplateAnnouncementProps = {
  announcement: TemplateAnnouncementData;
  /** Closed without following anything. Called once the exit has played. */
  onDismiss: () => void;
  /** The primary action opened `href`. */
  onFollow: (href: string) => void;
  /** "I acknowledge" was pressed. Called once the exit has played. */
  onAcknowledge: () => void;
};

/**
 * An organization's template announcement in the app's container — the card
 * is drawn by the app (`TemplateAnnouncementCard`), no frame. Its space is
 * reserved (the image box has its size before the picture loads), so it enters
 * at once. The primary action is checked like a frame's link (`resolveOpenTarget`);
 * one that does not pass is not drawn.
 */
export function TemplateAnnouncement({
  announcement,
  onDismiss,
  onFollow,
  onAcknowledge,
}: TemplateAnnouncementProps) {
  const { placement, template, dismissible, requiresAcknowledgement, authorName } = announcement;
  const { leaving, leave } = useAnnouncementExit();
  const close = useCallback(() => leave(onDismiss), [leave, onDismiss]);
  const acknowledge = useCallback(() => leave(onAcknowledge), [leave, onAcknowledge]);
  const open = useOpenAnnouncementTarget(onFollow);

  const target = useMemo(
    () =>
      template.primary_action
        ? resolveOpenTarget(template.primary_action.href, window.location.origin)
        : null,
    [template.primary_action],
  );
  const drawn = useMemo(
    () => (target ? template : { ...template, primary_action: null }),
    [template, target],
  );

  return (
    <AnnouncementContainer
      placement={placement}
      ready
      leaving={leaving}
      dismissible={dismissible}
      onEscape={close}
    >
      <TemplateAnnouncementCard
        template={drawn}
        placement={placement}
        authorName={authorName}
        requiresAcknowledgement={requiresAcknowledgement}
        onClose={dismissible ? close : undefined}
        onAction={() => {
          if (target) open(target.href, target.external);
        }}
        onAcknowledge={acknowledge}
        // Banner and corner fill the container; a modal brings its own width.
        className={placement === "modal" ? undefined : "max-w-none"}
      />
    </AnnouncementContainer>
  );
}
