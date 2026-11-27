"use client";

import { useCallback, useState } from "react";

import { ANNOUNCEMENT_SURFACE_CLASS, ANNOUNCEMENT_WIDTHS } from "@/entities/announcement";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconXClose } from "@/shared/ui/icons";

import type { HtmlAnnouncement as HtmlAnnouncementData } from "../model/announcement";
import { AnnouncementContainer, useAnnouncementExit } from "./announcement-container";
import { HtmlFrame } from "./html-frame";
import { useOpenAnnouncementTarget } from "./use-open-announcement-target";

export type HtmlAnnouncementProps = {
  announcement: HtmlAnnouncementData;
  /** Closed without following anything. Called once the exit has played. */
  onDismiss: () => void;
  /** The content opened a page (its own button or link); `href` is where it led. */
  onFollow: (href: string) => void;
  /** "I acknowledge" was pressed. Called once the exit has played. */
  onAcknowledge: () => void;
};

/** The acknowledgement bar's height, kept clear of the frame's height limit. */
const ACK_BAR_PX = 60;

const CloseButton = ({ onClick }: { onClick: () => void }) => (
  <Button
    type="button"
    variant="ghost"
    size="icon-sm"
    aria-label="Dismiss the announcement"
    onClick={onClick}
    className="absolute top-2 right-2 z-10 rounded-[10px] bg-surface/80 text-label-tertiary backdrop-blur transition-[color,background-color,transform] hover:bg-surface-secondary hover:text-label active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100"
  >
    <IconXClose className="size-5" aria-hidden />
  </Button>
);

/**
 * Ready-made HTML in one of the app's containers (`AnnouncementContainer`).
 * The HTML fills a sandboxed frame (`HtmlFrame`); ours are the cross and, when
 * an acknowledgement is asked, the "I acknowledge" bar under the HTML.
 */
export function HtmlAnnouncement({
  announcement,
  onDismiss,
  onFollow,
  onAcknowledge,
}: HtmlAnnouncementProps) {
  const { placement, html, dismissible, requiresAcknowledgement } = announcement;
  const [measured, setMeasured] = useState(false);
  const { leaving, leave } = useAnnouncementExit();

  const markMeasured = useCallback(() => setMeasured(true), []);
  const close = useCallback(() => leave(onDismiss), [leave, onDismiss]);
  const acknowledge = useCallback(() => leave(onAcknowledge), [leave, onAcknowledge]);
  const open = useOpenAnnouncementTarget(onFollow);

  const modal = placement === "modal";
  // The modal and the corner take the HTML's own width (the corner within its
  // 360px); the banner keeps its full width.
  const fit = modal || placement === "corner";
  const ackReserve = requiresAcknowledgement ? ACK_BAR_PX : 0;

  return (
    <AnnouncementContainer
      placement={placement}
      ready={measured}
      leaving={leaving}
      dismissible={dismissible}
      onEscape={close}
      fitContent={fit}
    >
      <div className={cn(ANNOUNCEMENT_SURFACE_CLASS, fit ? "w-fit" : "w-full")}>
        {dismissible ? <CloseButton onClick={close} /> : null}
        <HtmlFrame
          html={html}
          maxHeight={
            modal
              ? Math.max(240, window.innerHeight - 64 - ackReserve)
              : (placement === "corner" ? 480 : 320) - ackReserve
          }
          fitMaxWidth={
            modal
              ? Math.max(280, Math.min(window.innerWidth - 32, ANNOUNCEMENT_WIDTHS.htmlModalMax))
              : placement === "corner"
                ? Math.min(window.innerWidth - 32, ANNOUNCEMENT_WIDTHS.corner)
                : undefined
          }
          onMeasured={markMeasured}
          onClose={close}
          onOpen={open}
        />
        {requiresAcknowledgement ? (
          <div className="flex justify-end border-t border-line px-4 py-3">
            <Button
              type="button"
              className="h-9 rounded-[10px] px-4 shadow-none"
              onClick={acknowledge}
            >
              I acknowledge
            </Button>
          </div>
        ) : null}
      </div>
    </AnnouncementContainer>
  );
}
