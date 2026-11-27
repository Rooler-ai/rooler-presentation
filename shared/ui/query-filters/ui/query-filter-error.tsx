"use client";

import { Button } from "@/shared/ui/components/button";
import { getApiErrorMessage } from "@/shared/lib/errors";

export interface QueryFilterErrorProps {
  /** Truthy while the list request is failing; renders nothing otherwise. */
  isError: boolean;
  error: unknown;
  /** Shown when the response carries no `detail` — e.g. "Failed to load loads". */
  fallback: string;
  onRetry?: () => void;
  isRetrying?: boolean;
}

/**
 * The banner above a list whose request failed.
 *
 * A filter the endpoint refuses comes back as a plain 400 — `{"detail":
 * "Operator not allowed for this field."}` and friends. Without this the table
 * just renders empty, which reads as "no matches" rather than "that filter is
 * invalid", so the user keeps narrowing a query that was never run.
 *
 * The message comes from the shared `getApiErrorMessage`, so a refused filter
 * reads the same here as every other API error in the app.
 */
export function QueryFilterError({
  isError,
  error,
  fallback,
  onRetry,
  isRetrying,
}: QueryFilterErrorProps) {
  if (!isError) return null;

  return (
    <div
      role="alert"
      className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-destructive">{getApiErrorMessage(error, fallback)}</p>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isRetrying}>
          {isRetrying ? "Retrying…" : "Retry"}
        </Button>
      )}
    </div>
  );
}
