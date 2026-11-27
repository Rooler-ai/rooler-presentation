"use client";

import { useState } from "react";

import type { AnnouncementTemplate } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconArrowNarrowUpRight, IconBell } from "@/shared/ui/icons";

import {
  type AnnouncementPlacement,
  isHttpsImageUrl,
  isKnownTemplateKey,
  type TemplateKey,
} from "../model/template";

/**
 * The surface every announcement card sits on: the container (place, shadow,
 * motion) is the host's, the surface is the card's — so a preview looks exactly
 * like the live card. HTML announcements use it too.
 */
export const ANNOUNCEMENT_SURFACE_CLASS =
  "relative overflow-hidden rounded-2xl border border-line bg-surface text-label";

export type TemplateAnnouncementCardProps = {
  template: AnnouncementTemplate;
  placement: AnnouncementPlacement;
  /** "From {authorName}" above the title — an organization's own announcement. */
  authorName?: string | null;
  /** Draws "I acknowledge" as the primary control. */
  requiresAcknowledgement?: boolean;
  /** The dismiss button; without it (and outside a preview) there is none. */
  onClose?: () => void;
  /** The primary action, with its `href` as written — the host checks and opens it. */
  onAction?: (href: string) => void;
  onAcknowledge?: () => void;
  /** Fully drawn, nothing fires: the authoring page's live preview. */
  preview?: boolean;
  className?: string;
};

/**
 * Width per container. Banner and corner fill their container up to its size;
 * a modal has its own width per layout. `max-w-full` keeps a preview inside a
 * narrower pane.
 */
const widthClass = (placement: AnnouncementPlacement, key: TemplateKey) => {
  if (placement === "banner") return "w-full max-w-[640px]";
  if (placement === "corner") return "w-full max-w-[360px]";
  return key === "image_side"
    ? "w-[min(800px,calc(100vw-2rem))] max-w-full"
    : "w-[min(480px,calc(100vw-2rem))] max-w-full";
};

/** The image box keeps its size while the picture loads, so nothing jumps. */
const TemplateImage = ({ src, className }: { src: string | null; className?: string }) => {
  // The address that failed, not a flag: a preview whose URL is still being typed recovers.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <div className={cn("relative overflow-hidden bg-surface-secondary", className)}>
      {src && src !== failedSrc ? (
        // eslint-disable-next-line @next/next/no-img-element -- an author's https image on any host; nothing for the optimizer to do
        <img
          src={src}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </div>
  );
};

/**
 * An organization's announcement drawn from one of the templates — plain text
 * only (`title`, `body` with its line breaks, the labels), in the app's own
 * look. The card is the content and its surface at the container's width; the
 * host places it, adds the shadow and the motion, and decides what an action does.
 *
 *   notice     — text with a bell; a single row in a banner.
 *   image_top  — the image over the text (corner, modal).
 *   image_side — the image beside the text (modal; stacks when narrow).
 */
export function TemplateAnnouncementCard({
  template,
  placement,
  authorName,
  requiresAcknowledgement = false,
  onClose,
  onAction,
  onAcknowledge,
  preview = false,
  className,
}: TemplateAnnouncementCardProps) {
  const key: TemplateKey = isKnownTemplateKey(template.key) ? template.key : "notice";
  const modal = placement === "modal";
  const banner = placement === "banner";
  const imageSrc = isHttpsImageUrl(template.image_url) ? template.image_url.trim() : null;
  const action = template.primary_action ?? null;
  const showDismiss = preview || Boolean(onClose);
  const dismissLabel = template.dismiss_label?.trim() || (modal ? "Close" : "Dismiss");
  const author = authorName?.trim() || null;

  const fire = (handler: (() => void) | undefined) => () => {
    if (!preview) handler?.();
  };

  const buttonClass = modal ? "h-9 rounded-[10px] px-4" : "h-8 rounded-[10px] px-3 text-[13px]";

  const actions =
    showDismiss || action || requiresAcknowledgement ? (
      <div
        className={cn(
          "flex flex-wrap items-center justify-end gap-2",
          banner ? "ml-auto shrink-0" : modal ? "mt-6" : "mt-4",
        )}
      >
        {showDismiss ? (
          <Button type="button" variant="outline" className={buttonClass} onClick={fire(onClose)}>
            {dismissLabel}
          </Button>
        ) : null}
        {action ? (
          <Button
            type="button"
            // With an acknowledgement asked, that is the primary control.
            variant={requiresAcknowledgement ? "outline" : "default"}
            className={cn(buttonClass, requiresAcknowledgement || "shadow-none")}
            onClick={() => {
              if (!preview) onAction?.(action.href);
            }}
          >
            {action.label}
            {/^https:\/\//i.test(action.href) ? (
              <IconArrowNarrowUpRight className="size-4" aria-hidden />
            ) : null}
          </Button>
        ) : null}
        {requiresAcknowledgement ? (
          <Button
            type="button"
            className={cn(buttonClass, "shadow-none")}
            onClick={fire(onAcknowledge)}
          >
            I acknowledge
          </Button>
        ) : null}
      </div>
    ) : null;

  const text = (
    <div className="flex min-w-0 flex-col gap-1">
      {author ? (
        <p className="truncate text-xs leading-[18px] font-medium text-label-tertiary">
          From {author}
        </p>
      ) : null}
      <h2
        className={cn(
          "break-words text-label",
          modal ? "text-lg leading-7 font-semibold" : "text-sm leading-5 font-semibold",
        )}
      >
        {template.title}
      </h2>
      {template.body ? (
        <p className="text-sm leading-5 break-words whitespace-pre-line text-label-secondary">
          {template.body}
        </p>
      ) : null}
    </div>
  );

  const bell = (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[10px] bg-surface-secondary text-label-secondary",
        modal ? "size-10" : "size-9",
      )}
    >
      <IconBell className="size-5" />
    </span>
  );

  const surface = cn(ANNOUNCEMENT_SURFACE_CLASS, widthClass(placement, key), className);

  if (key === "notice" && banner) {
    return (
      <div className={surface} data-template={key}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
          <div className="flex min-w-[220px] flex-1 items-center gap-3">
            {bell}
            {text}
          </div>
          {actions}
        </div>
      </div>
    );
  }

  if (key === "notice") {
    return (
      <div className={surface} data-template={key}>
        <div className={modal ? "p-6" : "p-4"}>
          <div className={cn("flex", modal ? "flex-col gap-4" : "items-start gap-3")}>
            {bell}
            {text}
          </div>
          {actions}
        </div>
      </div>
    );
  }

  if (key === "image_side") {
    return (
      <div className={cn(surface, "@container")} data-template={key}>
        <div className="grid @xl:min-h-[360px] @xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <TemplateImage src={imageSrc} className="aspect-[16/9] @xl:aspect-auto" />
          <div className="flex flex-col justify-center p-6 @xl:p-8">
            {text}
            {actions}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={surface} data-template={key}>
      <TemplateImage src={imageSrc} className="aspect-[16/9]" />
      <div className={modal ? "p-6" : "p-4"}>
        {text}
        {actions}
      </div>
    </div>
  );
}
