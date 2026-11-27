"use client";

import { useState } from "react";
import { Trash2, Undo2 } from "lucide-react";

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
import { PayrollRunStatus, type PayrollRunStatus as Status } from "@/shared/api/generated/models";

import {
  PAYROLL_RUN_DELETABLE_STATUSES,
  PAYROLL_RUN_NEXT_TRANSITIONS,
  PAYROLL_RUN_STATUS_CONFIG,
  isPayrollRunRetraction,
} from "../model/status-config";

export interface PayrollRunMoreMenuProps {
  status: Status;
  /** Walk the run back a step (POST /payroll-runs/{id}/status). */
  onRetract: (target: Status) => void;
  /** Soft-delete the run and its settlements. */
  onDelete: () => void;
  isPending?: boolean;
}

/**
 * The run header's "⋮" menu: the rarer, heavier actions — walking the run back
 * to pending, and deleting it — folded away from the forward step ("Mark
 * reviewed", "Mark paid"), which stays a button because it is the usual path.
 *
 * The menu shows only what the run's status and the viewer's permissions allow,
 * and not at all when that leaves nothing.
 */
export function PayrollRunMoreMenu({
  status,
  onRetract,
  onDelete,
  isPending = false,
}: PayrollRunMoreMenuProps) {
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);

  const [retractTarget, setRetractTarget] = useState<Status | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Every step back the run allows: `reviewed` from a paid run, `pending` from
  // a reviewed one.
  const retractions = canUpdate
    ? PAYROLL_RUN_NEXT_TRANSITIONS[status].filter((target) =>
        isPayrollRunRetraction(status, target),
      )
    : [];
  // A run is only deletable while pending — walk it back down first.
  const showDelete = canDelete && PAYROLL_RUN_DELETABLE_STATUSES.includes(status);

  if (retractions.length === 0 && !showDelete) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="More run actions"
            className={toolbarIconButtonClass}
            disabled={isPending}
          >
            <IconDotsVertical className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {retractions.map((target) => (
            <DropdownMenuItem key={target} onSelect={() => setRetractTarget(target)}>
              <Undo2 className="size-4" />
              Retract to {PAYROLL_RUN_STATUS_CONFIG[target].label.toLowerCase()}
            </DropdownMenuItem>
          ))}
          {showDelete ? (
            <>
              {retractions.length > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                <Trash2 className="size-4" />
                Delete run
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={retractTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRetractTarget(null);
        }}
        title={
          retractTarget === null
            ? ""
            : `Retract this run to ${PAYROLL_RUN_STATUS_CONFIG[retractTarget].label.toLowerCase()}?`
        }
        description={
          retractTarget === PayrollRunStatus.pending
            ? "It goes back to a draft: its roster can be edited again, and it stops reading as reviewed for everyone."
            : "It stops reading as paid for everyone. The settlements under it are untouched — recall those separately if the money needs walking back too."
        }
        confirmLabel="Retract"
        pendingLabel="Updating…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          if (retractTarget) onRetract(retractTarget);
          setRetractTarget(null);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this payroll run?"
        description="This soft-deletes the run and every driver settlement attached to it, and cannot be undone from the UI. A run holding a settled or locked statement is refused — recall or unlock those first."
        confirmLabel="Delete run"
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
