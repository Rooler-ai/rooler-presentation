"use client";

import { useState } from "react";
import { Lock, LockOpen, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { ConfirmDialog, toolbarIconButtonClass } from "@/shared/ui";
import { IconDotsVertical } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { LockSettlementDialog } from "./lock-settlement-dialog";

export interface SettlementMoreMenuProps {
  /** The settlement is frozen — writes beneath it answer 409. */
  locked: boolean;
  /**
   * Settled lines are locked by settling and leave through Recall, which also
   * reverses the balances they realized — Unlock is offered only for a lock set
   * by hand on an unsettled line.
   */
  settled: boolean;
  /** POST /lock. */
  onLock: () => void;
  /** POST /unlock — the status stays as it is. */
  onUnlock: () => void;
  /** Soft-delete the settlement and its child rows. */
  onDelete: () => void;
  isPending?: boolean;
}

/**
 * The settlement header's "⋮" menu: the rarer, heavier actions — Lock / Unlock
 * and Delete — folded away from the primary Send / Settle cluster. Each item
 * stages in its own dialog; the menu shows only the items the user may take,
 * and not at all when there are none.
 */
export function SettlementMoreMenu({
  locked,
  settled,
  onLock,
  onUnlock,
  onDelete,
  isPending = false,
}: SettlementMoreMenuProps) {
  const canManage = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);

  const [lockOpen, setLockOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const showLock = canManage && !locked;
  const showUnlock = canManage && locked && !settled;
  // Deleting a frozen settlement is refused server-side, and the row is
  // precisely what someone was paid against — so the item goes away rather
  // than sitting there to produce a 409.
  const showDelete = canDelete && !locked;

  if (!showLock && !showUnlock && !showDelete) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="More actions"
            className={toolbarIconButtonClass}
            disabled={isPending}
          >
            <IconDotsVertical className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {showLock ? (
            <DropdownMenuItem onSelect={() => setLockOpen(true)}>
              <Lock className="size-4" />
              Lock settlement
            </DropdownMenuItem>
          ) : null}
          {showUnlock ? (
            <DropdownMenuItem onSelect={() => setUnlockOpen(true)}>
              <LockOpen className="size-4" />
              Unlock settlement
            </DropdownMenuItem>
          ) : null}
          {showDelete ? (
            <>
              {showLock || showUnlock ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                <Trash2 className="size-4" />
                Delete settlement
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <LockSettlementDialog
        open={lockOpen}
        onOpenChange={setLockOpen}
        onConfirm={() => {
          onLock();
          setLockOpen(false);
        }}
        isPending={isPending}
      />

      <ConfirmDialog
        open={unlockOpen}
        onOpenChange={setUnlockOpen}
        title="Unlock this settlement?"
        description="Lifts the freeze so its lines can be edited again. It stays as it is — nothing is recalled and no realized balance is reversed."
        confirmLabel="Unlock"
        pendingLabel="Unlocking…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          onUnlock();
          setUnlockOpen(false);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this settlement?"
        description="This soft-deletes the driver settlement and its child rows (loads, charges, pay lines). It stays out of the run."
        confirmLabel="Delete settlement"
        pendingLabel="Deleting…"
        variant="destructive"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          onDelete();
          setDeleteOpen(false);
        }}
      />
    </>
  );
}
