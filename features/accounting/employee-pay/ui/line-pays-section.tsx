"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { EmployeePayLine, PayExtra } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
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
  useAddEmployeePayExtraMutation,
  useRemoveEmployeePayExtraMutation,
} from "../hooks/use-employee-pay-mutations";
import type { EmployeePayLineRef } from "../hooks/use-employee-pay-query";
import { payExtraFormSchema, type PayExtraFormValues } from "../lib/line-form";

const EMPTY: PayExtraFormValues = { description: "", amount: "" };

/**
 * Extra pay in the month's drawer: pay lines — a bonus, a reimbursement — each
 * with what it is for, added and removed one by one (BAC-547 Part 7). Their sum
 * is the month's bonus, so the gross, the net and the cost follow. The same
 * lines are on the statement's Pay tab, where they can also be edited.
 */
export function LinePaysSection({
  line,
  lineRef,
  canEdit,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  /** `employee_pay:update` and the line is not paid. */
  canEdit: boolean;
}) {
  const pays = line.pays ?? [];
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<PayExtra | null>(null);

  const addMutation = useAddEmployeePayExtraMutation(lineRef);
  const removeMutation = useRemoveEmployeePayExtraMutation(lineRef);

  const form = useForm<PayExtraFormValues>({
    resolver: zodResolver(payExtraFormSchema),
    defaultValues: EMPTY,
  });

  const openForm = () => {
    form.reset(EMPTY);
    setAdding(true);
  };

  const submit = form.handleSubmit((values) => {
    addMutation.mutate(
      { description: values.description.trim(), amount: values.amount },
      {
        onSuccess: () => setAdding(false),
        onError: (error) => showApiErrorToast(error),
      },
    );
  });

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-label">
          Extra pay{" "}
          <span className="font-normal text-label-secondary tabular-nums">
            {formatMoney(line.bonus)}
          </span>
        </h3>
        {canEdit && !adding ? (
          <Button variant="outline" size="sm" onClick={openForm}>
            Add pay line
          </Button>
        ) : null}
      </div>

      {pays.length === 0 && !adding ? (
        <p className="text-sm text-label-tertiary">No extra pay this month.</p>
      ) : null}

      {pays.length > 0 ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {pays.map((pay) => (
            <li key={pay.uuid} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate" title={pay.description}>
                {pay.description}
              </span>
              <span className="shrink-0 font-medium tabular-nums">{formatMoney(pay.amount)}</span>
              {canEdit ? (
                <button
                  type="button"
                  aria-label={`Remove the pay line "${pay.description}"`}
                  onClick={() => setRemoving(pay)}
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
                        placeholder="200"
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
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Bonus, fuel reimbursement…"
                        disabled={addMutation.isPending}
                      />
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
                Add pay line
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
        title={<>Remove the pay line of {formatMoney(removing?.amount)}?</>}
        description={`"${removing?.description ?? ""}" is removed and the month's gross goes down by its amount.`}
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
