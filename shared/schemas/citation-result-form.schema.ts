import { z } from "zod";

import { CitationResultOutcome } from "@/shared/api/generated/models";

import { CITATION_OFFENSE_KINDS, isMoneyText } from "./citation-form.schema";

/**
 * Safety › Tickets (handoff 14 §1 "Result"): "Record the result"
 * (`POST /citations/{uuid}/result`). `reduced` needs what the charge became —
 * the backend's own rule, mirrored so the form says it before the round trip.
 */

export type CitationResultOutcomeValue = Exclude<CitationResultOutcome, "pending">;

/**
 * Every result the backend takes but `pending`, which is the absence of one —
 * straight from the generated enum, so a result the backend adds shows up.
 */
export const CITATION_RESULT_OUTCOMES: readonly CitationResultOutcomeValue[] = Object.values(
  CitationResultOutcome,
).filter((value): value is CitationResultOutcomeValue => value !== "pending");

export const CITATION_PAID_BY = ["company", "driver"] as const;

export const citationResultFormSchema = z
  .object({
    /** `""` until chosen; one of `CITATION_RESULT_OUTCOMES`. */
    outcome: z.string(),
    outcome_on: z.string(),
    reduced_to_text: z.string().max(255, "Keep it to 255 characters."),
    reduced_to_kind: z.enum(["", ...CITATION_OFFENSE_KINDS]),
    fine_paid_amount: z.string().refine(isMoneyText, "Enter an amount like 250 or 250.00."),
    /** Court costs paid: a dismissal with costs paid still counts as a conviction (383.5). */
    costs_paid_amount: z.string().refine(isMoneyText, "Enter an amount like 75 or 75.00."),
    paid_by: z.enum(["", ...CITATION_PAID_BY]),
    /** Court papers, receipt or proof of dismissal (purpose `court_proof`); `""` = none. */
    proof_file_uuid: z.string(),
  })
  .superRefine((values, ctx) => {
    if (!(CITATION_RESULT_OUTCOMES as readonly string[]).includes(values.outcome)) {
      ctx.addIssue({ code: "custom", path: ["outcome"], message: "Choose the result." });
    }
    if (values.outcome === "reduced" && !values.reduced_to_text.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["reduced_to_text"],
        message: "Say what the charge was reduced to.",
      });
    }
  });

export type CitationResultFormValues = z.infer<typeof citationResultFormSchema>;

export const CITATION_RESULT_FORM_DEFAULTS: CitationResultFormValues = {
  outcome: "",
  outcome_on: "",
  reduced_to_text: "",
  reduced_to_kind: "",
  fine_paid_amount: "",
  costs_paid_amount: "",
  paid_by: "",
  proof_file_uuid: "",
};
