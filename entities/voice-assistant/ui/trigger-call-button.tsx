"use client";

import { useState, type ComponentType } from "react";
import { Phone } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";

import type { TriggerCallOwner } from "../model/trigger-call-form-schema";
import type { RecipientPhone } from "../model/recipient-types";
import { TriggerCallForm } from "./trigger-call-form";

type ButtonVariant = "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
type ButtonSize = "default" | "sm" | "lg" | "icon";

/** Who the call is about and what to prefill — shared by the button and the bare dialog. */
interface TriggerVoiceCallTarget {
  owner?: TriggerCallOwner;
  /** Prefill the "To" numbers (e.g. driver's primary + secondary); several become a picker. */
  presetToNumbers?: RecipientPhone[];
  /** Prefill an assistant (e.g. "Driver check-in" on driver detail). */
  presetAssistantUuid?: string;
}

export interface TriggerVoiceCallButtonProps extends TriggerVoiceCallTarget {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  label?: string;
  /**
   * Swap the lucide phone for a design-refresh icon; a custom icon is sized by
   * the consumer's `className` (e.g. `[&_svg]:size-5`), not by this button.
   */
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
}

export interface TriggerVoiceCallDialogProps extends TriggerVoiceCallTarget {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The "Trigger AI call" dialog on its own, for a host that opens it from
 * somewhere other than {@link TriggerVoiceCallButton} — e.g. a ⋮ menu item.
 * The host gates the opener on `voice:call`; the dialog does not check it.
 */
export function TriggerVoiceCallDialog({
  open,
  onOpenChange,
  owner,
  presetToNumbers,
  presetAssistantUuid,
}: TriggerVoiceCallDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        /* `flex` displaces the base `grid`: on a grid host the auto row grows
           past the dialog's max-height, the form's `flex-1` is inert, and its
           body never becomes a scroller — a scheduled call would clip its own
           Trigger button off the bottom with no way to scroll to it. */
        className="flex max-h-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg"
      >
        <DialogHeader className="flex h-[54px] shrink-0 flex-row items-center justify-between space-y-0 border-b border-line px-4 text-left">
          <DialogTitle className="text-xl font-medium text-label">Trigger AI call</DialogTitle>
          {/* The design puts a worded Close where the sheet's X used to be. */}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer text-base font-medium text-status-red"
          >
            Close
          </button>
        </DialogHeader>
        <DialogDescription className="sr-only">
          Pick an assistant and place an outbound AI call. The result is attached to this record.
        </DialogDescription>
        <TriggerCallForm
          owner={owner}
          presetToNumbers={presetToNumbers}
          presetAssistantUuid={presetAssistantUuid}
          onCancel={() => onOpenChange(false)}
          onTriggered={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Drop-in "Call" button for any entity detail view — opens a dialog with the
 * trigger form, preselecting the entity as owner + optional phone/call-type.
 * Gates itself on `voice:call`, so consumers don't have to.
 */
export function TriggerVoiceCallButton({
  owner,
  presetToNumbers,
  presetAssistantUuid,
  label = "AI call",
  variant = "outline",
  size = "sm",
  className,
  icon,
}: TriggerVoiceCallButtonProps) {
  const [open, setOpen] = useState(false);
  const canCall = useCan(PERMISSIONS.VOICE_CALL);
  if (!canCall) return null;
  const Icon = icon ?? Phone;
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={() => setOpen(true)}
      >
        <Icon className={cn(icon ? undefined : "mr-1.5 h-3.5 w-3.5")} aria-hidden="true" />
        {label}
      </Button>
      <TriggerVoiceCallDialog
        open={open}
        onOpenChange={setOpen}
        owner={owner}
        presetToNumbers={presetToNumbers}
        presetAssistantUuid={presetAssistantUuid}
      />
    </>
  );
}
