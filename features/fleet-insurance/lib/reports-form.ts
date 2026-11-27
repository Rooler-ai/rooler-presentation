/**
 * The Reports tab's forms: what the insurer billed, the reconcile decision and
 * the send options. Numbers stay text until the request is built, and a blank
 * one is left out: the backend then keeps what it already has.
 */
import { z } from "zod";

import type { ReconcileIn, ReportBilledIn } from "@/shared/api/generated/models";
import { insuranceReportSendFormSchema } from "@/shared/schemas";

/** The backend's cap on any uploaded file. */
export const REPORT_FILE_MAX_BYTES = 50 * 1024 * 1024;
export const REPORT_FILE_ACCEPT = "application/pdf,image/*,.xlsx,.xls,.csv,.doc,.docx";

const stripCommas = (value: string) => value.replace(/,/g, "");

const isWholeNumber = (value: string) => value === "" || /^\d+$/.test(stripCommas(value));
const isDecimal = (value: string) => value === "" || /^\d+(\.\d+)?$/.test(stripCommas(value));
/** The backend takes a negative amount, which is how a credit invoice reads. */
const isSignedDecimal = (value: string) =>
  value === "" || /^-?\d+(\.\d+)?$/.test(stripCommas(value));

export const reportBilledFormSchema = z
  .object({
    kind: z.enum(["endorsement", "invoice"]),
    file: z.custom<File | null>((value) => value === null || value instanceof File),
    billed_units: z.string().trim().refine(isWholeNumber, "Enter a whole number."),
    billed_miles: z.string().trim().refine(isDecimal, "Enter a number."),
    billed_amount: z.string().trim().refine(isSignedDecimal, "Enter an amount."),
  })
  .superRefine((values, ctx) => {
    if (values.file && values.file.size > REPORT_FILE_MAX_BYTES) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "The file is over 50 MB." });
    }
    if (!values.file && !values.billed_units && !values.billed_miles && !values.billed_amount) {
      ctx.addIssue({
        code: "custom",
        path: ["file"],
        message: "Attach the document or enter at least one number.",
      });
    }
  });

export type ReportBilledFormValues = z.infer<typeof reportBilledFormSchema>;

export const reportBilledFormDefaults = (): ReportBilledFormValues => ({
  kind: "invoice",
  file: null,
  billed_units: "",
  billed_miles: "",
  billed_amount: "",
});

/** The request minus the file, which is uploaded first. */
export function reportBilledBody(
  values: ReportBilledFormValues,
): Omit<ReportBilledIn, "file_uuid"> {
  const orNull = (value: string) => (value === "" ? null : stripCommas(value));
  const units = orNull(values.billed_units);
  return {
    kind: values.kind,
    billed_units: units === null ? null : Number(units),
    billed_miles: orNull(values.billed_miles),
    billed_amount: orNull(values.billed_amount),
  };
}

export const reportReconcileFormSchema = z.object({
  outcome: z.enum(["accepted", "task"]),
  note: z.string().trim().max(4000, "Up to 4,000 characters."),
});

export type ReportReconcileFormValues = z.infer<typeof reportReconcileFormSchema>;

export const reportReconcileBody = (values: ReportReconcileFormValues): ReconcileIn => ({
  outcome: values.outcome,
  note: values.note === "" ? null : values.note,
});

export const reportSendFormSchema = insuranceReportSendFormSchema.extend({
  include_drivers: z.boolean(),
});

export type ReportSendFormValues = z.infer<typeof reportSendFormSchema>;
