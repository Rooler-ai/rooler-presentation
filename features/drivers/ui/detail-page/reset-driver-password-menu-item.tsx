"use client";

import { KeyRound } from "lucide-react";

import { DropdownMenuItem } from "@/shared/ui/components/dropdown-menu";

export interface ResetDriverPasswordMenuItemProps {
  /** Opens {@link ResetDriverPasswordDialog}, which is mounted outside the menu. */
  onSelect: () => void;
}

/**
 * "Reset password" entry for the driver header's ⋮ menu.
 *
 * The confirmation can't live in here: the dropdown unmounts its content on
 * close, which would take the dialog with it. The item only raises the intent
 * and the page keeps the dialog as its own sibling — the same split the
 * neighbouring Offboard action uses.
 */
export function ResetDriverPasswordMenuItem({ onSelect }: ResetDriverPasswordMenuItemProps) {
  return (
    <DropdownMenuItem onSelect={onSelect}>
      <KeyRound className="mr-2 h-4 w-4" />
      Reset password
    </DropdownMenuItem>
  );
}
