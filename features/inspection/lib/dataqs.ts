import type {
  DataQsDraftCreate,
  DataQsEvidence,
  DataQsRequestRead,
  DataQsRequestUpdate,
} from "@/shared/api/generated/models";
import type {
  DataqsChallengeFormValues,
  DataqsFiledFormValues,
  DataqsOutcomeFormValues,
} from "@/shared/schemas";

import type { DataQsReason } from "../model/matches";

/**
 * §33 DataQs (`docs/guides/fleet/01-driver-inspections-matching.md`): Rooler
 * drafts the request and packages it as a ZIP; staff file it by hand in
 * DataQs and record the number and the outcome here.
 */

export type DataQsStatusTone = "muted" | "warn" | "info" | "ok" | "bad";

export const DATAQS_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  filed: "Filed",
  under_review: "Under review",
  accepted: "Accepted",
  denied: "Denied",
  withdrawn: "Withdrawn",
};

export const dataqsStatusLabel = (status: string | null | undefined): string =>
  status ? (DATAQS_STATUS_LABEL[status] ?? status) : "—";

const STATUS_TONE: Record<string, DataQsStatusTone> = {
  draft: "muted",
  filed: "info",
  under_review: "warn",
  accepted: "ok",
  denied: "bad",
  withdrawn: "muted",
};

export const dataqsStatusTone = (status: string | null | undefined): DataQsStatusTone =>
  (status && STATUS_TONE[status]) || "muted";

/** Outline pill colours per tone (design tokens). */
export const DATAQS_TONE_PILL_CLASS: Record<DataQsStatusTone, string> = {
  muted: "text-label-secondary",
  info: "border-accent-blue text-accent-blue",
  warn: "border-accent-orange text-accent-orange",
  ok: "border-accent-green text-accent-green",
  bad: "border-accent-red text-accent-red",
};

export const DATAQS_GROUNDS_LABEL: Record<string, string> = {
  wrong_carrier: "Charged to the wrong carrier",
  wrong_driver: "Wrong driver on the inspection",
  violation_not_committed: "The violation didn't happen",
  citation_dismissed: "The citation was dismissed",
  duplicate_inspection: "Duplicate inspection",
  data_entry_error: "Data entry error",
  other: "Something else",
  crash_preventability: "Crash preventability",
  crash_not_reportable: "Crash not reportable",
};

export const dataqsGroundsLabel = (grounds: string | null | undefined): string =>
  grounds ? (DATAQS_GROUNDS_LABEL[grounds] ?? grounds.replaceAll("_", " ")) : "—";

/** The outcomes a person records after filing. */
export const DATAQS_OUTCOME_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "under_review", label: "Under review" },
  { value: "accepted", label: "Accepted" },
  { value: "denied", label: "Denied" },
  { value: "withdrawn", label: "Withdrawn" },
];

export const isDataQsDraft = (request: Pick<DataQsRequestRead, "status">): boolean =>
  request.status === "draft";

/** accepted / denied / withdrawn — `resolved_at` is stamped. */
export const isDataQsResolved = (request: Pick<DataQsRequestRead, "status">): boolean =>
  request.status === "accepted" || request.status === "denied" || request.status === "withdrawn";

/** Newest first (the list already comes so; a fresh draft written into the cache keeps it). */
export const sortDataQsRequests = (requests: readonly DataQsRequestRead[]): DataQsRequestRead[] =>
  [...requests].sort((a, b) =>
    a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0,
  );

/** The required files still missing — the package and filing wait on them. */
export const missingEvidence = (request: Pick<DataQsRequestRead, "missing_evidence">) =>
  request.missing_evidence ?? [];

/** Why the package can't be built yet; null when it can. */
export function dataqsPackageBlocker(
  request: Pick<DataQsRequestRead, "missing_evidence">,
): string | null {
  const missing = missingEvidence(request);
  if (missing.length === 0) return null;
  const names = missing.map((item) => item.name).join(", ");
  return missing.length === 1
    ? `Upload the missing file first: ${names}.`
    : `Upload the missing files first: ${names}.`;
}

/** The text to file: the edited `draft_text`, else the draft's narrative. */
export const dataqsRequestText = (
  request: Pick<DataQsRequestRead, "draft_text" | "draft">,
): string => (request.draft_text?.trim() ? request.draft_text : (request.draft?.narrative ?? ""));

/**
 * "393.47 · 395.8(e)" — the contested violation codes of a request; "" when
 * the request carries no draft to read them from.
 */
export function contestedCodesLine(request: Pick<DataQsRequestRead, "draft">): string {
  if (!request.draft) return "";
  const codes = (request.draft?.contested_violations ?? [])
    .map((violation) => violation.code ?? violation.fmcsa_code)
    .filter((code): code is string => Boolean(code));
  return codes.length > 0 ? codes.join(" · ") : "The whole inspection";
}

/**
 * Whether FMCSA's record lists a contested violation, in words. `null` = no
 * FMCSA record was found.
 */
export function onFmcsaRecordText(onRecord: boolean | null | undefined): string {
  if (onRecord === true) return "On FMCSA's record";
  if (onRecord === false) return "Not on FMCSA's record";
  return "No FMCSA record";
}

/** The board's preset: a violation with the "ELD transfer failed" hint starts on that reason. */
export const defaultDataQsReason = (hint: string | null | undefined): DataQsReason | "" =>
  hint?.trim() ? "eld_transfer_failed" : "";

/** The challenge form → the draft body. Sending `reason` turns on the board's checks. */
export function challengeFormToBody(values: DataqsChallengeFormValues): DataQsDraftCreate {
  return {
    reason: values.reason,
    notes: values.notes.trim(),
    // Empty = an inspection-level request; the server picks the ones that qualify.
    ...(values.violation_uuids.length > 0 ? { violation_uuids: values.violation_uuids } : {}),
  };
}

/** "Mark as filed": a blank date is left out, so the server stamps today. */
export function filedFormToBody(values: DataqsFiledFormValues): DataQsRequestUpdate {
  return {
    status: "filed",
    dataqs_request_number: values.dataqs_request_number.trim(),
    ...(values.filed_at ? { filed_at: values.filed_at } : {}),
  };
}

/** "Record the outcome": accepted / denied / withdrawn stamp `resolved_at` on the server. */
export function outcomeFormToBody(values: DataqsOutcomeFormValues): DataQsRequestUpdate {
  return {
    status: values.status === "" ? null : values.status,
    outcome_notes: values.outcome_notes.trim() || null,
  };
}

/** The outcome form prefilled from where the request stands. */
export function outcomeFormDefaults(
  request: Pick<DataQsRequestRead, "status" | "outcome_notes">,
): DataqsOutcomeFormValues {
  const status = DATAQS_OUTCOME_OPTIONS.some((option) => option.value === request.status)
    ? (request.status as DataqsOutcomeFormValues["status"])
    : "";
  return { status, outcome_notes: request.outcome_notes ?? "" };
}

/** A missing file can be uploaded from here only when the request belongs to a dispute. */
export const canUploadEvidence = (
  request: Pick<DataQsRequestRead, "dispute_uuid">,
  evidence: DataQsEvidence,
): boolean => Boolean(request.dispute_uuid && evidence.key);
