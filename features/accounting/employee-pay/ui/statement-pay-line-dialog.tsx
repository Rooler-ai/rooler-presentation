"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { EmployeePayExtraUpdate, PayExtra } from "@/shared/api/generated/models";
import {
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  useAddEmployeePayExtraMutation,
  useEditEmployeePayExtraMutation,
} from "../hooks/use-employee-pay-mutations";
import type { EmployeePayLineRef } from "../hooks/use-employee-pay-query";
import { payExtraFormSchema, type PayExtraFormValues } from "../lib/line-form";

const FORM_ID = "employee-statement-pay-line-form";

/** `"100.00"` → `"100"`, `"33.50"` → `"33.5"` — an amount as a person would have typed it. */
const typedAmount = (value: string): string => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : value;
};

/**
 * "Add pay line" / "Edit pay line" on a statement's Pay tab — the dialog a
 * driver's statement opens from the same buttons. A pay line is extra pay — a
 * bonus, a reimbursement — with what it is for and how much; the statement's
 * bonus is their sum, so the gross and the payout follow. Editing sends only
 * what changed.
 *
 * Mounted while open (the host renders it on demand), so the form starts from
 * the line as it stands and a refetch behind it cannot wipe what is typed.
 */
export function StatementPayLineDialog({
  onClose,
  lineRef,
  pay = null,
}: {
  onClose: () => void;
  lineRef: EmployeePayLineRef;
  /** The pay line to edit; left out, the dialog adds one. */
  pay?: PayExtra | null;
}) {
  const editing = pay !== null;
  const title = editing ? "Edit pay line" : "Add pay line";

  const addMutation = useAddEmployeePayExtraMutation(lineRef);
  const editMutation = useEditEmployeePayExtraMutation(lineRef);
  const isPending = addMutation.isPending || editMutation.isPending;

  const form = useForm<PayExtraFormValues>({
    resolver: zodResolver(payExtraFormSchema),
    defaultValues: pay
      ? { description: pay.description, amount: typedAmount(pay.amount) }
      : { description: "", amount: "" },
  });

  const submitEdit = (values: PayExtraFormValues, target: PayExtra) => {
    const data: EmployeePayExtraUpdate = {};
    if (Number(values.amount) !== Number(target.amount)) data.amount = values.amount;
    if (values.description.trim() !== target.description.trim()) {
      data.description = values.description.trim();
    }
    if (Object.keys(data).length === 0) {
      onClose();
      return;
    }
    editMutation.mutate(
      { payUuid: target.uuid, data },
      {
        onSuccess: () => {
          showSuccessToast("Pay line updated.");
          onClose();
        },
        onError: (error) => showApiErrorToast(error),
      },
    );
  };

  const onSubmit = (values: PayExtraFormValues) => {
    if (pay) {
      submitEdit(values, pay);
      return;
    }
    addMutation.mutate(
      { description: values.description.trim(), amount: values.amount },
      {
        onSuccess: () => {
          showSuccessToast("Pay line added.");
          onClose();
        },
        onError: (error) => showApiErrorToast(error),
      },
    );
  };

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!next && !isPending) onClose();
      }}
      title={title}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={onClose}
          submitLabel={editing ? "Save" : title}
          pendingLabel={editing ? "Saving…" : "Adding…"}
          isPending={isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-2"
          noValidate
        >
          <EditTextField
            control={form.control}
            name="description"
            label="Description"
            placeholder="Bonus, fuel reimbursement…"
            required
            disabled={isPending}
          />
          <EditTextField
            control={form.control}
            name="amount"
            label="Amount"
            inputMode="decimal"
            required
            disabled={isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
