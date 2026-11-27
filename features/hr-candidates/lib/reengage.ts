import type { ReengageResult } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { getApiErrorDetail, getApiErrorMessage, httpStatusOf } from "@/shared/lib";

import { NOT_REENGAGEABLE_REASONS } from "../model/archive-reasons";

/** The case fields the Re-engage / Restore rules read (`CaseDetailRead` and the list rows carry them). */
export interface ReengageableCase {
  archived_at?: string | null;
  archived_reason?: string | null;
  /** The new case Re-engage opened from this one. */
  reengaged_case_uuid?: string | null;
  /** List rows only: the backend's own answer — wins over the rules below. */
  can_reengage?: boolean;
  can_restore?: boolean;
}

const restoreRule = (hiringCase: ReengageableCase): boolean =>
  hiringCase.archived_at != null && !hiringCase.reengaged_case_uuid;

/**
 * Restore puts an archived case back where it was archived — refused (409)
 * once Re-engage opened a new case from it. A list row says so itself
 * (`can_restore`).
 */
export const canRestoreCase = (hiringCase: ReengageableCase): boolean =>
  hiringCase.can_restore ?? restoreRule(hiringCase);

/**
 * Re-engage opens a new case in Lead from an archived one — after any reason
 * but Duplicate and Do not rehire (the backend's `REENGAGEABLE_REASONS`), and
 * once. A masked reason (`required_check`, a Clearinghouse / drug-test archive
 * read without `drug_test:read`) is re-engageable: the deny set never holds it.
 * A list row says so itself (`can_reengage`).
 */
export const canReengageCase = (hiringCase: ReengageableCase): boolean =>
  hiringCase.can_reengage ??
  (restoreRule(hiringCase) && !NOT_REENGAGEABLE_REASONS.has(hiringCase.archived_reason ?? ""));

const DOCUMENT_WORDS: Record<string, string> = {
  medical_card: "medical card",
};

/** `cdl_front`, `cdl_back`, … read as one "CDL"; other types by name. */
const documentWord = (type: string) =>
  type.startsWith("cdl") ? "CDL" : (DOCUMENT_WORDS[type] ?? type.replace(/_/g, " "));

/**
 * "Their CDL and medical card carried over — accept them on the new case." —
 * the unexpired documents the new case starts from, for a person to accept.
 * `null` when nothing carried over.
 */
export function carriedDocumentsLine(types: readonly string[] | null | undefined): string | null {
  const words = [...new Set((types ?? []).map(documentWord))];
  if (words.length === 0) return null;
  const list =
    words.length === 1
      ? words[0]
      : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  return `Their ${list} carried over — accept ${words.length === 1 ? "it" : "them"} on the new case.`;
}

export interface ReengageToast {
  tone: "success" | "info" | "warning";
  message: string;
  description?: string;
}

/**
 * What the user is told after Re-engage — the new case exists whatever
 * happened to the message, so nothing here is an error: `sent` and `queued`
 * (quiet hours) are a success, `skipped` (no consent, no address) is news,
 * `failed` a warning. The carried documents line follows.
 */
export function reengageToastOf(
  result: Pick<ReengageResult, "status" | "scheduled_for" | "reason" | "carried_documents">,
  name: string,
  formatWhen: (value: string | null | undefined) => string = formatDateTime,
): ReengageToast {
  const opened = `${name} is back in Lead as a new case.`;
  const carried = carriedDocumentsLine(result.carried_documents);
  const withCarried = (text: string) => (carried ? `${text} ${carried}` : text);
  switch (result.status) {
    case "sent":
      return { tone: "success", message: withCarried(`${opened} Message sent.`) };
    case "queued":
      return {
        tone: "success",
        message: withCarried(
          result.scheduled_for
            ? `${opened} The message goes out ${formatWhen(result.scheduled_for)} (quiet hours).`
            : `${opened} The message goes out after quiet hours.`,
        ),
      };
    case "skipped":
      return {
        tone: "info",
        message: opened,
        description: withCarried(
          `No message sent: ${(result.reason?.trim() || "no consent to contact them").replace(/\.$/, "")}.`,
        ),
      };
    case "failed":
      return {
        tone: "warning",
        message: withCarried(
          `${name} is back in Lead as a new case, but the message couldn't be sent.`,
        ),
      };
    default:
      return { tone: "success", message: withCarried(opened) };
  }
}

/**
 * A 409 that means "this case already has a new one" — Re-engage's "Already
 * re-engaged: open the new case", Restore's "This person was re-engaged with a
 * new case…", the same from Snooze / Don't resurface. The toast then offers
 * the new case. Matched on the backend's plain-ASCII sentences.
 */
export function isAlreadyReengagedError(error: unknown): boolean {
  if (httpStatusOf(error) !== 409) return false;
  const message = getApiErrorMessage(error, "");
  return message.startsWith("Already re-engaged") || message.includes("re-engaged with a new case");
}

/**
 * Re-engage's 409 "already has an open hiring case": `detail: {message,
 * open_case_uuid}` — the case to offer instead. `null` for any other error.
 */
export function openCaseUuidOf(error: unknown): string | null {
  if (httpStatusOf(error) !== 409) return null;
  const uuid = getApiErrorDetail(error)?.open_case_uuid;
  return typeof uuid === "string" && uuid ? uuid : null;
}
