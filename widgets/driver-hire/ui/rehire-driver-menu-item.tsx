"use client";

import type { ReactNode } from "react";
import { UserCheck } from "lucide-react";

import { useDriverLastEmploymentQuery } from "@/features/drivers";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DropdownMenuItem } from "@/shared/ui/components/dropdown-menu";

export interface RehireDriverMenuItemProps {
  driverUuid: string;
  /** Opens {@link HireDriverDialog} in `rehire` mode, which the page mounts outside the menu. */
  onSelect: () => void;
  /** What the menu says instead when Rehire does not apply (a pool driver never hired). */
  fallback?: ReactNode;
}

/**
 * "Rehire" entry for a POOL driver's ⋮ menu — an ex-employee (they have a past
 * stint) goes back to a company with a new contract and onboarding run. A pool
 * driver who was never hired gets `fallback` instead: Assign is their path,
 * not a hire. Hidden without `driver:rehire`.
 */
export function RehireDriverMenuItem({
  driverUuid,
  onSelect,
  fallback,
}: RehireDriverMenuItemProps) {
  const canRehire = useCan(PERMISSIONS.DRIVER_REHIRE);
  const { data: lastEmployment, isLoading } = useDriverLastEmploymentQuery(driverUuid, canRehire);

  // While the stints load nothing is offered, rather than flashing the
  // fallback at an ex-employee.
  if (canRehire && isLoading) return null;
  if (!canRehire || !lastEmployment) return <>{fallback}</>;

  return (
    <DropdownMenuItem onSelect={onSelect}>
      <UserCheck className="mr-2 h-4 w-4" />
      Rehire
    </DropdownMenuItem>
  );
}
