"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import type { SopDetail } from "@/entities/sop";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  EditTextareaField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useRetireSopMutation } from "../../hooks/use-sop-mutations";
import { retireSopFormSchema, type RetireSopFormValues } from "../../model/sop-forms";

const FORM_ID = "retire-sop-form";

/**
 * Retire an SOP (`POST …/retire`, a reason of 5+ characters). Retired, it can
 * no longer be edited or published; its text stays readable and it can be
 * copied into a new SOP. Mount it only while open.
 */
export function RetireSopDialog({
  sop,
  open,
  onOpenChange,
}: {
  sop: SopDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const retire = useRetireSopMutation();
  const pending = retire.isPending;
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RetireSopFormValues>({
    resolver: zodResolver(retireSopFormSchema),
    defaultValues: { reason: "" },
  });

  const onSubmit = form.handleSubmit(({ reason }) => {
    setFormError(null);
    retire.mutate(
      { sopUuid: sop.uuid, reason: reason.trim() },
      {
        onSuccess: () => {
          showSuccessToast(`“${sop.title}” retired.`);
          onOpenChange(false);
        },
        onError: (error) => {
          if (httpStatusOf(error) === 422) {
            setFormError(getApiErrorMessage(error, "Check the reason."));
            return;
          }
          showApiErrorToast(error, "Couldn't retire the SOP.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Retire SOP"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Retire"
          pendingLabel="Retiring…"
          isPending={pending}
          destructive
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <p className="px-1 text-sm text-label-secondary">
            “{sop.title}” stops being edited or published. Its text stays readable, and it can be
            copied to start a new SOP.
          </p>
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Reason"
            placeholder="Why it is retired"
            disabled={pending}
          />
          {formError ? (
            <p role="alert" className="px-1 text-sm text-accent-red">
              {formError}
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
