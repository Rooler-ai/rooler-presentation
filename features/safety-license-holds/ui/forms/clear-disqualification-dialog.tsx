"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import {
  cdlDisqualificationClearFormSchema,
  type CdlDisqualificationClearFormValues,
} from "@/shared/schemas";
import { EditTextareaField, FormModal, FormModalFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useClearDisqualification } from "../../hooks/use-license-holds";
import { toClearBody } from "../../lib/license-hold-payloads";
import { showRefusalUnder } from "./form-refusal";

/**
 * "Clear it" — a likely disqualification that doesn't stand (the state didn't
 * act, a counted ticket was wrong). A reason is required; the hold ends.
 */
export function ClearDisqualificationDialog({
  disqualificationUuid,
  title,
  open,
  onOpenChange,
}: {
  disqualificationUuid: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = `cdl-disqualification-clear-${disqualificationUuid}`;
  const mutation = useClearDisqualification(disqualificationUuid);
  const form = useForm<CdlDisqualificationClearFormValues>({
    resolver: zodResolver(cdlDisqualificationClearFormSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (open) form.reset({ reason: "" });
  }, [open, form]);

  const submit = form.handleSubmit((values) =>
    mutation.mutate(toClearBody(values), {
      onSuccess: () => onOpenChange(false),
      onError: (error) => showRefusalUnder(error, form, "reason"),
    }),
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next && mutation.isPending) return;
        onOpenChange(next);
      }}
      title={title}
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={mutation.isPending}
          submitLabel="Clear"
          pendingLabel="Clearing…"
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
          <p className="px-1 text-sm text-label-secondary">
            Clearing ends the hold. Say why — the state didn&apos;t act, or a counted ticket was
            wrong.
          </p>
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Reason"
            placeholder="Why the disqualification doesn't stand"
          />
        </form>
      </Form>
    </FormModal>
  );
}
