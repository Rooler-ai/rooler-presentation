import type { CompanyFactorRead } from "@/shared/api/generated/models";

import type { CompanyFactorFormValues } from "./company-factor-form.schema";
import { normalizeUsStateValue } from "@/shared/lib/us-state-options";

export const formatCompanyFactorAddressLine = (f: CompanyFactorRead): string => {
  const parts = [f.street1, f.street2, f.city, f.state, f.zip].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
};

const contractExpiryFromApiToFormField = (iso?: string | null): string => {
  if (!iso) return "";
  const d = iso.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
};

export const companyFactorReadToFormValues = (f: CompanyFactorRead): CompanyFactorFormValues => ({
  name: f.name,
  provider_uuid: f.provider_uuid ?? "",
  street1: f.street1 ?? "",
  street2: f.street2 ?? "",
  city: f.city ?? "",
  state: normalizeUsStateValue(f.state ?? ""),
  zip: f.zip ?? "",
  fee: f.fee ?? "",
  contract_expiry_date: contractExpiryFromApiToFormField(f.contract_expiry_date),
});

export const mapCompanyFactorFormValuesToPayload = (values: CompanyFactorFormValues) => {
  const provider_uuid = values.provider_uuid.trim() === "" ? null : values.provider_uuid.trim();
  const feeRaw = values.fee.trim();
  const fee = feeRaw === "" ? undefined : feeRaw;
  const contract_expiry_date =
    values.contract_expiry_date.trim() === "" ? null : values.contract_expiry_date.trim();
  const stateNorm = normalizeUsStateValue(values.state);
  return {
    provider_uuid,
    name: values.name.trim(),
    street1: values.street1.trim() === "" ? null : values.street1.trim(),
    street2: values.street2.trim() === "" ? null : values.street2.trim(),
    city: values.city.trim() === "" ? null : values.city.trim(),
    state: stateNorm === "" ? null : stateNorm,
    zip: values.zip.trim() === "" ? null : values.zip.trim(),
    fee,
    contract_expiry_date,
  };
};
