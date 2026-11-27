import {
  companyConfigurationsPayableMethodsListPayableMethods,
  companyConfigurationsPayableMethodsGetPayableMethod,
  companyConfigurationsPayableMethodsPutPayableMethod,
  companyConfigurationsPayableMethodsDeletePayableMethod,
} from "@/shared/api/generated/company-configurations-payable-methods/company-configurations-payable-methods";
import type {
  PayableMethod,
  PayableMethodsRead,
  PayableMethodsUpsert,
} from "@/shared/api/generated/models";

/**
 * Payable methods are kept per company: the get / put / delete calls name the
 * company (`useSingleCompanyId()` under `RequireSingleCompany`). The list
 * endpoint takes no `company_uuid` — it follows the selection header, which
 * the section's guard pins to one company.
 */
const listPayableMethods = async (): Promise<PayableMethodsRead[]> => {
  return companyConfigurationsPayableMethodsListPayableMethods();
};

const getPayableMethod = async (
  companyUuid: string,
  method: PayableMethod,
): Promise<PayableMethodsRead> => {
  return companyConfigurationsPayableMethodsGetPayableMethod(method, { company_uuid: companyUuid });
};

const putPayableMethod = async (
  companyUuid: string,
  method: PayableMethod,
  data: Omit<PayableMethodsUpsert, "company_uuid">,
): Promise<PayableMethodsRead> => {
  return companyConfigurationsPayableMethodsPutPayableMethod(method, {
    ...data,
    company_uuid: companyUuid,
  });
};

const deletePayableMethod = async (companyUuid: string, method: PayableMethod): Promise<void> => {
  await companyConfigurationsPayableMethodsDeletePayableMethod(method, {
    company_uuid: companyUuid,
  });
};

export const companyPayableMethodsApi = {
  listPayableMethods,
  getPayableMethod,
  putPayableMethod,
  deletePayableMethod,
};
