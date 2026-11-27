import type { PolicyRead } from "@/shared/api/generated/models";

export interface PolicyActions {
  canEdit: boolean;
  canDelete: boolean;
  canRecordCancellation: boolean;
  canWithdrawCancellation: boolean;
  canRenew: boolean;
  canEditReporting: boolean;
}

/**
 * What the API would accept on this policy, the one place the buttons read
 * (`PolicyRead` has no `actions[]`). It mirrors the guards of
 * `app/fleet/insurance/queries/policies.py` and nothing more; permissions are
 * checked by the caller.
 *
 * - Edit, delete and the reporting setup have no state guard. (Turning reporting
 *   on needs coverages on the policy; the dialog says so, as that depends on the
 *   values typed.)
 * - Recording a notice is refused once the policy is `cancelled` or `expired`.
 *   A notice already pending can be recorded again, which replaces it.
 * - Withdrawing needs a recorded notice, whatever the status.
 * - Renewing is refused once the policy has its next term.
 */
export function policyActions(policy: PolicyRead): PolicyActions {
  return {
    canEdit: true,
    canDelete: true,
    canRecordCancellation: policy.status !== "cancelled" && policy.status !== "expired",
    canWithdrawCancellation: Boolean(policy.cancellation_effective_on),
    canRenew: !policy.replaced_by_uuid,
    canEditReporting: true,
  };
}
