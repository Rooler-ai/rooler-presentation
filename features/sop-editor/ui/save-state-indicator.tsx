"use client";

import { format, isToday, parseISO } from "date-fns";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle, IconCheck } from "@/shared/ui/icons";

import type { SaveIndicator } from "../lib/draft-session";

const savedAtLabel = (at: string) => {
  const date = parseISO(at);
  if (Number.isNaN(date.getTime())) return "Saved";
  return `Saved ${isToday(date) ? format(date, "h:mm a") : format(date, "MMM d, h:mm a")}`;
};

/** "Saving…" / "Saved 3:42 PM" / "Couldn't save" (with Retry) — the editor header's autosave line. */
export function SaveStateIndicator({
  indicator,
  onRetry,
}: {
  indicator: SaveIndicator;
  onRetry: () => void;
}) {
  if (indicator.kind === "none") return null;
  if (indicator.kind === "saving") {
    return (
      <span className="flex items-center gap-1.5 text-sm text-label-secondary" aria-live="polite">
        <Spinner className="size-3.5" aria-hidden />
        Saving…
      </span>
    );
  }
  if (indicator.kind === "saved") {
    return (
      <span className="flex items-center gap-1.5 text-sm text-label-secondary" aria-live="polite">
        <IconCheck className="size-4" aria-hidden />
        {savedAtLabel(indicator.at)}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-sm text-accent-red" role="status">
      <IconAlertTriangle className="size-4 shrink-0" aria-hidden />
      Couldn&apos;t save
      {indicator.retry ? (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-sm text-accent-red underline"
          onClick={onRetry}
        >
          Retry
        </Button>
      ) : null}
    </span>
  );
}
