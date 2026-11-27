import type { CandidateListRead } from "@/shared/api/generated/models";
import { hiringStageLabel, type HiringStage } from "@/entities/hr-pipeline";

import { aiCallSummaryOf, cdlSummaryOf, nextActionOf, yourMoveOf } from "../lib/board-fields";
import { candidateInitials } from "../lib/candidate-initials";
import { formatExperienceYears } from "./format-experience";

/**
 * Display-ready row shared by the table and kanban card. Keeps the raw shape
 * available via `raw` for niche cases (e.g. avatar fallbacks) without exposing
 * every nullable field to the columns.
 */
export interface CandidateRow {
  id: string;
  fullName: string;
  initials: string;
  email: string | null;
  phone: string | null;
  position: string | null;
  photoUrl: string | null;
  location: string | null;
  experience: string | null;
  /** The fixed hiring stage; an archived case keeps the stage it was closed in. */
  stage: HiringStage;
  stageLabel: string;
  /** Set = the case is closed (archived). */
  archivedAt: string | null;
  /** The reason's label, already masked by the server ("Did not pass a required check"). */
  archivedReasonLabel: string | null;
  /** we_declined | they_declined | no_response | closed */
  archivedReasonGroup: string | null;
  /** "Archives in N days": the automatic No response archive date, inside the warning window. */
  archivesOn: string | null;
  hiredAt: string | null;
  sourceName: string | null;
  rating: number | null;
  recruiterUuid: string | null;
  recruiterName: string | null;
  referrerName: string | null;
  stageEnteredAt: string | null;
  createdAt: string;
  /**
   * The redesigned board's fields (Figma 6949:111363 / 6949:115911), from the
   * hiring case and the stage (BAC-524, BAC-539). The case ones are empty for a row
   * that isn't a hiring case, or one the member may not read — the cells then
   * show a muted "—" (or hide the piece).
   */
  /** Hiring steps done / total ("2/5"). */
  progress: { done: number; total: number } | null;
  /** The Next step line: the first blocker (title + detail), else the first open step. */
  nextAction: string | null;
  /** The card's "Your move" box: the first blocker owned by the company's team. */
  yourMove: string | null;
  /** "CDL-A · TX · 7 yrs · H" — class · state · years · endorsements. */
  cdlSummary: string | null;
  /** Latest AI screening call, e.g. "Qualified · 6 min" / "No answer" (null until that call ships). */
  aiCallSummary: string | null;
  /** The AI's 2–3 sentence overview of the latest AI call (null until a call has ended). */
  aiCallText: string | null;
  /** The AI call's status — "calling" makes the ⋯ menu's AI call wait. */
  aiCallStatus: string | null;
  /** The current stage's time limit in days for the case's company and position (`null` = none). */
  stageTimeLimitDays: number | null;
  /** Whole days in the current stage, by the server's clock (`null` without an entry time). */
  daysInStage: number | null;
  /** Past the stage's time limit — more than limit × 24h (the server's rule, shared with the KPIs). */
  overTimeLimit: boolean;
  raw: CandidateListRead;
}

const joinLocation = (city: string | null | undefined, state: string | null | undefined) => {
  const a = city?.trim();
  const b = state?.trim();
  if (a && b) return `${a}, ${b}`;
  return a ?? b ?? null;
};

export const mapApiCandidateToRow = (c: CandidateListRead): CandidateRow => ({
  id: c.uuid,
  fullName: c.full_name,
  initials: candidateInitials(c.full_name, c.first_name, c.last_name),
  email: c.email ?? null,
  phone: c.phone ?? null,
  position: c.position ?? null,
  photoUrl: c.photo_url ?? null,
  location: joinLocation(c.location_city, c.state ?? null),
  experience: formatExperienceYears(c.experience_years),
  stage: c.stage,
  stageLabel: hiringStageLabel(c.stage),
  archivedAt: c.archived_at ?? null,
  archivedReasonLabel: c.archived_reason_label ?? null,
  archivedReasonGroup: c.archived_reason_group ?? null,
  archivesOn: c.archives_on ?? null,
  hiredAt: c.hired_at ?? null,
  sourceName: c.source?.name ?? null,
  rating: c.rating ?? null,
  recruiterUuid: c.assigned_recruiter?.uuid ?? null,
  recruiterName: c.assigned_recruiter?.full_name ?? null,
  referrerName: c.referrer?.full_name ?? null,
  stageEnteredAt: c.stage_entered_at ?? null,
  createdAt: c.created_at,
  progress: c.progress ?? null,
  nextAction: nextActionOf(c),
  yourMove: yourMoveOf(c.blockers),
  cdlSummary: cdlSummaryOf(c.cdl),
  aiCallSummary: aiCallSummaryOf(c.ai_call),
  aiCallText: c.ai_call?.summary?.trim() || null,
  aiCallStatus: c.ai_call?.status ?? null,
  stageTimeLimitDays: c.time_limit_days ?? null,
  daysInStage: c.days_in_stage ?? null,
  overTimeLimit: c.over_time_limit ?? false,
  raw: c,
});
