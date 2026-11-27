"use client";

import { useEffect, useState } from "react";
import { Mail, Smartphone } from "lucide-react";
import { FaTelegram } from "react-icons/fa6";

import {
  SendChannelsDialog,
  showErrorToast,
  showSuccessToast,
  type SendChannelOption,
} from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  SubmissionChannel,
  SubmissionRecipientType,
  SubmissionSourceType,
} from "@/shared/api/generated/models";

import {
  useResendSubmissionMutation,
  useSendSubmissionMutation,
} from "../hooks/use-submission-mutations";
import { useSubmissionLookupQuery } from "../hooks/use-submissions-query";

/** The settlement being sent — a single driver-payroll-line row. */
export interface SendSettlementTarget {
  /** driver-payroll-line uuid — the submission source. */
  dplUuid: string;
  /** Recipient driver. */
  driverUuid: string;
  driverName: string;
}

export interface SendSettlementDialogProps {
  /** The row to send; `null` keeps the dialog closed. */
  target: SendSettlementTarget | null;
  onOpenChange: (open: boolean) => void;
}

const CHANNEL_OPTIONS: SendChannelOption<SubmissionChannel>[] = [
  {
    value: SubmissionChannel.email,
    label: "Email",
    description: "Email the settlement to the driver.",
    icon: Mail,
  },
  {
    value: SubmissionChannel.telegram,
    label: "Telegram",
    description: "Deliver via the driver's linked Telegram.",
    icon: FaTelegram,
  },
  {
    value: SubmissionChannel.app,
    label: "App",
    description: "Push to the driver's in-app inbox.",
    icon: Smartphone,
  },
];

const DEFAULT_CHANNELS: SubmissionChannel[] = [SubmissionChannel.email];

export function SendSettlementDialog({ target, onOpenChange }: SendSettlementDialogProps) {
  const sendMutation = useSendSubmissionMutation();
  const resendMutation = useResendSubmissionMutation();
  const [channels, setChannels] = useState<SubmissionChannel[]>(DEFAULT_CHANNELS);

  // Has this settlement already been sent to this driver? Drives send vs resend.
  // Deduped with the settlement's "Submissions" tab (same query key). Disabled
  // until the dialog is opened for a target.
  const { submission, isLoading: isLookupLoading } = useSubmissionLookupQuery({
    dplUuid: target?.dplUuid ?? "",
    driverUuid: target?.driverUuid ?? "",
  });
  const alreadySent = Boolean(submission);

  // Reset the channel selection each time a new row is opened.
  useEffect(() => {
    if (target) setChannels(DEFAULT_CHANNELS);
  }, [target]);

  const isPending = sendMutation.isPending || resendMutation.isPending;

  const handleConfirm = () => {
    if (!target || channels.length === 0) return;

    const onSuccess = () => {
      showSuccessToast(
        alreadySent
          ? `Settlement resent to ${target.driverName}.`
          : `Settlement sent to ${target.driverName}.`,
      );
      onOpenChange(false);
    };
    const onError = (error: unknown) => showErrorToast(getErrorMessage(error));

    if (submission) {
      resendMutation.mutate(
        { submissionUuid: submission.uuid, data: { channels } },
        { onSuccess, onError },
      );
    } else {
      sendMutation.mutate(
        {
          source_type: SubmissionSourceType.driver_payroll_line,
          source_uuid: target.dplUuid,
          recipient_type: SubmissionRecipientType.driver,
          recipient_uuid: target.driverUuid,
          channels,
        },
        { onSuccess, onError },
      );
    }
  };

  const verb = alreadySent ? "Resend" : "Send";

  return (
    <SendChannelsDialog
      open={Boolean(target)}
      onOpenChange={onOpenChange}
      title={`${verb} to driver`}
      description={
        target
          ? `Choose one or more channels to ${verb.toLowerCase()} this settlement to ${target.driverName}.`
          : "Choose delivery channels."
      }
      options={CHANNEL_OPTIONS}
      value={channels}
      onValueChange={setChannels}
      verb={verb}
      isPending={isPending}
      disabled={isLookupLoading || !target}
      onConfirm={handleConfirm}
    />
  );
}
