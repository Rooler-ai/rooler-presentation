"use client";

import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { isManualBasis, payTypeHasCommission, payTypeHasSalary } from "@/entities/employee";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";
import {
  EditTextField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useSaveEmployeePayMutation } from "../hooks/use-employee-pay-mutations";
import type { EmployeePayLineRef } from "../hooks/use-employee-pay-query";
import {
  employeePayLineFormSchema,
  lineFormValuesToSave,
  lineToFormValues,
  type EmployeePayLineFormValues,
} from "../lib/line-form";

const FORM_ID = "employee-statement-pay-form";

/** A line under a field: what the figure means or how it is reached. */
const Hint = ({ children }: { children: ReactNode }) => (
  <p className="-mt-1 px-1 text-xs text-label-tertiary">{children}</p>
);

/**
 * "Edit pay" on a statement's page: the fixed figures a person can change —
 * salary, a typed commission — with the absent days and the note that go with
 * them. Extra pay (a bonus, a reimbursement) is a pay line of its own, added
 * from the Pay tab. Only what changed is sent; an emptied commission goes back to the
 * calculated one. The note is the one remark printed on the statement's PDF;
 * the thread of notes is behind the header's notes button.
 *
 * Mounted while open (the host renders it on demand), so it starts from the
 * line as it stands and a refetch behind it cannot wipe what is being typed.
 */
export function StatementPayDialog({
  onClose,
  line,
  lineRef,
}: {
  onClose: () => void;
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
}) {
  const hasSalary = payTypeHasSalary(line.pay_type);
  const hasCommission = payTypeHasCommission(line.pay_type);
  // A manual commission counts nothing: there is no calculated figure to fall back to.
  const isManual = isManualBasis(line.commission_basis);

  const saveMutation = useSaveEmployeePayMutation(lineRef);
  const form = useForm<EmployeePayLineFormValues>({
    resolver: zodResolver(employeePayLineFormSchema),
    defaultValues: lineToFormValues(line),
  });
  const typedCommission = form.watch("commission_amount");

  const onSubmit = (values: EmployeePayLineFormValues) => {
    const body = lineFormValuesToSave(values, line);
    if (!body) {
      onClose();
      return;
    }
    saveMutation.mutate(body, {
      onSuccess: () => {
        showSuccessToast("Saved.");
        onClose();
      },
      onError: (error) => showApiErrorToast(error),
    });
  };

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!next && !saveMutation.isPending) onClose();
      }}
      title="Edit pay"
      keepOnOutsidePress
      footer={
        <FormModalFooter formId={FORM_ID} onCancel={onClose} isPending={saveMutation.isPending} />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-2"
          noValidate
        >
          {hasSalary ? (
            <>
              <EditTextField
                control={form.control}
                name="salary_amount"
                label="Salary"
                inputMode="decimal"
                required
                disabled={saveMutation.isPending}
              />
              {line.prorated && line.days_covered != null && line.days_in_month != null ? (
                <Hint>
                  Prorated: the contract covers {line.days_covered} of {line.days_in_month} days.
                </Hint>
              ) : null}
            </>
          ) : null}

          {hasCommission ? (
            <>
              <EditTextField
                control={form.control}
                name="commission_amount"
                label="Commission"
                inputMode="decimal"
                placeholder={
                  isManual ? "0.00" : `Calculated: ${formatMoney(line.commission_calculated)}`
                }
                disabled={saveMutation.isPending}
              />
              <Hint>
                {isManual ? (
                  "Typed each month: this contract counts nothing."
                ) : typedCommission !== "" ? (
                  <>
                    Typed by hand: it no longer follows what is counted.{" "}
                    <button
                      type="button"
                      onClick={() =>
                        form.setValue("commission_amount", "", {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      className="cursor-pointer font-medium text-primary hover:underline"
                    >
                      Back to calculated
                    </button>
                  </>
                ) : (
                  "Leave it empty to pay the calculated figure."
                )}
              </Hint>
            </>
          ) : null}

          <EditTextField
            control={form.control}
            name="absent_days"
            label="Absent days"
            inputMode="decimal"
            disabled={saveMutation.isPending}
          />
          <Hint>Recorded only — to deduct for absence, add a charge.</Hint>

          <EditTextareaField
            control={form.control}
            name="note"
            label="Note"
            placeholder="Printed on the statement's PDF"
            disabled={saveMutation.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
