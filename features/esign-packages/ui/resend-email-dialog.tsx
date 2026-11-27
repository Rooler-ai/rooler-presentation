"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditTextField, FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

import { resendEmailSchema, type ResendEmailValues } from "../model/resend-email.schema";

const FORM_ID = "esign-resend-email-form";

export interface ResendEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the package went. */
  sentTo: string | null | undefined;
  /** The driver's email today — the prefill. */
  currentEmail: string | null | undefined;
  isPending: boolean;
  onConfirm: (email: string) => void;
}

/**
 * "Resend to new email": the package goes again to the address in the field
 * (prefilled with the driver's current email); the old link stops working.
 */
export function ResendEmailDialog({
  open,
  onOpenChange,
  sentTo,
  currentEmail,
  isPending,
  onConfirm,
}: ResendEmailDialogProps) {
  const form = useForm<ResendEmailValues>({
    resolver: zodResolver(resendEmailSchema),
    defaultValues: { email: currentEmail ?? "" },
  });

  useEffect(() => {
    if (open) form.reset({ email: currentEmail ?? "" });
  }, [open, currentEmail, form]);

  const onSubmit = form.handleSubmit(({ email }) => onConfirm(email));

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Resend to new email"
      size="sm"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={isPending}>
            {isPending ? <Spinner className="size-4" /> : "Resend"}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-3">
          <p className="text-sm text-label-secondary">
            {sentTo ? `It went to ${sentTo}. ` : ""}A new package goes to this address, and the link
            to the old email no longer works.
          </p>
          <EditTextField control={form.control} name="email" label="Email" required />
        </form>
      </Form>
    </FormModal>
  );
}
