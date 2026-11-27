"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { Input } from "@/shared/ui/components/input";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import {
  formatQuantityRate,
  sanitizeArPaidAmountInput,
  sanitizeQuantityInput,
} from "@/shared/schemas";

import { useCreatePayLineMutation, useUpdatePayLineMutation } from "../../hooks/use-pay-lines";
import {
  emptyPayLineFormValues,
  payLineFormSchema,
  payLineFormValuesToCreate,
  payLineFormValuesToUpdate,
  payLineRowToFormValues,
  type PayLineFormValues,
} from "../../lib/pay-line-form.schema";
import { EntitySelect } from "@/shared/ui";

import type { PayLineRow } from "../../model/pay-line";

export type PayLineFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dplUuid: string;
  driverUuid: string;
  payrollRunUuid: string;
  /** When set, the dialog edits this line; otherwise it adds a new one. */
  line?: PayLineRow | null;
};

export function PayLineFormDialog({
  open,
  onOpenChange,
  dplUuid,
  driverUuid,
  payrollRunUuid,
  line = null,
}: PayLineFormDialogProps) {
  const isEdit = Boolean(line);
  const createMutation = useCreatePayLineMutation();
  const updateMutation = useUpdatePayLineMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<PayLineFormValues>({
    resolver: zodResolver(payLineFormSchema),
    defaultValues: emptyPayLineFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const [watchAmount, watchQuantity] = form.watch(["amount", "quantity"]);
  const derivedRate = formatQuantityRate(watchAmount, watchQuantity);

  useEffect(() => {
    if (open) {
      form.reset(line ? payLineRowToFormValues(line) : emptyPayLineFormValues());
    }
  }, [open, line, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (line) {
        await updateMutation.mutateAsync({
          dplUuid,
          payrollRunUuid,
          lineUuid: line.uuid,
          data: payLineFormValuesToUpdate(values),
        });
        showSuccessToast("Pay line updated.");
      } else {
        await createMutation.mutateAsync({
          dplUuid,
          payrollRunUuid,
          data: payLineFormValuesToCreate(values, driverUuid, dplUuid),
        });
        showSuccessToast("Pay line added.");
      }
      onOpenChange(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isSaving) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 rounded-3xl p-0 sm:max-w-[440px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? "Edit pay line" : "Add pay line"}
          </DialogTitle>
          <DialogClose
            disabled={isSaving}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={handleSubmit} noValidate>
            <div className="flex flex-col gap-2 border-b border-line p-4">
              <FormField
                control={form.control}
                name="financial_type_uuid"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false}>
                      Type
                    </FloatingLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="financial_type"
                        params={{ category: "pay" }}
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        disabled={isSaving}
                        placeholder=""
                        className={cn(
                          floatingFieldSelectClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Amount</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="decimal"
                        disabled={isSaving}
                        onChange={(e) => field.onChange(sanitizeArPaidAmountInput(e.target.value))}
                        className={cn(
                          floatingFieldInputClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />

                    <FormField
                      control={form.control}
                      name="quantity"
                      render={({ field }) => (
                        <FormItem className="group relative">
                          <FloatingLabel floated={Boolean(field.value)}>
                            Quantity (optional)
                          </FloatingLabel>
                          <FormControl>
                            <Input
                              {...field}
                              inputMode="decimal"
                              disabled={isSaving}
                              onChange={(e) =>
                                field.onChange(sanitizeQuantityInput(e.target.value))
                              }
                              className={cn(
                                floatingFieldInputClassName,
                                field.value && floatingFieldFloatedPadding,
                              )}
                            />
                          </FormControl>
                          {derivedRate ? (
                            <p className="text-xs text-label-tertiary">Rate: {derivedRate}</p>
                          ) : null}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Description</FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        disabled={isSaving}
                        className={cn(
                          floatingFieldInputClassName,
                          field.value && floatingFieldFloatedPadding,
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 p-4">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => onOpenChange(false)}
                className="h-9 w-25 rounded-xl border border-line bg-surface text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className={cn(
                  "h-9 w-25 rounded-xl text-sm font-medium text-white disabled:opacity-60",
                  "bg-primary hover:bg-primary/75",
                )}
              >
                {isSaving ? "Saving…" : isEdit ? "Save" : "Add pay"}
              </button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
