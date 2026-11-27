import { z } from "zod";

import { isUuid } from "@/shared/lib/uuid";

/** The company field's one error — the same words the `RequireSingleCompany` card uses. */
export const COMPANY_REQUIRED_MESSAGE = "Choose a company";

/**
 * Zod fragment for a form's `company_uuid`: a `string` whose empty value is
 * `""` (an RHF default must be a string, never `undefined`, or the field
 * flips from uncontrolled to controlled). `required` → a uuid or "Choose a
 * company"; optional → a uuid or `""` ("Unassigned" in the asset wizards).
 * On submit the value goes through `withCompanyUuid` / `companyUuidParams`,
 * which read `""` as "none".
 */
export const companyUuidSchema = (required: boolean) =>
  required
    ? z.string().refine((value) => isUuid(value), COMPANY_REQUIRED_MESSAGE)
    : z.string().refine((value) => value === "" || isUuid(value), COMPANY_REQUIRED_MESSAGE);
