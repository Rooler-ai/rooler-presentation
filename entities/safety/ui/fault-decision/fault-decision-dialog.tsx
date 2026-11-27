"use client";

import { useEffect, useId, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { FaultRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  FAULT_BASIS,
  FAULT_DECISIONS,
  faultDecisionFormSchema,
  type FaultDecisionFormValues,
} from "@/shared/schemas";
import {
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/components/form";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";

import { useFaultDecisionMutation } from "../../hooks/use-fault-decision-mutation";
import { faultFormDefaults, faultFormToBody, faultServerErrors } from "../../lib/fault-decision";
import { COMPANY_FAULT_LABELS, FAULT_BASIS_LABELS } from "../../model/fault";
import { SafetyInlineError } from "../safety-inline-error";

const DIGITS = (raw: string) => raw.replace(/\D/g, "").slice(0, 2);

export interface FaultDecisionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The incident file the decision belongs to. */
  fileUuid: string;
  fault: FaultRead;
}

/**
 * "Decide fault" / "Change decision" (handoff 11 §1): the decision, what it
 * rests on, what the record shows (with the server's lawsuit line), the
 * driver's part for Shared and, on a change, why. The incident file page and
 * the claim page open the same dialog: the decision lives on the file.
 */
export function FaultDecisionDialog({
  open,
  onOpenChange,
  fileUuid,
  fault,
}: FaultDecisionDialogProps) {
  const formId = useId();
  const decide = useFaultDecisionMutation(fileUuid);

  const form = useForm<FaultDecisionFormValues>({
    resolver: zodResolver(faultDecisionFormSchema),
    defaultValues: faultFormDefaults(fault),
  });

  // Every open starts from the file as it is then; a refetch while the form
  // is open doesn't wipe what's been typed.
  const latestFault = useRef(fault);
  useEffect(() => {
    latestFault.current = fault;
  }, [fault]);
  useEffect(() => {
    if (open) form.reset(faultFormDefaults(latestFault.current));
  }, [open, form]);

  const decision = useWatch({ control: form.control, name: "decision" });
  const changing = useWatch({ control: form.control, name: "changing" });
  const pending = decide.isPending;

  const rootError = form.formState.errors.root?.server?.message;

  const onSubmit = form.handleSubmit((values) => {
    decide.mutate(faultFormToBody(values), {
      onSuccess: () => {
        showSuccessToast("Fault decision saved");
        onOpenChange(false);
      },
      onError: (error) => {
        const fieldErrors = faultServerErrors(error);
        if (!fieldErrors) {
          showApiErrorToast(error, "Couldn't save the fault decision.");
          return;
        }
        for (const { field, message } of fieldErrors) {
          if (field === "root") form.setError("root.server", { message });
          else form.setError(field, { message }, { shouldFocus: true });
        }
      },
    });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={changing ? "Change the fault decision" : "Decide fault"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel="Save decision"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-4"
          noValidate
        >
          <p className="text-sm text-label-secondary">
            Your company’s own call. It isn’t FMCSA’s preventability or the insurer’s outcome, and
            every claim of this incident shows it.
          </p>

          <FormField
            control={form.control}
            name="decision"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-1.5">
                <FormLabel className="text-sm font-medium text-label">Our fault decision</FormLabel>
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={pending}
                  aria-label="Our fault decision"
                  className="grid grid-cols-3 gap-2"
                >
                  {FAULT_DECISIONS.map((value) => {
                    const id = `${formId}-decision-${value}`;
                    return (
                      <label
                        key={value}
                        htmlFor={id}
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-sm font-medium text-label",
                          field.value === value && "border-primary",
                        )}
                      >
                        <RadioGroupItem id={id} value={value} />
                        {COMPANY_FAULT_LABELS[value]}
                      </label>
                    );
                  })}
                </RadioGroup>
                <FormMessage />
              </FormItem>
            )}
          />

          {decision === "shared" ? (
            <div className="flex flex-col gap-1">
              <EditTextField
                control={form.control}
                name="share_percent"
                label="Driver’s part of the fault (%)"
                inputMode="numeric"
                sanitize={DIGITS}
                required
                disabled={pending}
              />
            </div>
          ) : null}

          <FormField
            control={form.control}
            name="basis"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-1.5">
                <FormLabel className="text-sm font-medium text-label">Based on</FormLabel>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-line px-3 py-2.5">
                  {FAULT_BASIS.map((key) => {
                    const id = `${formId}-basis-${key}`;
                    return (
                      <label
                        key={key}
                        htmlFor={id}
                        className="flex cursor-pointer items-center gap-2 text-sm text-label"
                      >
                        <Checkbox
                          id={id}
                          checked={field.value.includes(key)}
                          disabled={pending}
                          onCheckedChange={(next) =>
                            field.onChange(
                              next === true
                                ? [...field.value, key]
                                : field.value.filter((value) => value !== key),
                            )
                          }
                        />
                        {FAULT_BASIS_LABELS[key]}
                      </label>
                    );
                  })}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-label">What the record shows</span>
            <p className="text-[13px]/5 text-label-secondary">{fault.lawsuit_line}</p>
            <EditTextareaField
              control={form.control}
              name="note"
              label="What the record shows"
              disabled={pending}
            />
          </div>

          {changing ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-label">Why it changed</span>
              <EditTextareaField
                control={form.control}
                name="reason"
                label="Say why the decision changed."
                disabled={pending}
                className="h-[88px]"
              />
            </div>
          ) : null}

          <SafetyInlineError>{rootError}</SafetyInlineError>
        </form>
      </Form>
    </FormModal>
  );
}
