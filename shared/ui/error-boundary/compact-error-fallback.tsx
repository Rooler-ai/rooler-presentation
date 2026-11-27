"use client";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle } from "@/shared/ui/icons";

export interface CompactErrorFallbackProps {
  message?: string;
  /** When given, offers "Try again" (re-render) next to the always-present "Reload". */
  onRetry?: () => void;
  /** Label for the `onRetry` action when it is not a plain re-render (e.g. "Switch to table view"). */
  retryLabel?: string;
  className?: string;
}

/**
 * One-line fallback for a shell widget or a lazily-loaded chunk: it must not
 * take over the page, only mark the hole. The caller sizes it (`className`)
 * so the surrounding layout keeps its width — a sidebar that vanishes shifts
 * every page under it (F022).
 */
export function CompactErrorFallback({
  message = "Couldn't load this part",
  onRetry,
  retryLabel = "Try again",
  className,
}: CompactErrorFallbackProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-2 text-sm text-label",
        className,
      )}
    >
      <IconAlertTriangle className="size-5 shrink-0 text-accent-red" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{message}</span>
      {onRetry ? (
        <Button variant="ghost" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
      <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </div>
  );
}
