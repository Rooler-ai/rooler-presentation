import { PERMISSIONS, type Permission } from "@/shared/rbac";

import type { CompensationSource } from "./types";

/** What a viewer may do with a source's compensations: list, raise, edit, remove. */
export type CompensationPermissionSet = {
  read: Permission;
  create: Permission;
  update: Permission;
  delete: Permission;
};

const AP_PAYROLL: CompensationPermissionSet = {
  read: PERMISSIONS.AP_PAYROLL_READ,
  create: PERMISSIONS.AP_PAYROLL_CREATE,
  update: PERMISSIONS.AP_PAYROLL_UPDATE,
  delete: PERMISSIONS.AP_PAYROLL_DELETE,
};

/**
 * The permission each source's compensation routes check, per the backend's
 * handoffs: a ticket's `/citations/{uuid}/compensations` is `pay_decision:approve`
 * (Safety 14 — the same right that lists the `charge_driver` action);
 * inspections (Safety 01) and claims (Safety 07) are `ap_payroll:*`; work
 * orders aren't written down and follow the inspections (the same AP route
 * family). The UI hides what the server would refuse — never disables it.
 */
export const COMPENSATION_PERMISSIONS: Record<CompensationSource, CompensationPermissionSet> = {
  citation: {
    read: PERMISSIONS.PAY_DECISION_APPROVE,
    create: PERMISSIONS.PAY_DECISION_APPROVE,
    update: PERMISSIONS.PAY_DECISION_APPROVE,
    delete: PERMISSIONS.PAY_DECISION_APPROVE,
  },
  inspection: AP_PAYROLL,
  claim: AP_PAYROLL,
  work_order: AP_PAYROLL,
};
