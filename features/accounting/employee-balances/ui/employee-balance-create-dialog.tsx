"use client";

import { useEffect, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { AssigneeSelect } from "@/entities/member";
import { useMe } from "@/entities/user";
import type { EmployeeBalanceDetail } from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";
import {
  COMPANY_REQUIRED_MESSAGE,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  DateField,
  MonthYearField,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle } from "@/shared/ui/icons";

import { useCreateEmployeeBalanceMutation } from "../hooks/use-employee-balance-mutations";
import {
  BALANCE_NOTES_MAX_LENGTH,
  emptyEmployeeBalanceCreateFormValues,
  employeeBalanceCreateFormSchema,
  employeeBalanceFormValuesToCreate,
  type EmployeeBalanceCreateFormValues,
} from "../lib/employee-balance-form.schema";
import { balanceMonthToIsoDate, isoDateToBalanceMonth } from "../lib/month";

export interface EmployeeBalanceCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (balance: EmployeeBalanceDetail) => void;
}

const makeDefaults = () => emptyEmployeeBalanceCreateFormValues(toIsoDate(new Date()));

const ERROR_CLASS = "absolute left-0 top-full truncate text-xs leading-tight";

/** A label's "i" with a hint behind it — as in the driver balance form. */
function LabelHint({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="focus-visible:ring-ring inline-flex cursor-default rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          <IconInfoCircle className="size-3.5 text-label-tertiary" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        {children}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Open a balance for an office employee: a fixed sum they owe (a loan, an
 * advance spread over months, a damage) and what comes off each month's
 * statement. The layout is the driver balance form's; the fields are the ones
 * the employee endpoint takes.
 */
export function EmployeeBalanceCreateDialog({
  open,
  onOpenChange,
  onCreated,
}: EmployeeBalanceCreateDialogProps) {
  const createMutation = useCreateEmployeeBalanceMutation();

  const form = useForm<EmployeeBalanceCreateFormValues>({
    resolver: zodResolver(employeeBalanceCreateFormSchema),
    defaultValues: makeDefaults(),
    mode: "onSubmit",
  });
  const singleCompanyId = useSingleCompanyId();
  // Only people with access to the balance's company are offered.
  const targetCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);
  // Nobody opens a balance for themselves (`403 self_pay`): the viewer is not offered.
  const viewerUuid = useMe().user?.uuid;
  const notOffered = useMemo(() => (viewerUuid ? [viewerUuid] : []), [viewerUuid]);

  // The dialog stays mounted while closed, so the form doesn't reset on its
  // own — without this, a half-typed field reappears the next time it opens.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) form.reset(makeDefaults());
    wasOpen.current = open;
  }, [open, form]);

  const isPending = createMutation.isPending;

  const onSubmit = async (values: EmployeeBalanceCreateFormValues) => {
    if (!values.company_uuid && !singleCompanyId) {
      form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
      return;
    }
    try {
      const created = await createMutation.mutateAsync(
        withCompanyUuid(
          employeeBalanceFormValuesToCreate(values),
          values.company_uuid,
          singleCompanyId,
        ),
      );
      showSuccessToast("Employee balance created.");
      form.reset(makeDefaults());
      onOpenChange(false);
      onCreated?.(created);
    } catch (error) {
      if (!setCompanyChoiceError(error, form.setError)) showApiErrorToast(error);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[90vh] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[560px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            New Employee Balance
          </DialogTitle>
          <DialogClose
            disabled={isPending}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex flex-col gap-4 overflow-y-auto p-4">
              <CompanyField disabled={isPending} />

              <FormField
                control={form.control}
                name="user_uuid"
                render={({ field }) => (
                  <FormItem className="relative">
                    <FormLabel className="flex items-center gap-1">
                      Employee <span className="text-destructive">*</span>
                      <LabelHint>
                        Office staff with access to the company. You are not in the list: a balance
                        of your own has to be opened by someone else.
                      </LabelHint>
                    </FormLabel>
                    <FormControl>
                      <AssigneeSelect
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        placeholder="Select an employee"
                        allowNone={false}
                        staffOnly
                        excludeUuids={notOffered}
                        companyUuid={targetCompanyUuid}
                        disabled={isPending}
                        className="w-full"
                      />
                    </FormControl>
                    <FormMessage className={ERROR_CLASS} />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="relative">
                    <FormLabel>
                      Description <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={255}
                        placeholder="What the balance is for"
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormMessage className={ERROR_CLASS} />
                  </FormItem>
                )}
              />

              {/* Whether money actually left the company. It decides if the
                  ledger gets an entry, and cannot be changed later. */}
              <FormField
                control={form.control}
                name="paid_out"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
                    <div className="flex flex-col gap-0.5">
                      <FormLabel>Paid out</FormLabel>
                      <span className="text-xs text-label-secondary">
                        {field.value
                          ? "The company handed this money over — a loan, an advance. It is posted to the ledger under Employee Loans."
                          : "A debt nothing was paid for — a damage being paid off. No ledger entry."}{" "}
                        This cannot be changed later.
                      </span>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={isPending}
                        aria-label="The company paid this money out"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel className="flex items-center gap-1">
                        Amount <span className="text-destructive">*</span>
                        <LabelHint>
                          What the employee owes. Always positive, and it can&apos;t be changed
                          later.
                        </LabelHint>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          placeholder="0.00"
                          disabled={isPending}
                        />
                      </FormControl>
                      <FormMessage className={ERROR_CLASS} />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="installment_amount"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel className="flex items-center gap-1">
                        Installment amount <span className="text-destructive">*</span>
                        <LabelHint>
                          What comes off each month&apos;s statement — or what is left, if that is
                          less.
                        </LabelHint>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          placeholder="0.00"
                          disabled={isPending}
                        />
                      </FormControl>
                      <FormMessage className={ERROR_CLASS} />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="opened_on"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel className="flex items-center gap-1">
                        Opened on <span className="text-destructive">*</span>
                        <LabelHint>
                          The day the debt began. It dates the ledger entry of a paid-out balance.
                        </LabelHint>
                      </FormLabel>
                      <FormControl>
                        <DateField
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isPending}
                        />
                      </FormControl>
                      <FormMessage className={ERROR_CLASS} />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="first_month"
                  render={({ field }) => (
                    <FormItem className="relative">
                      <FormLabel className="flex items-center gap-1">
                        First month
                        <LabelHint>
                          The first month an installment is taken for. Left empty, it is the month
                          the balance was opened in.
                        </LabelHint>
                      </FormLabel>
                      <FormControl>
                        <MonthYearField
                          value={balanceMonthToIsoDate(field.value)}
                          onChange={(iso) => field.onChange(isoDateToBalanceMonth(iso))}
                          disabled={isPending}
                        />
                      </FormControl>
                      <FormMessage className={ERROR_CLASS} />
                    </FormItem>
                  )}
                />
              </div>

              {/* A pay run that already exists gets nothing from a balance opened
                  after it — the money would silently not come off that month. */}
              <p className="text-xs text-label-secondary">
                An installment is put on the person&apos;s statement when their month joins a
                payroll run. A month that is already on a run does not get one by itself: add a
                charge toward this balance on that statement.
              </p>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={2}
                        maxLength={BALANCE_NOTES_MAX_LENGTH}
                        placeholder="Optional notes…"
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-line p-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…
                  </>
                ) : (
                  "Create balance"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
