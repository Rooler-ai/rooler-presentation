"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { formatDateTime } from "@/shared/lib/format";
import { inspectionMatchAskFormSchema, type InspectionMatchAskFormValues } from "@/shared/schemas";
import { EditEntityField, FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useAskDriverMutation } from "../../hooks/use-inspection-matches";
import { isAskScheduled } from "../../lib/matches";
import { MatchDialogFooter } from "./match-dialog-footer";

const DEFAULTS: InspectionMatchAskFormValues = { driver_uuid: "" };

/**
 * "Ask a driver…" — text any live company driver "were you driving?" when the
 * evidence named nobody (the truck isn't in Rooler). The backend's `ask_driver`
 * action without a candidate (BAC-508). Links nothing.
 */
export function MatchAskDialog({
  open,
  onOpenChange,
  matchUuid,
  truckNumber,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matchUuid: string;
  truckNumber: string | null | undefined;
}) {
  const formId = useId();
  const ask = useAskDriverMutation();
  const form = useForm<InspectionMatchAskFormValues>({
    resolver: zodResolver(inspectionMatchAskFormSchema),
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (open) form.reset(DEFAULTS);
  }, [open, form]);

  const onSubmit = form.handleSubmit(({ driver_uuid }) => {
    ask.mutate(
      { matchUuid, driverUuid: driver_uuid },
      {
        onSuccess: (updated) => {
          const name = updated.asked_driver?.full_name?.trim() || "the driver";
          showSuccessToast(
            isAskScheduled(updated.asked_at)
              ? `It's quiet hours for ${name}. The text goes out ${formatDateTime(updated.asked_at)}.`
              : `Texted ${name}.`,
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't text the driver."),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!ask.isPending) onOpenChange(next);
      }}
      title="Ask a driver"
      keepOnOutsidePress
      footer={
        <MatchDialogFooter
          formId={formId}
          submitLabel="Send text"
          isPending={ask.isPending}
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
            Rooler texts the driver asking whether they were driving{" "}
            {truckNumber ? `truck ${truckNumber}` : "the truck"} that day. Nothing gets linked until
            someone clicks Link. Texts go out between 8 AM and 8 PM in the driver&apos;s time zone;
            outside those hours it waits.
          </p>
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            disabled={ask.isPending}
            required
          />
        </form>
      </Form>
    </FormModal>
  );
}
