"use client";

import { useMemo } from "react";

import { ScoreBreakdown } from "@/shared/ui/score-breakdown";

import { scoreViewBreakdown } from "../lib/score-view-breakdown";
import type { ScoreView } from "../model/score-view";
import { SafetyScoreMissing } from "./safety-score-missing";

/**
 * The safety (or, before hire, the hiring) score's part of the hover card
 * (Figma 5562:82538), drawn by the shared `ScoreBreakdown`: the head with the
 * score and its word, why there is no score yet, what it still waits on
 * (hiring), the sources by the weight they carry now, "Pulling it down", the
 * last 12 months (safety) and the note on how the weights work.
 */
export function SafetyScoreCard({ view }: { view: ScoreView }) {
  const breakdown = useMemo(() => scoreViewBreakdown(view), [view]);
  return (
    <ScoreBreakdown
      view={breakdown}
      beforeSources={<SafetyScoreMissing missing={view.missing} />}
      hideHistory={view.mode === "hiring"}
    />
  );
}
