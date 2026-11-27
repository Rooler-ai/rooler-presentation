"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  inspectionMatchAnswerFormSchema,
  type InspectionMatchAnswerFormValues,
} from "@/shared/schemas";
import { EditTextareaField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useRecordMatchAnswerMutation } from "../../hooks/use-inspection-matches";
import { MatchDialogFooter } from "./match-dialog-footer";

const DEFAULTS: InspectionMatchAnswerFormValues = { answer: "" };

/**
 * "Record their answer" — the driver answered by phone, or by a text Rooler
 * couldn't place (two cards waiting). Links nothing: the card stays open.
 */
export function MatchAnswerDialog({
  open,
  onOpenChange,
  matchUuid,
  askedName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matchUuid: string;
  askedName: string;
}) {
  const formId = useId();
  const record = useRecordMatchAnswerMutation();
  const form = useForm<InspectionMatchAnswerFormValues>({
    resolver: zodResolver(inspectionMatchAnswerFormSchema),
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (open) form.reset(DEFAULTS);
  }, [open, form]);

  const onSubmit = form.handleSubmit(({ answer }) => {
    record.mutate(
      { matchUuid, answer },
      {
        onSuccess: () => {
          showSuccessToast("Answer saved. Link the driver when you're sure.");
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't save the answer."),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!record.isPending) onOpenChange(next);
      }}
      title="Record their answer"
      keepOnOutsidePress
      footer={
        <MatchDialogFooter
          formId={formId}
          submitLabel="Save answer"
          isPending={record.isPending}
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-2"
        >
          <p className="text-sm text-label-secondary">
            What {askedName} said. Saving it links nobody — link the driver from the card.
          </p>
          <EditTextareaField
            control={form.control}
            name="answer"
            label="Answer"
            placeholder="E.g. Yes, I was driving 226 that day"
            disabled={record.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
