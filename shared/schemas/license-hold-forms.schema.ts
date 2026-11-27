import { z } from "zod";

/**
 * Safety › License holds (handoff safety 14 §2): the forms behind a conviction
 * notice signed on paper, a license action Safety records from the state's
 * letter, and "the license is valid again" (proof required). Every value is a
 * string as typed (`""` = not given); the payload builders in
 * `features/safety-license-holds/lib/license-hold-payloads.ts` turn them into
 * the request bodies. The backend still has the last word (its 422 speaks);
 * these only catch the obvious.
 */

/** The license actions a state takes (`LicenseActionReport.action`). */
export const LICENSE_ACTION_KINDS = ["suspended", "revoked", "cancelled", "disqualified"] as const;

/**
 * Proof that ends a hold (`Reinstated.proof`, counsel Q8): the acting state's
 * reinstatement letter, its dated license-status printout, or a clean MVR from
 * the licensing state with every check ticked.
 */
export const REINSTATEMENT_PROOF_KINDS = ["state_letter", "state_status", "mvr"] as const;

/** The four boxes a clean MVR needs (`Reinstated.mvr_checks`): all of them, or it doesn't count. */
export const REINSTATEMENT_MVR_CHECKS = [
  "license_valid",
  "class_and_endorsements",
  "medical_current",
  "no_withdrawals",
] as const;

export const LICENSE_HOLD_NOTE_MAX = 2000;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const requiredDate = (message: string) =>
  z.string().refine((value) => ISO_DATE.test(value), { message });

const optionalDate = z
  .string()
  .refine((value) => value === "" || ISO_DATE.test(value), { message: "Pick a date." });

const requiredFile = (message: string) => z.string().trim().min(1, message);

export interface LicenseHoldReinstatedOptions {
  /** The disqualification's `to_on`: the backend wants the reinstatement after it. */
  afterOn?: string | null;
  /** A lifetime disqualification: only the state's reinstatement letter counts. */
  lifetime?: boolean;
}

/**
 * "Record the license valid again" / "Attach proof of reinstatement" — the
 * same body for a license action (`POST /conviction-notices/{uuid}/reinstated`)
 * and a served disqualification (`POST /cdl-disqualifications/{uuid}/reinstated`).
 * `proof_state` is the state the proof comes from (the backend checks it is
 * the state that acted, or the licensing state for an MVR). With an MVR all
 * four `mvr_checks` must be ticked.
 */
export const licenseHoldReinstatedFormSchema = ({
  afterOn,
  lifetime = false,
}: LicenseHoldReinstatedOptions = {}) =>
  z
    .object({
      reinstated_on: requiredDate("Pick the day the license was valid again."),
      proof: z.enum(REINSTATEMENT_PROOF_KINDS, { message: "Pick the proof." }),
      proof_state: z
        .string()
        .trim()
        .regex(/^[A-Za-z]{2}$/, "Pick the state the proof is from."),
      proof_file_uuid: requiredFile("Attach the letter, the printout or the MVR."),
      mvr_checks: z.object({
        license_valid: z.boolean(),
        class_and_endorsements: z.boolean(),
        medical_current: z.boolean(),
        no_withdrawals: z.boolean(),
      }),
    })
    .superRefine((values, ctx) => {
      if (afterOn && ISO_DATE.test(values.reinstated_on) && values.reinstated_on <= afterOn) {
        ctx.addIssue({
          code: "custom",
          path: ["reinstated_on"],
          message: "Reinstatement comes after the disqualification ends.",
        });
      }
      if (lifetime && values.proof !== "state_letter") {
        ctx.addIssue({
          code: "custom",
          path: ["proof"],
          message:
            "After a lifetime disqualification only the state's reinstatement letter counts.",
        });
      }
      if (values.proof === "mvr") {
        for (const check of REINSTATEMENT_MVR_CHECKS) {
          if (!values.mvr_checks[check]) {
            ctx.addIssue({
              code: "custom",
              path: ["mvr_checks", check],
              message: "Required for a clean MVR.",
            });
          }
        }
      }
    });

export type LicenseHoldReinstatedFormValues = z.infer<
  ReturnType<typeof licenseHoldReinstatedFormSchema>
>;

/** "Record a paper notice" (`POST /conviction-notices/{uuid}/paper`): the signed scan is required. */
export const convictionNoticePaperFormSchema = z
  .object({
    signed_file_uuid: requiredFile("Attach the signed notice."),
    signed_on: optionalDate,
    signed_name: z.string().trim().max(200, "Keep the name to 200 characters."),
    /** "" = not asked / not answered, else "yes" | "no". */
    home_state_told: z.enum(["", "yes", "no"]),
    home_state_told_on: optionalDate,
  })
  .superRefine((values, ctx) => {
    if (values.home_state_told !== "yes" && values.home_state_told_on !== "") {
      ctx.addIssue({
        code: "custom",
        path: ["home_state_told_on"],
        message: "Only when the driver told the home state.",
      });
    }
  });

export type ConvictionNoticePaperFormValues = z.infer<typeof convictionNoticePaperFormSchema>;

/**
 * "Record a license action" (`POST /safety/drivers/{driver_uuid}/license-actions`):
 * the driver, what the state did, and the letter. Dates left blank take the
 * backend's defaults (told today, starting the day told).
 */
export const licenseActionFormSchema = z
  .object({
    driver_uuid: z.string().trim().min(1, "Pick the driver."),
    action: z.enum(LICENSE_ACTION_KINDS, { message: "Pick what the state did." }),
    state: z.string(),
    told_on: optionalDate,
    from_on: optionalDate,
    to_on: optionalDate,
    note: z
      .string()
      .trim()
      .max(LICENSE_HOLD_NOTE_MAX, `Keep the note to ${LICENSE_HOLD_NOTE_MAX} characters.`),
    evidence_file_uuid: z.string(),
  })
  .superRefine((values, ctx) => {
    const start = values.from_on || values.told_on;
    if (values.to_on && start && values.to_on < start) {
      ctx.addIssue({
        code: "custom",
        path: ["to_on"],
        message: "The end comes after the start.",
      });
    }
  });

export type LicenseActionFormValues = z.infer<typeof licenseActionFormSchema>;
