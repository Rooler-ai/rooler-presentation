"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { EmployeePayChargeUpdate, EmployeePayLine } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";
import {
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  useAddEmployeePayChargeMutation,
  useEditEmployeePayChargeMutation,
} from "../hooks/use-employee-pay-mutations";
import {
  useEmployeeOpenBalancesQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import { installmentDefaultAmount } from "../lib/charges";
import {
  balanceTakesCharge,
  chargeExceedsBalance,
  chargeFormSchema,
  type ChargeFormValues,
} from "../lib/line-form";

type Charge = NonNullable<EmployeePayLine["charges"]>[number];

const EMPTY: ChargeFormValues = { amount: "", reason: "", balance_uuid: "" };

/** `"100.00"` → `"100"`, `"33.50"` → `"33.5"` — an amount as a person would have typed it. */
const typedAmount = (value: string): string => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : value;
};

/**
 * "Add charge" / "Add installment" / "Edit charge" on a statement's page — the
 * dialog a driver's statement opens from the same buttons.
 *
 * `one_time` is an ordinary charge: what it is for and how much. `balance` is
 * an extra installment toward one of the person's open balances: the balance
 * is picked first and fills in its own description and installment; more than
 * the balance has room for is refused here, before the request (`422
 * over_balance`). A person with no open balance gets that said instead of a
 * form that cannot be saved.
 *
 * With `charge` it edits that ordinary charge and sends only what changed
 * (`PATCH`, BAC-547).
 *
 * Mounted while open (the host renders it on demand), so the form starts from
 * the charge as it stands and a refetch behind it cannot wipe what is typed.
 */
export function StatementChargeDialog({
  onClose,
  line,
  lineRef,
  kind,
  charge = null,
}: {
  onClose: () => void;
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  kind: "one_time" | "balance";
  /** The charge to edit; left out, the dialog adds one. */
  charge?: Charge | null;
}) {
  const installment = kind === "balance";
  const editing = charge !== null;
  const title = editing ? "Edit charge" : installment ? "Add installment" : "Add charge";
  const formId = `employee-statement-${kind}-form`;

  const addMutation = useAddEmployeePayChargeMutation(lineRef);
  const editMutation = useEditEmployeePayChargeMutation(lineRef);
  const isPending = addMutation.isPending || editMutation.isPending;

  const form = useForm<ChargeFormValues>({
    resolver: zodResolver(chargeFormSchema),
    defaultValues: charge
      ? { amount: typedAmount(charge.amount), reason: charge.reason, balance_uuid: "" }
      : EMPTY,
  });
  const { setValue, getValues, clearErrors } = form;

  // The balance whose description and installment were last put into the form:
  // a refetch of the balances must not fill a field the person has emptied.
  const filledFor = useRef<string | null>(null);

  const balancesQuery = useEmployeeOpenBalancesQuery(lineRef, {
    enabled: installment && !editing,
  });
  const openBalances = balancesQuery.data;
  // A balance whose installments on unsettled statements already cover what
  // is owed has no room left, so it is not offered.
  const balances = installment ? (openBalances ?? []).filter(balanceTakesCharge) : [];
  const balanceUuid = form.watch("balance_uuid");
  const picked = balances.find((balance) => balance.uuid === balanceUuid);

  useEffect(() => {
    if (!balanceUuid || filledFor.current === balanceUuid) return;
    const balance = openBalances?.find((item) => item.uuid === balanceUuid);
    if (!balance) return;
    filledFor.current = balanceUuid;
    clearErrors("balance_uuid");
    // The balance's own description is the usual one, its installment the usual amount.
    if (!getValues("reason").trim()) {
      setValue("reason", balance.description, { shouldValidate: true });
    }
    const usual = installmentDefaultAmount(balance);
    if (usual && !getValues("amount").trim()) {
      setValue("amount", usual, { shouldValidate: true });
    }
  }, [balanceUuid, openBalances, clearErrors, getValues, setValue]);

  const submitEdit = (values: ChargeFormValues, target: Charge) => {
    const data: EmployeePayChargeUpdate = {};
    if (Number(values.amount) !== Number(target.amount)) data.amount = values.amount;
    if (values.reason.trim() !== target.reason.trim()) data.reason = values.reason.trim();
    if (Object.keys(data).length === 0) {
      onClose();
      return;
    }
    editMutation.mutate(
      { chargeUuid: target.uuid, data },
      {
        onSuccess: () => {
          showSuccessToast("Charge updated.");
          onClose();
        },
        onError: (error) => showApiErrorToast(error),
      },
    );
  };

  const onSubmit = (values: ChargeFormValues) => {
    if (charge) {
      submitEdit(values, charge);
      return;
    }
    const { balance_uuid: pickedUuid, ...added } = values;
    if (installment && !pickedUuid) {
      form.setError("balance_uuid", {
        type: "required",
        message: "Pick the balance this pays toward",
      });
      return;
    }
    const toward = installment ? balances.find((balance) => balance.uuid === pickedUuid) : null;
    if (toward && chargeExceedsBalance(added.amount, toward)) {
      form.setError("amount", {
        type: "over_balance",
        message: `At most ${formatMoney(toward.remaining_after_pending)} is left on this balance`,
      });
      return;
    }
    // `over_balance` after a concurrent change and `409 balance_closed` come
    // back in the backend's words.
    addMutation.mutate(installment ? { ...added, balance_uuid: pickedUuid } : added, {
      onSuccess: () => {
        showSuccessToast(installment ? "Installment added." : "Charge added.");
        onClose();
      },
      onError: (error) => showApiErrorToast(error),
    });
  };

  // What stands in the form's place while an installment has nothing to be put toward.
  const blocked =
    !installment || editing ? null : balancesQuery.isLoading ? (
      <Skeleton className="h-[50px] rounded-[14px]" />
    ) : balancesQuery.isError ? (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-label-secondary">The balances could not be loaded.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void balancesQuery.refetch()}
        >
          Try again
        </Button>
      </div>
    ) : balances.length === 0 ? (
      <p className="text-sm text-label-secondary">
        {line.employee.full_name || "This person"} has no open balance with anything left to pay.
      </p>
    ) : null;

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
          formId={formId}
          onCancel={onClose}
          submitLabel={editing ? "Save" : title}
          pendingLabel={editing ? "Saving…" : "Adding…"}
          isPending={isPending}
          submitDisabled={blocked !== null}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-2"
          noValidate
        >
          {blocked ?? (
            <>
              {installment && !editing ? (
                <>
                  <EditSelectField
                    control={form.control}
                    name="balance_uuid"
                    label="Balance"
                    required
                    disabled={isPending}
                    options={balances.map((balance) => ({
                      value: balance.uuid,
                      label: `${balance.description} · ${formatMoney(balance.remaining_after_pending)} left`,
                    }))}
                  />
                  {picked ? (
                    <p className="px-1 text-xs text-label-tertiary">
                      It comes off the balance when the statement is settled. Up to{" "}
                      {formatMoney(picked.remaining_after_pending)} is left.
                    </p>
                  ) : null}
                </>
              ) : null}
              <EditTextField
                control={form.control}
                name="reason"
                label="Description"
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
            </>
          )}
        </form>
      </Form>
    </FormModal>
  );
}
