"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import { ScopedLink } from "./scoped-link";

export interface DetailPageHeaderProps {
  /** Record name (or its fallback, e.g. `Task #12`). */
  title: string;
  /** Back arrow as a real link (app-relative, scoped like every `ScopedLink`) — preferred: opens in a new tab, previews on hover. */
  backHref?: string;
  /** Back arrow as a callback, for hosts that route imperatively. */
  onBack?: () => void;
  /** Pills beside the title (lifecycle / due state). */
  statusSlot?: ReactNode;
  /**
   * The page's tab row (`PageHeaderTabs`), in the header's white block under
   * the title row: the header then draws no rule and its title row is 60px,
   * as the record pages' frames (Figma 6072:93415). Anything else passed here
   * stacks between the two (the claim's stage stepper).
   */
  tabs?: ReactNode;
  /** The right-hand action cluster — 36px buttons, Edit + overflow / delete. */
  children?: ReactNode;
  className?: string;
}

/**
 * The detail-page bar of the design refresh (Figma 3377:75271, same as the
 * truck / driver / fleet-task pages): back arrow and 20px title on the left,
 * actions on the right. Without `tabs` it is the 54px row plus its 1px `line`
 * rule (a 55px box, so the rule meets the sidebar's company row, whose band
 * is 55px for that); with them, a 60px title row over the tab row and no rule — the
 * page header standard (docs/guides/detail-view-standard.md). The page
 * renders it edge to edge inside the tenant shell; sections follow below, the
 * first after 4px of the secondary background.
 */
export function DetailPageHeader({
  title,
  backHref,
  onBack,
  statusSlot,
  tabs,
  children,
  className,
}: DetailPageHeaderProps) {
  const heading = (
    <>
      <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
      <span className="sr-only">Back: </span>
      <h1 className="truncate text-xl/8 font-medium text-label" title={title}>
        {title}
      </h1>
    </>
  );

  const row = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        {backHref ? (
          <ScopedLink href={backHref} className="flex min-w-0 items-center gap-2">
            {heading}
          </ScopedLink>
        ) : (
          <button
            type="button"
            onClick={onBack}
            className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
          >
            {heading}
          </button>
        )}
        {statusSlot ? <div className="shrink-0">{statusSlot}</div> : null}
      </div>
      {children ? <div className="flex shrink-0 items-center gap-2">{children}</div> : null}
    </>
  );

  if (tabs) {
    return (
      <header className={cn("flex shrink-0 flex-col bg-surface", className)}>
        <div className="flex h-[60px] shrink-0 items-center justify-between gap-4 px-4 py-3">
          {row}
        </div>
        {tabs}
      </header>
    );
  }

  return (
    <header
      className={cn(
        "flex h-[55px] shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3",
        className,
      )}
    >
      {row}
    </header>
  );
}
