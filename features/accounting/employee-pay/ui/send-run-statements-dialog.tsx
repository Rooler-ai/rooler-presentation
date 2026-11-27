"use client";

import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { FaTelegram } from "react-icons/fa6";

import { EmployeePayRunSendChannelsItem } from "@/shared/api/generated/models";
import {
  SendChannelsDialog,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
  type SendChannelOption,
} from "@/shared/ui";

import { useSendRunStatementsMutation } from "../hooks/use-statement-submission";
import { summarizeRunSend } from "../lib/run-send";

/* Email and Telegram, as one statement's "Send to employee": an employee has no in-app inbox. */
const CHANNEL_OPTIONS: SendChannelOption<EmployeePayRunSendChannelsItem>[] = [
  {
    value: EmployeePayRunSendChannelsItem.email,
    label: "Email",
    description: "Email each statement with its PDF.",
    icon: Mail,
  },
  {
    value: EmployeePayRunSendChannelsItem.telegram,
    label: "Telegram",
    description: "Deliver via each employee's linked Telegram.",
    icon: FaTelegram,
  },
];

const DEFAULT_CHANNELS: EmployeePayRunSendChannelsItem[] = [EmployeePayRunSendChannelsItem.email];

/**
 * "Send statements" on a payroll run — every statement on it to its employee
 * in one go, on the channel dialog a statement's "Send to employee" uses. The
 * ones already sent are skipped (each statement's own "Resend" sends one
 * again); the toast says what went and what was skipped, and names the ones
 * refused with the reason.
 */
export function SendRunStatementsDialog({
  open,
  onOpenChange,
  runUuid,
  runNumber,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  runUuid: string;
  runNumber: string | null;
}) {
  const sendMutation = useSendRunStatementsMutation(runUuid);
  const [channels, setChannels] = useState<EmployeePayRunSendChannelsItem[]>(DEFAULT_CHANNELS);

  // Every opening starts from email alone.
  useEffect(() => {
    if (open) setChannels(DEFAULT_CHANNELS);
  }, [open]);

  const handleConfirm = () => {
    if (channels.length === 0) return;
    sendMutation.mutate(channels, {
      onSuccess: (read) => {
        const { sent, failed } = summarizeRunSend(read);
        showSuccessToast(sent);
        if (failed) showErrorToast(failed);
        onOpenChange(false);
      },
      onError: (error) => showApiErrorToast(error),
    });
  };

  return (
    <SendChannelsDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Send statements"
      description={`Choose one or more channels to send every statement of ${runNumber ?? "this payroll run"} to its employee.`}
      options={CHANNEL_OPTIONS}
      value={channels}
      onValueChange={setChannels}
      verb="Send"
      isPending={sendMutation.isPending}
      onConfirm={handleConfirm}
    />
  );
}
