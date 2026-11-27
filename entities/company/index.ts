/**
 * Company entity — the form-level company pickers over the auth-me rows.
 * The scope picker (`?company=`) is `widgets/company-selector`; the single
 * RHF field is `CompanyField` in `@/shared/ui`.
 */
export {
  CompanyMultiSelect,
  type CompanyMultiSelectProps,
  type KnownCompany,
} from "./ui/company-multi-select";
export { COMPANY_UUIDS_REQUIRED_MESSAGE, companyUuidsField } from "./model/company-uuids-schema";
