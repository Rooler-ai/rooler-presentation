"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { getApiErrorMessage } from "@/shared/lib/errors";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2, Magnet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { DateField } from "@/shared/ui";
import {
  arBatchLoadPaymentsFormSchema,
  sanitizeArPaidAmountInput,
  type ArBatchLoadPaymentsFormValues,
} from "@/shared/schemas";

import type { ArInvoiceRead } from "@/shared/api/generated/models";
import { formatArMoney, getLoadRemainingPaidAmountInput } from "../lib";
import { useRegisterArBatchLoadPaymentsMutation } from "../hooks/use-register-ar-batch-load-payments-mutation";

type ArBatchLoadPaymentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batchUuid: string;
  selectedLoads: ArInvoiceRead[];
  onSubmitted?: () => void;
};

const formatOptionalMoney = (value: string | null | undefined) =>
  value ? formatArMoney(value) : "—";

/**
 * What the customer owes on this line. `invoice_amount` is the bare linehaul
 * since billable accessorials became their own fee rows, so showing it beside a
 * payment field that fills with the full balance would read as an overpayment.
 */
const billedAmount = (load: ArInvoiceRead) => load.billed_total ?? load.invoice_amount;

/** Local calendar day — `DateField` reads/writes local date parts, so UTC would drift. */
const paymentDateDefault = () => format(new Date(), "yyyy-MM-dd");

export function ArBatchLoadPaymentDialog({
  open,
  onOpenChange,
  batchUuid,
  selectedLoads,
  onSubmitted,
}: ArBatchLoadPaymentDialogProps) {
  const registerPaymentMutation = useRegisterArBatchLoadPaymentsMutation();

  const defaultValues = useMemo<ArBatchLoadPaymentsFormValues>(
    () => ({
      payments: selectedLoads.map((load) => ({
        loadUuid: load.load.uuid,
        paymentDate: paymentDateDefault(),
        referenceNumber: "",
        amount: "",
      })),
    }),
    [selectedLoads],
  );

  const form = useForm<ArBatchLoadPaymentsFormValues>({
    resolver: zodResolver(arBatchLoadPaymentsFormSchema),
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    form.reset(defaultValues);
  }, [defaultValues, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      await registerPaymentMutation.mutateAsync({
        batchUuid,
        loadUuids: values.payments.map((p) => p.loadUuid),
        body: {
          payments: values.payments.map((item) => {
            const ref = item.referenceNumber?.trim() ?? "";
            return {
              load_uuid: item.loadUuid,
              amount: item.amount,
              payment_date: item.paymentDate,
              reference_number: ref.length > 0 ? ref : null,
              note: null,
            };
          }),
        },
      });
      toast.success(
        `Registered payment for ${values.payments.length} load${values.payments.length > 1 ? "s" : ""}`,
      );
      onOpenChange(false);
      onSubmitted?.();
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to register payment"));
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>Register payment</DialogTitle>
          <DialogDescription>
            For each load, set payment date, reference, and paid amount.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={handleSubmit} className="flex max-h-[70vh] flex-col">
            <div className="overflow-y-auto">
              <div className="hidden grid-cols-[minmax(0,1fr)_160px_120px_100px_110px_150px] items-center border-b bg-muted/30 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
                <span>Load</span>
                <span>Payment date</span>
                <span>Reference</span>
                <span className="text-right">Received</span>
                <span className="text-right">Invoice</span>
                <span className="text-right">Payment</span>
              </div>
              {selectedLoads.map((load, index) => (
                <div key={load.uuid} className="border-b px-4 py-3 last:border-b-0">
                  <div className="mb-3 min-w-0 md:mb-0 md:hidden">
                    <p className="text-sm font-medium break-words text-foreground">
                      Load #{load.load.load_number ?? "—"}
                    </p>
                    <p className="mt-0.5 break-words text-xs text-muted-foreground">
                      Ref {load.load.internal_id ?? "—"} · Invoice{" "}
                      {formatOptionalMoney(billedAmount(load))} · Received{" "}
                      {formatOptionalMoney(load.amount_received)}
                    </p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_160px_120px_100px_110px_150px] md:items-center">
                    <div className="min-w-0 max-md:hidden">
                      <p className="text-sm font-medium break-words text-foreground">
                        Load #{load.load.load_number ?? "—"}
                      </p>
                      {load.load.internal_id ? (
                        <p className="mt-0.5 break-words text-xs text-muted-foreground">
                          Ref {load.load.internal_id}
                        </p>
                      ) : null}
                    </div>

                    <FormField
                      control={form.control}
                      name={`payments.${index}.paymentDate`}
                      render={({ field }) => (
                        <FormItem className="grid gap-1">
                          <FormLabel className="text-xs font-normal text-muted-foreground md:sr-only">
                            Payment date
                          </FormLabel>
                          <FormControl>
                            <DateField
                              value={field.value ?? ""}
                              onChange={field.onChange}
                              disabled={registerPaymentMutation.isPending}
                              className="h-9 w-full min-w-0 rounded-md border-input bg-transparent px-3 shadow-xs"
                            />
                          </FormControl>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name={`payments.${index}.referenceNumber`}
                      render={({ field }) => (
                        <FormItem className="grid gap-1">
                          <FormLabel className="text-xs font-normal text-muted-foreground md:sr-only">
                            Reference
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Optional"
                              disabled={registerPaymentMutation.isPending}
                              className="h-9 w-full min-w-0"
                              {...field}
                              value={field.value ?? ""}
                            />
                          </FormControl>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />

                    <div className="flex items-center justify-between gap-2 md:block md:text-right">
                      <span className="text-xs font-medium text-muted-foreground md:hidden">
                        Received
                      </span>
                      <p className="text-sm font-medium tabular-nums text-foreground">
                        {formatOptionalMoney(load.amount_received)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 md:block md:text-right">
                      <span className="text-xs font-medium text-muted-foreground md:hidden">
                        Invoice
                      </span>
                      <p className="text-sm font-medium tabular-nums text-foreground">
                        {formatOptionalMoney(billedAmount(load))}
                      </p>
                    </div>

                    <FormField
                      control={form.control}
                      name={`payments.${index}.amount`}
                      render={({ field }) => {
                        const fillAmount = getLoadRemainingPaidAmountInput(load);
                        return (
                          <FormItem className="grid gap-1 md:justify-self-end">
                            <FormLabel className="text-xs font-normal text-muted-foreground md:sr-only">
                              Payment
                            </FormLabel>
                            <FormControl>
                              <div className="flex w-full items-center gap-1 md:w-[150px]">
                                <div className="relative min-w-0 flex-1">
                                  <span
                                    aria-hidden
                                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm tabular-nums text-muted-foreground"
                                  >
                                    $
                                  </span>
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    placeholder="0.00"
                                    disabled={registerPaymentMutation.isPending}
                                    className="h-9 w-full min-w-0 pl-7 pr-2 text-sm tabular-nums"
                                    name={field.name}
                                    ref={field.ref}
                                    onBlur={field.onBlur}
                                    value={field.value ?? ""}
                                    onChange={(event) =>
                                      field.onChange(
                                        sanitizeArPaidAmountInput(event.currentTarget.value),
                                      )
                                    }
                                  />
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  disabled={registerPaymentMutation.isPending || !fillAmount}
                                  className="h-9 w-9 shrink-0 cursor-pointer rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                  aria-label="Fill paid amount with remaining balance"
                                  title="Fill with remaining balance"
                                  onClick={() => {
                                    if (!fillAmount) return;
                                    form.setValue(`payments.${index}.amount`, fillAmount, {
                                      shouldValidate: true,
                                      shouldDirty: true,
                                      shouldTouch: true,
                                    });
                                  }}
                                >
                                  <Magnet size={20} strokeWidth={1.5} aria-hidden />
                                </Button>
                              </div>
                            </FormControl>
                            <FormMessage className="text-[11px]" />
                          </FormItem>
                        );
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <DialogFooter className="border-t px-4 py-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={registerPaymentMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={registerPaymentMutation.isPending}>
                {registerPaymentMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save payment"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
