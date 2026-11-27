"use client";

import { useState } from "react";

import { EdiSetupRequestStatus } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";
import { Label } from "@/shared/ui/components/label";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useSetEdiSetupRequestStatusMutation } from "../../hooks/use-edi-setup-request-mutations";
import { SETUP_REQUEST_STATUS_LABELS } from "../../model/status-labels";

export interface SetupRequestStatusDialogProps {
  requestUuid: string;
  currentStatus: EdiSetupRequestStatus;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ALL_STATUSES = Object.values(EdiSetupRequestStatus);

/**
 * Staff-side ladder transition — `in_setup` → `testing` → `live` are claims
 * about work that happened in Orderful, not form fields, so this stays
 * separate from the requester's own edit form.
 */
export function SetupRequestStatusDialog({
  requestUuid,
  currentStatus,
  open,
  onOpenChange,
}: SetupRequestStatusDialogProps) {
  const [status, setStatus] = useState<EdiSetupRequestStatus>(currentStatus);
  const [decisionNote, setDecisionNote] = useState("");
  const mutation = useSetEdiSetupRequestStatusMutation();
  const canUpdate = useCan(PERMISSIONS.EDI_SETUP_REQUEST_UPDATE);

  const submit = async () => {
    try {
      await mutation.mutateAsync({
        uuid: requestUuid,
        data: { status, decision_note: decisionNote.trim() || undefined },
      });
      showSuccessToast("Status updated");
      onOpenChange(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Move onboarding status</DialogTitle>
          <DialogDescription>Staff-only — reflects what happened in Orderful.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as EdiSetupRequestStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALL_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {SETUP_REQUEST_STATUS_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="decision-note">Decision note</Label>
            <Textarea
              id="decision-note"
              rows={3}
              placeholder="Optional"
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {canUpdate ? (
            <Button onClick={() => void submit()} disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Update status"}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
