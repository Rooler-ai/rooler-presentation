"use client";

import { useEffect, useState } from "react";

import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";

export interface StepReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "Override and mark complete", "Waive the road test", "Mark as fail"… */
  title: string;
  /** One line on what happens — shown over the box. */
  description?: string;
  /** The box's label — "Reason", "Legal basis". */
  label?: string;
  placeholder?: string;
  /** The backend's floor (override 10, waive basis 1, PEV close 10, cancel 5). */
  minLength?: number;
  maxLength?: number;
  /** The confirm button's text. */
  confirmLabel: string;
  isPending?: boolean;
  /** Called with the trimmed text; close the dialog from the mutation's `onSuccess`. */
  onConfirm: (reason: string) => void;
}

/**
 * The one "say why" dialog of the hiring case: Override (reason ≥ 10), Waive
 * (a legal basis), Skip, Mark as fail, Clear a result, Close with good-faith
 * effort… — a textarea, a character floor matching the backend's, and a
 * confirm button. The text stays on the record, so it is never optional when
 * `minLength` is set.
 */
export function StepReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  label = "Reason",
  placeholder,
  minLength = 0,
  maxLength = 2000,
  confirmLabel,
  isPending = false,
  onConfirm,
}: StepReasonDialogProps) {
  const [reason, setReason] = useState("");

  // A fresh box each time the dialog opens.
  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  const trimmed = reason.trim();
  const short = trimmed.length < minLength;

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      keepOnOutsidePress
      footer={
        <Button disabled={short || isPending} onClick={() => onConfirm(trimmed)}>
          {confirmLabel}
        </Button>
      }
    >
      <div className="flex flex-col gap-2">
        {description ? (
          <p className="text-sm/5 font-medium text-label-secondary">{description}</p>
        ) : null}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm/5 font-medium text-label">{label}</span>
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            rows={4}
            autoFocus
          />
        </label>
        {minLength > 1 && short ? (
          <p className="text-xs/4.5 text-label-tertiary">At least {minLength} characters.</p>
        ) : null}
      </div>
    </FormModal>
  );
}
