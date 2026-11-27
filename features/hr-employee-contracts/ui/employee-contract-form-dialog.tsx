"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  EMPLOYEE_PAY_TYPES,
  EMPLOYEE_PAY_TYPE_HINTS,
  EMPLOYEE_PAY_TYPE_LABELS,
  findCommissionBasis,
  isManualBasis,
  payTypeHasCommission,
  payTypeHasSalary,
  useCommissionBasesQuery,
} from "@/entities/employee";
import { AssigneeSelect } from "@/entities/member";
import { CommissionRateType } from "@/shared/api/generated/models";
import type { EmployeeContractRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getApiErrorCode, getApiErrorMessage } from "@/shared/lib/errors";
import { formatDate, toIsoDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  COMPANY_REQUIRED_MESSAGE,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  DateField,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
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
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  useCreateEmployeeContractMutation,
  useUpdateEmployeeContractMutation,
} from "../hooks/use-employee-contracts-mutations";
import {
  CONTRACT_NUMBER_MAX_LENGTH,
  emptyEmployeeContractFormValues,
  employeeContractFormSchema,
  employeeContractFormValuesToCreate,
  employeeContractFormValuesToUpdate,
  employeeContractToFormValues,
  payChangeFormValues,
  type EmployeeContractFormValues,
} from "../lib/employee-contract-form.schema";
import { contractAllows, employeeContractStatusPresentation } from "../model/status";

export type EmployeeContractFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The contract the dialog works from; none = a new contract. */
  contract?: EmployeeContractRead | null;
  /**
   * With a contract: `edit` changes it; `change-pay` writes a NEW contract for
   * the same person and company from its terms — the only way to change the
   * pay of an active one.
   */
  intent?: "edit" | "change-pay";
  /** A new contract for a person already known (the Employees list) — the picker starts on them. */
  employee?: { uuid: string; full_name?: string | null } | null;
};

/**
 * Create or edit an employee contract: who, in which company, how they are
 * paid (a monthly amount, a commission, or both) and for how long. A
 * commission names what it is counted from — the backend's list of bases: the
 * person's own loads, their team's loads, the drivers hired from their
 * candidates, or nothing (typed each month) — and how: a percent of the total
 * or a fixed sum per counted item. The person and the company identify the contract, so they are
 * create-only. An active contract keeps its pay: only its end date, number and
 * notes can change — the table's "Change pay" opens this dialog on a new
 * contract instead.
 */
export function EmployeeContractFormDialog({
  open,
  onOpenChange,
  contract = null,
  intent = "edit",
  employee = null,
}: EmployeeContractFormDialogProps) {
  const isPayChange = Boolean(contract) && intent === "change-pay";
  const isEdit = Boolean(contract) && !isPayChange;

  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_UPDATE);
  const createMutation = useCreateEmployeeContractMutation();
  const allows = contractAllows(contract?.status ?? "");
  // An ended or expired contract, or a viewer without `employee_contracts:update`:
  // the dialog only shows the contract.
  const readOnly = isEdit && (!allows.edit || !canUpdate);
  const canEditPay = !isEdit || (allows.editPay && !readOnly);
  const updateMutation = useUpdateEmployeeContractMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<EmployeeContractFormValues>({
    resolver: zodResolver(employeeContractFormSchema),
    defaultValues: emptyEmployeeContractFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const singleCompanyId = useSingleCompanyId();
  // Only people with access to the contract's company are offered.
  const targetCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);

  useEffect(() => {
    if (!open) return;
    if (contract) {
      form.reset(
        isPayChange
          ? payChangeFormValues(contract, toIsoDate(new Date()))
          : employeeContractToFormValues(contract),
      );
      return;
    }
    form.reset({ ...emptyEmployeeContractFormValues(), user_uuid: employee?.uuid ?? "" });
  }, [open, contract, isPayChange, employee?.uuid, form]);

  const knownPeople = useMemo(() => {
    if (contract) return [contract.employee];
    return employee ? [employee] : [];
  }, [contract, employee]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (contract && isEdit) {
        await updateMutation.mutateAsync({
          uuid: contract.uuid,
          data: employeeContractFormValuesToUpdate(values, canEditPay),
        });
        showSuccessToast("Employee contract updated.");
      } else {
        // A pay change stays in the old contract's company.
        const companyUuid = isPayChange ? (contract?.company.uuid ?? "") : values.company_uuid;
        if (!companyUuid && !singleCompanyId) {
          form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
          return;
        }
        await createMutation.mutateAsync(
          withCompanyUuid(employeeContractFormValuesToCreate(values), companyUuid, singleCompanyId),
        );
        showSuccessToast(
          values.activate ? "Employee contract created and started." : "Employee contract created.",
        );
      }
      onOpenChange(false);
    } catch (error: unknown) {
      if (setCompanyChoiceError(error, form.setError)) return;
      // `409 number_taken`: said under the field it is about, in the backend's words.
      if (getApiErrorCode(error) === "number_taken") {
        form.setError("contract_number", {
          type: "number_taken",
          message: getApiErrorMessage(error, "This contract number is already used"),
        });
        return;
      }
      showApiErrorToast(error);
    }
  });

  const payType = form.watch("pay_type");
  // What the commission can be counted from, in the backend's own words. Until
  // the list is here (or if it fails) the form offers what every contract had
  // before bases existed: a percent of the person's own loads.
  const canReadContracts = useCan(PERMISSIONS.EMPLOYEE_CONTRACTS_READ);
  const { data: bases } = useCommissionBasesQuery({ enabled: open && canReadContracts });
  const basisKey = form.watch("commission_basis");
  const rateType = form.watch("commission_rate_type");
  const basis = findCommissionBasis(bases, basisKey);
  const isManual = isManualBasis(basisKey, basis);
  const rateTypes = basis?.rate_types ?? [rateType];
  const unitLabel = basis?.unit_label || "item";
  const rateTypeLabel = (type: CommissionRateType): string =>
    type === CommissionRateType.per_unit
      ? `A fixed sum per ${unitLabel}`
      : `A percent of the ${unitLabel}s' total`;

  /** A basis that cannot take the chosen rate type (a percent of hired drivers) moves to one it can. */
  const changeBasis = (key: string) => {
    form.setValue("commission_basis", key, { shouldDirty: true });
    const allowed = findCommissionBasis(bases, key)?.rate_types ?? [];
    const first = allowed[0];
    if (first && !allowed.includes(form.getValues("commission_rate_type"))) {
      form.setValue("commission_rate_type", first, { shouldDirty: true });
    }
    form.clearErrors(["commission_percent", "commission_unit_amount"]);
  };

  const startDate = form.watch("start_date");
  const activate = form.watch("activate");

  const title = isPayChange
    ? "Change pay"
    : readOnly
      ? `Employee contract ${contract?.contract_number ?? ""}`.trim()
      : isEdit
        ? "Edit employee contract"
        : "New employee contract";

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
        className="gap-0 rounded-3xl p-0 sm:max-w-[560px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <DialogTitle className="truncate text-xl leading-8 font-medium text-label">
              {title}
            </DialogTitle>
            {isEdit && contract ? (
              <span
                className={cn(
                  "inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  employeeContractStatusPresentation(contract.status).accent,
                )}
              >
                {employeeContractStatusPresentation(contract.status).label}
              </span>
            ) : null}
          </div>
          <DialogClose
            disabled={isSaving}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4">
            {isPayChange && contract ? (
              <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
                Pay on an active contract cannot be edited, so this writes a new contract for{" "}
                <span className="font-medium text-label">{contract.employee.full_name}</span> in{" "}
                <span className="font-medium text-label">{contract.company.name}</span>. When it
                starts, contract {contract.contract_number} ends the day before.
              </p>
            ) : null}
            {readOnly && contract?.ended_at ? (
              <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
                {contract.status === "cancelled"
                  ? `Withdrawn on ${formatDate(contract.ended_at)} before it started: it never ran and pays nothing.`
                  : `Ended on ${formatDate(contract.ended_at)}. A closed contract is read-only.`}
              </p>
            ) : null}
            {isEdit && !canEditPay && !readOnly ? (
              <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
                This contract is active, so its pay and start date are locked. To change the pay,
                close this and use Change pay on the contract&apos;s row.
              </p>
            ) : null}

            {contract ? null : <CompanyField disabled={isSaving} />}

            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="user_uuid"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Employee</FormLabel>
                    <FormControl>
                      <AssigneeSelect
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        placeholder="Select an employee"
                        allowNone={false}
                        staffOnly
                        companyUuid={contract ? contract.company.uuid : targetCompanyUuid}
                        knownPeople={knownPeople}
                        disabled={isSaving || Boolean(contract)}
                        className="w-full"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="pay_type"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Pay type</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={isSaving || !canEditPay}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {EMPLOYEE_PAY_TYPES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {EMPLOYEE_PAY_TYPE_LABELS[value]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>{EMPLOYEE_PAY_TYPE_HINTS[payType]}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {payTypeHasSalary(payType) ? (
                <FormField
                  control={form.control}
                  name="fixed_amount"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Monthly amount, $</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          placeholder="3000"
                          disabled={isSaving || !canEditPay}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}

              {payTypeHasCommission(payType) ? (
                <>
                  <FormField
                    control={form.control}
                    name="commission_basis"
                    render={({ field }) => (
                      <FormItem className="sm:col-span-2">
                        <FormLabel>Commission from</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={changeBasis}
                          disabled={isSaving || !canEditPay || !bases}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(bases ?? []).map((item) => (
                              <SelectItem key={item.key} value={item.key}>
                                {item.label}
                              </SelectItem>
                            ))}
                            {/* A basis the list does not (yet) hold still shows as the contract's own. */}
                            {basis ? null : (
                              <SelectItem value={field.value}>
                                {bases ? field.value : "Loads the person dispatched"}
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                        {isManual ? (
                          <FormDescription>
                            Nothing is counted: the accountant types the commission on the statement
                            each month.
                          </FormDescription>
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {isManual ? null : (
                    <FormField
                      control={form.control}
                      name="commission_rate_type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Counted as</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={(value) => {
                              field.onChange(value);
                              form.clearErrors(["commission_percent", "commission_unit_amount"]);
                            }}
                            // One choice is still shown: it says how this basis is priced.
                            disabled={isSaving || !canEditPay || rateTypes.length < 2}
                          >
                            <FormControl>
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {rateTypes.map((type) => (
                                <SelectItem key={type} value={type}>
                                  {rateTypeLabel(type)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {isManual ? null : rateType === CommissionRateType.per_unit ? (
                    <FormField
                      control={form.control}
                      name="commission_unit_amount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Per {unitLabel}, $</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              inputMode="decimal"
                              placeholder="50"
                              disabled={isSaving || !canEditPay}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : (
                    <FormField
                      control={form.control}
                      name="commission_percent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Commission, %</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              inputMode="decimal"
                              placeholder="2"
                              disabled={isSaving || !canEditPay}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </>
              ) : null}

              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem className="sm:col-start-1">
                    <FormLabel>Start date</FormLabel>
                    <FormControl>
                      <DateField
                        value={field.value}
                        onChange={field.onChange}
                        disabled={isSaving || !canEditPay}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End date</FormLabel>
                    <FormControl>
                      <DateField
                        value={field.value}
                        onChange={field.onChange}
                        min={startDate || undefined}
                        placeholder="Open-ended"
                        disabled={isSaving || readOnly}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contract_number"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Contract #</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={CONTRACT_NUMBER_MAX_LENGTH}
                        disabled={isSaving || readOnly}
                        placeholder={isEdit ? undefined : "Generated when left empty"}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={3} disabled={isSaving || readOnly} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {isEdit || isPayChange ? null : (
                <FormField
                  control={form.control}
                  name="activate"
                  render={({ field }) => (
                    <FormItem className="flex items-start justify-between gap-4 rounded-xl border border-line px-3 py-2.5 sm:col-span-2">
                      <div className="flex flex-col gap-0.5">
                        <FormLabel>Start the contract now</FormLabel>
                        <FormDescription>
                          {activate
                            ? "It becomes the person's active contract in this company; an active one they already have there ends the day before this one starts."
                            : "It is saved as pending and pays nothing until someone activates it."}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={isSaving}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              )}
            </div>

            {readOnly ? null : (
              <div className="flex justify-end gap-2">
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? <Spinner className="me-2 size-4" aria-hidden /> : null}
                  {isEdit ? "Save changes" : isPayChange ? "Create and start" : "Create contract"}
                </Button>
              </div>
            )}
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
