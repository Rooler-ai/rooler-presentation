"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadFiles } from "@/shared/hooks";
import { logger, sanitizeArPaidAmountInput } from "@/shared/lib";
import { workOrderPaymentFormSchema, type WorkOrderPaymentFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  UploadDropzone,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  useAddWorkOrderPaymentMutation,
  useUpdateWorkOrderPaymentMutation,
  useUploadWorkOrderReceiptMutation,
} from "../../../hooks/use-work-order-payments";
import {
  localTodayIso,
  paymentFormValues,
  toPaymentCreate,
  toPaymentUpdate,
  WORK_ORDER_RECEIPT_ACCEPT,
} from "../../../model/payments";
import { PAYMENT_TYPE_OPTIONS } from "../../../model/status-config";
import type { WorkOrderPaymentRead, WorkOrderRead } from "../../../model/types";

const FORM_ID = "work-order-payment-form";

export interface WorkOrderPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workOrder: Pick<WorkOrderRead, "uuid" | "vendor" | "payment_type">;
  /** The payment being edited; `null` records a new one. */
  payment: WorkOrderPaymentRead | null;
}

/**
 * Record or edit a payment to the repair shop (BAC-522), on the app's
 * form-modal canon (`FormModal` + the float-label `Edit*Field`s, as the
 * compensation dialog). A new payment starts on today, the work order's planned
 * way to pay and its vendor. The receipt is optional: it goes to the work
 * order's Receipts folder first and its uuid rides on the write; on an edit the
 * saved one can be kept, replaced or removed.
 */
export function WorkOrderPaymentDialog({
  open,
  onOpenChange,
  workOrder,
  payment,
}: WorkOrderPaymentDialogProps) {
  const isEdit = payment !== null;
  const addPayment = useAddWorkOrderPaymentMutation(workOrder.uuid);
  const updatePayment = useUpdateWorkOrderPaymentMutation(workOrder.uuid);
  const uploadReceipt = useUploadWorkOrderReceiptMutation(workOrder.uuid);
  const receiptDrop = useUploadFiles({ multiple: false, accept: WORK_ORDER_RECEIPT_ACCEPT });
  const [removeSavedReceipt, setRemoveSavedReceipt] = useState(false);

  const vendorUuid = workOrder.vendor?.uuid ?? null;
  const startValues = useMemo(
    () =>
      paymentFormValues(payment, {
        method: workOrder.payment_type ?? null,
        vendorUuid,
        today: localTodayIso(),
      }),
    [payment, workOrder.payment_type, vendorUuid],
  );

  const form = useForm<WorkOrderPaymentFormValues>({
    resolver: zodResolver(
      workOrderPaymentFormSchema,
    ) as unknown as Resolver<WorkOrderPaymentFormValues>,
    defaultValues: startValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { control } = form;
  const paidToUuid = useWatch({ control, name: "paid_to_uuid" });

  const { clearFiles } = receiptDrop.actions;
  useEffect(() => {
    if (!open) return;
    form.reset(startValues);
    clearFiles();
    setRemoveSavedReceipt(false);
  }, [open, startValues, form, clearFiles]);

  const isPending = addPayment.isPending || updatePayment.isPending || uploadReceipt.isPending;

  const close = () => {
    if (!isPending) onOpenChange(false);
  };

  const handleSubmit = async (values: WorkOrderPaymentFormValues) => {
    const picked = receiptDrop.getValidFiles()[0];
    let receiptUuid: string | undefined;
    if (picked) {
      try {
        receiptUuid = await uploadReceipt.mutateAsync(picked);
      } catch (error) {
        logger.captureException(error, { source: "work-orders/payments/upload-receipt" });
        showApiErrorToast(error, "Couldn't upload the receipt.");
        return;
      }
    }
    try {
      if (payment) {
        const receipt = receiptUuid ? { uuid: receiptUuid } : removeSavedReceipt ? null : undefined;
        await updatePayment.mutateAsync({
          paymentUuid: payment.uuid,
          body: toPaymentUpdate(values, receipt),
        });
        showSuccessToast("Payment updated.");
      } else {
        await addPayment.mutateAsync(toPaymentCreate(values, receiptUuid));
        showSuccessToast("Payment recorded.");
      }
      onOpenChange(false);
    } catch (error) {
      logger.captureException(error, { source: "work-orders/payments/save" });
      showApiErrorToast(
        error,
        isEdit ? "Couldn't update the payment." : "Couldn't record the payment.",
      );
    }
  };

  // The picker shows a name it doesn't have to fetch: the shop's, or the saved payee's.
  const paidToLabel =
    paidToUuid && paidToUuid === vendorUuid
      ? workOrder.vendor?.name
      : paidToUuid && paidToUuid === payment?.paid_to?.uuid
        ? (payment.paid_to.name ?? undefined)
        : undefined;

  const savedReceipt = payment?.proof_file ?? null;
  const hasPickedReceipt = receiptDrop.state.files.length > 0;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title={isEdit ? "Edit payment" : "Add payment"}
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={close}
          submitLabel={isEdit ? "Save" : "Add payment"}
          pendingLabel={isEdit ? "Saving…" : "Adding…"}
          isPending={isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-col gap-2"
          noValidate
        >
          <EditFieldRow>
            <EditTextField
              control={control}
              name="amount"
              label="Amount"
              inputMode="decimal"
              sanitize={sanitizeArPaidAmountInput}
              required
              disabled={isPending}
            />
            <EditDateField
              control={control}
              name="paid_on"
              label="Paid on"
              required
              disabled={isPending}
            />
          </EditFieldRow>

          <EditFieldRow>
            <EditSelectField
              control={control}
              name="method"
              label="Method"
              options={PAYMENT_TYPE_OPTIONS}
              disabled={isPending}
            />
            <EditTextField
              control={control}
              name="reference"
              label="Reference"
              placeholder="Check no., card last 4…"
              disabled={isPending}
            />
          </EditFieldRow>

          <EditEntityField
            control={control}
            name="paid_to_uuid"
            label="Paid to"
            entityType="vendor"
            selectedLabel={paidToLabel}
            disabled={isPending}
          />

          <EditTextareaField control={control} name="note" label="Note" disabled={isPending} />

          <div className="flex flex-col gap-1.5">
            <span className="text-sm/5 font-medium text-label-secondary">Receipt (optional)</span>
            {savedReceipt && !hasPickedReceipt ? (
              <p className="flex items-center justify-between gap-2 text-sm/5 text-label">
                <span className="min-w-0 truncate">
                  {removeSavedReceipt ? (
                    <span className="text-label-tertiary line-through">{savedReceipt.name}</span>
                  ) : (
                    <>On file: {savedReceipt.name ?? "receipt"}</>
                  )}
                </span>
                <button
                  type="button"
                  className="shrink-0 text-sm font-medium text-primary hover:underline disabled:opacity-50"
                  onClick={() => setRemoveSavedReceipt((removed) => !removed)}
                  disabled={isPending}
                >
                  {removeSavedReceipt ? "Keep" : "Remove"}
                </button>
              </p>
            ) : null}
            <UploadDropzone
              files={receiptDrop}
              disabled={isPending}
              title={
                savedReceipt
                  ? "Drop a new receipt to replace it"
                  : "Drop the receipt here, or click to browse"
              }
              caption="PDF, JPG or PNG"
              captionClassName="leading-5 text-label-tertiary"
            />
          </div>
        </form>
      </Form>
    </FormModal>
  );
}
