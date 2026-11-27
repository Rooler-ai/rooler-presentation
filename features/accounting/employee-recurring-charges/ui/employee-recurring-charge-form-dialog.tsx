"use client";

import { useEffect, useMemo, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { AssigneeSelect } from "@/entities/member";
import { useMe } from "@/entities/user";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  floatingFieldSelectClassName,
} from "@/shared/ui/floating-label-field";
import { sanitizeArPaidAmountInput } from "@/shared/schemas";
import { cn } from "@/shared/lib/cn";
import {
  COMPANY_REQUIRED_MESSAGE,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  MonthYearField,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";

import {
  useCreateEmployeeRecurringChargeMutation,
  useUpdateEmployeeRecurringChargeMutation,
} from "../hooks/use-employee-recurring-charge-mutations";
import {
  RECURRING_CHARGE_NOTES_MAX_LENGTH,
  employeeRecurringChargeCreateFormSchema,
  employeeRecurringChargeEditFormSchema,
  employeeRecurringChargeFormValuesToCreate,
  employeeRecurringChargeFormValuesToUpdate,
  employeeRecurringChargeRowToFormValues,
  emptyEmployeeRecurringChargeFormValues,
  type EmployeeRecurringChargeFormValues,
} from "../lib/employee-recurring-charge-form.schema";
import { chargeMonthToIsoDate, currentChargeMonth, isoDateToChargeMonth } from "../lib/month";
import type { EmployeeRecurringChargeRow } from "../model/employee-recurring-charge";

export type EmployeeRecurringChargeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this charge; otherwise it creates a new one. */
  charge?: EmployeeRecurringChargeRow | null;
  /** Fired after a successful create/update. */
  onSaved?: () => void;
};

/**
 * New / edit employee recurring charge — the same design-refresh dialog as a
 * driver's recurring deduction (440px, a 54px title bar with a red Close,
 * float-label 50px fields, the actions on a ruled footer). The person, the
 * company and the start month identify the charge, so they are create-only;
 * an edit sends only what PATCH takes and applies from the next statement.
 */
export function EmployeeRecurringChargeFormDialog({
  open,
  onOpenChange,
  charge = null,
  onSaved,
}: EmployeeRecurringChargeFormDialogProps) {
  const isEdit = Boolean(charge);
  const createMutation = useCreateEmployeeRecurringChargeMutation();
  const updateMutation = useUpdateEmployeeRecurringChargeMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const resolver = useMemo(
    () =>
      zodResolver(
        isEdit ? employeeRecurringChargeEditFormSchema : employeeRecurringChargeCreateFormSchema,
      ),
    [isEdit],
  );
  const form = useForm<EmployeeRecurringChargeFormValues>({
    resolver,
    defaultValues: emptyEmployeeRecurringChargeFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const singleCompanyId = useSingleCompanyId();
  // Only people with access to the charge's company are offered.
  const targetCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);
  // Nobody sets a charge on their own pay (`403 self_pay`): the viewer is not offered.
  const viewerUuid = useMe().user?.uuid;
  const notOffered = useMemo(() => (viewerUuid ? [viewerUuid] : []), [viewerUuid]);

  useEffect(() => {
    if (!open) return;
    form.reset(
      charge
        ? employeeRecurringChargeRowToFormValues(charge)
        : // A new charge starts this month unless the accountant says otherwise.
          emptyEmployeeRecurringChargeFormValues(currentChargeMonth()),
    );
  }, [open, charge, form]);

  const submit = form.handleSubmit(async (values) => {
    try {
      if (charge) {
        await updateMutation.mutateAsync({
          chargeUuid: charge.uuid,
          data: employeeRecurringChargeFormValuesToUpdate(values),
        });
        showSuccessToast("Recurring charge updated.");
      } else {
        if (!values.company_uuid && !singleCompanyId) {
          form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
          return;
        }
        await createMutation.mutateAsync(
          withCompanyUuid(
            employeeRecurringChargeFormValuesToCreate(values),
            values.company_uuid,
            singleCompanyId,
          ),
        );
        showSuccessToast("Recurring charge created.");
      }
      onSaved?.();
      onOpenChange(false);
    } catch (error: unknown) {
      // The interceptor has already reported the failure; here only what the user sees.
      if (!setCompanyChoiceError(error, form.setError)) {
        showApiErrorToast(error, "Couldn't save the recurring charge.");
      }
    }
  });

  /**
   * The dialog renders through a portal, and React bubbles events up the
   * component tree rather than the DOM — a caller that mounts this inside its
   * own `<form>` would otherwise see saving a charge submit that form too.
   */
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void submit(event);
  };

  const monthFieldClassName = cn(floatingFieldInputClassName, "w-full");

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
            {isEdit ? "Edit recurring charge" : "New recurring charge"}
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
            <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto border-b border-line p-4">
              {charge ? (
                <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
                  A change to <span className="font-medium text-label">{charge.employeeName}</span>
                  &apos;s charge applies from the next statement. Charges already on statements stay
                  as they are.
                </p>
              ) : (
                <>
                  <CompanyField variant="floating" disabled={isSaving} />

                  <FormField
                    control={form.control}
                    name="user_uuid"
                    render={({ field }) => (
                      <FormItem className="group relative">
                        <FloatingLabel
                          floated={Boolean(field.value)}
                          floatOnFocus={false}
                          trailingIcon
                        >
                          Employee
                        </FloatingLabel>
                        <FormControl>
                          <AssigneeSelect
                            value={field.value || null}
                            onChange={(uuid) => field.onChange(uuid ?? "")}
                            placeholder=""
                            allowNone={false}
                            staffOnly
                            excludeUuids={notOffered}
                            companyUuid={targetCompanyUuid}
                            disabled={isSaving}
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
                </>
              )}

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
                    <FloatingLabel floated={Boolean(field.value)}>Amount per month</FloatingLabel>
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
                  </FormItem>
                )}
              />

              {/* The month labels stay floated: a half-typed "11/" is not a value
                  yet, and a resting label would sit on top of it. */}
              <div className="flex gap-2">
                <FormField
                  control={form.control}
                  name="start_month"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated>Start month</FloatingLabel>
                      <FormControl>
                        <MonthYearField
                          value={chargeMonthToIsoDate(field.value)}
                          onChange={(iso) => field.onChange(isoDateToChargeMonth(iso))}
                          // PATCH does not take the start month.
                          disabled={isSaving || isEdit}
                          className={monthFieldClassName}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="end_month"
                  render={({ field }) => (
                    <FormItem className="group relative flex-1">
                      <FloatingLabel floated>End month (optional)</FloatingLabel>
                      <FormControl>
                        <MonthYearField
                          value={chargeMonthToIsoDate(field.value)}
                          onChange={(iso) => field.onChange(isoDateToChargeMonth(iso))}
                          disabled={isSaving}
                          className={monthFieldClassName}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <p className="text-xs text-label-tertiary">
                {isEdit
                  ? "Leave the end month empty for a charge with no end."
                  : "Put on the person's statement each time their month joins a payroll run, from the start month. Leave the end month empty for a charge with no end."}
              </p>
              {isEdit ? null : (
                <p className="text-xs text-label-tertiary">
                  A month that is already on a payroll run does not get the charge by itself: add it
                  on that statement. You are not in the list of employees — a charge on your own pay
                  is set by someone else.
                </p>
              )}

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="group relative">
                    <FloatingLabel floated={Boolean(field.value)}>Note</FloatingLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        maxLength={RECURRING_CHARGE_NOTES_MAX_LENGTH}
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
                className="h-9 w-25 rounded-xl bg-primary text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60"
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
