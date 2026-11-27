import type { ScreeningBoardRead } from "@/shared/api/generated/models";

import type {
  CandidateScoreDeduction,
  CandidateScoreSource,
  CandidateScoreView,
} from "../model/candidate-score-view";
import { passMarkOf, reviewDeductions } from "./screening-board";

/**
 * Pure mapping of the hiring score the candidate header shows before hire onto
 * the pill's view model (`CandidateScoreView`). The screening board's
 * `hiring_score_detail` is an untyped dict in the spec; its shape is what
 * `app/hr/hiring/services/hiring_rules.case_hiring_score` writes:
 * `{sources: {mvr?, psp?}, weights: {mvr?, psp?}, pass_mark, rules_version,
 * missing?: string[], score?}` — `sources` / `weights` name only the checks the
 * pipeline enables, with the configured weights (not shared out).
 *
 * After hire the header shows the driver safety score, mapped by
 * `driverSafetyScoreView` in `@/entities/driver-safety-score`.
 */

const round1 = (value: number) => Math.round(value * 10) / 10;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const byWorstFirst = (a: CandidateScoreDeduction, b: CandidateScoreDeduction) =>
  a.points - b.points;

// ── before hire: the hiring score ─────────────────────────────────────────────

const HIRING_SOURCE_LABELS: Record<string, string> = { mvr: "MVR", psp: "PSP report" };
/** The order `case_hiring_score` walks the checks in. */
const HIRING_SOURCE_ORDER = ["mvr", "psp"];

/**
 * The hiring score's pill and card, or null when there is nothing to show —
 * no detail yet (no review has run) or no scored check is enabled.
 * Deductions are the checks' review deductions scaled by the check's share,
 * so they read in points of the overall score like the safety card's.
 */
export function hiringScoreView(board: ScreeningBoardRead): CandidateScoreView | null {
  const detail = board.hiring_score_detail;
  if (!isRecord(detail) || !isRecord(detail.weights)) return null;

  const configured = detail.weights;
  const keys = Object.keys(configured).sort(
    (a, b) =>
      (HIRING_SOURCE_ORDER.indexOf(a) + 1 || 99) - (HIRING_SOURCE_ORDER.indexOf(b) + 1 || 99),
  );
  if (keys.length === 0) return null;

  const weightOf = (key: string) => {
    const weight = configured[key];
    return typeof weight === "number" && weight > 0 ? weight : 0;
  };
  const total = keys.reduce((sum, key) => sum + weightOf(key), 0);
  const scores = isRecord(detail.sources) ? detail.sources : {};
  const checkOf = (key: string) => board.checks.find((check) => check.check_type === key);
  const labelOf = (key: string) =>
    HIRING_SOURCE_LABELS[key] ?? checkOf(key)?.label ?? key.toUpperCase();

  const sources: CandidateScoreSource[] = keys.map((key) => {
    const check = checkOf(key);
    const score = scores[key];
    return {
      key,
      label: labelOf(key),
      weight: total > 0 ? weightOf(key) / total : 0,
      score: typeof score === "number" ? score : null,
      detail: check?.latest_review?.summary ?? check?.summary ?? null,
    };
  });

  const deductions = sources
    .flatMap((source) => {
      const review = checkOf(source.key)?.latest_review;
      if (source.score === null || !review) return [];
      return reviewDeductions(review).map((deduction, index) => ({
        id: `${source.key}-${index}`,
        summary: deduction.label,
        sourceLabel: source.label,
        points: round1(deduction.points * source.weight),
      }));
    })
    .sort(byWorstFirst);

  const missing = (Array.isArray(detail.missing) ? detail.missing : [])
    .filter((key): key is string => typeof key === "string")
    .map((key) => {
      const check = checkOf(key);
      return { key, label: labelOf(key), status: check?.uuid ? check.status_label : null };
    });

  const score = typeof board.hiring_score === "number" ? board.hiring_score : null;
  const passMark = passMarkOf(board);
  const rating =
    score === null || passMark === null ? null : score >= passMark ? "Passes" : "Below pass mark";

  const reviewedAt = keys
    .map((key) => checkOf(key)?.latest_review?.created_at)
    .filter((at): at is string => Boolean(at))
    .sort()
    .at(-1);

  const shares = sources
    .map((source) => `${source.label} counts ${Math.round(source.weight * 100)}%`)
    .join(", ");
  const note = [
    `Built from the AI reviews of the reports: ${shares}.`,
    passMark !== null ? `A candidate passes at ${passMark}.` : null,
    "A check turned off for the pipeline drops out and its weight is shared over the rest.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    mode: "hiring",
    title: "Hiring score",
    score,
    rating,
    pendingLabel: "Hiring score pending",
    reason: null,
    updatedAt: reviewedAt ?? null,
    sources,
    deductions,
    missing: score === null ? missing : [],
    note,
  };
}
