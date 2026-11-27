"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { EmployeePayLine } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconTrash01 } from "@/shared/ui/icons";

import {
  useAddEmployeePayChargeMutation,
  useRemoveEmployeePayChargeMutation,
} from "../hooks/use-employee-pay-mutations";
import {
  useEmployeeOpenBalancesQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import {
  balanceTakesCharge,
  chargeExceedsBalance,
  chargeFormSchema,
  type ChargeFormValues,
} from "../lib/line-form";

type Charge = NonNullable<EmployeePayLine["charges"]>[number];

/**
 * What raised a charge, when it was not typed here: an installment of a
 * balance (it comes off the balance when the statement is settled) or a
 * recurring charge. Both are put on the statement when the month joins a run.
 */
/** The select's "not toward a balance" value. */
const NO_BALANCE = "none";

const CHARGE_KIND_LABELS: Record<string, string> = {
  balance: "Balance",
  recurring: "Recurring",
};

/**
 * Charges: money taken off the month — a fine, unpaid absence, damage — each
 * with its reason; a balance installment and a recurring charge say so. A charge lowers the net and the month's cost and never
 * reaches the ledger: it is money not paid.
 */
export function LineChargesSection({
  line,
  lineRef,
  canEdit,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  /** `employee_pay:update` and the line is not paid. */
  canEdit: boolean;
}) {
  const charges = line.charges ?? [];
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Charge | null>(null);

  const addMutation = useAddEmployeePayChargeMutation(lineRef);
  const removeMutation = useRemoveEmployeePayChargeMutation(lineRef);

  const form = useForm<ChargeFormValues>({
    resolver: zodResolver(chargeFormSchema),
    defaultValues: { amount: "", reason: "", balance_uuid: "" },
  });

  // The person's open balances: a charge can be an extra (or a different)
  // installment toward one. Asked only once the form is opened.
  // A balance whose installments on unsettled statements already cover what
  // is owed has no room left, so it is not offered.
  const { data: openBalances = [] } = useEmployeeOpenBalancesQuery(lineRef, { enabled: adding });
  const balances = openBalances.filter(balanceTakesCharge);
  const pickedBalance = balances.find((balance) => balance.uuid === form.watch("balance_uuid"));

  const openForm = () => {
    form.reset({ amount: "", reason: "", balance_uuid: "" });
    setAdding(true);
  };

  const submit = form.handleSubmit((values) => {
    const { balance_uuid: balanceUuid, ...charge } = values;
    // More than the balance has room for is `422 over_balance` — said here, before the request.
    const toward = balances.find((balance) => balance.uuid === balanceUuid);
    if (toward && chargeExceedsBalance(charge.amount, toward)) {
      form.setError("amount", {
        type: "over_balance",
        message: `At most ${formatMoney(toward.remaining_after_pending)} is left on this balance`,
      });
      return;
    }
    // `over_balance` after a concurrent change, `409 balance_closed` come back in the backend's words.
    addMutation.mutate(balanceUuid ? { ...charge, balance_uuid: balanceUuid } : charge, {
      onSuccess: () => setAdding(false),
      onError: (error) => showApiErrorToast(error),
    });
  });

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-label">
          Charges{" "}
          <span className="font-normal text-label-secondary tabular-nums">
            {formatMoney(line.charge_total)}
          </span>
        </h3>
        {canEdit && !adding ? (
          <Button variant="outline" size="sm" onClick={openForm}>
            Add charge
          </Button>
        ) : null}
      </div>

      {charges.length === 0 && !adding ? (
        <p className="text-sm text-label-tertiary">Nothing is taken off this month.</p>
      ) : null}

      {charges.length > 0 ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {charges.map((charge) => (
            <li key={charge.uuid} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate" title={charge.reason}>
                {charge.reason}
              </span>
              {CHARGE_KIND_LABELS[charge.kind ?? ""] ? (
                <span className="shrink-0 rounded-full border border-line bg-surface-secondary px-2 py-0.5 text-xs font-medium text-label-secondary">
                  {CHARGE_KIND_LABELS[charge.kind ?? ""]}
                </span>
              ) : null}
              <span className="shrink-0 font-medium tabular-nums">
                {formatMoney(charge.amount)}
              </span>
              {canEdit ? (
                <button
                  type="button"
                  aria-label={`Remove the charge "${charge.reason}"`}
                  onClick={() => setRemoving(charge)}
                  className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-label-tertiary hover:text-destructive"
                >
                  <IconTrash01 className="size-4" aria-hidden />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {adding ? (
        <Form {...form}>
          <form
            onSubmit={(event) => {
              event.stopPropagation();
              void submit(event);
            }}
            className="flex flex-col gap-3 rounded-xl border border-line p-3"
          >
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[140px_1fr]">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount, $</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="decimal"
                        placeholder="100"
                        disabled={addMutation.isPending}
                        autoFocus
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reason</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Late report, 2 unpaid days off…"
                        disabled={addMutation.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {balances.length > 0 ? (
              <FormField
                control={form.control}
                name="balance_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Toward a balance</FormLabel>
                    <Select
                      value={field.value || NO_BALANCE}
                      onValueChange={(value) => {
                        const next = value === NO_BALANCE ? "" : value;
                        field.onChange(next);
                        // The balance's own description is the usual reason.
                        const balance = balances.find((item) => item.uuid === next);
                        if (balance && !form.getValues("reason").trim()) {
                          form.setValue("reason", balance.description, { shouldValidate: true });
                        }
                      }}
                      disabled={addMutation.isPending}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NO_BALANCE}>No — an ordinary charge</SelectItem>
                        {balances.map((balance) => (
                          <SelectItem key={balance.uuid} value={balance.uuid}>
                            {balance.description} · {formatMoney(balance.remaining_after_pending)}{" "}
                            left
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {pickedBalance ? (
                      <FormDescription>
                        An extra payment toward this balance: it comes off the balance when the
                        statement is settled. Up to{" "}
                        {formatMoney(pickedBalance.remaining_after_pending)} is left.
                      </FormDescription>
                    ) : null}
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAdding(false)}
                disabled={addMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={addMutation.isPending}>
                {addMutation.isPending ? <Spinner className="me-2 size-4" aria-hidden /> : null}
                Add charge
              </Button>
            </div>
          </form>
        </Form>
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={<>Remove the charge of {formatMoney(removing?.amount)}?</>}
        description={
          removing?.kind === "balance"
            ? `"${removing.reason}" is removed: this month's installment is skipped, the amount goes back into the net and stays on the balance.`
            : removing?.kind === "recurring"
              ? `"${removing.reason}" is removed from this month only; the recurring charge itself goes on.`
              : `"${removing?.reason ?? ""}" is removed and the amount goes back into the net.`
        }
        confirmLabel="Remove"
        onConfirm={() => {
          if (!removing) return;
          removeMutation.mutate(removing.uuid, { onError: (error) => showApiErrorToast(error) });
          setRemoving(null);
        }}
      />
    </section>
  );
}
