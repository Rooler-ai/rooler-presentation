"use client";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";

export interface ArQueryErrorAlertProps {
  error: unknown;
  isFetching: boolean;
  fallbackMessage: string;
  onRetry: () => void;
}

/** Inline "request failed + retry" banner for the Accounts receivable tables. */
export function ArQueryErrorAlert({
  error,
  isFetching,
  fallbackMessage,
  onRetry,
}: ArQueryErrorAlertProps) {
  return (
    <div
      role="alert"
      className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-destructive">{getApiErrorMessage(error, fallbackMessage)}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={isFetching}>
        {isFetching ? "Retrying..." : "Retry"}
      </Button>
    </div>
  );
}
