import { z } from "zod";

import { createVendorFormSchema } from "@/shared/schemas";
import { COMPANY_REQUIRED_MESSAGE, companyUuidSchema } from "@/shared/tenancy";

/**
 * The Details step's form = the shared vendor schema plus the company the
 * login is granted access to. A vendor is org-owned, so the company matters
 * only while "Create a login" is on — the backend ignores it otherwise and
 * refuses a login without one under several companies ("An owner-operator
 * login needs the company it is granted access to"). Under one company the
 * `CompanyField` presets the value, so the rule holds without a visible field.
 */
export const vendorDetailsFormSchema = createVendorFormSchema
  .and(z.object({ company_uuid: companyUuidSchema(false) }))
  .superRefine((values, ctx) => {
    if (values.create_login && !values.company_uuid) {
      ctx.addIssue({ code: "custom", path: ["company_uuid"], message: COMPANY_REQUIRED_MESSAGE });
    }
  });

export type VendorDetailsFormValues = z.infer<typeof vendorDetailsFormSchema>;
