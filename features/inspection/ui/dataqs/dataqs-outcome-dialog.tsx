"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { DataQsRequestRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { dataqsOutcomeFormSchema, type DataqsOutcomeFormValues } from "@/shared/schemas";
import {
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { usePatchDataQsRequestMutation } from "../../hooks/use-dataqs";
import {
  DATAQS_OUTCOME_OPTIONS,
  dataqsStatusLabel,
  outcomeFormDefaults,
  outcomeFormToBody,
} from "../../lib/dataqs";
import { MatchDialogFooter } from "../matches/match-dialog-footer";

/**
 * "Record the outcome" — what DataQs answered: under review, accepted,
 * denied or withdrawn (the last three stamp `resolved_at`), with notes.
 */
export function DataQsOutcomeDialog({
  open,
  onOpenChange,
  request,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: DataQsRequestRead;
}) {
  const formId = useId();
  const patch = usePatchDataQsRequestMutation();
  const form = useForm<DataqsOutcomeFormValues>({
    resolver: zodResolver(dataqsOutcomeFormSchema),
    defaultValues: { status: "", outcome_notes: "" },
  });

  useEffect(() => {
    if (open) form.reset(outcomeFormDefaults(request));
    // Prefill on open only — a refetch must not wipe what's being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, form]);

  const onSubmit = form.handleSubmit((values) => {
    patch.mutate(
      { requestUuid: request.uuid, body: outcomeFormToBody(values) },
      {
        onSuccess: (saved) => {
          showSuccessToast(`Outcome saved: ${dataqsStatusLabel(saved.status)}.`);
          onOpenChange(false);
        },
        onError: (error) => {
          logger.captureException(error, { source: "inspection/dataqs/outcome" });
          showApiErrorToast(error, "Couldn't save the outcome.");
        },
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!patch.isPending) onOpenChange(next);
      }}
      title="Record the outcome"
      keepOnOutsidePress
      footer={
        <MatchDialogFooter
          formId={formId}
          submitLabel="Save"
          isPending={patch.isPending}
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
          <EditSelectField
            control={form.control}
            name="status"
            label="Where it stands"
            options={DATAQS_OUTCOME_OPTIONS}
            required
            disabled={patch.isPending}
          />
          <EditTextareaField
            control={form.control}
            name="outcome_notes"
            label="Outcome notes"
            placeholder="E.g. what the reviewer said"
            disabled={patch.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
