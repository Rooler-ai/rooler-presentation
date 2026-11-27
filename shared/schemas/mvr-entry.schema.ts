import { z } from "zod";

import { isBeforeIsoDate, isFutureIsoDate } from "./iso-date-text";
import { optionalUsStateSchema } from "./us-state";

import { companyUuidSchema } from "@/shared/tenancy/company-uuid-schema";

/** `POST /safety/ticket-files` refuses anything over 25 MB. */
export const MVR_REPORT_MAX_BYTES = 25 * 1024 * 1024;
/** `MvrEntry.convictions` `maxItems`. */
export const MVR_CONVICTIONS_MAX = 50;

/** `led_to_license_action` as a select: `unknown` sends `null`. */
export const MVR_LICENSE_ACTION_VALUES = ["unknown", "yes", "no"] as const;

/** What the MVR says about the license: not stated (`null`), valid (`true`) or not valid (`false`). */
export const MVR_LICENSE_STATUS_VALUES = ["not_stated", "valid", "not_valid"] as const;

/** The four boxes a clean MVR needs before it releases holds (counsel Q8). */
export const MVR_CHECK_KEYS = [
  "license_valid",
  "class_and_endorsements",
  "medical_current",
  "no_withdrawals",
] as const;

/** `license_kind` as a select: `unset` = don't record it (sends nothing). */
export const MVR_LICENSE_KIND_VALUES = ["unset", "cdl", "regular"] as const;

/** The report-state select's "the licensing state" choice (sends nothing; the server defaults it). */
export const MVR_REPORT_STATE_LICENSING = "licensing";

/** One conviction as the MVR lists it (`MvrConviction`). Dates are `YYYY-MM-DD`, `""` = empty. */
export const mvrConvictionRowSchema = z
  .object({
    offense_on: z
      .string()
      .min(1, "Enter the violation date.")
      .refine((value) => !isFutureIsoDate(value), "The violation date can't be in the future."),
    conviction_on: z
      .string()
      .refine((value) => !isFutureIsoDate(value), "The conviction date can't be in the future."),
    state: optionalUsStateSchema(),
    citation_number: z.string().trim().max(60, "Keep the ticket number to 60 characters."),
    offense_text: z
      .string()
      .trim()
      .min(1, "Enter the violation as the MVR writes it.")
      .max(255, "Keep it under 255 characters."),
    speed_over_mph: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,3}$/.test(value), "Enter whole mph over the limit.")
      .refine((value) => value === "" || Number(value) <= 150, "Up to 150 mph over."),
    in_cmv: z.boolean(),
    led_to_license_action: z.enum(MVR_LICENSE_ACTION_VALUES),
    /** Hauling placarded hazmat (longer Table 1 periods); sent only when on. */
    hazmat_placarded: z.boolean(),
    /** The row came from "Read the MVR": a new read replaces it. Never sent. */
    from_read: z.boolean(),
  })
  // A conviction follows its violation; `when` keeps the rule on while another field is invalid.
  .superRefine(
    (row, ctx) => {
      if (isBeforeIsoDate(row.conviction_on, row.offense_on)) {
        ctx.addIssue({
          code: "custom",
          path: ["conviction_on"],
          message: "The conviction date comes before the violation date.",
        });
      }
    },
    { when: () => true },
  );

/**
 * "Enter convictions from an MVR" (`POST /safety/citations/from-mvr`, handoff
 * safety 14 §0 + §4). The MVR is uploaded as soon as it is picked
 * (`POST /safety/ticket-files`, purpose `mvr_report`) and the form holds its
 * uuid. Saying the license is valid or not valid needs the file and its date
 * (the backend's "Give the MVR's date and attach it."); valid also needs all
 * four checks ticked. An empty conviction list is allowed — an MVR sent only
 * to release or re-hold.
 */
export const mvrEntryFormSchema = (requireCompany: boolean) =>
  z
    .object({
      company_uuid: companyUuidSchema(requireCompany),
      driver_uuid: z.string().min(1, "Pick the driver."),
      /** The uploaded MVR's uuid; `""` = none attached. */
      report_file_uuid: z.string(),
      report_on: z
        .string()
        .refine((value) => !isFutureIsoDate(value), "The MVR's date can't be in the future."),
      /** A state code, `""` or `MVR_REPORT_STATE_LICENSING` = the licensing state. */
      report_state: z.string(),
      license_kind: z.enum(MVR_LICENSE_KIND_VALUES),
      license_status: z.enum(MVR_LICENSE_STATUS_VALUES),
      mvr_checks: z.object({
        license_valid: z.boolean(),
        class_and_endorsements: z.boolean(),
        medical_current: z.boolean(),
        no_withdrawals: z.boolean(),
      }),
      convictions: z
        .array(mvrConvictionRowSchema)
        .max(MVR_CONVICTIONS_MAX, `One MVR holds at most ${MVR_CONVICTIONS_MAX} convictions.`),
    })
    // `when`: run even while a conviction row is invalid, so the release-holds
    // errors show on the first Save (Zod 4 skips object refinements otherwise).
    .superRefine(
      (values, ctx) => {
        if (values.license_status === "not_stated") return;
        if (!values.report_file_uuid) {
          ctx.addIssue({
            code: "custom",
            path: ["report_file_uuid"],
            message: "Attach the MVR to say what it shows about the license.",
          });
        }
        if (!values.report_on) {
          ctx.addIssue({
            code: "custom",
            path: ["report_on"],
            message: "Enter the MVR's date to say what it shows about the license.",
          });
        }
        if (values.license_status !== "valid") return;
        for (const key of MVR_CHECK_KEYS) {
          if (!values.mvr_checks[key]) {
            ctx.addIssue({
              code: "custom",
              path: ["mvr_checks", key],
              message: "Tick all four to release holds on this MVR.",
            });
          }
        }
      },
      { when: () => true },
    );

export type MvrEntryFormValues = z.infer<ReturnType<typeof mvrEntryFormSchema>>;
export type MvrConvictionRowValues = z.infer<typeof mvrConvictionRowSchema>;
