import type { InspectionRead } from "@/shared/api/generated/models";

/*
 * What the dev stand's spec has on an inspection since BAC-476 (delivered
 * 2026-11-04) that the generated client in this checkout may predate: spelled
 * out beside the generated types until a regeneration (`pnpm dev`, CI) carries
 * them — the accessors below hold either way.
 */

/** BAC-481: the driver's clean-inspection bonus; `clean_bonus` is null when the company pays none. */
export interface CleanBonusRead {
  eligible: boolean;
  /** Why not eligible, as a sentence. */
  reason?: string | null;
  /** Null until the bonus decision exists. */
  amount?: string | null;
  /** The pay line, once the decision is approved; `status` is the pay decision's. */
  compensation?: { uuid: string; status: string } | null;
}

/** BAC-478: the one thing to do next — set by hand (`manual`), else the earliest deadline. */
export interface InspectionNextAction {
  /** A calendar day, `yyyy-mm-dd`; null for a step without one. */
  date: string | null;
  text: string | null;
  /** manual | certify_by | state_return | court_date | charge_decision | task */
  source: string;
}

type InspectionReadOnStand = InspectionRead & { clean_bonus?: CleanBonusRead | null };

export const cleanBonusOf = (inspection: InspectionRead): CleanBonusRead | null =>
  (inspection as InspectionReadOnStand).clean_bonus ?? null;

export const nextActionOf = (inspection: InspectionRead): InspectionNextAction | null => {
  const next = inspection.next_action;
  if (!next) return null;
  return { date: next.date?.slice(0, 10) ?? null, text: next.text ?? null, source: next.source };
};
