import { z } from "zod";

/**
 * Fleet › Insurance › Reports forms (`docs/guides/fleet/05-insurance-notices-and-reports.md`):
 * generating a usage report for a coverage and a period (`POST
 * /fleet/insurance/reports`), emailing one (`POST …/{uuid}/send` — `to` is
 * optional, the coverage's contact / claims email otherwise) and the yearly
 * audit export (`GET /fleet/insurance/audit-export?coverage=&year=`). Dates
 * are ISO `YYYY-MM-DD` ("" = not picked). The server checks the same rules
 * (422 "the period is backwards") and its sentence wins if they drift.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isEmail = (value: string) => z.email().safeParse(value).success;

export const INSURANCE_REPORT_RECIPIENTS_MAX = 20;

/** "a@x.com, b@y.com" / one per line → the trimmed, de-duplicated addresses. */
export const parseReportRecipients = (raw: string): string[] => {
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const email = part.trim();
    if (email !== "") seen.add(email);
  }
  return [...seen];
};

export const insuranceReportGenerateFormSchema = z
  .object({
    coverage_uuid: z.string().trim().min(1, "Choose the coverage."),
    period_start: z.string().trim().min(1, "Choose the first day of the period."),
    period_end: z.string().trim().min(1, "Choose the last day of the period."),
  })
  .superRefine((values, ctx) => {
    for (const key of ["period_start", "period_end"] as const) {
      if (values[key] !== "" && !ISO_DATE.test(values[key])) {
        ctx.addIssue({ code: "custom", path: [key], message: "Enter a valid date." });
      }
    }
    // ISO dates compare as strings.
    if (
      ISO_DATE.test(values.period_start) &&
      ISO_DATE.test(values.period_end) &&
      values.period_end < values.period_start
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["period_end"],
        message: "The period can't end before it starts.",
      });
    }
  });

export type InsuranceReportGenerateFormValues = z.infer<typeof insuranceReportGenerateFormSchema>;

/** Blank = the coverage's notice contact, else its claims email (the server decides). */
export const insuranceReportSendFormSchema = z.object({
  to: z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      const emails = parseReportRecipients(value);
      const invalid = emails.find((email) => !isEmail(email));
      if (invalid) {
        ctx.addIssue({ code: "custom", message: `"${invalid}" isn't a valid email address.` });
      } else if (emails.length > INSURANCE_REPORT_RECIPIENTS_MAX) {
        ctx.addIssue({
          code: "custom",
          message: `Send to ${INSURANCE_REPORT_RECIPIENTS_MAX} addresses at most.`,
        });
      }
    }),
});

export type InsuranceReportSendFormValues = z.infer<typeof insuranceReportSendFormSchema>;

/** The policy year as its starting calendar year (a select's string value, 2000–2100). */
export const insuranceAuditExportFormSchema = z.object({
  coverage_uuid: z.string().trim().min(1, "Choose the coverage."),
  year: z
    .string()
    .trim()
    .min(1, "Choose the policy year.")
    .refine((value) => {
      const year = Number(value);
      return Number.isInteger(year) && year >= 2000 && year <= 2100;
    }, "Choose the policy year."),
});

export type InsuranceAuditExportFormValues = z.infer<typeof insuranceAuditExportFormSchema>;
