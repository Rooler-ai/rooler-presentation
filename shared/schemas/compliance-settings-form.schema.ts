import { z } from "zod";

/**
 * Administration › Safety › Compliance rules (`GET` / `PUT /safety/compliance/settings`,
 * docs/guides/safety/handoff/05-compliance.md). Amounts and rates are typed as
 * strings; `insurance_minimum` "" means the 49 CFR 387.9 minimum for the
 * operation type (`null` on the server). The server does not check
 * `random_rates`' inner shape, so the form does: a 4-digit year once, rates 0–100.
 */
export const COMPLIANCE_OPERATION_TYPE_VALUES = [
  "general_freight",
  "oil_or_hazmat",
  "hazmat_high_risk",
] as const;

export type ComplianceOperationType = (typeof COMPLIANCE_OPERATION_TYPE_VALUES)[number];

const isNumberText = (value: string) => value !== "" && Number.isFinite(Number(value));

const percent = z
  .string()
  .trim()
  .refine((value) => isNumberText(value) && Number(value) >= 0 && Number(value) <= 100, {
    message: "0 to 100",
  });

export const complianceSettingsFormSchema = z.object({
  enforce_dispatch_blocks: z.boolean(),
  operation_type: z.enum(COMPLIANCE_OPERATION_TYPE_VALUES, {
    message: "Pick the operation type",
  }),
  insurance_minimum: z
    .string()
    .trim()
    // 0 would read as "no minimum set" on the server, which falls back to the federal one.
    .refine((value) => value === "" || (isNumberText(value) && Number(value) > 0), {
      message: "An amount above $0, or leave it empty for the federal minimum",
    }),
  random_rates: z
    .array(
      z.object({
        year: z
          .string()
          .trim()
          .regex(/^\d{4}$/, "A 4-digit year"),
        drug: percent,
        alcohol: percent,
      }),
    )
    .superRefine((rows, ctx) => {
      const seen = new Set<string>();
      rows.forEach((row, index) => {
        const year = row.year.trim();
        if (!year) return;
        if (seen.has(year)) {
          ctx.addIssue({
            code: "custom",
            path: [index, "year"],
            message: "This year is listed twice",
          });
        }
        seen.add(year);
      });
    }),
});

export type ComplianceSettingsFormValues = z.infer<typeof complianceSettingsFormSchema>;
