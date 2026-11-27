"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";

import {
  DRIVER_REVIEW_FORM_DEFAULTS,
  driverReviewFormSchema,
  type DriverReviewFormValues,
} from "@/shared/schemas/driver-review-form.schema";
import { latestReviewDay } from "@/shared/schemas/driver-review-form.schema";
import {
  EditDateField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  RatingStars,
  showApiErrorToast,
} from "@/shared/ui";
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/components/form";

import { useCreateDriverReviewMutation } from "../hooks/use-driver-behavioral-score";
import {
  driverReviewConflictMessage,
  driverReviewSummary,
  toDriverReviewCreate,
} from "../lib/driver-reviews";
import { EASY_TO_WORK_WITH_NOTE } from "../lib/behavioral-score-view";

const FORM_ID = "add-driver-review-form";

export interface AddDriverReviewDialogProps {
  driverUuid: string;
  /** The driver's name for the title line; null while unknown. */
  driverName?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Add review" (`POST /drivers/{uuid}/reviews`): 1–5 stars, an optional note
 * and the day it's about (empty = today; never a future day). Reviews can't
 * be edited or deleted, so "Continue" leads to a confirm step that says so
 * before anything is sent. A second review by the same person for the same
 * day (409) goes back to the form with "You already reviewed this driver
 * today" on the date. Mounted outside the score's hover card: a dialog can't
 * live inside one, so the card closes and this opens.
 */
export function AddDriverReviewDialog({
  driverUuid,
  driverName,
  open,
  onOpenChange,
}: AddDriverReviewDialogProps) {
  const create = useCreateDriverReviewMutation(driverUuid);
  const [step, setStep] = useState<"form" | "confirm">("form");
  const form = useForm<DriverReviewFormValues>({
    resolver: zodResolver(driverReviewFormSchema),
    defaultValues: DRIVER_REVIEW_FORM_DEFAULTS,
  });

  const close = (next: boolean) => {
    if (create.isPending) return;
    onOpenChange(next);
    if (!next) {
      setStep("form");
      form.reset(DRIVER_REVIEW_FORM_DEFAULTS);
    }
  };

  const submit = () => {
    const values = form.getValues();
    create.mutate(toDriverReviewCreate(values), {
      onSuccess: () => close(false),
      onError: (error) => {
        const conflict = driverReviewConflictMessage(error, values.reviewed_on, latestReviewDay());
        if (conflict) {
          setStep("form");
          form.setError("reviewed_on", { message: conflict });
          return;
        }
        showApiErrorToast(error, "Couldn’t add the review");
      },
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={close}
      title={step === "form" ? "Add review" : "Add this review?"}
      size="sm"
      keepOnOutsidePress
      footer={
        step === "form" ? (
          <FormModalFooter formId={FORM_ID} onCancel={() => close(false)} submitLabel="Continue" />
        ) : (
          <FormModalFooter
            onCancel={() => setStep("form")}
            cancelLabel="Back"
            onSubmit={submit}
            submitLabel="Add review"
            pendingLabel="Adding…"
            isPending={create.isPending}
          />
        )
      }
    >
      {step === "form" ? (
        <ReviewForm
          form={form}
          driverName={driverName ?? null}
          onContinue={() => setStep("confirm")}
        />
      ) : (
        <div className="flex flex-col gap-2 text-sm/5">
          <p className="font-medium text-label">{driverReviewSummary(form.getValues())}</p>
          {form.getValues().note.trim() ? (
            <p className="whitespace-pre-line text-label-secondary">
              {form.getValues().note.trim()}
            </p>
          ) : null}
          <p className="text-label-secondary">Reviews can’t be changed or removed once added.</p>
        </div>
      )}
    </FormModal>
  );
}

function ReviewForm({
  form,
  driverName,
  onContinue,
}: {
  form: UseFormReturn<DriverReviewFormValues>;
  driverName: string | null;
  onContinue: () => void;
}) {
  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit(onContinue)();
        }}
        className="flex flex-col gap-3"
      >
        <p className="text-sm/5 text-label-secondary">
          {driverName
            ? `How easy is ${driverName} to work with? `
            : "How easy is this driver to work with? "}
          {EASY_TO_WORK_WITH_NOTE}
        </p>
        <FormField
          control={form.control}
          name="score"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1">
              <FormLabel className="text-sm/5 font-medium text-label">Rating</FormLabel>
              <RatingStars
                rating={field.value || null}
                onChange={field.onChange}
                label="Rating"
                className="[&_svg]:size-6"
              />
              <FormMessage />
            </FormItem>
          )}
        />
        <EditDateField
          control={form.control}
          name="reviewed_on"
          label="Day (default today)"
          max={latestReviewDay()}
        />
        <EditTextareaField
          control={form.control}
          name="note"
          label="Note (optional)"
          placeholder="What it was like to work with them"
        />
      </form>
    </Form>
  );
}
