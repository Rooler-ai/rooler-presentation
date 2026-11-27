"use client";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";

import { formatLeaveDate } from "../../lib/format";
import type { LeaveRequestRead } from "../../model/types";
import { ReturnChecklist } from "./return-checklist";

/** The checklist saved when the leave ended. */
export function ReturnChecklistDialog({
  request,
  onClose,
}: {
  request: LeaveRequestRead;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Return checklist</DialogTitle>
          <DialogDescription>
            {request.driver?.full_name?.trim() || "Driver"} returned{" "}
            {formatLeaveDate(request.returned_on)}.
          </DialogDescription>
        </DialogHeader>
        <ReturnChecklist items={request.return_checklist ?? []} />
        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
