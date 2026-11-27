"use client";

import { useMemo } from "react";

import type {
  CantDriveBanner as CantDriveBannerModel,
  DispatchNoticeState,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconArrowNarrowRight, IconCheck, IconSend01, IconXCircle } from "@/shared/ui/icons";

import { topBlockReason } from "../../lib/qualification";

export interface CantDriveBannerProps {
  banner: CantDriveBannerModel;
  dispatchNotice: DispatchNoticeState;
  /** `compliance:update` — without it the banner only informs. */
  canTellDispatch: boolean;
  onTellDispatch: () => void;
  /** Narrows the list to them (the Needs attention group); left out when it already is. */
  onShowThem?: () => void;
  className?: string;
}

/**
 * "179 drivers can’t drive" over the list (guide 15), always one fixed-height
 * line however many drivers are blocked: the count, the most common reason (no
 * names — the list shows them), "Show them" (the Needs attention group) and
 * "Tell dispatch" — which reads "Dispatch told" (disabled) once dispatch heard
 * about this exact set today. A newly blocked driver changes the set, and the
 * button works again. Onboarding people are never in it.
 */
export function CantDriveBanner({
  banner,
  dispatchNotice,
  canTellDispatch,
  onTellDispatch,
  onShowThem,
  className,
}: CantDriveBannerProps) {
  const topReason = useMemo(() => topBlockReason(banner.drivers), [banner.drivers]);
  if (!banner.show) return null;
  const told = dispatchNotice.sent_today === true;
  const count = banner.driver_uuids?.length ?? banner.drivers?.length ?? 0;
  const canSend = (banner.driver_uuids?.length ?? 0) > 0;
  const title =
    count > 0
      ? `${count} ${count === 1 ? "driver" : "drivers"} can’t drive`
      : banner.title || "Some drivers can’t drive";

  return (
    <div
      role="alert"
      className={cn(
        "flex h-12 shrink-0 items-center gap-3 overflow-hidden rounded-xl border border-accent-red/40 bg-accent-red/5 px-4",
        className,
      )}
    >
      <IconXCircle className="size-5 shrink-0 text-accent-red" aria-hidden />
      <p className="flex min-w-0 flex-1 items-baseline gap-2 truncate text-sm/5">
        <span className="shrink-0 font-semibold text-accent-red">{title}</span>
        {topReason ? (
          <span className="truncate text-label-secondary">
            Most often: {topReason.label} · {topReason.count}
          </span>
        ) : null}
      </p>
      {onShowThem ? (
        <Button
          type="button"
          variant="ghost"
          className="h-8 shrink-0 rounded-[10px] px-2.5"
          onClick={onShowThem}
        >
          Show them
          <IconArrowNarrowRight className="size-4" aria-hidden />
        </Button>
      ) : null}
      {canTellDispatch && canSend ? (
        <Button
          type="button"
          variant="outline"
          className="h-8 shrink-0 rounded-[10px] bg-surface"
          disabled={told}
          onClick={onTellDispatch}
        >
          {told ? (
            <IconCheck className="size-4" aria-hidden />
          ) : (
            <IconSend01 className="size-4" aria-hidden />
          )}
          {told ? "Dispatch told" : "Tell dispatch"}
        </Button>
      ) : null}
    </div>
  );
}
