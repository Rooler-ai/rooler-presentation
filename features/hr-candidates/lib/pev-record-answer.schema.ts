import { z } from "zod";

import type { PevDrugAlcohol } from "@/shared/api/generated/models";

/** What the backend files as a written answer (documents_rules.check_upload). */
export const PEV_ANSWER_FILE_ACCEPT = "application/pdf,image/jpeg,image/png";
const ANSWER_FILE_TYPES = new Set(PEV_ANSWER_FILE_ACCEPT.split(","));
const ANSWER_FILE_EXTENSIONS = /\.(pdf|jpe?g|png)$/i;
const ANSWER_FILE_MAX_BYTES = 20 * 1024 * 1024;

/** The 49 CFR 40.25(b) questions a job under another DOT agency answers (`DRUG_ALCOHOL_FIELDS`). */
export const PEV_DA_QUESTIONS = [
  { key: "alcohol_tests_0_04_or_higher", label: "Alcohol tests of 0.04 or higher" },
  { key: "verified_positive_drug_tests", label: "Verified positive drug tests" },
  { key: "refusals", label: "Refusals to be tested" },
  { key: "other_violations", label: "Other drug and alcohol rule violations" },
] as const;

export type PevDaQuestionKey = (typeof PEV_DA_QUESTIONS)[number]["key"];

export const PEV_YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const yesNo = z.enum(["", "yes", "no"]);
const toBool = (value: "" | "yes" | "no" | undefined) =>
  value === "yes" ? true : value === "no" ? false : null;

/** The 40.25 answers as the form holds them ("" = not answered yet). */
const drugAlcoholInput = z.object({
  alcohol_tests_0_04_or_higher: yesNo,
  verified_positive_drug_tests: yesNo,
  refusals: yesNo,
  other_violations: yesNo,
  return_to_duty_completed: yesNo,
  details: z.string().max(4000, "Keep the details under 4000 characters.").optional(),
});

/**
 * "Record their answer" (Figma 5602:83965), with the backend's sentences: the
 * dates they confirmed, how many accidents they reported (0 if none), the
 * position they confirmed and who answered (both optional), notes,
 * and their written answer — it goes in the investigation file, so it is
 * required. `drug_alcohol` is there only on a job under another DOT agency
 * (`dot_testing_inquiry`), for a reader with `drug_alcohol_result:read` — see
 * `pevRecordAnswerSchemaFor`.
 */
export const pevRecordAnswerSchema = z.object({
  dates_confirmed: z.string().trim().min(1, "Enter the dates they confirmed."),
  accidents_reported: z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter how many accidents they reported, 0 if none."),
  /** Checked against the application's position by the backend (matches / differs). */
  position_confirmed: z
    .string()
    .trim()
    .max(120, "Keep the position under 120 characters.")
    .optional()
    .transform((s) => s ?? ""),
  answered_by: z
    .string()
    .trim()
    .max(255, "Keep the name under 255 characters.")
    .optional()
    .transform((s) => s ?? ""),
  notes: z
    .string()
    .optional()
    .transform((s) => (s ?? "").trim()),
  file: z
    .custom<File | null>()
    .refine((file) => file instanceof File, {
      message: "Attach their written answer. It goes in the investigation file.",
    })
    .refine(
      (file) =>
        !(file instanceof File) ||
        ANSWER_FILE_TYPES.has(file.type) ||
        ANSWER_FILE_EXTENSIONS.test(file.name),
      { message: "Upload a PDF, JPG or PNG file." },
    )
    .refine((file) => !(file instanceof File) || file.size <= ANSWER_FILE_MAX_BYTES, {
      message: "The file is larger than 20 MB.",
    })
    .refine((file) => !(file instanceof File) || file.size > 0, { message: "The file is empty." })
    .transform((file) => file as File),
  drug_alcohol: drugAlcoholInput.optional(),
});

/**
 * The form's schema for one request: a job under another DOT agency must
 * answer every 40.25 question, and return-to-duty once a violation is
 * reported (the backend's `validate_response`, its sentences).
 */
export const pevRecordAnswerSchemaFor = (needsDrugAlcohol: boolean) =>
  needsDrugAlcohol
    ? pevRecordAnswerSchema.superRefine((values, ctx) => {
        const da = values.drug_alcohol;
        for (const { key } of PEV_DA_QUESTIONS) {
          if (!da?.[key])
            ctx.addIssue({
              code: "custom",
              path: ["drug_alcohol", key],
              message: "Answer every drug and alcohol question.",
            });
        }
        const violation = PEV_DA_QUESTIONS.some(({ key }) => da?.[key] === "yes");
        if (violation && !da?.return_to_duty_completed)
          ctx.addIssue({
            code: "custom",
            path: ["drug_alcohol", "return_to_duty_completed"],
            message: "A violation was reported: say whether return-to-duty was completed.",
          });
      })
    : pevRecordAnswerSchema;

/** The 40.25 answers as the backend takes them (`PevDrugAlcohol`); null when the form had none. */
export const toPevDrugAlcohol = (
  da: PevRecordAnswerValues["drug_alcohol"],
): PevDrugAlcohol | null =>
  da
    ? {
        alcohol_tests_0_04_or_higher: toBool(da.alcohol_tests_0_04_or_higher),
        verified_positive_drug_tests: toBool(da.verified_positive_drug_tests),
        refusals: toBool(da.refusals),
        other_violations: toBool(da.other_violations),
        return_to_duty_completed: toBool(da.return_to_duty_completed),
        details: da.details?.trim() || null,
      }
    : null;

export type PevRecordAnswerInput = z.input<typeof pevRecordAnswerSchema>;
export type PevRecordAnswerValues = z.output<typeof pevRecordAnswerSchema>;

export const PEV_RECORD_ANSWER_DEFAULTS: PevRecordAnswerInput = {
  dates_confirmed: "",
  accidents_reported: "",
  position_confirmed: "",
  answered_by: "",
  notes: "",
  file: null,
};

/** The 40.25 block's blank answers, for a job under another DOT agency. */
export const PEV_DRUG_ALCOHOL_DEFAULTS: NonNullable<PevRecordAnswerInput["drug_alcohol"]> = {
  alcohol_tests_0_04_or_higher: "",
  verified_positive_drug_tests: "",
  refusals: "",
  other_violations: "",
  return_to_duty_completed: "",
  details: "",
};
