"use client";

import type { ReactNode } from "react";

import {
  ScoreCardTabs,
  ScorePill,
  ScorePillSkeleton,
  type ScorePillSecondary,
} from "@/shared/ui/score-breakdown";

import type { ScoreView } from "../model/score-view";
import { SafetyScoreCard } from "./safety-score-card";

export interface SafetyScorePillProps {
  view: ScoreView | null | undefined;
  /**
   * A second score the pill carries after a rule ("Behavior 82") — the
   * driver page's behavioral score. Absent on the candidate header.
   */
  secondary?: ScorePillSecondary | null;
  /** The second score's part of the hover card, on its own tab beside the first. */
  children?: ReactNode;
}

/**
 * The header's score (Figma 5562:81896) — the shared `ScorePill`. Before hire
 * it is the hiring score, after hire the driver's safety score
 * (`ScoreView.mode`); with no score yet it reads quietly ("Hiring score
 * pending", "No score yet"). The driver page adds the behavioral score:
 * `secondary` in the pill, `children` in the card, where the two scores are
 * tabs ("Safety 87" | "Behavior 82"). Without a safety view (no permission)
 * the second score, when given, carries the pill alone; with neither, nothing.
 */
export function SafetyScorePill({ view, secondary, children }: SafetyScorePillProps) {
  const second = secondary && children ? { ...secondary, content: children } : null;

  if (!view) {
    if (!second) return null;
    return (
      <ScorePill title={second.title} score={second.score} pendingLabel={`${second.label} --`}>
        {second.content}
      </ScorePill>
    );
  }

  return (
    <ScorePill
      title={view.title}
      score={view.score}
      rating={view.rating}
      pendingLabel={view.pendingLabel}
      secondary={second}
    >
      <ScoreCardTabs
        tabs={[
          {
            key: "main",
            label: view.mode === "hiring" ? "Hiring" : "Safety",
            score: view.score,
            content: <SafetyScoreCard view={view} />,
          },
          ...(second
            ? [{ key: "second", label: second.label, score: second.score, content: second.content }]
            : []),
        ]}
      />
    </ScorePill>
  );
}

/** The pill's place while its score loads — 36px tall, its usual width — so the header doesn't jump. */
export const SafetyScorePillSkeleton = ScorePillSkeleton;
