"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  formatCommissionPercent,
  formatUnitCount,
  isManualBasis,
  payTypeHasCommission,
  payTypeHasSalary,
} from "@/entities/employee";
import { CommissionRateType } from "@/shared/api/generated/models";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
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
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import { useSaveEmployeePayMutation } from "../hooks/use-employee-pay-mutations";
import {
  useEmployeePayCommissionItemsQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import {
  employeePayLineFormSchema,
  lineFormValuesToSave,
  lineToFormValues,
  type EmployeePayLineFormValues,
} from "../lib/line-form";

/**
 * The figures of a month a person can change: salary, a typed commission,
 * absent days and the note. Extra pay (a bonus, a reimbursement) is a list of
 * pay lines of its own beside this form. Used by the month's drawer. `onPendingChange` says whether something is typed and not
 * saved — the host does not offer to pay over unsaved figures.
 */
export function LineFiguresForm({
  line,
  lineRef,
  canEdit,
  onOpenCommission,
  onPendingChange,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  /** The viewer may save and the month is open (not paid, its run still pending). */
  canEdit: boolean;
  /** Opens what the commission was counted from. */
  onOpenCommission: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const hasSalary = payTypeHasSalary(line.pay_type);
  const hasCommission = payTypeHasCommission(line.pay_type);
  // A manual commission counts nothing: there is no calculated figure to fall back to.
  const isManual = isManualBasis(line.commission_basis);
  const isPerUnit = line.commission_rate_type === CommissionRateType.per_unit;
  // The words for the basis' unit ("load", "hired driver") come with the items.
  const { data: commission } = useEmployeePayCommissionItemsQuery(lineRef, {
    enabled: hasCommission && !isManual,
  });
  const countedLabel = formatUnitCount(line.units_count ?? 0, commission?.unit_label);

  const saveMutation = useSaveEmployeePayMutation(lineRef);

  const form = useForm<EmployeePayLineFormValues>({
    resolver: zodResolver(employeePayLineFormSchema),
    defaultValues: lineToFormValues(line),
  });

  // Each write answers with the whole line: the saved figures become the
  // form's baseline — but a field the person is still typing in is kept.
  useEffect(() => {
    form.reset(lineToFormValues(line), { keepDirtyValues: true });
  }, [line, form]);

  const typedCommission = form.watch("commission_amount");
  const pendingSave = lineFormValuesToSave(form.watch(), line);
  const hasPending = Boolean(pendingSave) && canEdit;
  useEffect(() => {
    onPendingChange?.(hasPending);
  }, [hasPending, onPendingChange]);

  const save = form.handleSubmit((values) => {
    const body = lineFormValuesToSave(values, line);
    if (!body) return;
    saveMutation.mutate(body, {
      onSuccess: (saved) => {
        form.reset(lineToFormValues(saved));
        showSuccessToast("Saved.");
      },
      onError: (error) => showApiErrorToast(error),
    });
  });

  return (
    <Form {...form}>
      <form onSubmit={save} className="flex flex-col gap-3">
        {/* `items-start`: a field with a hint is taller than its neighbour, and a
          stretched field spreads its label and input apart. */}
        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
          {hasSalary ? (
            <FormField
              control={form.control}
              name="salary_amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Salary, $</FormLabel>
                  <FormControl>
                    <Input {...field} inputMode="decimal" disabled={!canEdit} />
                  </FormControl>
                  {line.prorated && line.days_covered != null && line.days_in_month != null ? (
                    <FormDescription>
                      Prorated: the contract covers {line.days_covered} of {line.days_in_month}{" "}
                      days.
                    </FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          {hasCommission ? (
            <FormField
              control={form.control}
              name="commission_amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Commission, $</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="decimal"
                      disabled={!canEdit}
                      placeholder={
                        isManual ? "0.00" : `Calculated: ${formatMoney(line.commission_calculated)}`
                      }
                    />
                  </FormControl>
                  <FormDescription>
                    {isManual ? (
                      "Typed each month: this contract counts nothing."
                    ) : (
                      <>
                        {isPerUnit
                          ? `${formatMoney(line.commission_unit_amount)} × `
                          : `${formatCommissionPercent(line.commission_percent)} of ${formatMoney(line.base_amount ?? line.gross_amount)} · `}
                        <button
                          type="button"
                          onClick={onOpenCommission}
                          className="cursor-pointer font-medium text-primary hover:underline"
                        >
                          {countedLabel}
                        </button>
                      </>
                    )}
                    {typedCommission !== "" && canEdit && !isManual ? (
                      <>
                        {" · "}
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
                    ) : null}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          <FormField
            control={form.control}
            name="absent_days"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Absent days</FormLabel>
                <FormControl>
                  <Input {...field} inputMode="decimal" disabled={!canEdit} />
                </FormControl>
                <FormDescription>
                  Recorded only — to deduct for absence, add a charge.
                </FormDescription>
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
                  <Textarea {...field} rows={2} disabled={!canEdit} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {canEdit ? (
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!pendingSave || saveMutation.isPending}
              onClick={() => form.reset(lineToFormValues(line))}
            >
              Discard
            </Button>
            <Button type="submit" size="sm" disabled={!pendingSave || saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner className="me-2 size-4" aria-hidden /> : null}
              Save
            </Button>
          </div>
        ) : null}
      </form>
    </Form>
  );
}
