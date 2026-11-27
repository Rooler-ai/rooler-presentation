import { z } from "zod";

import { companyUuidSchema, withCompanyUuid } from "@/shared/tenancy";
import type {
  ImportEmailRuleCreate,
  ImportEmailRuleRead,
  ImportEmailRuleUpdate,
} from "@/shared/api/generated/models";

/** Backend accepts email rules only for fuel / toll statements (422 otherwise). */
export const EMAIL_RULE_KINDS = ["fuel", "toll"] as const;

export type EmailRuleKind = (typeof EMAIL_RULE_KINDS)[number];

export const emailRuleFormSchema = z
  .object({
    // Rules are per company: the one the rule stages its runs into. Preset
    // (hidden field) under one company, a required pick under several; on
    // edit it is the rule's own company and is never sent.
    company_uuid: companyUuidSchema(true),
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(120, "Keep the name under 120 characters"),
    kind: z.enum(EMAIL_RULE_KINDS),
    // Provider is required for fuel/toll rules — the backend carries it onto
    // the staged run so the operator need not remember it.
    provider: z.string().min(1, "Provider is required"),
    is_active: z.boolean(),
    from_contains: z.string(),
    subject_contains: z.string(),
    filename_contains: z.string(),
  })
  .superRefine((values, ctx) => {
    const hasCriterion = [
      values.from_contains,
      values.subject_contains,
      values.filename_contains,
    ].some((value) => value.trim().length > 0);
    if (!hasCriterion) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["from_contains"],
        message: "Fill at least one criterion — sender, subject or filename.",
      });
    }
  });

export type EmailRuleFormValues = z.infer<typeof emailRuleFormSchema>;

const trimOrNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

export const emailRuleToFormValues = (
  rule: ImportEmailRuleRead | null | undefined,
): EmailRuleFormValues => ({
  company_uuid: rule?.company.uuid ?? "",
  name: rule?.name ?? "",
  kind: rule?.kind === "toll" ? "toll" : "fuel",
  provider: rule?.provider ?? "",
  is_active: rule?.is_active ?? true,
  from_contains: rule?.from_contains ?? "",
  subject_contains: rule?.subject_contains ?? "",
  filename_contains: rule?.filename_contains ?? "",
});

/** The rule's own fields — what both the create and the PATCH body carry. */
const ruleFields = (values: EmailRuleFormValues): Omit<ImportEmailRuleCreate, "company_uuid"> => ({
  name: values.name.trim(),
  kind: values.kind,
  provider: values.provider,
  is_active: values.is_active,
  from_contains: trimOrNull(values.from_contains),
  subject_contains: trimOrNull(values.subject_contains),
  filename_contains: trimOrNull(values.filename_contains),
});

/**
 * Create body: the rule's fields plus `company_uuid` when the rule's company
 * is not the page's one company (`singleCompanyId` = `useSingleCompanyId()`) —
 * the backend requires it under several selected companies.
 */
export const emailRuleFormValuesToCreate = (
  values: EmailRuleFormValues,
  singleCompanyId: string | null,
): ImportEmailRuleCreate =>
  withCompanyUuid(ruleFields(values), values.company_uuid, singleCompanyId);

// PATCH re-validates against the merged rule, so the full field set is sent —
// clearing a criterion must reach the server as an explicit null. No
// `company_uuid`: a rule stays in its company.
export const emailRuleFormValuesToUpdate = (values: EmailRuleFormValues): ImportEmailRuleUpdate =>
  ruleFields(values);
