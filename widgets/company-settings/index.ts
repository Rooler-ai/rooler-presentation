/**
 * Company settings widget — tenant TMS customization (composition shell).
 * Import from `@/widgets/company-settings` only; avoid deep imports.
 */
export {
  CompanySettingsShell,
  CompanySettingsSection,
  CompanySettingsPlaceholder,
  isCompanySettingsSection,
  type CompanySettingsShellProps,
  type CompanySettingsSectionProps,
  type CompanySettingsSectionValue,
  type CompanySettingsPlaceholderProps,
} from "./ui";
export {
  COMPANY_SETTINGS_NAV_SECTIONS,
  type CompanySettingsNavItem,
  type CompanySettingsNavSection,
} from "./model/nav-sections";
