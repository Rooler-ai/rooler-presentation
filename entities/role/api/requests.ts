/**
 * Thin wrappers over the generated `rbac` client — company-scoped reads only.
 * Custom-role CRUD (writes) lives in `features/roles`.
 */
import { rbacGetRole, rbacListPermissions, rbacListRoles } from "@/shared/api/generated/rbac/rbac";

export const roleEntityApi = {
  list: () => rbacListRoles(),
  detail: (roleUuid: string) => rbacGetRole(roleUuid),
  /** Full closed permission catalog (for the role builder). */
  permissionCatalog: () => rbacListPermissions(),
};
