import { z } from "zod";

import { CitationUpdateDisqKind } from "@/shared/api/generated/models";

import { CITATION_SERIOUS_KINDS } from "./citation-form.schema";

/**
 * Safety › Tickets (handoff 14 §1): the two calls a person makes over
 * Rooler's — "Correct the conviction call" (`POST …/conviction-call`) and
 * "Decide: serious violation or not" (`PATCH` `seriousness` + `serious_kind`).
 * Both rules are the backend's: a correction needs a reason (going back to
 * Rooler's call doesn't), and a serious violation names its 383.51 kind.
 */

export const CONVICTION_CALL_CHOICES = ["counts", "does_not_count", "rooler"] as const;

export const convictionCallFormSchema = z
  .object({
    choice: z.enum(CONVICTION_CALL_CHOICES),
    reason: z.string().max(2000, "Keep the reason to 2000 characters."),
  })
  .superRefine((values, ctx) => {
    if (values.choice !== "rooler" && !values.reason.trim()) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Say why you're correcting it." });
    }
  });

export type ConvictionCallFormValues = z.infer<typeof convictionCallFormSchema>;

export const citationSeriousnessFormSchema = z
  .object({
    seriousness: z.enum(["", "serious", "not_serious"]),
    serious_kind: z.enum(["", ...CITATION_SERIOUS_KINDS]),
  })
  .superRefine((values, ctx) => {
    if (!values.seriousness) {
      ctx.addIssue({ code: "custom", path: ["seriousness"], message: "Choose one." });
    }
    if (values.seriousness === "serious" && !values.serious_kind) {
      ctx.addIssue({
        code: "custom",
        path: ["serious_kind"],
        message: "Choose which serious violation it is.",
      });
    }
  });

export type CitationSeriousnessFormValues = z.infer<typeof citationSeriousnessFormSchema>;

/**
 * "Did it lead to a suspension, revocation or cancellation?"
 * (`answer_license_action`, `PATCH led_to_license_action`): a personal-vehicle
 * serious conviction isn't counted until someone answers.
 */
export const licenseActionAnswerFormSchema = z
  .object({ answer: z.enum(["", "yes", "no"]) })
  .superRefine((values, ctx) => {
    if (!values.answer) ctx.addIssue({ code: "custom", path: ["answer"], message: "Choose one." });
  });

export type LicenseActionAnswerFormValues = z.infer<typeof licenseActionAnswerFormSchema>;

/** The 383.51 Table 1 / 3 / 4 offenses a ticket can be (the generated enum, minus null). */
export const CITATION_DISQ_KINDS = Object.values(CitationUpdateDisqKind).filter(
  (value): value is NonNullable<CitationUpdateDisqKind> => value !== null,
);

/** "None of these" in the disqualifying-offense select (Radix forbids an empty item). */
export const CITATION_DISQ_KIND_NONE = "none";

/**
 * The owner's call on the disqualifying offense (`PATCH disq_kind`, editable
 * like seriousness): one of the kinds, or none.
 */
export const citationDisqKindFormSchema = z.object({
  disq_kind: z
    .string()
    .refine(
      (value) =>
        value === CITATION_DISQ_KIND_NONE ||
        (CITATION_DISQ_KINDS as readonly string[]).includes(value),
      "Choose one.",
    ),
});

export type CitationDisqKindFormValues = z.infer<typeof citationDisqKindFormSchema>;
