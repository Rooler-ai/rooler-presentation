"use client";

import { useCan } from "@/shared/rbac";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/shared/ui/components/dropdown-menu";
import { IconBuilding07, IconSwitchHorizontal02, IconXCircle } from "@/shared/ui/icons";

import {
  ASSIGN_PERMISSION,
  type AssetKind,
  type AssetRef,
  type AssignmentAction,
} from "../model/asset-kind";

export interface AssignmentMenuItemsProps {
  kind: AssetKind;
  /** `undefined` while the record loads — nothing is offered until its company is known. */
  asset: AssetRef | undefined;
  /** Opens the matching dialog, which the page mounts outside the menu (the dropdown unmounts its content on close). */
  onAction: (action: AssignmentAction, asset: AssetRef) => void;
}

/**
 * The company actions of a detail page's ⋮ menu: a POOL asset offers Assign
 * (Transfer shown disabled with the reason — there is no company to move it
 * from); an assigned one offers Transfer and Unassign. Hidden entirely
 * without `<kind>:assign`.
 */
export function AssignmentMenuItems({ kind, asset, onAction }: AssignmentMenuItemsProps) {
  const canAssign = useCan(ASSIGN_PERMISSION[kind]);
  if (!canAssign || !asset) return null;

  return (
    <>
      <DropdownMenuSeparator />
      {asset.company ? (
        <>
          <DropdownMenuItem onSelect={() => onAction("transfer", asset)}>
            <IconSwitchHorizontal02 className="size-4" aria-hidden />
            Transfer to another company
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => onAction("unassign", asset)}>
            <IconXCircle className="size-4" aria-hidden />
            Unassign to pool
          </DropdownMenuItem>
        </>
      ) : (
        <>
          <DropdownMenuItem onSelect={() => onAction("assign", asset)}>
            <IconBuilding07 className="size-4" aria-hidden />
            Assign to company
          </DropdownMenuItem>
          <DropdownMenuItem disabled className="whitespace-normal">
            <IconSwitchHorizontal02 className="size-4" aria-hidden />
            Transfer — in the pool, use Assign
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}
