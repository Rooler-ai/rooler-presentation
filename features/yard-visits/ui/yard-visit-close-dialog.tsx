"use client";

import { useEffect, useId } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { yardVisitCloseFormSchema, type YardVisitCloseFormValues } from "@/shared/schemas";
import { EditTextareaField, FormModal, FormModalFooter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useCloseYardVisit } from "../hooks/use-yard-visits";

const COPY = {
  no_show: {
    title: "The driver didn't come?",
    description: "The visit closes as a no-show and its owner gets a card to plan it again.",
    submit: "Mark as no-show",
  },
  cancel: {
    title: "Cancel this visit?",
    description: "The visit closes and nothing changes for the driver or the units.",
    submit: "Cancel visit",
  },
} as const;

/** No-show or cancel, with an optional note. */
export function YardVisitCloseDialog({
  visitUuid,
  kind,
  open,
  onOpenChange,
}: {
  visitUuid: string;
  kind: "no_show" | "cancel";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const close = useCloseYardVisit(visitUuid, kind);
  const form = useForm<YardVisitCloseFormValues>({
    resolver: zodResolver(yardVisitCloseFormSchema),
    defaultValues: { note: "" },
  });

  useEffect(() => {
    if (open) form.reset({ note: "" });
  }, [open, form]);

  const submit = form.handleSubmit((values) => {
    close.mutate(values.note.trim() || null, { onSuccess: () => onOpenChange(false) });
  });
  const copy = COPY[kind];

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!close.isPending) onOpenChange(next);
      }}
      title={copy.title}
      size="sm"
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={copy.submit}
          pendingLabel="Saving…"
          isPending={close.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <p className="text-sm text-label-secondary">{copy.description}</p>
          <EditTextareaField
            control={form.control}
            name="note"
            label="Note"
            disabled={close.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
