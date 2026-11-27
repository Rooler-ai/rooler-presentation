import { z } from "zod";

import type { TransactionAssignRequest } from "@/shared/api/generated/models";

/**
 * What files an unassigned fuel / toll row: a company directly, or a unit —
 * the backend then files it under the company that truck / driver was at on
 * the transaction date (422 if the unit sat in the pool that day).
 *
 * Self-contained (zod + generated types only) so it can move to
 * `shared/schemas` once a second slice outside fuel / tolls needs it.
 */
export const ASSIGN_TARGETS = ["company", "truck", "driver"] as const;
export type AssignTarget = (typeof ASSIGN_TARGETS)[number];

export const ASSIGN_TARGET_LABELS: Record<AssignTarget, string> = {
  company: "Company",
  truck: "Truck",
  driver: "Driver",
};

const REQUIRED_MESSAGE: Record<AssignTarget, string> = {
  company: "Choose a company",
  truck: "Choose a truck",
  driver: "Choose a driver",
};

const FIELD: Record<AssignTarget, "company_uuid" | "truck_uuid" | "driver_uuid"> = {
  company: "company_uuid",
  truck: "truck_uuid",
  driver: "driver_uuid",
};

/**
 * One value per target so switching back and forth keeps each pick; only the
 * chosen target's value is validated and sent.
 */
export const assignToCompanySchema = z
  .object({
    target: z.enum(ASSIGN_TARGETS),
    company_uuid: z.string(),
    truck_uuid: z.string(),
    driver_uuid: z.string(),
  })
  .superRefine((values, ctx) => {
    const field = FIELD[values.target];
    if (!values[field]) {
      ctx.addIssue({ code: "custom", path: [field], message: REQUIRED_MESSAGE[values.target] });
    }
  });

export type AssignToCompanyFormValues = z.infer<typeof assignToCompanySchema>;

export const emptyAssignToCompanyValues = (
  companyUuid: string | null = null,
): AssignToCompanyFormValues => ({
  target: "company",
  company_uuid: companyUuid ?? "",
  truck_uuid: "",
  driver_uuid: "",
});

/**
 * Exactly one key: a company, or a unit whose company on the transaction date
 * files the row. Sending a unit AND a company would make the backend check
 * that they agree — a second way to fail the operator never asked for.
 */
export const assignToCompanyBody = (
  values: AssignToCompanyFormValues,
): TransactionAssignRequest => {
  const field = FIELD[values.target];
  return { [field]: values[field] };
};
