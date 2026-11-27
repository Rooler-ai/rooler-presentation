import { z } from "zod";

import { EmploymentType } from "@/shared/api/generated/models";
import type { EmployeeRead, EmployeeUpdate } from "@/shared/api/generated/models";

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  [EmploymentType.employee]: "Employee",
  [EmploymentType.contractor]: "Contractor",
};

export const employmentTypeLabel = (value: string | null | undefined): string =>
  (EMPLOYMENT_TYPE_LABELS as Record<string, string | undefined>)[value ?? ""] ?? "—";

/** The API's limit on a position (`EmployeeUpdate.job_title`). */
export const JOB_TITLE_MAX_LENGTH = 120;

export const employeeFormSchema = z
  .object({
    job_title: z
      .string()
      .trim()
      .max(JOB_TITLE_MAX_LENGTH, `${JOB_TITLE_MAX_LENGTH} characters at most`),
    hire_date: z.string().trim(),
    employment_type: z.nativeEnum(EmploymentType),
    left_on: z.string().trim(),
    notes: z.string().trim().max(5000),
  })
  .superRefine((values, ctx) => {
    if (values.hire_date && values.left_on && values.left_on < values.hire_date) {
      ctx.addIssue({
        code: "custom",
        path: ["left_on"],
        message: "The last day can't be earlier than the hire date",
      });
    }
  });

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

export const employeeToFormValues = (employee: EmployeeRead): EmployeeFormValues => ({
  job_title: employee.job_title ?? "",
  hire_date: employee.hire_date ?? "",
  employment_type: employee.employment_type ?? EmploymentType.employee,
  left_on: employee.left_on ?? "",
  notes: employee.notes ?? "",
});

/** Only what changed; an emptied field is sent as `null`, which clears it. Nothing changed → `null`. */
export const employeeFormValuesToUpdate = (
  values: EmployeeFormValues,
  employee: EmployeeRead,
): EmployeeUpdate | null => {
  const before = employeeToFormValues(employee);
  const body: EmployeeUpdate = {};
  if (values.job_title !== before.job_title) body.job_title = values.job_title || null;
  if (values.hire_date !== before.hire_date) body.hire_date = values.hire_date || null;
  if (values.employment_type !== before.employment_type) {
    body.employment_type = values.employment_type;
  }
  if (values.left_on !== before.left_on) body.left_on = values.left_on || null;
  if (values.notes !== before.notes) body.notes = values.notes || null;
  return Object.keys(body).length ? body : null;
};

/** Whole months → "2 years 1 month", "8 months", "Less than a month"; nothing → "—". */
export const formatTenure = (months: number | null | undefined): string => {
  if (months === null || months === undefined || months < 0) return "—";
  if (months === 0) return "Less than a month";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (rest) parts.push(`${rest} ${rest === 1 ? "month" : "months"}`);
  return parts.join(" ");
};
