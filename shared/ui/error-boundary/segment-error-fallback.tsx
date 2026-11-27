"use client";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle, IconRefreshCw } from "@/shared/ui/icons";

export interface SegmentErrorFallbackProps {
  title?: string;
  description?: string;
  /** Re-renders the failed subtree (a route `reset()` or a boundary's `resetError`). */
  onReset?: () => void;
  /**
   * What support asks the user to read off the screen: the Next.js `digest`
   * and/or the Sentry event id (F008 — without it a screenshot correlates to
   * nothing).
   */
  reference?: string;
  className?: string;
}

/**
 * Full-size "something went wrong" panel for a route segment or a large
 * widget. Same copy and shape as the root `app/error.tsx` so every boundary
 * in the app reads the same — production strips the server error message,
 * so the copy stays generic and the recovery is retry / reload.
 */
export function SegmentErrorFallback({
  title = "Something went wrong",
  description = "We couldn't load this page. This is usually a temporary connection issue — try again, and reload if it keeps happening.",
  onReset,
  reference,
  className,
}: SegmentErrorFallbackProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex w-full flex-col items-center justify-center gap-6 bg-surface px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-accent-red/10 text-accent-red">
        <IconAlertTriangle className="size-7" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-label">{title}</h2>
        <p className="max-w-md text-sm text-label-secondary">{description}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {onReset ? (
          <Button onClick={onReset}>
            <IconRefreshCw aria-hidden="true" />
            Try again
          </Button>
        ) : null}
        <Button variant="outline" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </div>

      {reference ? (
        <p className="text-xs text-label-tertiary">
          Reference: <span className="select-all">{reference}</span>
        </p>
      ) : null}
    </div>
  );
}
