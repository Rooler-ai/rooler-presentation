"use client";

import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";

import type { ArLoadPaymentFormValues } from "../lib/ar-load-payment-form.schema";
import { ArLoadPaymentForm } from "./ar-load-payment-form";

export type ArLoadPaymentFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  form: UseFormReturn<ArLoadPaymentFormValues>;
  isSaving: boolean;
  submitLabel: string;
  savingLabel: string;
  fillAmount?: string | null;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
};

export function ArLoadPaymentFormDialog({
  open,
  onOpenChange,
  title,
  description,
  form,
  isSaving,
  submitLabel,
  savingLabel,
  fillAmount = null,
  onSubmit,
  onCancel,
}: ArLoadPaymentFormDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSaving) {
          onCancel();
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="px-4 py-3">
          <ArLoadPaymentForm
            form={form}
            isSaving={isSaving}
            submitLabel={submitLabel}
            savingLabel={savingLabel}
            fillAmount={fillAmount}
            embedded
            onSubmit={onSubmit}
            onCancel={onCancel}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
