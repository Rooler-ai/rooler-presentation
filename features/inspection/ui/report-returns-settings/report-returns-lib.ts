import type { ReturnPolicyRead } from "@/shared/api/generated/models";
import { US_STATE_OPTIONS } from "@/shared/lib/us-state-options";

/**
 * Pure helpers of Administration › Safety › Roadside report returns: every US
 * state (+ DC) merged with the company's saved answers, and the search / pill
 * filter over them. A state missing from `GET /safety/settings/report-return-policies`
 * hasn't been answered yet.
 */

export type ReportReturnAnswer = "asks" | "does_not_ask" | "unanswered";

export type ReportReturnFilter = "all" | ReportReturnAnswer;

export interface ReportReturnRow {
  stateCode: string;
  stateName: string;
  answer: ReportReturnAnswer;
  agencyName: string;
  agencyEmail: string;
  /** The saved answer, `null` while unanswered. */
  policy: ReturnPolicyRead | null;
}

export const REPORT_RETURN_ANSWER_LABEL: Record<ReportReturnAnswer, string> = {
  asks: "Asks",
  does_not_ask: "Doesn't ask",
  unanswered: "Not answered yet",
};

/** "Texas (TX)" → "Texas". */
const nameFromLabel = (label: string) => label.replace(/\s*\([A-Z]{2}\)$/, "");

const answerOf = (policy: ReturnPolicyRead | undefined): ReportReturnAnswer =>
  policy?.policy === "asks"
    ? "asks"
    : policy?.policy === "does_not_ask"
      ? "does_not_ask"
      : "unanswered";

const toRow = (stateCode: string, stateName: string, policy: ReturnPolicyRead | undefined) => ({
  stateCode,
  stateName,
  answer: answerOf(policy),
  agencyName: policy?.agency_name?.trim() ?? "",
  agencyEmail: policy?.agency_email?.trim() ?? "",
  policy: policy ?? null,
});

/**
 * One row per US state + DC, by name. A saved answer for a code outside the list
 * (the backend also takes Canadian provinces, answered from a close-out) is kept
 * as its own row so nothing saved goes missing.
 */
export const mergeReportReturnRows = (
  policies: readonly ReturnPolicyRead[] | undefined,
): ReportReturnRow[] => {
  const byCode = new Map<string, ReturnPolicyRead>();
  for (const policy of policies ?? []) {
    const code = policy.state_code?.trim().toUpperCase();
    if (code) byCode.set(code, policy);
  }
  const rows: ReportReturnRow[] = US_STATE_OPTIONS.map((option) =>
    toRow(option.value, nameFromLabel(option.label), byCode.get(option.value)),
  );
  const known = new Set(rows.map((row) => row.stateCode));
  for (const [code, policy] of byCode) {
    if (!known.has(code)) rows.push(toRow(code, policy.state_name?.trim() || code, policy));
  }
  return rows.sort((a, b) => a.stateName.localeCompare(b.stateName, "en", { sensitivity: "base" }));
};

/** The search box (state name or code, agency, email) and the answer pill, together. */
export const filterReportReturnRows = (
  rows: readonly ReportReturnRow[],
  { search, filter }: { search: string; filter: ReportReturnFilter },
): ReportReturnRow[] => {
  const needle = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter !== "all" && row.answer !== filter) return false;
    if (!needle) return true;
    return [row.stateName, row.stateCode, row.agencyName, row.agencyEmail].some((value) =>
      value.toLowerCase().includes(needle),
    );
  });
};

/** Row counts for the filter pills. */
export const countReportReturnRows = (
  rows: readonly ReportReturnRow[],
): Record<ReportReturnFilter, number> => {
  const counts: Record<ReportReturnFilter, number> = {
    all: rows.length,
    asks: 0,
    does_not_ask: 0,
    unanswered: 0,
  };
  for (const row of rows) counts[row.answer] += 1;
  return counts;
};
