"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconDotsVertical } from "@/shared/ui/icons";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/components/alert-dialog";
import { showApiErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";

import { formatLeaveDate } from "../lib/format";
import { LEAVE_TYPE_LABELS } from "../model/type-config";
import { getLeaveActions } from "../lib/leave-actions";
import type { LeaveRequestRead } from "../model/types";
import {
  useApproveLeaveRequestMutation,
  useRejectLeaveRequestMutation,
} from "../hooks/use-leave-request-mutations";

import type { LeaveDialogKind } from "./actions/leave-action-dialogs";

export interface LeaveRequestRowActionsProps {
  request: LeaveRequestRead;
  onOpenDialog: (kind: LeaveDialogKind, request: LeaveRequestRead) => void;
}

/**
 * A pending request gets a quiet emerald Approve (one click) and a destructive
 * Reject behind a confirm step. An active leave leads with End leave, since it
 * blocks load assignment until someone ends it. The rest sits in the menu.
 */
export function LeaveRequestRowActions({ request, onOpenDialog }: LeaveRequestRowActionsProps) {
  const approve = useApproveLeaveRequestMutation();
  const reject = useRejectLeaveRequestMutation();
  const router = useScopedRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Both decisions ride on the one approve permission.
  const canApprove = useCan(PERMISSIONS.LEAVE_REQUEST_APPROVE);
  const canStartOffboarding = useCan(PERMISSIONS.OFFBOARDING_START);
  const canReadOffboarding = useCan(PERMISSIONS.OFFBOARDING_READ);
  const actions = getLeaveActions(request, {
    canApprove,
    canStartOffboarding,
    canReadOffboarding,
  });
  const hasMenu =
    actions.edit || actions.convert || actions.viewChecklist || actions.openSeparation;

  if (!actions.end && !actions.decide && !hasMenu) return null;

  const isBusy = approve.isPending || reject.isPending;
  const driver = request.driver?.full_name?.trim() || "this driver";
  const type = LEAVE_TYPE_LABELS[request.leave_type];
  const range = `${formatLeaveDate(request.start_date)} – ${formatLeaveDate(request.end_date)}`;

  const handleApprove = async () => {
    try {
      await approve.mutateAsync({ uuid: request.uuid });
      showSuccessToast("Leave approved");
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not approve the leave.");
    }
  };

  const handleReject = async () => {
    try {
      await reject.mutateAsync({ uuid: request.uuid });
      showSuccessToast("Leave rejected");
      setConfirmOpen(false);
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not reject the leave.");
    }
  };

  return (
    <div className="flex items-center justify-end gap-1">
      {actions.end ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7"
          onClick={() => onOpenDialog("end", request)}
        >
          End leave
        </Button>
      ) : null}

      {actions.decide ? (
        <>
          <Button
            type="button"
            size="icon"
            variant="outline"
            disabled={isBusy}
            onClick={handleApprove}
            title={`Approve ${type} leave for ${driver}`}
            aria-label={`Approve ${type} leave for ${driver}`}
            className="size-7 rounded-full border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-900/50 dark:text-emerald-300 dark:hover:bg-emerald-900/20"
          >
            {approve.isPending ? (
              <Spinner className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
          </Button>

          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="outline"
                disabled={isBusy}
                title={`Reject ${type} leave for ${driver}`}
                aria-label={`Reject ${type} leave for ${driver}`}
                className="size-7 rounded-full border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reject this leave request?</AlertDialogTitle>
                <AlertDialogDescription>
                  The {type.toLowerCase()} leave for {driver} ({range}) will be marked rejected. The
                  driver sees the decision in their requests.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={reject.isPending}>Keep pending</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(event) => {
                    event.preventDefault();
                    void handleReject();
                  }}
                  disabled={reject.isPending}
                  className="bg-destructive text-white hover:bg-destructive/90"
                >
                  {reject.isPending ? (
                    <>
                      <Spinner className="mr-2 h-3.5 w-3.5" />
                      Rejecting…
                    </>
                  ) : (
                    "Reject leave"
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}

      {hasMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-7"
              aria-label={`More actions for ${driver}`}
            >
              <IconDotsVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {actions.edit ? (
              <DropdownMenuItem onSelect={() => onOpenDialog("edit", request)}>
                Edit
              </DropdownMenuItem>
            ) : null}
            {actions.convert ? (
              <DropdownMenuItem onSelect={() => onOpenDialog("convert", request)}>
                Convert to separation
              </DropdownMenuItem>
            ) : null}
            {actions.viewChecklist ? (
              <DropdownMenuItem onSelect={() => onOpenDialog("checklist", request)}>
                Return checklist
              </DropdownMenuItem>
            ) : null}
            {actions.openSeparation ? (
              <DropdownMenuItem
                onSelect={() =>
                  router.push(`/hr/boarding/offboarding/${request.offboarding_process_uuid}`)
                }
              >
                Open separation
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
