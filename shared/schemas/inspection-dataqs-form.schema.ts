import { z } from "zod";

/**
 * §33 DataQs forms (`docs/guides/fleet/01-driver-inspections-matching.md`,
 * "DataQs"): challenging a roadside inspection, then tracking the request
 * staff file by hand. The messages follow the backend's own, so the form and
 * the server say the same thing.
 */

export const DATAQS_REASONS = [
  "eld_transfer_failed",
  "wrong_driver",
  "violation_mismatch",
  "other",
] as const;

/** Sending `reason` makes the explanation required, 20+ characters. */
export const DATAQS_NOTES_MIN = 20;
export const DATAQS_NOTES_MAX = 4000;
export const DATAQS_REQUEST_NUMBER_MAX = 100;
export const DATAQS_OUTCOME_NOTES_MAX = 4000;

/**
 * The reasons that contest specific violations ("he had a log", "it doesn't
 * match"); a wrong driver or "something else" may be about the whole inspection.
 */
const REASONS_NEEDING_VIOLATIONS: readonly string[] = ["eld_transfer_failed", "violation_mismatch"];

/**
 * Whether the reason contests specific violations — on an inspection with no
 * violations to pick the form leaves such a reason out.
 */
export const dataqsReasonNeedsViolations = (reason: string): boolean =>
  REASONS_NEEDING_VIOLATIONS.includes(reason);

/** "Challenge in DataQs" — `POST /safety/inspections/{uuid}/dataqs-draft` with the board's `reason`. */
export const dataqsChallengeFormSchema = z
  .object({
    violation_uuids: z.array(z.string()),
    /** `""` = not chosen yet. */
    reason: z.enum(["", ...DATAQS_REASONS]),
    notes: z
      .string()
      .trim()
      .max(DATAQS_NOTES_MAX, `Keep the explanation to ${DATAQS_NOTES_MAX} characters.`),
  })
  .superRefine((values, ctx) => {
    if (values.reason === "") {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Choose a reason." });
    } else if (dataqsReasonNeedsViolations(values.reason) && values.violation_uuids.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["violation_uuids"],
        message: "Pick the violations to contest.",
      });
    }
    if (values.notes.length < DATAQS_NOTES_MIN) {
      ctx.addIssue({
        code: "custom",
        path: ["notes"],
        message: "Explain what happened in a sentence or two. The agency reads this.",
      });
    }
  });

export type DataqsChallengeFormValues = z.infer<typeof dataqsChallengeFormSchema>;

/** "Mark as filed" — the number DataQs gave; a blank date is stamped today by the server. */
export const dataqsFiledFormSchema = z.object({
  dataqs_request_number: z
    .string()
    .trim()
    .min(1, "Enter the request number DataQs gave you.")
    .max(DATAQS_REQUEST_NUMBER_MAX, "The request number is too long."),
  /** `YYYY-MM-DD`; `""` = today. */
  filed_at: z.string(),
});

export type DataqsFiledFormValues = z.infer<typeof dataqsFiledFormSchema>;

export const DATAQS_OUTCOME_STATUSES = ["under_review", "accepted", "denied", "withdrawn"] as const;

/** "Record the outcome" — accepted / denied / withdrawn stamp `resolved_at` on the server. */
export const dataqsOutcomeFormSchema = z
  .object({
    /** `""` = not chosen yet. */
    status: z.enum(["", ...DATAQS_OUTCOME_STATUSES]),
    outcome_notes: z
      .string()
      .trim()
      .max(DATAQS_OUTCOME_NOTES_MAX, `Keep the notes to ${DATAQS_OUTCOME_NOTES_MAX} characters.`),
  })
  .superRefine((values, ctx) => {
    if (values.status === "") {
      ctx.addIssue({
        code: "custom",
        path: ["status"],
        message: "Choose where the request stands.",
      });
    }
  });

export type DataqsOutcomeFormValues = z.infer<typeof dataqsOutcomeFormSchema>;

/** The narrative, edited while the request is a draft (`draft_text`, as actually filed). */
export const dataqsDraftTextFormSchema = z.object({
  draft_text: z.string().trim().min(1, "The request text can't be empty."),
});

export type DataqsDraftTextFormValues = z.infer<typeof dataqsDraftTextFormSchema>;
