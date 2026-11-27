import { z } from "zod";

export const companyFactorFormSchema = z.object({
  name: z.string().trim().min(1, "Required"),
  provider_uuid: z.string().trim(),
  street1: z.string().trim(),
  street2: z.string().trim(),
  city: z.string().trim(),
  state: z.string().trim(),
  zip: z.string().trim(),
  fee: z.string().trim(),
  contract_expiry_date: z.string().trim(),
});

export type CompanyFactorFormValues = z.infer<typeof companyFactorFormSchema>;

export const emptyCompanyFactorFormValues = (): CompanyFactorFormValues => ({
  name: "",
  provider_uuid: "",
  street1: "",
  street2: "",
  city: "",
  state: "",
  zip: "",
  fee: "",
  contract_expiry_date: "",
});
