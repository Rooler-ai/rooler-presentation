"use client";

import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle, IconRefreshCw } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { fmcsaErrorCopy } from "../../lib/fmcsa-error";

export interface FmcsaErrorStateProps {
  error: unknown;
  /** Shown as "Try again" when the failure is worth retrying (502/503/504, unknown). */
  onRetry?: () => void;
  /** One line instead of the centred panel — inside a card or a row. */
  compact?: boolean;
  className?: string;
}

/**
 * The calm state for a failed carrier request: "FMCSA isn't responding, try
 * again" for upstream 502/503/504, a plain line for a server with no FMCSA key,
 * the backend's text for a 404. Never a crash screen (handoff §0). The failure
 * itself is already reported by the interceptor / query cache.
 */
export function FmcsaErrorState({
  error,
  onRetry,
  compact = false,
  className,
}: FmcsaErrorStateProps) {
  const copy = fmcsaErrorCopy(error);
  const retry =
    copy.retryable && onRetry ? (
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        <IconRefreshCw className="size-4" aria-hidden />
        Try again
      </Button>
    ) : null;

  if (compact) {
    return (
      <div
        role="status"
        className={cn("flex items-center gap-2 text-sm text-label-secondary", className)}
      >
        <IconAlertTriangle className="size-4 shrink-0 text-accent-orange" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="font-medium text-label">{copy.title}.</span> {copy.description}
        </span>
        {retry}
      </div>
    );
  }

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-line bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <IconAlertTriangle className="size-6 text-accent-orange" aria-hidden />
      <p className="text-sm font-medium text-label">{copy.title}</p>
      <p className="max-w-md text-sm text-label-secondary">{copy.description}</p>
      {retry ? <div className="pt-1">{retry}</div> : null}
    </div>
  );
}
