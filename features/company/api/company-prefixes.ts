import {
  companyConfigurationsPrefixesGetPrefixes,
  companyConfigurationsPrefixesPutPrefixes,
} from "@/shared/api/generated/company-configurations-prefixes/company-configurations-prefixes";
import type { PrefixRead, PrefixUpsert } from "@/shared/api/generated/models";

/**
 * Prefixes are a per-company singleton: every call names the company
 * (`useSingleCompanyId()` under `RequireSingleCompany`) so the "kept per
 * company" 422 cannot fire whatever the selection header says.
 */
const getCompanyPrefixes = async (companyUuid: string): Promise<PrefixRead> => {
  return companyConfigurationsPrefixesGetPrefixes({ company_uuid: companyUuid });
};

const putCompanyPrefixes = async (
  companyUuid: string,
  data: Omit<PrefixUpsert, "company_uuid">,
): Promise<PrefixRead> => {
  return companyConfigurationsPrefixesPutPrefixes({ ...data, company_uuid: companyUuid });
};

export const companyPrefixesApi = {
  getCompanyPrefixes,
  putCompanyPrefixes,
};
