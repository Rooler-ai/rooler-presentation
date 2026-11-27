import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import {
  INSURANCE_COVERAGE_KINDS,
  INSURANCE_COVERAGE_UNSET,
} from "./insurance-coverage-form.schema";

/**
 * An insurance policy above its coverages (handoff 17 §1,
 * `/fleet/insurance/policies`). Every value is a string in the form; empty
 * strings and `INSURANCE_COVERAGE_UNSET` mean "not set"
 * (features/fleet-insurance/lib/policies-form.ts).
 */

/** How a liability coverage states its limit. `split` = bodily injury + property damage. */
export const INSURANCE_LIABILITY_LIMIT_STYLES = [
  "combined_single_limit",
  "each_occurrence",
  "split",
] as const;

/** Kinds whose limit is stated the liability way: combined, per occurrence, or split. */
export const INSURANCE_LIABILITY_KINDS: readonly string[] = [
  "auto_liability",
  "general_liability",
  "non_trucking_liability",
];

const trimmed = z.string().trim();

const email = trimmed.refine(
  (value) => value === "" || z.email().safeParse(value).success,
  "Enter an email address",
);

const money = trimmed.refine(
  (value) => value === "" || /^\d+(\.\d{1,2})?$/.test(value.replace(/,/g, "")),
  "Enter an amount, e.g. 1000000",
);

export const insurancePolicyCoverageFormSchema = z
  .object({
    /** Set when the row already exists on the server (the create form never has one). */
    uuid: z.string().optional(),
    kind: z.enum(INSURANCE_COVERAGE_KINDS, { message: "Pick the kind of coverage" }),
    limit_style: z.enum(INSURANCE_LIABILITY_LIMIT_STYLES),
    limit: money,
    bodily_injury: money,
    property_damage: money,
    deductible: money,
    claims_email: email,
    schedule_type: z.enum([INSURANCE_COVERAGE_UNSET, "listed", "all_owned"]),
    covers_units: z.enum([INSURANCE_COVERAGE_UNSET, "trucks", "trailers", "both"]),
    active: z.boolean(),
    notes: trimmed.max(8000, "Up to 8000 characters"),
  })
  .superRefine((values, ctx) => {
    // The minimum check adds the two only when both are there.
    // Other kinds hide the two fields, and a hidden field must not block Save.
    if (!INSURANCE_LIABILITY_KINDS.includes(values.kind) || values.limit_style !== "split") return;
    if (values.bodily_injury && !values.property_damage) {
      ctx.addIssue({
        code: "custom",
        path: ["property_damage"],
        message: "Enter both amounts, or neither",
      });
    }
    if (values.property_damage && !values.bodily_injury) {
      ctx.addIssue({
        code: "custom",
        path: ["bodily_injury"],
        message: "Enter both amounts, or neither",
      });
    }
  });

export type InsurancePolicyCoverageFormValues = z.infer<typeof insurancePolicyCoverageFormSchema>;

const policyFields = {
  agent_vendor_uuid: z.string(),
  insurer_name: trimmed.max(255, "Up to 255 characters"),
  naic_number: trimmed.max(10, "Up to 10 characters"),
  policy_number: trimmed.max(100, "Up to 100 characters"),
  effective_on: z.string(),
  expires_on: z.string(),
  basis: z.enum([INSURANCE_COVERAGE_UNSET, "scheduled", "reporter"]),
  newly_acquired_days: trimmed.refine(
    (value) => value === "" || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 365),
    "Enter 1 to 365 days",
  ),
  newly_acquired_confirmed: z.boolean(),
  new_unit_block: z.boolean(),
  notice_contact_uuid: z.string(),
  notes: trimmed.max(8000, "Up to 8000 characters"),
};

const termInOrder = (values: { effective_on: string; expires_on: string }) =>
  !values.effective_on || !values.expires_on || values.expires_on >= values.effective_on;
const TERM_ERROR = { path: ["expires_on"], message: "The policy can't expire before it starts" };

/** The create form: a required insurer vendor and at least one coverage. */
export const insurancePolicyCreateFormSchema = z
  .object({
    ...policyFields,
    company_uuid: companyUuidSchema(false),
    insurer_vendor_uuid: z.string().min(1, "Pick the insurer"),
    coverages: z.array(insurancePolicyCoverageFormSchema).min(1, "Add at least one coverage"),
  })
  .refine(termInOrder, TERM_ERROR);

export type InsurancePolicyCreateFormValues = z.infer<typeof insurancePolicyCreateFormSchema>;

/**
 * The detail page's edit form. The insurer stays optional here: a policy
 * prefilled from FMCSA or a document has none until a person picks it, and
 * that must not block editing its other fields.
 */
export const insurancePolicyEditFormSchema = z
  .object({ ...policyFields, insurer_vendor_uuid: z.string() })
  .refine(termInOrder, TERM_ERROR);

export type InsurancePolicyEditFormValues = z.infer<typeof insurancePolicyEditFormSchema>;

/** The quick "add a missing vendor" form (`POST /vendors`). */
export const insurancePolicyVendorFormSchema = z.object({
  name: trimmed.min(1, "Name is required").max(255, "Up to 255 characters"),
  email,
  phone: trimmed.max(50, "Up to 50 characters"),
});

export type InsurancePolicyVendorFormValues = z.infer<typeof insurancePolicyVendorFormSchema>;
