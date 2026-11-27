"use client";

import type { ComponentType } from "react";
import { Loader2, Send } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/components/dialog";

export interface SendChannelOption<Channel extends string> {
  value: Channel;
  label: string;
  /** One line under the label: what the channel does for this recipient. */
  description: string;
  icon: ComponentType<{ className?: string }>;
}

export interface SendChannelsDialogProps<Channel extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Send to driver", "Resend to employee". */
  title: string;
  /** For assistive technology: what goes to whom. */
  description: string;
  options: readonly SendChannelOption<Channel>[];
  /** The channels ticked. The caller owns them and starts each new document afresh. */
  value: readonly Channel[];
  onValueChange: (channels: Channel[]) => void;
  /** The button's word — "Send" or "Resend" — and "…ing" while it runs. */
  verb: "Send" | "Resend";
  isPending?: boolean;
  /** Keeps the button off while something it needs is still loading. */
  disabled?: boolean;
  onConfirm: () => void;
}

/** The channels after one checkbox changed: added once at the end, or taken out. */
export const nextSendChannels = <Channel extends string>(
  value: readonly Channel[],
  channel: Channel,
  checked: boolean,
): Channel[] =>
  checked
    ? value.includes(channel)
      ? [...value]
      : [...value, channel]
    : value.filter((ticked) => ticked !== channel);

/**
 * Pick the channels a document goes out on, then send it (Figma 731:15102):
 * the title with a red "Close", one card per channel — icon, label and what it
 * does, a checkbox — then Cancel and Send. Only the look and the ticking live
 * here; the caller decides what is sent and how (a submission), and whether it
 * is a first send or a resend.
 */
export function SendChannelsDialog<Channel extends string>({
  open,
  onOpenChange,
  title,
  description,
  options,
  value,
  onValueChange,
  verb,
  isPending = false,
  disabled = false,
  onConfirm,
}: SendChannelsDialogProps<Channel>) {
  const toggle = (channel: Channel, checked: boolean) =>
    onValueChange(nextSendChannels(value, channel, checked));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onOpenChange(false)}>
      {/* `grid-cols-1` (minmax(0, 1fr)) lets the column shrink to the dialog, so a
          long channel description truncates instead of pushing Close and Send out. */}
      <DialogContent
        showCloseButton={false}
        className="grid-cols-1 gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4">
          <DialogTitle className="text-xl/8 font-medium text-label">{title}</DialogTitle>
          <DialogClose asChild>
            <button
              type="button"
              disabled={isPending}
              className="cursor-pointer text-base font-medium text-status-red transition-opacity hover:opacity-80 disabled:opacity-50"
            >
              Close
            </button>
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">{description}</DialogDescription>

        <div className="flex flex-col gap-3 border-b border-line p-4">
          {options.map((option) => {
            const Icon = option.icon;
            const inputId = `send-channel-${option.value}`;
            return (
              <label
                key={option.value}
                htmlFor={inputId}
                className="flex h-[54px] w-full cursor-pointer items-center overflow-hidden rounded-xl border border-line bg-surface-card"
              >
                <span className="flex h-full w-12 shrink-0 items-center justify-center border-r border-line text-label">
                  <Icon className="size-6" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col justify-center pl-3 text-sm/5">
                  <span className="font-semibold text-label">{option.label}</span>
                  <span className="truncate font-normal text-label-tertiary">
                    {option.description}
                  </span>
                </span>
                <span className="flex h-full w-12 shrink-0 items-center justify-center border-l border-line">
                  <Checkbox
                    id={inputId}
                    checked={value.includes(option.value)}
                    onCheckedChange={(checked) => toggle(option.value, checked === true)}
                    className="size-5"
                  />
                </span>
              </label>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2 p-4">
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-[100px] rounded-xl"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 min-w-[100px] rounded-xl"
            onClick={onConfirm}
            disabled={isPending || disabled || value.length === 0}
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
