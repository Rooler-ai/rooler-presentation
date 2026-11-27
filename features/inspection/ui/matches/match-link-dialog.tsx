"use client";

import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  inspectionMatchLinkFormSchema,
  type InspectionMatchLinkFormValues,
} from "@/shared/schemas";
import {
  EditEntityField,
  EditSelectField,
  EditTextareaField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useResolveMatchMutation } from "../../hooks/use-inspection-matches";
import { MatchDialogFooter } from "./match-dialog-footer";

const DEFAULTS: InspectionMatchLinkFormValues = { driver_uuid: "", slot: "first", reason: "" };

const SLOT_OPTIONS = [
  { value: "first", label: "Driver (first seat)" },
  { value: "second", label: "Co-driver (second seat)" },
] as const;

/**
 * "Someone else…" — link any live company driver the evidence didn't point at.
 * An inspection has a co-driver seat; a crash only takes `first`.
 */
export function MatchLinkDialog({
  open,
  onOpenChange,
  matchUuid,
  subjectLabel,
  secondSeat,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matchUuid: string;
  /** "inspection" / "crash" — for the copy. */
  subjectLabel: string;
  /** Offer the co-driver seat (inspections). */
  secondSeat: boolean;
}) {
  const formId = useId();
  const resolve = useResolveMatchMutation();
  const form = useForm<InspectionMatchLinkFormValues>({
    resolver: zodResolver(inspectionMatchLinkFormSchema),
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (open) form.reset(DEFAULTS);
  }, [open, form]);

  const onSubmit = form.handleSubmit(({ driver_uuid, slot, reason }) => {
    resolve.mutate(
      {
        matchUuid,
        body: {
          driver_uuid,
          slot: secondSeat ? slot : "first",
          reason: reason || undefined,
        },
      },
      {
        onSuccess: (match) => {
          const name = match.resolved_driver?.full_name?.trim();
          showSuccessToast(
            name ? `Linked the ${subjectLabel} to ${name}.` : `Linked the ${subjectLabel}.`,
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't link the driver."),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!resolve.isPending) onOpenChange(next);
      }}
      title="Link someone else"
      keepOnOutsidePress
      footer={
        <MatchDialogFooter
          formId={formId}
          submitLabel="Link driver"
          isPending={resolve.isPending}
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
            Any of the company&apos;s drivers. The {subjectLabel} then counts toward their score.
          </p>
          <EditEntityField
            control={form.control}
            name="driver_uuid"
            label="Driver"
            entityType="driver"
            disabled={resolve.isPending}
            required
          />
          {secondSeat ? (
            <EditSelectField
              control={form.control}
              name="slot"
              label="Seat"
              options={SLOT_OPTIONS}
              disabled={resolve.isPending}
              required
            />
          ) : null}
          <EditTextareaField
            control={form.control}
            name="reason"
            label="Why (optional)"
            placeholder="E.g. he called in and confirmed he was driving"
            disabled={resolve.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
