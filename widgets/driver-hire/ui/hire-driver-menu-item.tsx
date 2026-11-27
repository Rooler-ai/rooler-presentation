"use client";

import { UserCheck } from "lucide-react";

import { useDriverActiveContractQuery } from "@/features/drivers";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DropdownMenuItem } from "@/shared/ui/components/dropdown-menu";

export interface HireDriverMenuItemProps {
  driverUuid: string;
  /** Opens {@link HireDriverDialog}, which the page mounts outside the menu. */
  onSelect: () => void;
}

/**
 * "Hire" entry for the driver header's ⋮ menu — the exact inverse of Terminate
 * driver: it appears only while the driver has NO active contract, which is
 * when the other two employment actions hide themselves. So the menu always
 * offers one of the two, never both and never neither.
 *
 * The dialog can't live in here: the dropdown unmounts its content on close.
 * The item only raises the intent, same as its neighbours.
 */
export function HireDriverMenuItem({ driverUuid, onSelect }: HireDriverMenuItemProps) {
  // Same query key as the detail page's Contract card, so this reads from cache.
  const { data: contract, isLoading } = useDriverActiveContractQuery(driverUuid);
  const canCreateContract = useCan(PERMISSIONS.DRIVER_CONTRACTS_CREATE);

  // While the contract is still loading nothing is offered, rather than
  // flashing Hire at someone who turns out to be under contract. `isLoading`,
  // not `isPending`: the query is disabled without `driver_contracts:read`,
  // and a disabled query stays pending forever.
  if (!canCreateContract || isLoading || contract?.is_active) return null;

  return (
    <DropdownMenuItem onSelect={onSelect}>
      <UserCheck className="mr-2 h-4 w-4" />
      Hire
    </DropdownMenuItem>
  );
}
