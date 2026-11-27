"use client";

import { FileX2 } from "lucide-react";

import { useDriverActiveContractQuery } from "@/features/drivers";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DropdownMenuItem } from "@/shared/ui/components/dropdown-menu";

export interface TerminateDriverMenuItemProps {
  driverUuid: string;
  /** Opens {@link TerminateDriverDialog}, which the page mounts outside the menu. */
  onSelect: () => void;
}

/**
 * "Terminate driver" entry for the driver header's ⋮ menu.
 *
 * The confirmation can't live in here: the dropdown unmounts its content on
 * close, which would take the dialog with it. The item only raises the intent —
 * same split as the neighbouring Reset password and Offboard actions.
 *
 * This is the LIGHT sibling of "Offboard driver": it ends the employment
 * contract and nothing else, where offboarding also opens the exit checklist.
 * Which of the two is canonical is still open (BAC-334) — until the backend
 * answers, `PATCH {status: "terminated"}` is the only path that ends a contract
 * without starting a process, so it gets a real confirmation here.
 *
 * The contracts table's status dropdown still fires that same PATCH unguarded,
 * and that is deliberate, not an oversight: it is the corrections path (fixing
 * a mistyped status), while this is the deliberate one. Do not "fix" it into a
 * confirmation without a decision on BAC-334 first.
 *
 * Without an active contract there is nothing to terminate, so the item is not
 * rendered at all rather than shown disabled — a menu of greyed-out rows
 * explaining why they are greyed out is noise on a driver who simply has no
 * contract yet.
 */
export function TerminateDriverMenuItem({ driverUuid, onSelect }: TerminateDriverMenuItemProps) {
  // Same query key as the detail page's Contract card, so this reads from cache.
  const { data: contract } = useDriverActiveContractQuery(driverUuid);
  const canUpdateContract = useCan(PERMISSIONS.DRIVER_CONTRACTS_UPDATE);

  // `useDriverActiveContractQuery` falls back to the most recent contract when
  // none is active, so the flag — not the presence of a row — is the gate.
  if (!canUpdateContract || !contract?.is_active) return null;

  return (
    <DropdownMenuItem onSelect={onSelect} className="text-destructive focus:text-destructive">
      <FileX2 className="mr-2 h-4 w-4" />
      Terminate driver
    </DropdownMenuItem>
  );
}
