"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

import type { AnnouncementPlacement } from "@/entities/announcement";
import { cn } from "@/shared/lib/cn";
import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";

/** How long a container takes to leave (`--animate-announcement-out` in globals.css). */
const EXIT_MS = 180;

const SHADOW = "shadow-[0_1px_0_rgb(0_0_0/0.03),0_24px_48px_-20px_rgb(0_0_0/0.28)]";
const MODAL_SHADOW = "shadow-[0_32px_80px_-24px_rgb(0_0_0/0.45)]";

/**
 * A container's motion. Unseen until its content is ready (an HTML frame has
 * said how big it is), so it never appears at the wrong size; then it enters
 * once, and leaves when closed. With reduced motion it simply appears and disappears.
 */
const motionClass = (ready: boolean, leaving: boolean, prefix = "") =>
  !ready
    ? `opacity-0! ${prefix}animate-none`
    : leaving
      ? `${prefix}animate-announcement-out motion-reduce:animate-none motion-reduce:opacity-0`
      : `${prefix}animate-announcement-in motion-reduce:animate-none`;

/** Radix puts its own enter animation on an open dialog; ours takes the same variant to replace it. */
const DIALOG_OPEN = "data-[state=open]:";

/**
 * The exit: `leave(then)` plays it, then calls `then` (the report). On a timer,
 * not on `animationend`: with reduced motion there is no animation and so no
 * event — the announcement could then never be closed. The first `leave` wins.
 */
export function useAnnouncementExit() {
  const [leaving, setLeaving] = useState(false);
  const after = useRef<(() => void) | null>(null);
  const leave = useCallback((then: () => void) => {
    if (after.current) return;
    after.current = then;
    setLeaving(true);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => after.current?.(), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  return { leaving, leave };
}

export type AnnouncementContainerProps = {
  placement: AnnouncementPlacement;
  /** The content is ready to be seen at its size; until then the container stays unseen. */
  ready: boolean;
  leaving: boolean;
  /** Esc closes a modal only when it is dismissible. */
  dismissible: boolean;
  /** Esc on a dismissible modal. */
  onEscape: () => void;
  /**
   * Corner only: the container takes the content's width (within the corner's
   * 360px) instead of drawing its full width — an HTML announcement sized by
   * its author. Templates keep the corner's fixed width.
   */
  fitContent?: boolean;
  /**
   * The width of a banner / corner is the container's; the content (an HTML
   * frame, a template card) brings its own surface. A modal takes the
   * content's width, within the window.
   */
  children: ReactNode;
};

/**
 * Where an announcement sits — the same for HTML and templates:
 *   banner — a wide card at the top of the page, centred, under the topbar (640px);
 *   corner — a narrow card that slides in at the bottom right, above the AI launcher (360px;
 *            HTML takes its own width within it — `fitContent`);
 *   modal  — a dialog in the middle of a dimmed page, as big as its content. The
 *            page under it takes no clicks until the person acts: an action, the
 *            close control, or Esc — a click on the dimmed page does nothing.
 * The container owns the place, the shadow and the motion; the content owns its
 * surface and its controls.
 */
export function AnnouncementContainer({
  placement,
  ready,
  leaving,
  dismissible,
  onEscape,
  fitContent = false,
  children,
}: AnnouncementContainerProps) {
  if (placement === "modal") {
    return (
      // Open for as long as it is mounted: closing is ours (the exit, then the
      // report), so Radix never closes it on its own.
      <Dialog open>
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          // The dimmed page is not a way out — only an action or the close control is.
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            if (dismissible) onEscape();
          }}
          overlayClassName={cn(
            "bg-black/35 backdrop-blur-[1px]",
            motionClass(ready, leaving, DIALOG_OPEN),
          )}
          className={cn(
            "block w-fit max-w-[calc(100vw-2rem)] gap-0 rounded-2xl border-0 bg-transparent p-0 sm:max-w-[calc(100vw-2rem)]",
            MODAL_SHADOW,
            "[--announcement-scale:0.96] [--announcement-y:16px]",
            motionClass(ready, leaving, DIALOG_OPEN),
          )}
        >
          <DialogTitle className="sr-only">Announcement</DialogTitle>
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  const corner = placement === "corner";

  return (
    <div
      className={cn(
        "pointer-events-none fixed z-40 flex px-4",
        corner
          ? // Above the AI launcher, which keeps the very corner.
            "right-0 bottom-20 justify-end sm:right-2"
          : // Under the topbar, and clear of the "new version" notice at the very top.
            "inset-x-0 top-20 justify-center",
      )}
    >
      <section
        role="status"
        aria-label="Announcement"
        className={cn(
          "pointer-events-auto rounded-2xl",
          SHADOW,
          // An explicit width: the corner's wrapper has no width of its own to fill.
          corner
            ? cn(
                fitContent
                  ? "w-fit max-w-[min(360px,calc(100vw-2rem))]"
                  : "w-[min(360px,calc(100vw-2rem))]",
                "[--announcement-x:28px]",
              )
            : "w-full max-w-[640px] [--announcement-y:-20px]",
          motionClass(ready, leaving),
        )}
      >
        {children}
      </section>
    </div>
  );
}
