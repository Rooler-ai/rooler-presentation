"use client";

import { useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";

import { ASSIGN_PERMISSION, type AssetKind } from "../model/asset-kind";

/**
 * The inline "Assign" of a pool row in a list table, next to its Unassigned
 * pill. Hidden without `<kind>:assign`; the click never reaches the row.
 */
export function PoolAssignButton({ kind, onClick }: { kind: AssetKind; onClick: () => void }) {
  const canAssign = useCan(ASSIGN_PERMISSION[kind]);
  if (!canAssign) return null;
  return (
    <Button
      type="button"
      variant="outline"
      className="h-6 shrink-0 rounded-md px-2 text-xs"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      Assign
    </Button>
  );
}
