"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { EmployeePayLine } from "@/shared/api/generated/models";
import { formatDate, formatMoney, toIsoDate } from "@/shared/lib/format";
import { ConfirmDialog, DateField, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconTrash01 } from "@/shared/ui/icons";

import {
  useAddEmployeePayAdvanceMutation,
  useRemoveEmployeePayAdvanceMutation,
} from "../hooks/use-employee-pay-mutations";
import type { EmployeePayLineRef } from "../hooks/use-employee-pay-query";
import { advanceFormSchema, type AdvanceFormValues } from "../lib/line-form";

type Advance = NonNullable<EmployeePayLine["advances"]>[number];

/**
 * Advances: money already handed over for the month, each with its day — the
 * first of two payments in a month goes here. Adding one posts it to the
 * ledger on that day and lowers the net; removing it takes the entry back.
 */
export function LineAdvancesSection({
  line,
  lineRef,
  canPay,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  /** `employee_pay:pay`, the line is not paid, and it is not the viewer's own. */
  canPay: boolean;
}) {
  const advances = line.advances ?? [];
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Advance | null>(null);

  const addMutation = useAddEmployeePayAdvanceMutation(lineRef);
  const removeMutation = useRemoveEmployeePayAdvanceMutation(lineRef);

  const form = useForm<AdvanceFormValues>({
    resolver: zodResolver(advanceFormSchema),
    defaultValues: { paid_on: "", amount: "", note: "" },
  });

  const openForm = () => {
    form.reset({ paid_on: toIsoDate(new Date()), amount: "", note: "" });
    setAdding(true);
  };

  const submit = form.handleSubmit((values) => {
    addMutation.mutate(
      { paid_on: values.paid_on, amount: values.amount, note: values.note || null },
      { onSuccess: () => setAdding(false), onError: (error) => showApiErrorToast(error) },
    );
  });

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-label">
          Advances{" "}
          <span className="font-normal text-label-secondary tabular-nums">
            {formatMoney(line.advance)}
          </span>
        </h3>
        {canPay && !adding ? (
          <Button variant="outline" size="sm" onClick={openForm}>
            Add advance
          </Button>
        ) : null}
      </div>

      {advances.length === 0 && !adding ? (
        <p className="text-sm text-label-tertiary">No money handed over for this month yet.</p>
      ) : null}

      {advances.length > 0 ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {advances.map((advance) => (
            <li key={advance.uuid} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="w-[104px] shrink-0 text-label-secondary">
                {formatDate(advance.paid_on)}
              </span>
              <span
                className="min-w-0 flex-1 truncate text-label-secondary"
                title={advance.note ?? ""}
              >
                {advance.note || ""}
              </span>
              <span className="shrink-0 font-medium tabular-nums">
                {formatMoney(advance.amount)}
              </span>
              {canPay ? (
                <button
                  type="button"
                  aria-label={`Remove the advance of ${formatMoney(advance.amount)}`}
                  onClick={() => setRemoving(advance)}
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
              // The drawer's own form is an ancestor in the React tree.
              event.stopPropagation();
              void submit(event);
            }}
            className="flex flex-col gap-3 rounded-xl border border-line p-3"
          >
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="paid_on"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Paid on</FormLabel>
                    <FormControl>
                      <DateField
                        value={field.value}
                        onChange={field.onChange}
                        disabled={addMutation.isPending}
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
                  <FormItem>
                    <FormLabel>Amount, $</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="decimal"
                        placeholder="1500"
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
                name="note"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Note</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Optional" disabled={addMutation.isPending} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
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
                Record advance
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
        title={<>Remove the advance of {formatMoney(removing?.amount)}?</>}
        description="Its ledger entry is removed and the amount goes back into the net still to pay."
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
