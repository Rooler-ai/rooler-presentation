/**
 * Role entity — read primitives shared across features, plus the hrefs of the
 * role surfaces (list `?tab=roles&kind=`, role page, new role).
 * Custom-role CRUD (writes + editor UI) lives in `features/roles`.
 */
export { useCompanyRolesQuery, type RoleView } from "./hooks/use-company-roles-query";
export { useRoleDetailQuery } from "./hooks/use-role-detail-query";
export {
  usePermissionsCatalogQuery,
  type PermissionGroup,
} from "./hooks/use-permissions-catalog-query";
export { roleEntityKeys } from "./api/query-keys";
export {
  DEFAULT_ROLE_KIND,
  ROLE_KIND_PARAM,
  isRoleKind,
  newRoleHref,
  roleHref,
  rolesListHref,
  type RoleKind,
} from "./lib/role-hrefs";
