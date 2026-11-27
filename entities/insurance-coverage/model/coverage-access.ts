import type { Permission } from "@/shared/rbac";

/**
 * Who may read the company's coverages (`GET /safety/claims/insurance-policies`):
 * `claim:read` OR `fleet_insurance:read` (backend answer 6). Writes still need
 * `claim:create` / `claim:update` / `claim:delete`. Literals (= `PERMISSIONS.CLAIM_READ`,
 * `PERMISSIONS.FLEET_INSURANCE_READ`) so this pure module doesn't load the RBAC hooks.
 */
export const COVERAGES_READ_PERMISSIONS = [
  "claim:read",
  "fleet_insurance:read",
] as const satisfies readonly Permission[];

/** Any-of over `COVERAGES_READ_PERMISSIONS`; strict — unresolved permissions read as "no". */
export const canReadCoverages = (granted: readonly string[] | undefined): boolean =>
  COVERAGES_READ_PERMISSIONS.some((permission) => granted?.includes(permission) ?? false);
