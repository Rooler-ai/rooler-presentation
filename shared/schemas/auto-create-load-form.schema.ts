import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy/company-uuid-schema";

/** Driver: empty string = not assigned; otherwise a UUID. */
const optionalDriverUuid = z.union([z.literal(""), z.guid()]);

export const autoCreateLoadFormSchema = z.object({
  /** The company the load is created in — `CompanyField`, hidden under one selected company. */
  company_uuid: companyUuidSchema(true),
  // No load number: the extraction reads it off the rate confirmation. The
  // endpoint's own field only exists to override what the document says.
  broker_uuid: z.string().min(1, "Select a broker").guid("Select a broker"),
  primary_driver_uuid: optionalDriverUuid,
  files: z.array(z.any()).min(1, "At least one document is required"),
});

export type AutoCreateLoadFormValues = z.infer<typeof autoCreateLoadFormSchema>;
