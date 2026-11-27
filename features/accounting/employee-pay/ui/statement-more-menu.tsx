"use client";

import { useState } from "react";
import { Lock, LockOpen, Trash2 } from "lucide-react";

import { ConfirmDialog, toolbarIconButtonClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconDotsVertical } from "@/shared/ui/icons";

export interface StatementMoreMenuProps {
  /** Offer "Lock statement": neither settled nor locked by hand, and the viewer may change it. */
  canLock: boolean;
  /**
   * Offer "Unlock statement": locked by hand. A settled statement is locked by
   * settling and leaves through Recall instead (the backend answers 409 `not_locked`).
   */
  canUnlock: boolean;
  /** Offer "Remove from run": the run is pending and the statement can be changed. */
  canRemove: boolean;
  /** The person's name, for the remove confirmation. */
  name: string;
  /** POST …/lock. The menu closes its dialog. */
  onLock: () => void;
  /** POST …/unlock — the statement stays unsettled. */
  onUnlock: () => void;
  /** Take the statement off its run. */
  onRemove: () => void;
  isPending?: boolean;
}

/**
 * The statement header's "⋮" menu, as a driver settlement's: the rarer actions
 * — Lock / Unlock and Remove from run — kept away from Send / Settle. Each asks
 * in its own dialog; the menu shows only what the viewer may do, and not at all
 * when that is nothing.
 */
export function StatementMoreMenu({
  canLock,
  canUnlock,
  canRemove,
  name,
  onLock,
  onUnlock,
  onRemove,
  isPending = false,
}: StatementMoreMenuProps) {
  const [lockOpen, setLockOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  if (!canLock && !canUnlock && !canRemove) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="More statement actions"
            className={toolbarIconButtonClass}
            disabled={isPending}
          >
            <IconDotsVertical className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {canLock ? (
            <DropdownMenuItem onSelect={() => setLockOpen(true)}>
              <Lock className="size-4" />
              Lock statement
            </DropdownMenuItem>
          ) : null}
          {canUnlock ? (
            <DropdownMenuItem onSelect={() => setUnlockOpen(true)}>
              <LockOpen className="size-4" />
              Unlock statement
            </DropdownMenuItem>
          ) : null}
          {canRemove ? (
            <>
              {canLock || canUnlock ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem variant="destructive" onSelect={() => setRemoveOpen(true)}>
                <Trash2 className="size-4" />
                Remove from run
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={lockOpen}
        onOpenChange={setLockOpen}
        title="Lock this statement?"
        description="Freezes its figures without settling it — pay, charges, advances and settling are refused until it is unlocked. Notes stay open."
        confirmLabel="Lock"
        pendingLabel="Locking…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          onLock();
          setLockOpen(false);
        }}
      />

      <ConfirmDialog
        open={unlockOpen}
        onOpenChange={setUnlockOpen}
        title="Unlock this statement?"
        description="Lifts the freeze so its figures can be changed and it can be settled again. It stays unsettled."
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
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={`Remove ${name} from the run?`}
        description="The month comes off this run and keeps its figures, advances, charges and statement number. It can be put on a run again."
        confirmLabel="Remove"
        variant="destructive"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          onRemove();
          setRemoveOpen(false);
        }}
      />
    </>
  );
}
