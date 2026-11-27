/**
 * The driver's previous-employer answers page (`/hiring/pev/{token}`, 49 CFR
 * 391.23(i)): the shapes the backend actually sends (`queries/pev_public`) and
 * the pure wording the page builds from them. The generated `PevPublicAnswer` /
 * `PevPublicPage` are the base; only the accidents and statements (open dicts in
 * the generated client) and the answer's status are narrowed here, and the cast
 * happens in the hook only.
 */
import { z } from "zod";

import type { PevPublicPage } from "@/shared/api/generated/models";

/** One accident an employer reported — the public page gets only these four fields. */
export type PevPublicAccident = {
  occurred_on: string | null;
  city: string | null;
  state: string | null;
  description: string | null;
};

/** A correction request or statement the driver already sent. No file info comes back. */
export type PevPublicStatement = {
  uuid: string;
  kind: PevStatementKind;
  body: string;
  created_at: string | null;
  /** `null` when it was not about one employer. */
  employer_name: string | null;
};

export type PevPublicAnswer = Omit<PevPublicPage["answers"][number], "accidents" | "status"> & {
  status: "answered" | "closed_good_faith";
  accidents: PevPublicAccident[];
};

export type PevReview = Omit<PevPublicPage, "answers" | "statements"> & {
  answers: PevPublicAnswer[];
  statements: PevPublicStatement[];
};

export const PEV_STATEMENT_KINDS = ["correction_request", "rebuttal"] as const;
export type PevStatementKind = (typeof PEV_STATEMENT_KINDS)[number];

export const PEV_STATEMENT_KIND_LABELS: Record<PevStatementKind, string> = {
  correction_request: "Ask for a correction",
  rebuttal: "Add my statement",
};

/** What a sent statement is called in the list. */
export const statementKindTitle = (kind: string): string =>
  kind === "correction_request" ? "Correction request" : "Your statement";

/** Backend `documents_rules`: PDF / JPG / PNG up to 20 MB. */
export const PEV_STATEMENT_MAX_BYTES = 20 * 1024 * 1024;
export const PEV_STATEMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

/** Mirrors `check_statement`: a kind, and at least 10 characters once trimmed (stored up to 5000). */
export const pevStatementSchema = z.object({
  kind: z.enum(PEV_STATEMENT_KINDS, {
    error: "Choose whether you're asking for a correction or adding a statement.",
  }),
  /** "" = not about one employer. */
  pevRequestUuid: z.union([z.literal(""), z.guid()]),
  body: z
    .string()
    .trim()
    .min(10, "Write a sentence or two so we know what to fix or add.")
    .max(5000, "Keep it under 5,000 characters."),
});

export type PevStatementValues = z.infer<typeof pevStatementSchema>;

/** "Dallas, TX", "Dallas", "TX" or null. */
export const accidentPlace = (accident: PevPublicAccident): string | null =>
  [accident.city, accident.state].filter(Boolean).join(", ") || null;

/**
 * The accidents line of an answer. The employer gives a count and, separately,
 * the accidents it described — the count can be larger than the list.
 */
export function accidentsSummary(
  answer: Pick<PevPublicAnswer, "accidents_reported" | "accidents">,
) {
  const listed = answer.accidents.length;
  const reported = answer.accidents_reported ?? listed;
  if (reported === 0 && listed === 0) return "No accidents reported";
  const count = Math.max(reported, listed);
  const head = `${count} accident${count === 1 ? "" : "s"} reported`;
  if (listed === 0) return `${head}, no details given`;
  if (listed < count) return `${head}, ${listed} described`;
  return head;
}

/**
 * Why a request has no answer. Names the try count (email, fax, calls, mail) when
 * the backend sends one; older responses without `tries_made` keep the general wording.
 */
export function goodFaithText(answer: Pick<PevPublicAnswer, "tries_made">): string {
  const tries = answer.tries_made;
  const after =
    typeof tries === "number"
      ? `after ${tries} ${tries === 1 ? "try" : "tries"}`
      : "after repeated tries";
  return `This employer didn't answer ${after}, so the request was closed with a documented good-faith effort. Nothing they said is on file.`;
}
