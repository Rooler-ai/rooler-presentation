"use client";

import type { LeaveRequestRead } from "../../model/types";
import { ConvertLeaveDialog } from "./convert-leave-dialog";
import { EditLeaveDialog } from "./edit-leave-dialog";
import { EndLeaveDialog } from "./end-leave-dialog";
import { ReturnChecklistDialog } from "./return-checklist-dialog";

export type LeaveDialogKind = "end" | "edit" | "convert" | "checklist";

export interface LeaveDialogTarget {
  kind: LeaveDialogKind;
  request: LeaveRequestRead;
}

/**
 * Held by the table, not the row: a refetch after End leave can move or drop
 * the row, and the checklist dialog has to outlive it.
 */
export function LeaveActionDialogs({
  target,
  onClose,
}: {
  target: LeaveDialogTarget | null;
  onClose: () => void;
}) {
  if (!target) return null;
  const { kind, request } = target;
  if (kind === "end") return <EndLeaveDialog request={request} onClose={onClose} />;
  if (kind === "edit") return <EditLeaveDialog request={request} onClose={onClose} />;
  if (kind === "convert") return <ConvertLeaveDialog request={request} onClose={onClose} />;
  return <ReturnChecklistDialog request={request} onClose={onClose} />;
}
