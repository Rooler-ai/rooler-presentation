// Public API of the tenancy model `/{orgSlug}/<page>?company=<uuid>,<uuid>`:
// the pure core first, then the React layer (provider, hooks, URL sync).
// Edge / proxy code deep-imports the pure modules so it never pulls React.
export {
  ORG_SEGMENT_RESERVED,
  orgSegmentFromPathname,
  parseOrgSegment,
  segmentNamesOrganization,
  type OrgSegment,
} from "./org-segment";
export {
  ALL_COMPANIES,
  COMPANY_PARAM,
  companySelection,
  isCanonicalSelectionParam,
  isSingleCompany,
  parseCompanySelection,
  sanitizeSelection,
  selectionEquals,
  selectionIsAccessible,
  serializeCompanySelection,
  singleCompanyUuid,
  type AccessibleCompanies,
  type CompanySelection,
  type SelectionSource,
} from "./company-selection";
export { parseScopeKey, scopeKey, selectionKey, type ScopeKey } from "./scope-key";
export {
  COMPANY_IDS_HEADER,
  companyRequestOptions,
  scopeHeader,
  type ScopeHeader,
} from "./scope-header";
export { scopedHref, scopedHrefServer, type ServerSearchParams } from "./scoped-href";
export { isScopablePath, resolveScopedHref } from "./resolve-scoped-href";
export {
  parseScopeFromUrl,
  readScopeFromLocation,
  type LocationScope,
} from "./read-scope-from-location";
export { readScopeKeyFromLocation } from "./read-scope-key-from-location";
export {
  LAST_COMPANY_COOKIE,
  parseLastCompany,
  readLastCompany,
  serializeLastCompany,
  writeLastCompanyCookie,
  type CookieReader,
} from "./last-company-cookie";
export { appRelativePathname, selectionHref, selectionReplaceMode } from "./selection-href";
export { replaceCompanySelection, selectionWithoutCompany } from "./replace-company-selection";
export {
  hasCompanyPicker,
  openCompanyPicker,
  registerCompanyPicker,
} from "./company-picker-registry";
export { accessibleCompaniesFromMe } from "./me-companies";
export { jobCompanies, jobSelection, type JobCompanies } from "./job-companies";
export {
  TenancyProvider,
  useOrg,
  useOrgOptional,
  type TenancyOrganization,
} from "./tenancy-context";
export {
  useCompanySelection,
  useKnownAccessibleCompanies,
  useScopedHref,
  useScopeKey,
  useScopeKeyOptional,
  useSelectedCompanyUuids,
  useSetCompanySelection,
  useSingleCompanyId,
  type ScopedHrefBuilder,
} from "./hooks";
export {
  planSelectionSync,
  useCompanySelectionSync,
  type SelectionSyncInput,
  type SelectionSyncPlan,
} from "./use-company-selection-sync";
export {
  companyUuidParams,
  companyUuidToSend,
  isInSelection,
  resolveTargetCompanyUuid,
  TARGET_COMPANY_PARAM,
  withCompanyUuid,
  type TargetCompanyInput,
} from "./company-uuid";
export { COMPANY_REQUIRED_MESSAGE, companyUuidSchema } from "./company-uuid-schema";
export { useTargetCompanyUuid } from "./use-target-company-uuid";
export { useResetOnCompanyChange } from "./use-reset-on-company-change";
export {
  companyChoiceDescription,
  companyChoiceRows,
  needsCompanyChoice,
  RequireSingleCompany,
  type CompanyChoice,
  type CompanyChoiceRow,
} from "./require-single-company";
