"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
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

import {
  useCreateChargeLineMutation,
  useUpdateChargeLineMutation,
} from "../../hooks/use-charge-lines";
import {
  chargeLineFormSchema,
  chargeLineFormValuesToCreate,
  chargeLineFormValuesToUpdate,
  chargeLineRowToFormValues,
  emptyChargeLineFormValues,
  type ChargeLineFormValues,
} from "../../lib/charge-line-form.schema";
import { EntitySelect } from "@/shared/ui";

import type { ChargeLineRow } from "../../model/charge-line";

export type ChargeLineFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dplUuid: string;
  driverUuid: string;
  payrollRunUuid: string;
  /** When set, the dialog edits this line; otherwise it adds a new one. */
  line?: ChargeLineRow | null;
};

export function ChargeLineFormDialog({
  open,
  onOpenChange,
  dplUuid,
  driverUuid,
  payrollRunUuid,
  line = null,
}: ChargeLineFormDialogProps) {
  const isEdit = Boolean(line);
  const createMutation = useCreateChargeLineMutation();
  const updateMutation = useUpdateChargeLineMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<ChargeLineFormValues>({
    resolver: zodResolver(chargeLineFormSchema),
    defaultValues: emptyChargeLineFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const [watchAmount, watchQuantity] = form.watch(["amount", "quantity"]);
  const derivedRate = formatQuantityRate(watchAmount, watchQuantity);

  // Seed the form each time the dialog opens (create → empty, edit → row).
  useEffect(() => {
    if (open) {
      form.reset(line ? chargeLineRowToFormValues(line) : emptyChargeLineFormValues());
    }
  }, [open, line, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (line) {
        await updateMutation.mutateAsync({
          dplUuid,
          payrollRunUuid,
          lineUuid: line.uuid,
          data: chargeLineFormValuesToUpdate(values),
        });
        showSuccessToast("Charge updated.");
      } else {
        await createMutation.mutateAsync({
          dplUuid,
          payrollRunUuid,
          data: chargeLineFormValuesToCreate(values, driverUuid, dplUuid),
        });
        showSuccessToast("Charge added.");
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
            {isEdit ? "Edit charge" : "Add charge"}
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
                        params={{ category: "deduction" }}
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
                name="notes"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Notes</FloatingLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        disabled={isSaving}
                        className="h-[110px] resize-none rounded-[14px] border-line px-3 pt-6 pb-2 text-sm font-medium text-label shadow-none"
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
                  "bg-accent-red hover:bg-accent-red/90",
                )}
              >
                {isSaving ? "Saving…" : isEdit ? "Save" : "Add charge"}
              </button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
