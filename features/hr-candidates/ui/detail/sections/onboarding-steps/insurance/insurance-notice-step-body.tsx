"use client";

import { useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconBell, IconRefreshCw, IconSend01, IconXClose } from "@/shared/ui/icons";

import {
  useCandidateInsuranceNoticeQuery,
  useInsuranceNoticeCommandMutation,
  type InsuranceNoticeCommand,
} from "../../../../../hooks/use-candidate-insurance-notice";
import {
  insuranceNoticeActions,
  insuranceNoticeLines,
} from "../../../../../lib/insurance-notice-format";
import { StepBodyBlock } from "../step-body-parts";
import { StepReasonDialog } from "../step-reason-dialog";

const SUCCESS: Record<InsuranceNoticeCommand["command"], string> = {
  send: "Insurance notification sent.",
  resend: "Insurance notification sent again.",
  remind: "Reminder sent to the insurer.",
  cancel: "Insurance notification cancelled.",
};

const FAILURE: Record<InsuranceNoticeCommand["command"], string> = {
  send: "Couldn't send the insurance notification.",
  resend: "Couldn't resend the insurance notification.",
  remind: "Couldn't remind the insurer.",
  cancel: "Couldn't cancel the insurance notification.",
};

/**
 * Expanded "Insurance notification" row (Figma 5391:97831): tertiary lines —
 * who gets the new-hire notice, where the latest notice stands, why it can't
 * be sent yet — then, with `insurance_notice:send` on an open case, Send
 * notification / Resend / Remind (approval notices) / Cancel. A 502 (no
 * contact could be emailed) toasts the backend's message.
 */
export const InsuranceNoticeStepBody = ({
  candidateUuid,
  readOnly,
}: {
  candidateUuid: string;
  readOnly: boolean;
}) => {
  const canSend = useCan(PERMISSIONS.INSURANCE_NOTICE_SEND);
  const { data: card, isLoading, isError } = useCandidateInsuranceNoticeQuery(candidateUuid);
  const command = useInsuranceNoticeCommandMutation(candidateUuid);
  const [cancelOpen, setCancelOpen] = useState(false);
  const actions = insuranceNoticeActions(card, { canSend, readOnly });
  const notice = actions.notice;

  const run = (cmd: InsuranceNoticeCommand, onDone?: () => void) =>
    command.mutate(cmd, {
      onSuccess: () => {
        showSuccessToast(SUCCESS[cmd.command]);
        onDone?.();
      },
      onError: (error) => showApiErrorToast(error, FAILURE[cmd.command]),
    });
  const pendingOn = (name: InsuranceNoticeCommand["command"]) =>
    command.isPending && command.variables?.command === name;
  const icon = (name: InsuranceNoticeCommand["command"], Icon: typeof IconSend01) =>
    pendingOn(name) ? (
      <Spinner className="size-4" />
    ) : (
      <Icon className="size-4" aria-hidden="true" />
    );

  const hasActions = actions.send || actions.resend || actions.remind || actions.cancel;

  return (
    <>
      <StepBodyBlock>
        {isLoading ? (
          <Skeleton className="h-4 w-56" />
        ) : isError ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            Couldn&apos;t load the insurance notification.
          </p>
        ) : card ? (
          insuranceNoticeLines(card, readOnly).map((line) => (
            <p key={line} className="text-sm/5 font-medium text-label-tertiary">
              {line}
            </p>
          ))
        ) : null}
      </StepBodyBlock>
      {hasActions ? (
        <StepBodyBlock>
          <div className="flex flex-wrap items-start gap-2">
            {actions.send ? (
              <Button
                className="h-9 gap-1.5 rounded-xl px-3"
                disabled={command.isPending}
                onClick={() => run({ command: "send" })}
              >
                {icon("send", IconSend01)}
                Send notification
              </Button>
            ) : null}
            {actions.resend && notice ? (
              <Button
                variant="outline"
                className="h-9 gap-1.5 rounded-xl px-3"
                disabled={command.isPending}
                onClick={() => run({ command: "resend", noticeUuid: notice.uuid })}
              >
                {icon("resend", IconRefreshCw)}
                Resend
              </Button>
            ) : null}
            {actions.remind && notice ? (
              <Button
                variant="outline"
                className="h-9 gap-1.5 rounded-xl px-3"
                disabled={command.isPending}
                onClick={() => run({ command: "remind", noticeUuid: notice.uuid })}
              >
                {icon("remind", IconBell)}
                Remind
              </Button>
            ) : null}
            {actions.cancel && notice ? (
              <Button
                variant="outline"
                className="h-9 gap-1.5 rounded-xl px-3"
                disabled={command.isPending}
                onClick={() => setCancelOpen(true)}
              >
                <IconXClose className="size-4" aria-hidden="true" />
                Cancel
              </Button>
            ) : null}
          </div>
        </StepBodyBlock>
      ) : null}

      <StepReasonDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel the insurance notification"
        description="Its links stop working, and the step goes back to you."
        label="Reason (optional)"
        maxLength={500}
        confirmLabel="Cancel notification"
        isPending={pendingOn("cancel")}
        onConfirm={(reason) => {
          if (!notice) return;
          run({ command: "cancel", noticeUuid: notice.uuid, reason: reason || undefined }, () =>
            setCancelOpen(false),
          );
        }}
      />
    </>
  );
};
