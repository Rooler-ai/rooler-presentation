"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  inspectionMatchDismissFormSchema,
  type InspectionMatchDismissFormValues,
} from "@/shared/schemas";
import { EditTextareaField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useDismissMatchMutation } from "../../hooks/use-inspection-matches";
import { MatchDialogFooter } from "./match-dialog-footer";

const DEFAULTS: InspectionMatchDismissFormValues = { reason: "" };

/** "Not ours" — closes the card with no driver. Final: the nightly import never reopens it. */
export function MatchDismissDialog({
  open,
  onOpenChange,
  matchUuid,
  subjectLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matchUuid: string;
  /** "inspection" / "crash" — for the copy. */
  subjectLabel: string;
}) {
  const formId = useId();
  const dismiss = useDismissMatchMutation();
  const form = useForm<InspectionMatchDismissFormValues>({
    resolver: zodResolver(inspectionMatchDismissFormSchema),
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (open) form.reset(DEFAULTS);
  }, [open, form]);

  const onSubmit = form.handleSubmit(({ reason }) => {
    dismiss.mutate(
      { matchUuid, reason },
      {
        onSuccess: () => {
          showSuccessToast("Card dismissed. No driver gets this " + subjectLabel + ".");
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't dismiss the card."),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!dismiss.isPending) onOpenChange(next);
      }}
      title="Not ours"
      keepOnOutsidePress
      footer={
        <MatchDialogFooter
          formId={formId}
          submitLabel="Dismiss card"
          destructive
          isPending={dismiss.isPending}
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
            The {subjectLabel} stays without a driver and counts for nobody. This can&apos;t be
            undone.
          </p>
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Why"
            placeholder="E.g. not our truck, sold in August"
            disabled={dismiss.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
