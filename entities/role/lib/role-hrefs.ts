/**
 * Route helpers for the role surfaces under Administration › Users. The list
 * (widgets/roles-management), the editor (features/roles) and the Create-new
 * menu all link between these pages, so the `?tab=roles&kind=` contract is
 * spelled out once, here. Every href is app-relative: scope it with
 * `<ScopedLink>` / `useScopedRouter()` so it carries the organization and the
 * company selection.
 */

export type RoleKind = "system" | "custom";

/** Query param the roles list reads its System / Custom switch from. */
export const ROLE_KIND_PARAM = "kind";

/** The switch the list opens on (Figma 4222:65884 has System active). */
export const DEFAULT_ROLE_KIND: RoleKind = "system";

export const isRoleKind = (value: string | null | undefined): value is RoleKind =>
  value === "system" || value === "custom";

const USERS_PATH = "/company-settings/users";

/**
 * The Roles tab, landed on one kind. The default kind carries no param so the
 * canonical URL stays `?tab=roles`.
 */
export const rolesListHref = (kind: RoleKind = DEFAULT_ROLE_KIND) =>
  kind === DEFAULT_ROLE_KIND
    ? `${USERS_PATH}?tab=roles`
    : `${USERS_PATH}?tab=roles&${ROLE_KIND_PARAM}=${kind}`;

/** A role's page — the permission matrix (read-only for system roles). */
export const roleHref = (roleUuid: string) => `${USERS_PATH}/roles/${roleUuid}`;

export const newRoleHref = () => `${USERS_PATH}/roles/new`;
