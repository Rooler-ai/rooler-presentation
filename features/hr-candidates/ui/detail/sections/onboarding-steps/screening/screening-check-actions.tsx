"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { showApiErrorToast, showInfoToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import {
  openScreeningReport,
  useScreeningCommandMutation,
  type ScreeningAnswer,
  type ScreeningCommand,
} from "../../../../../hooks/use-candidate-screening-mutations";
import {
  CONSUMER_REPORT_TYPES,
  hasAction,
  orderActionOf,
  type ScreeningCheck,
} from "../../../../../lib/screening-board";
import { StepReasonDialog } from "../step-reason-dialog";
import { RecordResultDialog } from "./record-result-dialog";

/** What the toast says once a command went through. */
const successMessage = (cmd: ScreeningCommand, answer: ScreeningAnswer): string => {
  switch (cmd.command) {
    case "order":
      return cmd.reason
        ? "Marked as requested again — order the new report, then record its result here."
        : "Marked as requested — order it, then record the result here.";
    case "remind":
      return "Reminder sent to the driver.";
    case "refresh":
      return "message" in answer ? answer.message : "Status checked.";
    case "ai_review":
      return "same_result" in answer && answer.same_result
        ? "Reviewed again just now. Same result."
        : "Reviewed again.";
    case "decide":
      if (cmd.decision === "pass") return "Pass confirmed.";
      return "adverse_action_uuid" in answer && answer.adverse_action_uuid
        ? "Marked as fail. An adverse action draft was started."
        : "Marked as fail.";
    case "override":
      return "Check overridden.";
    case "undo":
      return "Decision undone.";
  }
};

/** A step body's 36px, 12px-radius action. */
const ActionButton = ({
  variant = "outline",
  className,
  disabled,
  onClick,
  title,
  children,
}: {
  variant?: "default" | "outline";
  className?: string;
  disabled?: boolean;
  onClick: () => void;
  /** A hover hint — e.g. where a "Mark as requested" check is really ordered. */
  title?: string;
  children: ReactNode;
}) => (
  <Button
    variant={variant}
    disabled={disabled}
    onClick={onClick}
    title={title}
    className={cn("h-9 gap-1.5 rounded-xl px-3", className)}
  >
    {children}
  </Button>
);

/**
 * "View source report (PDF)" — a 5-minute signed link in a new tab. Only when
 * the board handed over the file (`report_file_uuid` is masked without
 * `screening_report:read`).
 */
export const ViewReportLink = ({
  check,
  children,
}: {
  check: ScreeningCheck;
  children: ReactNode;
}) => {
  if (!check.uuid || !check.has_report || !check.report_file_uuid) return null;
  const checkUuid = check.uuid;
  const open = () =>
    openScreeningReport(checkUuid).catch((error: unknown) =>
      showApiErrorToast(error, "Could not open the report."),
    );
  return (
    <button
      type="button"
      onClick={open}
      className="self-start rounded-sm text-sm/5 font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      {children}
    </button>
  );
};

/**
 * The commands one check offers — exactly the server's `actions` for this
 * viewer (it already drops what `screening_check:order` / `:decide` don't
 * allow), none on a hired or archived case. Each refetches the board and the
 * hiring case.
 */
export const ScreeningCheckActions = ({
  candidateUuid,
  check,
  readOnly,
}: {
  candidateUuid: string;
  check: ScreeningCheck;
  readOnly: boolean;
}) => {
  const mutation = useScreeningCommandMutation(candidateUuid);
  const [dialog, setDialog] = useState<"record" | "fail" | "override" | null>(null);

  if (readOnly) return null;

  const run = (cmd: ScreeningCommand, onDone?: () => void) =>
    mutation.mutate(cmd, {
      onSuccess: (answer) => {
        onDone?.();
        if (cmd.command === "refresh") showInfoToast(successMessage(cmd, answer));
        else showSuccessToast(successMessage(cmd, answer));
      },
      onError: (error) => showApiErrorToast(error, "Could not update the check."),
    });

  const order = orderActionOf(check);
  const review = check.latest_review ?? null;
  const checkUuid = check.uuid ?? null;
  // Offered whenever the server lists it: on a reviewed check a new result
  // starts a new check and the old one goes to history (the server refuses
  // once an adverse-action notice went out, with a message for the user).
  const canRecord = hasAction(check, "record_result");
  const reviewed = checkUuid !== null && review !== null;
  const busy = mutation.isPending;

  const buttons: ReactNode[] = [];
  if (order) {
    buttons.push(
      <ActionButton
        key="order"
        variant="default"
        disabled={busy}
        title={order.hint}
        onClick={() => run({ command: "order", checkType: check.check_type, reason: order.reason })}
      >
        {order.label}
      </ActionButton>,
    );
  }
  const recordButton = (
    <ActionButton
      key="record"
      variant={order || reviewed ? "outline" : "default"}
      disabled={busy}
      onClick={() => setDialog("record")}
    >
      Record result
    </ActionButton>
  );
  // Before a review it is how the report gets in; after one it follows the
  // decision buttons as a secondary way to replace the report.
  if (canRecord && !reviewed) buttons.push(recordButton);
  if (hasAction(check, "remind")) {
    buttons.push(
      <ActionButton
        key="remind"
        variant="default"
        disabled={busy}
        onClick={() => run({ command: "remind" })}
      >
        Send reminder
      </ActionButton>,
    );
  }
  if (hasAction(check, "refresh")) {
    buttons.push(
      <ActionButton key="refresh" disabled={busy} onClick={() => run({ command: "refresh" })}>
        Check status
      </ActionButton>,
    );
  }
  if (reviewed && hasAction(check, "ai_review")) {
    buttons.push(
      <ActionButton
        key="ai"
        disabled={busy}
        onClick={() => run({ command: "ai_review", checkUuid: checkUuid })}
      >
        Ask AI again
      </ActionButton>,
    );
  }
  if (reviewed && hasAction(check, "decide")) {
    buttons.push(
      <ActionButton
        key="pass"
        variant="default"
        disabled={busy}
        onClick={() =>
          run({ command: "decide", checkUuid, decision: "pass", aiReviewUuid: review.uuid })
        }
      >
        Confirm pass
      </ActionButton>,
    );
  }
  if (reviewed && hasAction(check, "fail")) {
    buttons.push(
      <ActionButton
        key="fail"
        className="text-accent-red"
        disabled={busy}
        onClick={() => setDialog("fail")}
      >
        Mark as fail
      </ActionButton>,
    );
  }
  if (checkUuid && hasAction(check, "override")) {
    buttons.push(
      <ActionButton key="override" disabled={busy} onClick={() => setDialog("override")}>
        Override
      </ActionButton>,
    );
  }
  if (checkUuid && hasAction(check, "undo")) {
    buttons.push(
      <ActionButton key="undo" disabled={busy} onClick={() => run({ command: "undo", checkUuid })}>
        Undo
      </ActionButton>,
    );
  }

  if (canRecord && reviewed) buttons.push(recordButton);

  if (buttons.length === 0) return null;

  const closeDialog = () => setDialog(null);

  return (
    <>
      <div className="flex flex-wrap gap-2">{buttons}</div>
      {canRecord ? (
        <RecordResultDialog
          open={dialog === "record"}
          onOpenChange={(open) => setDialog(open ? "record" : null)}
          candidateUuid={candidateUuid}
          check={check}
        />
      ) : null}
      {reviewed ? (
        <StepReasonDialog
          open={dialog === "fail"}
          onOpenChange={(open) => setDialog(open ? "fail" : null)}
          title={`Mark ${check.label} as fail`}
          description={
            CONSUMER_REPORT_TYPES.has(check.check_type)
              ? "This starts an adverse action draft. Nothing is sent to the driver until you send the pre-adverse notice."
              : undefined
          }
          label="Note (optional)"
          confirmLabel="Mark as fail"
          isPending={busy}
          onConfirm={(note) =>
            run(
              {
                command: "decide",
                checkUuid,
                decision: "fail",
                aiReviewUuid: review.uuid,
                note,
              },
              closeDialog,
            )
          }
        />
      ) : null}
      {checkUuid ? (
        <StepReasonDialog
          open={dialog === "override"}
          onOpenChange={(open) => setDialog(open ? "override" : null)}
          title={`Override ${check.label}`}
          description="The check counts as passed. The reason stays on the record."
          minLength={10}
          confirmLabel="Override"
          isPending={busy}
          onConfirm={(reason) => run({ command: "override", checkUuid, reason }, closeDialog)}
        />
      ) : null}
    </>
  );
};
