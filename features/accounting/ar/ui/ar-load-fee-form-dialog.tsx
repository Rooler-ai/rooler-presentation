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

import type { ArLoadFeeFormValues } from "../lib/ar-load-fee-form.schema";
import { ArLoadFeeForm } from "./ar-load-fee-form";

export type ArLoadFeeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  form: UseFormReturn<ArLoadFeeFormValues>;
  isSaving: boolean;
  submitLabel: string;
  savingLabel: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
};

export function ArLoadFeeFormDialog({
  open,
  onOpenChange,
  title,
  description,
  form,
  isSaving,
  submitLabel,
  savingLabel,
  onSubmit,
  onCancel,
}: ArLoadFeeFormDialogProps) {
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
          <ArLoadFeeForm
            form={form}
            isSaving={isSaving}
            submitLabel={submitLabel}
            savingLabel={savingLabel}
            embedded
            onSubmit={onSubmit}
            onCancel={onCancel}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
