"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { Card, CardContent } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconStar06 } from "@/shared/ui/icons";

import { useScoreNarrativeQuery } from "../../hooks/use-scores-analytics";
import { narrativeDisplay } from "../../lib/scores";
import type { ScoreHorizon, ScoreMetric } from "../../model/scores";

/**
 * `true` once `ref`'s element has been on screen for this `key` — the narrative
 * is never asked for off screen. A new key (another metric or horizon) starts
 * unseen again, so a hidden panel doesn't fetch the next one blind.
 */
function useSeenOnScreen(ref: RefObject<HTMLElement | null>, key: string): boolean {
  const [seenKey, setSeenKey] = useState<string | null>(null);
  const seen = seenKey === key;
  useEffect(() => {
    const element = ref.current;
    if (seen || !element) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeenKey(key);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, key, seen]);
  return seen;
}

/**
 * A short written reading of the summary and the forecast, generated in the
 * background (labelled as AI generated). Requested only once the panel is on
 * screen, because each company selection has a daily limit; polled while it
 * is being written; gone without a trace when it is unavailable — the page
 * works without it.
 */
export function ScoreNarrativePanel({
  metric,
  horizon,
}: {
  metric: ScoreMetric;
  horizon: ScoreHorizon;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useSeenOnScreen(ref, `${metric}:${horizon}`);
  const { query, pollsSoFar } = useScoreNarrativeQuery(metric, horizon, visible);
  const display = narrativeDisplay(query.data?.status, query.data?.text, pollsSoFar, query.isError);

  if (display.kind === "hidden") return null;

  return (
    <div ref={ref}>
      <Card className="rounded-xl">
        <CardContent className="flex flex-col gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-label-secondary">
            <IconStar06 className="size-4" aria-hidden />
            Summary · AI generated
          </span>
          {display.kind === "text" ? (
            <p className="text-sm text-label">{display.text}</p>
          ) : display.kind === "timed-out" ? (
            <p className="text-sm text-label-secondary">
              The written summary is taking longer than usual. Check back in a few minutes.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5" aria-label="Writing the summary">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
