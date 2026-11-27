import type { HiringPipelineRulesValues } from "@/shared/schemas";

import type { MvrCountBasis, MvrLimitKey } from "../../../model/types";

type SummaryRules = Pick<
  HiringPipelineRulesValues,
  "mvr_max_age_days" | "mvr_count_basis" | "limits"
>;

/** What one MVR limit group is called in a sentence: singular / plural. */
const GROUP_NOUNS: Record<MvrLimitKey, { one: string; many: string }> = {
  major: { one: "major violation", many: "major violations" },
  suspensions: { one: "suspension or revocation", many: "suspensions or revocations" },
  serious: { one: "serious violation", many: "serious violations" },
  moving: { one: "other moving violation", many: "other moving violations" },
  accidents: { one: "at-fault accident", many: "at-fault accidents" },
};

/** The order the design lists the groups in (most serious first). */
const GROUP_ORDER: readonly MvrLimitKey[] = [
  "major",
  "suspensions",
  "serious",
  "moving",
  "accidents",
];

const BASIS_PHRASE: Record<MvrCountBasis, string> = {
  violation_date: "by its violation date",
  conviction_date: "by its conviction date",
  most_recent: "by its violation or conviction date, whichever is more recent",
};

const isCount = (value: number) => Number.isInteger(value) && value >= 0;

const inLast = (years: number) => (years === 1 ? "in the last year" : `in the last ${years} years`);

/** One limit as a sentence, or `null` while its numbers are incomplete (being typed). */
export const describeMvrLimit = (
  key: MvrLimitKey,
  limit: { max: number; years: number },
): string | null => {
  if (!isCount(limit.max) || !isCount(limit.years) || limit.years < 1) return null;
  const noun = GROUP_NOUNS[key];
  if (limit.max === 0) return `Any ${noun.one} ${inLast(limit.years)}`;
  return `More than ${limit.max} ${limit.max === 1 ? noun.one : noun.many} ${inLast(limit.years)}`;
};

export type MvrBlockedSummary = {
  /** The bullets of "The MVR check is blocked if any of these are true". */
  lines: string[];
  /** The note under them — how violations are counted. */
  note: string;
};

/**
 * The live "The MVR check is blocked if any of these are true" box (Figma 5772:94813),
 * built from the unsaved form values — the backend's `summary.mvr_blocked_summary`
 * describes the saved version only. Incomplete numbers drop their line.
 */
export const buildMvrBlockedSummary = (rules: SummaryRules): MvrBlockedSummary => {
  const lines: string[] = [];
  const age = rules.mvr_max_age_days;
  if (isCount(age) && age >= 1) {
    lines.push(`The record is more than ${age} ${age === 1 ? "day" : "days"} old`);
  }
  for (const key of GROUP_ORDER) {
    const line = describeMvrLimit(key, rules.limits[key]);
    if (line) lines.push(line);
  }
  lines.push("Any disqualifying offense under 49 CFR 391.15");
  return {
    lines,
    note: `Each violation counts once, in its most serious group, ${BASIS_PHRASE[rules.mvr_count_basis]}. Anything else on the record lowers the hiring score instead of blocking.`,
  };
};
