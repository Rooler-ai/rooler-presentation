import {
  factoringProvidersListFactoringProviders,
  factoringProvidersGetFactoringProvider,
} from "@/shared/api/generated/factoring-providers/factoring-providers";
import type {
  FactoringProvidersListFactoringProvidersParams,
  TenantFactoringProviderListResponse,
  TenantFactoringProviderRead,
} from "@/shared/api/generated/models";

const listFactoringProviders = async (
  params: FactoringProvidersListFactoringProvidersParams = {},
): Promise<TenantFactoringProviderListResponse> => {
  return factoringProvidersListFactoringProviders(params);
};

const getFactoringProvider = async (
  provider_uuid: string,
): Promise<TenantFactoringProviderRead> => {
  return factoringProvidersGetFactoringProvider(provider_uuid);
};

export const factoringProvidersApi = {
  listFactoringProviders,
  getFactoringProvider,
};
