import { z } from "zod";

/**
 * The coverage kinds and the "confirm it" step of a coverage filled in from
 * FMCSA (guide 07: `POST …/{uuid}/confirm`). The policy forms are in
 * insurance-policy-form.schema.ts.
 */

/** The select value for "not set" — Radix selects can't hold an empty string. */
export const INSURANCE_COVERAGE_UNSET = "unset";

export const INSURANCE_COVERAGE_KINDS = [
  "auto_liability",
  "cargo",
  "physical_damage",
  "occupational_accident",
  "workers_comp",
  "trailer_interchange",
  "general_liability",
  "non_trucking_liability",
  "excess",
  "other",
] as const;

const trimmed = z.string().trim();

const email = trimmed.refine(
  (value) => value === "" || z.email().safeParse(value).success,
  "Enter an email address",
);

/** Dollars, optionally with cents: "1000", "2,500.50". */
const money = trimmed.refine(
  (value) => value === "" || /^\d+(\.\d{1,2})?$/.test(value.replace(/,/g, "")),
  "Enter an amount, e.g. 2500",
);

/** Confirming a coverage filled in from FMCSA: everything optional, the claims email and deductible are what it usually lacks. */
export const insuranceCoverageConfirmFormSchema = z.object({
  claims_email: email,
  deductible: money,
  insurer_name: trimmed.max(255, "Up to 255 characters"),
  policy_number: trimmed,
  effective_from: trimmed,
  notes: trimmed,
});

export type InsuranceCoverageConfirmFormValues = z.infer<typeof insuranceCoverageConfirmFormSchema>;
