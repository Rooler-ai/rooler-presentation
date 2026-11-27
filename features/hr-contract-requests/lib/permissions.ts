import type { ContractRequestRead } from "@/shared/api/generated/models";
import { PERMISSIONS } from "@/shared/rbac";

/** What the row's action cell may offer, from the viewer's granted permissions. */
export interface ContractRequestActionGate {
  /** Decline is offered (`…:update` of the row's contract kind). */
  canDecline: boolean;
  /** Approve is offered at all — shown, possibly disabled. */
  showApprove: boolean;
  /** Approve may be pressed. */
  canApprove: boolean;
  /** Why Approve is disabled, for its tooltip; `null` when it isn't. */
  approveBlockedReason: string | null;
}

const HIDDEN: ContractRequestActionGate = {
  canDecline: false,
  showApprove: false,
  canApprove: false,
  approveBlockedReason: null,
};

/**
 * The backend's rules for `/approve` and `/decline`, mirrored so the row never
 * offers a button that answers 403:
 *  - both need `…:update` of the row's contract kind (driver / owner contracts);
 *  - approving new terms also needs `…:create` (a new contract is made);
 *  - approving a DRIVER termination also needs `offboarding:start`.
 * Without update nothing shows; with update but not the extra right, Approve
 * stays visible and disabled with the reason, so a lone Decline makes sense.
 * Only a pending request is decided.
 */
export function contractRequestActionGate(
  request: Pick<ContractRequestRead, "status" | "kind" | "contract_kind">,
  granted: readonly string[] | undefined,
): ContractRequestActionGate {
  if (request.status !== "pending") return HIDDEN;
  const has = (permission: string) => granted?.includes(permission) ?? false;
  const isDriver = request.contract_kind === "driver";

  const update = isDriver
    ? PERMISSIONS.DRIVER_CONTRACTS_UPDATE
    : PERMISSIONS.OWNER_CONTRACTS_UPDATE;
  if (!has(update)) return HIDDEN;

  let approveBlockedReason: string | null = null;
  if (request.kind === "new_terms") {
    const create = isDriver
      ? PERMISSIONS.DRIVER_CONTRACTS_CREATE
      : PERMISSIONS.OWNER_CONTRACTS_CREATE;
    if (!has(create)) {
      approveBlockedReason = `Approving new terms creates a contract — you need permission to create ${isDriver ? "driver" : "owner"} contracts.`;
    }
  } else if (request.kind === "termination" && isDriver) {
    if (!has(PERMISSIONS.OFFBOARDING_START)) {
      approveBlockedReason =
        "Approving a driver's termination starts offboarding — you need permission to start offboarding.";
    }
  }

  return {
    canDecline: true,
    showApprove: true,
    canApprove: approveBlockedReason === null,
    approveBlockedReason,
  };
}
