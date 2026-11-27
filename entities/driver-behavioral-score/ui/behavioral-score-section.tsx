"use client";

import { ScoreBreakdown, ScoreUnavailable } from "@/shared/ui/score-breakdown";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { DriverBehavioralScoreState } from "../hooks/use-driver-behavioral-score";

export interface BehavioralScoreSectionProps {
  state: DriverBehavioralScoreState;
}

/**
 * The behavioral tab of the driver's score card: the shared breakdown (score
 * or `--` with its reason, sources by the weight they carry now, "Pulling it
 * down", the projection, 12 months). A pool driver (404) reads that only
 * drivers at a company are scored; a failure reads quietly. The driver's
 * reviews, which feed "Easy to work with", live on the page's HR tab
 * (`DriverHrReviews`).
 */
export function BehavioralScoreSection({ state }: BehavioralScoreSectionProps) {
  switch (state.status) {
    case "hidden":
      return null;
    case "loading":
      return <Skeleton className="h-24 w-full" aria-label="Loading the behavioral score" />;
    case "not-applicable":
      return (
        <ScoreUnavailable
          title="Behavioral score"
          text="Only drivers at a company get a behavioral score."
        />
      );
    case "error":
      return (
        <ScoreUnavailable title="Behavioral score" text="Couldn’t load the behavioral score." />
      );
    case "ready":
      return <ScoreBreakdown view={state.view} />;
  }
}
