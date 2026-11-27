/**
 * Company factoring factors (per-tenant).
 * Import from `@features/factoring-company-factors` only; avoid deep imports.
 */
export { companyFactorsApi, factoringCompanyFactorsKeys, factoringSettingsApi } from "./api";
export {
  useCompanyFactorsListQuery,
  useCompanyFactorQuery,
  useCreateCompanyFactorMutation,
  useUpdateCompanyFactorMutation,
  useDeleteCompanyFactorMutation,
  useSetDefaultCompanyFactorMutation,
  useUploadCompanyFactorLogoMutation,
  useUploadCompanyFactorStampMutation,
  useDeleteCompanyFactorLogoMutation,
  useDeleteCompanyFactorStampMutation,
  useFactoringSettingsQuery,
  useSaveFactoringSettingsMutation,
  type UseCompanyFactorQueryOptions,
} from "./hooks";
export {
  CompanyFactorsSection,
  FactoringDefaultFactorCard,
  type CompanyFactorsSectionProps,
} from "./ui";
export {
  CONTRACT_EXPIRING_SOON_MAX_DAYS,
  formatContractExpiryLabel,
  getContractExpiryCalendarDaysLeft,
  getContractExpiryUiStatus,
  getWorstContractExpiryUiStatus,
  parseContractExpiryDay,
  type ContractExpiryUiStatus,
} from "./lib/contract-expiry-ui";
