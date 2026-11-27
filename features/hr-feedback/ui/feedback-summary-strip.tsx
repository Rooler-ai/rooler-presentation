"use client";

import { Inbox, ThumbsDown, ThumbsUp, Star } from "lucide-react";

import { Spinner } from "@/shared/ui/components/spinner";

import { useFeedbackSummaryQuery } from "../hooks/use-feedback-summary-query";

/** Overall counts strip — total / positive / negative / unacknowledged / avg rating. */
export function FeedbackSummaryStrip() {
  const { data, isLoading } = useFeedbackSummaryQuery();

  if (isLoading && !data) {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        <Spinner className="size-3.5" aria-hidden />
        Loading summary…
      </div>
    );
  }

  const overall = data?.overall;
  const total = overall?.total ?? 0;
  const positive = overall?.positive ?? 0;
  const negative = overall?.negative ?? 0;
  const unack = overall?.unacknowledged ?? 0;
  const avg = overall?.avg_rating;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <Stat
        icon={<Inbox className="h-4 w-4 text-muted-foreground" />}
        label="Total"
        value={total}
      />
      <Stat
        icon={<ThumbsUp className="h-4 w-4 text-emerald-600" />}
        label="Positive"
        value={positive}
        accent="text-emerald-700 dark:text-emerald-300"
      />
      <Stat
        icon={<ThumbsDown className="h-4 w-4 text-rose-600" />}
        label="Negative"
        value={negative}
        accent="text-rose-700 dark:text-rose-300"
      />
      <Stat
        icon={<span className="inline-block size-2 rounded-full bg-amber-500" aria-hidden />}
        label="Unacknowledged"
        value={unack}
        accent={unack > 0 ? "text-amber-700 dark:text-amber-300" : undefined}
      />
      <Stat
        icon={<Star className="h-4 w-4 fill-amber-400 text-amber-400" />}
        label="Avg rating"
        value={avg === null || avg === undefined ? "—" : avg.toFixed(1)}
      />
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted">{icon}</span>
      <div className="flex flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span
          className={
            accent
              ? `text-sm font-semibold tabular-nums ${accent}`
              : "text-sm font-semibold tabular-nums"
          }
        >
          {value}
        </span>
      </div>
    </div>
  );
}
