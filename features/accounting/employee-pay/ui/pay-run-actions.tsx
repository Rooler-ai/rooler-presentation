"use client";

import { useState } from "react";
import { Trash2, Undo2 } from "lucide-react";

import { cn } from "@/shared/lib/cn";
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

import {
  EMPLOYEE_PAY_RUN_STATUS_CONFIG,
  nextEmployeePayRunStatus,
  previousEmployeePayRunStatus,
  type EmployeePayRunStatus,
} from "../model/pay-run-status";

const ACTION_LABEL: Record<EmployeePayRunStatus, string> = {
  pending: "Mark as pending",
  reviewed: "Mark reviewed",
  paid: "Mark paid",
};

/**
 * The run's step forward as a button — "Mark reviewed", "Mark paid" — tinted
 * with the status it leads to and staged in a confirm dialog, as on a driver
 * payroll run. Walking the run back is in `PayRunMoreMenu`.
 */
export function PayRunStatusActions({
  status,
  unsettledCount,
  onSelect,
  isPending,
}: {
  status: string;
  /**
   * Statements on the run that are not settled yet. While there are any, "Mark
   * paid" is refused (409 `unsettled_statements`), so the button is off and
   * says why.
   */
  unsettledCount: number;
  onSelect: (target: EmployeePayRunStatus) => void;
  isPending?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const target = nextEmployeePayRunStatus(status);
  if (!target) return null;
  const blockedBy = target === "paid" ? unsettledCount : 0;

  return (
    <>
      {/* The reason sits on a wrapper: a disabled button shows no tooltip of its own. */}
      <span
        className="inline-flex shrink-0"
        title={
          blockedBy > 0
            ? `Settle every statement first — ${blockedBy} ${blockedBy === 1 ? "is" : "are"} not settled yet.`
            : undefined
        }
      >
        <Button
          type="button"
          variant="outline"
          className={cn(
            "h-9 shrink-0 rounded-[10px]",
            EMPLOYEE_PAY_RUN_STATUS_CONFIG[target].textClassName,
          )}
          disabled={isPending || blockedBy > 0}
          onClick={() => setConfirming(true)}
        >
          {ACTION_LABEL[target]}
        </Button>
      </span>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`${ACTION_LABEL[target]}?`}
        description={
          target === "reviewed"
            ? "The figures, advances and charges of its statements can no longer be changed. Statements are still settled one by one."
            : "The run reads as paid for everyone, and its statements can no longer be recalled."
        }
        confirmLabel="Confirm"
        pendingLabel="Updating…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          onSelect(target);
          setConfirming(false);
        }}
      />
    </>
  );
}

/**
 * The run header's "⋮" menu: the rarer, heavier moves — walking the run back a
 * step, and deleting it. Shows only what the status and the viewer's rights
 * allow, and not at all when that leaves nothing.
 */
export function PayRunMoreMenu({
  status,
  settledCount,
  canRetract,
  canDelete,
  onRetract,
  onDelete,
  isPending = false,
}: {
  status: string;
  /** Settled statements on the run — how many a walk back to pending recalls. */
  settledCount: number;
  /** `employee_pay:pay` — a status change either way. */
  canRetract: boolean;
  /** `employee_pay:update`, the run is pending and nothing on it is settled or locked by hand. */
  canDelete: boolean;
  onRetract: (target: EmployeePayRunStatus) => void;
  onDelete: () => void;
  isPending?: boolean;
}) {
  const [retractOpen, setRetractOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const retractTo = canRetract ? previousEmployeePayRunStatus(status) : null;

  if (!retractTo && !canDelete) return null;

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
          {retractTo ? (
            <DropdownMenuItem onSelect={() => setRetractOpen(true)}>
              <Undo2 className="size-4" />
              Retract to {EMPLOYEE_PAY_RUN_STATUS_CONFIG[retractTo].label.toLowerCase()}
            </DropdownMenuItem>
          ) : null}
          {canDelete ? (
            <>
              {retractTo ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                <Trash2 className="size-4" />
                Delete run
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={retractOpen}
        onOpenChange={setRetractOpen}
        title={
          retractTo
            ? `Retract this run to ${EMPLOYEE_PAY_RUN_STATUS_CONFIG[retractTo].label.toLowerCase()}?`
            : ""
        }
        description={
          retractTo === "pending"
            ? `It goes back to a draft: its statements can be edited again. ${
                settledCount > 0
                  ? `${settledCount === 1 ? "The 1 settled statement on it is" : `All ${settledCount} settled statements on it are`} recalled: the ledger entries of their net are removed and their loan installments go back on the balances.`
                  : "Nothing on it is settled, so nothing is recalled."
              }`
            : "It stops reading as paid for everyone, and its settled statements can be recalled again."
        }
        confirmLabel="Retract"
        pendingLabel="Updating…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          if (retractTo) onRetract(retractTo);
          setRetractOpen(false);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this payroll run?"
        description="The statements on it come off the run; each month keeps its figures, advances, charges and statement number, and can be put on another run."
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
