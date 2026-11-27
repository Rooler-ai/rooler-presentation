/**
 * `shared/rbac` — public API. Import from `@/shared/rbac` only;
 * deep imports forbidden. Usage guide: ./README.md.
 */
export {
  PERMISSIONS,
  ROLES,
  ROLE_DESCRIPTIONS,
  type Permission,
  type KnownRole,
  type Role,
} from "./permissions";
export { useCan, canDo, useHasRole, usePermissions } from "./use-can";
export { Can, type CanProps } from "./can";
export { hasAnyPermission } from "./has-any-permission";
export { RequirePermissions, type RequirePermissionsProps } from "./require-permissions";
export { resolveLandingPath } from "./landing";
export {
  COMPANY_SETTINGS_SECTION_PERMISSIONS,
  COMPANY_SETTINGS_ANY_OF,
  resolveCompanySettingsPath,
  type CompanySettingsSectionSlug,
} from "./section-permissions";
export { replaceRobustly } from "./replace-robustly";
