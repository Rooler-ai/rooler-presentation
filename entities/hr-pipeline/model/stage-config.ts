import { HiringStage } from "@/shared/api/generated/models";

export { HiringStage };

/**
 * The fixed hiring stages a case moves through (backend `HiringStage`), in
 * funnel order. There are no configurable stages and no "lost" rail any more:
 * a closed case keeps its stage and carries `archived_at` instead.
 */
export const HIRING_STAGE_ORDER = [
  HiringStage.lead,
  HiringStage.applicant,
  HiringStage.screening,
  HiringStage.offer,
  HiringStage.onboarding,
  HiringStage.hired,
] as const satisfies readonly HiringStage[];

/** The stages with a time limit (every stage but Hired). */
export const OPEN_HIRING_STAGES = HIRING_STAGE_ORDER.filter(
  (s): s is Exclude<HiringStage, "hired"> => s !== HiringStage.hired,
);

export const HIRING_STAGE_LABEL: Record<HiringStage, string> = {
  lead: "Lead",
  applicant: "Applicant",
  screening: "Screening",
  offer: "Offer",
  onboarding: "Onboarding",
  hired: "Hired",
};

/**
 * The stage name's text colour (Figma 6951:86693): the early stages blue, the
 * checks-and-paperwork stages orange, hired green. Token classes only.
 */
export const HIRING_STAGE_TEXT_CLASS: Record<HiringStage, string> = {
  lead: "text-primary",
  applicant: "text-primary",
  screening: "text-accent-orange",
  offer: "text-accent-orange",
  onboarding: "text-accent-orange",
  hired: "text-accent-green",
};

/** Narrow a stage that the API types as a plain `string` (case reads). */
export const isHiringStage = (value: unknown): value is HiringStage =>
  typeof value === "string" && (HIRING_STAGE_ORDER as readonly string[]).includes(value);

/** The stage's label; an unknown value is shown as the server sent it. */
export const hiringStageLabel = (stage: string | null | undefined): string =>
  stage ? (isHiringStage(stage) ? HIRING_STAGE_LABEL[stage] : stage) : "";

/** Position in the funnel, `-1` for an unknown stage. */
export const hiringStageIndex = (stage: string | null | undefined): number =>
  stage ? (HIRING_STAGE_ORDER as readonly string[]).indexOf(stage) : -1;

/** `to` comes earlier in the funnel than `from` (a move back needs a reason). */
export const isBackwardStageMove = (from: string | null | undefined, to: string): boolean => {
  const a = hiringStageIndex(from);
  const b = hiringStageIndex(to);
  return a >= 0 && b >= 0 && b < a;
};
