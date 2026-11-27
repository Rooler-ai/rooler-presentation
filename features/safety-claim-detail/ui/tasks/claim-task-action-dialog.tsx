"use client";

import type { ClaimDetailRead, ClaimTaskRead } from "@/shared/api/generated/models";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import {
  LOSS_OF_USE_HINT,
  taskSubline,
  type ClaimTaskAction,
  type RecoveryTaskAction,
} from "../../lib/claim-tasks";
import { formatLongDate } from "../../lib/dates";
import {
  AcknowledgmentForm,
  DowntimeForm,
  EstimateForm,
  InjuryFactsForm,
  InsurerReportForm,
  OshaEntryForm,
  RepairInvoiceForm,
  DaysAwayForm,
  InsurerOfferForm,
  WorkStatusForm,
  WrittenClaimForm,
} from "../stage/task-action-forms";

const RECOVERY_BUTTONS: Record<RecoveryTaskAction, string> = {
  send: "Send the demand",
  answer: "Record their answer",
  loss_of_use: "Add loss of use",
};

/**
 * A task that is completed by a form, not a checkbox (FRONTEND-320 #7, #15,
 * #16, #19, #20): its line, when it was done, and the form — sending a done
 * task's form again corrects what it recorded. A Recovery stage task points
 * at the Recovery demand card instead.
 */
export function ClaimTaskActionDialog({
  claim,
  task,
  action,
  open,
  onOpenChange,
  canEdit,
  onOpenRecovery,
}: {
  claim: ClaimDetailRead;
  task: ClaimTaskRead;
  action: ClaimTaskAction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canEdit: boolean;
  onOpenRecovery?: (action: RecoveryTaskAction) => void;
}) {
  const close = () => onOpenChange(false);
  const subline =
    taskSubline(task) ??
    (action.type === "recovery" && action.action === "loss_of_use" ? LOSS_OF_USE_HINT : null);

  let body: React.ReactNode = null;
  if (canEdit) {
    switch (action.type) {
      case "complete":
        if (action.form === "estimate")
          body = <EstimateForm claim={claim} task={task} onDone={close} />;
        else if (action.form === "repair_invoice")
          body = <RepairInvoiceForm claim={claim} task={task} onDone={close} />;
        else if (action.form === "downtime")
          body = <DowntimeForm claim={claim} task={task} onDone={close} />;
        else if (action.form === "insurer_offer")
          body = <InsurerOfferForm claim={claim} task={task} onDone={close} />;
        else if (action.form === "written_claim")
          body = <WrittenClaimForm claim={claim} task={task} onDone={close} />;
        else body = <AcknowledgmentForm claim={claim} task={task} onDone={close} />;
        break;
      case "insurer_report":
        body = <InsurerReportForm claim={claim} onDone={close} />;
        break;
      case "osha_log":
        body = <OshaEntryForm claim={claim} onDone={close} />;
        break;
      case "work_status":
        body = <WorkStatusForm claim={claim} onDone={close} />;
        break;
      case "days_away":
        body = <DaysAwayForm claim={claim} onDone={close} />;
        break;
      case "injury":
        body = <InjuryFactsForm claim={claim} onDone={close} />;
        break;
      case "recovery":
        body = onOpenRecovery ? (
          <div>
            <Button
              type="button"
              className="min-h-11"
              onClick={() => {
                close();
                onOpenRecovery(action.action);
              }}
            >
              {RECOVERY_BUTTONS[action.action]}
            </Button>
          </div>
        ) : null;
        break;
    }
  }

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={task.title}
      size="md"
      keepOnOutsidePress={canEdit && action.type !== "recovery"}
    >
      <div className="flex flex-col gap-3">
        {subline ? <p className="text-sm text-label-secondary">{subline}</p> : null}
        {task.done_at ? (
          <p className="text-[13px] text-accent-green">
            Done {formatLongDate(task.done_at)}.
            {action.type === "complete" && canEdit
              ? " Saving again corrects what it recorded."
              : ""}
          </p>
        ) : null}
        {body}
      </div>
    </FormModal>
  );
}
