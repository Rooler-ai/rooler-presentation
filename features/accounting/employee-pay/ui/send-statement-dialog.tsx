"use client";

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { FaTelegram } from "react-icons/fa6";

import { SubmissionChannel } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  SendChannelsDialog,
  showApiErrorToast,
  showSuccessToast,
  type SendChannelOption,
} from "@/shared/ui";

import {
  useSendStatementMutation,
  useStatementSubmissionQuery,
  type StatementSubmissionRef,
} from "../hooks/use-statement-submission";

/*
 * Email and Telegram only: an employee has no in-app inbox, so the backend
 * answers `app_not_for_employees` to the App channel a driver gets.
 */
const CHANNEL_OPTIONS: SendChannelOption<SubmissionChannel>[] = [
  {
    value: SubmissionChannel.email,
    label: "Email",
    description: "Email the statement with its PDF.",
    icon: Mail,
  },
  {
    value: SubmissionChannel.telegram,
    label: "Telegram",
    description: "Deliver via the employee's linked Telegram.",
    icon: FaTelegram,
  },
];

const DEFAULT_CHANNELS: SubmissionChannel[] = [SubmissionChannel.email];

/**
 * "Send to employee" / "Resend" on an employee statement — a driver
 * settlement's "Send to driver", on the same dialog. A first send makes the
 * submission; a resend sends that submission again on the channels picked.
 */
export function SendStatementDialog({
  open,
  onOpenChange,
  submissionRef,
  employeeName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submissionRef: StatementSubmissionRef;
  employeeName: string;
}) {
  // Whether it went is read only by whoever may read submissions; without that
  // the read would be refused, and the dialog offers a plain Send.
  const canReadSubmissions = useCan(PERMISSIONS.SUBMISSIONS_READ);
  const { data: submission, isLoading } = useStatementSubmissionQuery(submissionRef, {
    enabled: open && canReadSubmissions,
  });
  const sendMutation = useSendStatementMutation(submissionRef);
  const [channels, setChannels] = useState<SubmissionChannel[]>(DEFAULT_CHANNELS);

  // Every opening starts from email alone, as a driver's does.
  useEffect(() => {
    if (open) setChannels(DEFAULT_CHANNELS);
  }, [open]);

  const alreadySent = Boolean(submission);
  const verb = alreadySent ? "Resend" : "Send";

  const handleConfirm = () => {
    if (channels.length === 0) return;
    sendMutation.mutate(
      { submission: submission ?? null, channels },
      {
        onSuccess: () => {
          showSuccessToast(
            alreadySent
              ? `Statement resent to ${employeeName}.`
              : `Statement sent to ${employeeName}.`,
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error),
      },
    );
  };

  return (
    <SendChannelsDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`${verb} to employee`}
      description={`Choose one or more channels to ${verb.toLowerCase()} this statement to ${employeeName}.`}
      options={CHANNEL_OPTIONS}
      value={channels}
      onValueChange={setChannels}
      verb={verb}
      isPending={sendMutation.isPending}
      disabled={isLoading}
      onConfirm={handleConfirm}
    />
  );
}
