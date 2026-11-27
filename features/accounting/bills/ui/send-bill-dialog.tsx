"use client";

import { useEffect, useState } from "react";
import { Loader2, Mail, Send, Smartphone } from "lucide-react";
import { FaTelegram } from "react-icons/fa6";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  SubmissionChannel,
  SubmissionRecipientType,
  SubmissionSourceType,
} from "@/shared/api/generated/models";

import {
  useBillSubmissionLookupQuery,
  useResendBillSubmissionMutation,
  useSendBillSubmissionMutation,
} from "../hooks/use-bill-submissions";

/** The bill being sent for the vendor's approval. */
export interface SendBillTarget {
  billUuid: string;
  vendorUuid: string;
  vendorName: string;
}

export interface SendBillDialogProps {
  target: SendBillTarget | null;
  onOpenChange: (open: boolean) => void;
}

const CHANNEL_OPTIONS: {
  value: SubmissionChannel;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: SubmissionChannel.email,
    label: "Email",
    description: "Email the bill to the vendor.",
    icon: Mail,
  },
  {
    value: SubmissionChannel.telegram,
    label: "Telegram",
    description: "Deliver via the vendor's linked Telegram.",
    icon: FaTelegram,
  },
  {
    value: SubmissionChannel.app,
    label: "App",
    description: "Push to the vendor's in-app inbox. Requires an app login.",
    icon: Smartphone,
  },
];

const DEFAULT_CHANNELS: SubmissionChannel[] = [SubmissionChannel.email];

/**
 * Send a bill for the vendor's approval — the bill-side counterpart of the
 * AP rail's `SendSettlementDialog`, same generic submissions endpoint with
 * `source_type: "bill"` / `recipient_type: "vendor"` instead of
 * `driver_payroll_line` / `driver`. This is also what makes the owner's
 * approve/disapprove buttons appear on their mobile app — until a submission
 * exists there, the bill is readable but nothing has asked for a signature.
 */
export function SendBillDialog({ target, onOpenChange }: SendBillDialogProps) {
  const sendMutation = useSendBillSubmissionMutation();
  const resendMutation = useResendBillSubmissionMutation();
  const [channels, setChannels] = useState<SubmissionChannel[]>(DEFAULT_CHANNELS);

  const { submission, isLoading: isLookupLoading } = useBillSubmissionLookupQuery({
    billUuid: target?.billUuid ?? "",
    vendorUuid: target?.vendorUuid ?? "",
  });
  const alreadySent = Boolean(submission);

  useEffect(() => {
    if (target) setChannels(DEFAULT_CHANNELS);
  }, [target]);

  const isPending = sendMutation.isPending || resendMutation.isPending;

  const toggleChannel = (channel: SubmissionChannel, checked: boolean) => {
    setChannels((prev) =>
      checked
        ? prev.includes(channel)
          ? prev
          : [...prev, channel]
        : prev.filter((c) => c !== channel),
    );
  };

  const handleConfirm = () => {
    if (!target || channels.length === 0) return;

    const onSuccess = () => {
      showSuccessToast(
        alreadySent
          ? `Bill resent to ${target.vendorName}.`
          : `Bill sent to ${target.vendorName} for approval.`,
      );
      onOpenChange(false);
    };
    const onError = (error: unknown) => showErrorToast(getErrorMessage(error));

    if (submission) {
      resendMutation.mutate(
        {
          submissionUuid: submission.uuid,
          data: { channels },
          billUuid: target.billUuid,
          vendorUuid: target.vendorUuid,
        },
        { onSuccess, onError },
      );
    } else {
      sendMutation.mutate(
        {
          source_type: SubmissionSourceType.bill,
          source_uuid: target.billUuid,
          recipient_type: SubmissionRecipientType.vendor,
          recipient_uuid: target.vendorUuid,
          channels,
        },
        { onSuccess, onError },
      );
    }
  };

  const verb = alreadySent ? "Resend" : "Send";

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{verb} to vendor</DialogTitle>
          <DialogDescription>
            {target
              ? `Choose one or more channels to ${verb.toLowerCase()} this bill to ${target.vendorName} for approval.`
              : "Choose delivery channels."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          {CHANNEL_OPTIONS.map((option) => {
            const Icon = option.icon;
            const checked = channels.includes(option.value);
            const inputId = `send-bill-channel-${option.value}`;
            return (
              <label
                key={option.value}
                htmlFor={inputId}
                className="flex cursor-pointer items-center gap-3 rounded-md border p-3 hover:bg-muted/40"
              >
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="flex min-w-0 flex-1 flex-col text-sm">
                  <span className="font-medium">{option.label}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {option.description}
                  </span>
                </span>
                <Checkbox
                  id={inputId}
                  checked={checked}
                  onCheckedChange={(value) => toggleChannel(option.value, value === true)}
                />
              </label>
            );
          })}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isPending || isLookupLoading || !target || channels.length === 0}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" /> {verb}ing…
              </>
            ) : (
              <>
                <Send className="mr-1.5 size-4" /> {verb}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
