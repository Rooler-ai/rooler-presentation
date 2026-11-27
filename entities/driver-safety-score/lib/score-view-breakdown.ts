import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";
import { SCORE_BAND_LABEL, type ScoreBreakdownView } from "@/shared/ui/score-breakdown";

import type { ScoreView } from "../model/score-view";

/** "Today, 6:00 AM" → "Updated today, 6:00 AM", so it reads on after "Updated". */
const updatedLine = (iso: string) => {
  const when = formatRelativeDayTime(iso);
  return `Updated ${/^(Today|Yesterday),/.test(when) ? when[0]!.toLowerCase() + when.slice(1) : when}`;
};

/**
 * The pill's `ScoreView` (the safety score, or the candidate's hiring score)
 * as the shared breakdown draws it. The rating stays the view's own word
 * (`band_word` for safety, "Passes" for hiring); the band only colours it.
 */
export function scoreViewBreakdown(view: ScoreView): ScoreBreakdownView {
  const band = view.band ?? null;
  return {
    title: view.title,
    badge: null,
    score: view.score,
    band,
    rating: view.rating ?? (band ? SCORE_BAND_LABEL[band] : null),
    scoreNote: null,
    scoreNoteDetail: null,
    pendingLabel: view.pendingLabel,
    reason: view.reason,
    subtitle: view.updatedAt ? updatedLine(view.updatedAt) : null,
    sources: view.sources.map((source) => ({
      key: source.key,
      label: source.label,
      used: true,
      weight: source.weight * 100,
      score: source.score,
      lost: source.lost ?? null,
      detail: source.detail,
    })),
    pullingDown: view.deductions.map((deduction) => ({
      id: deduction.id,
      text: deduction.summary,
      meta: deduction.sourceLabel,
      points: deduction.points,
      href: null,
    })),
    pullingDownHidden: [],
    projection: [],
    history: view.history ?? [],
    notes: [view.note, ...(view.notes ?? [])],
  };
}
