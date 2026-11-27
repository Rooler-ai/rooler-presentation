import { PERMISSIONS, type Permission } from "@/shared/rbac";

import type { OwnerScope } from "../model/types";

/**
 * Integrations are two independent permission families (backend, 2026-09-09):
 * `integration:*` guards the shared connections — the ORGANIZATION's and a
 * COMPANY's alike — and `personal_integration:*` guards the user's OWN
 * (calendar, mailbox, Zoom) — every role holds the personal
 * family, so a driver may connect their calendar while never touching the
 * company's ELD. Every action gate must therefore pick the family from the
 * scope being acted on, never assume the company one.
 */
export const integrationPermissionFor = (
  scope: OwnerScope,
  action: "create" | "update" | "delete",
): Permission => {
  if (scope === "user") {
    return {
      create: PERMISSIONS.PERSONAL_INTEGRATION_CREATE,
      update: PERMISSIONS.PERSONAL_INTEGRATION_UPDATE,
      delete: PERMISSIONS.PERSONAL_INTEGRATION_DELETE,
    }[action];
  }
  return {
    create: PERMISSIONS.INTEGRATION_CREATE,
    update: PERMISSIONS.INTEGRATION_UPDATE,
    delete: PERMISSIONS.INTEGRATION_DELETE,
  }[action];
};
