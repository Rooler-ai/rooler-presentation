/**
 * Write-side wrappers over the generated `rbac` client. Reads live in
 * `entities/role`. `permissions` in update REPLACES the whole set.
 */
import { rbacCreateRole, rbacDeleteRole, rbacUpdateRole } from "@/shared/api/generated/rbac/rbac";
import type { RoleCreate, RoleUpdate } from "@/shared/api/generated/models";

/* Role REassignment is not here: a member's one organization role changes
   through `PATCH /core/users/{uuid} { role_uuid }`, consumed by features/members
   (`useChangeMemberRoleMutation`). */
export const rolesApi = {
  create: (data: RoleCreate) => rbacCreateRole(data),
  update: (roleUuid: string, data: RoleUpdate) => rbacUpdateRole(roleUuid, data),
  remove: (roleUuid: string) => rbacDeleteRole(roleUuid),
};
