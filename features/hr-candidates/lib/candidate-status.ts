import {
  ArchiveReason,
  type AppHrSchemasCandidateCandidateRead as CandidateRead,
  type CaseDetailRead,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

export type CandidateStatusTone = "active" | "hired" | "rejected" | "withdrawn";

export interface CandidateStatus {
  label: string;
  tone: CandidateStatusTone;
  /** What the pill's tooltip says — when and, for an archive, why. */
  detail: string | null;
}

/**
 * An archived case's label and tone by its reason group (`archived_reason_group`):
 * We declined reads "Rejected" in red, They declined "Withdrew", No response and
 * Closed "Archived" — red only for Do not rehire.
 */
const archivedStatus = (
  group: string | null | undefined,
  reason: string | null | undefined,
): Pick<CandidateStatus, "label" | "tone"> => {
  switch (group) {
    case "we_declined":
      return { label: "Rejected", tone: "rejected" };
    case "they_declined":
      return { label: "Withdrew", tone: "withdrawn" };
    default:
      return {
        label: "Archived",
        tone: reason === ArchiveReason.do_not_rehire ? "rejected" : "withdrawn",
      };
  }
};

interface StatusFields {
  stage: string;
  hired_at?: string | null;
  archived_at?: string | null;
  archived_reason?: string | null;
  archived_reason_label?: string | null;
  archived_reason_group?: string | null;
}

/** Shared by the candidate row and the hiring case: they carry the same flag, the note under another name. */
const statusOf = (fields: StatusFields, note: string | null | undefined): CandidateStatus => {
  if (fields.archived_at) {
    const when = `Archived ${formatDate(fields.archived_at)}`;
    // The label is the server's, already masked ("Did not pass a required check").
    const parts = [fields.archived_reason_label, when, note?.trim()];
    return {
      ...archivedStatus(fields.archived_reason_group, fields.archived_reason),
      detail: parts.filter(Boolean).join(" · ") || null,
    };
  }
  if (fields.stage === "hired" || fields.hired_at) {
    return {
      label: "Hired",
      tone: "hired",
      detail: fields.hired_at ? `Hired ${formatDate(fields.hired_at)}` : null,
    };
  }
  return { label: "Active", tone: "active", detail: null };
};

/**
 * Where the candidate stands, for the pill beside the name (Figma 5673:80983):
 * Active through the stages, Hired once hired, and an archived case by its
 * reason group (the case keeps its stage; `archived_at` closes it).
 */
export const candidateStatus = (
  candidate: Pick<
    CandidateRead,
    | "stage"
    | "hired_at"
    | "archived_at"
    | "archived_reason"
    | "archived_reason_label"
    | "archived_reason_group"
    | "archived_note"
  >,
): CandidateStatus => statusOf(candidate, candidate.archived_note);

/** The same pill from the hiring case (`CaseDetailRead`), whose note is `archived_detail`. */
export const caseStatus = (
  hiringCase: Pick<
    CaseDetailRead,
    | "stage"
    | "hired_at"
    | "archived_at"
    | "archived_reason"
    | "archived_reason_label"
    | "archived_reason_group"
    | "archived_detail"
  >,
): CandidateStatus => statusOf(hiringCase, hiringCase.archived_detail);
