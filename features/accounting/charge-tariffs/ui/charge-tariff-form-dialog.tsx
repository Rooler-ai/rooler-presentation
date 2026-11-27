"use client";

import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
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
import { Switch } from "@/shared/ui/components/switch";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  CompanyField,
  EntitySelect,
  setCompanyChoiceError,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import {
  COMPANY_REQUIRED_MESSAGE,
  useResetOnCompanyChange,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import { RecurringDeductionFrequency } from "@/shared/api/generated/models";
import type { ChargeTariffRead } from "@/shared/api/generated/models";
import { CONTRACT_TYPE_LABELS, CONTRACT_TYPE_VALUES } from "@/shared/schemas";

import {
  chargeTariffFormSchema,
  chargeTariffFormValuesToCreate,
  chargeTariffFormValuesToUpdate,
  chargeTariffToFormValues,
  emptyChargeTariffTerm,
  type ChargeTariffFormValues,
} from "../lib/charge-tariff-form.schema";
import {
  useCreateChargeTariffMutation,
  useUpdateChargeTariffMutation,
} from "../hooks/use-charge-tariff-mutations";

const FREQUENCY_VALUES = [
  RecurringDeductionFrequency.weekly,
  RecurringDeductionFrequency.biweekly,
  RecurringDeductionFrequency.monthly,
  RecurringDeductionFrequency.yearly,
] as const;

const FREQUENCY_LABELS: Record<(typeof FREQUENCY_VALUES)[number], string> = {
  weekly: "Weekly",
  biweekly: "Biweekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

export interface ChargeTariffFormDialogProps {
  /** Provide an existing tariff to edit; omit for create mode. */
  tariff?: ChargeTariffRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Create / edit a charge tariff. `financial_type_uuid` is only settable at
 * creation — `ChargeTariffUpdate` doesn't accept it — so editing locks the
 * field, same treatment as `financial-type-form-dialog.tsx` locks `category`.
 */
export function ChargeTariffFormDialog({
  tariff = null,
  open,
  onOpenChange,
}: ChargeTariffFormDialogProps) {
  const isEdit = Boolean(tariff);
  const createMutation = useCreateChargeTariffMutation();
  const updateMutation = useUpdateChargeTariffMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const singleCompanyId = useSingleCompanyId();

  const form = useForm<ChargeTariffFormValues>({
    resolver: zodResolver(chargeTariffFormSchema),
    values: chargeTariffToFormValues(tariff),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  // The financial type must be the tariff's company's own (or a global system
  // one): the picker lists what that company sees.
  const typeCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);
  useResetOnCompanyChange(form, ["financial_type_uuid"], "");

  const {
    fields: termRows,
    append: appendTerm,
    remove: removeTerm,
  } = useFieldArray({
    control: form.control,
    name: "terms",
  });

  // `values` (above) already reseeds on every `tariff` identity change, but
  // that only fires when the prop itself changes — reopening the SAME dialog
  // instance for a fresh create (tariff stays null) needs an explicit reset
  // so a half-typed draft doesn't survive a cancel.
  useEffect(() => {
    if (open) form.reset(chargeTariffToFormValues(tariff));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (tariff) {
        await updateMutation.mutateAsync({
          tariffUuid: tariff.uuid,
          data: chargeTariffFormValuesToUpdate(values),
        });
        showSuccessToast("Charge tariff updated.");
      } else {
        if (!values.company_uuid) {
          form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
          return;
        }
        await createMutation.mutateAsync(
          withCompanyUuid(
            chargeTariffFormValuesToCreate(values),
            values.company_uuid,
            singleCompanyId,
          ),
        );
        showSuccessToast("Charge tariff created.");
      }
      onOpenChange(false);
    } catch (error: unknown) {
      if (!setCompanyChoiceError(error, form.setError)) showApiErrorToast(error);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>{isEdit ? "Edit charge tariff" : "New charge tariff"}</DialogTitle>
          <DialogDescription>
            A reusable template — enroll drivers onto it and each gets their own recurring charge,
            priced by their contract type.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="flex flex-col gap-4 overflow-y-auto px-6 py-4">
              {isEdit ? null : <CompanyField disabled={isSaving} />}
              <FormField
                control={form.control}
                name="financial_type_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Financial type</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="financial_type"
                        params={{ category: "deduction", companyUuid: typeCompanyUuid }}
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        disabled={isSaving || isEdit}
                        placeholder="Select type"
                      />
                    </FormControl>
                    {isEdit ? (
                      <FormDescription>
                        The financial type is fixed once the tariff exists.
                      </FormDescription>
                    ) : null}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="period"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Period</FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={isSaving}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {FREQUENCY_VALUES.map((value) => (
                              <SelectItem key={value} value={value}>
                                {FREQUENCY_LABELS[value]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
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
                      <FormLabel>Amount</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          placeholder="0.00"
                          disabled={isSaving}
                        />
                      </FormControl>
                      <FormDescription>The default — a term below can override it.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={2} placeholder="Optional" disabled={isSaving} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-label">Contract-type terms</span>
                  <button
                    type="button"
                    onClick={() => appendTerm(emptyChargeTariffTerm())}
                    className="flex cursor-pointer items-center gap-1 text-sm font-medium text-label-secondary hover:text-label"
                  >
                    <Plus className="size-4" />
                    Add term
                  </button>
                </div>
                {termRows.map((row, index) => {
                  const termErrors = form.formState.errors.terms?.[index];
                  return (
                    <div key={row.id} className="flex items-start gap-2">
                      <div className="flex flex-[1.4] flex-col gap-0.5">
                        <Select
                          value={form.watch(`terms.${index}.contract_type`)}
                          onValueChange={(value) =>
                            form.setValue(
                              `terms.${index}.contract_type`,
                              value as (typeof CONTRACT_TYPE_VALUES)[number],
                              { shouldValidate: true },
                            )
                          }
                          disabled={isSaving}
                        >
                          <SelectTrigger className="h-9 rounded-[10px] border-line shadow-none">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CONTRACT_TYPE_VALUES.map((value) => (
                              <SelectItem key={value} value={value}>
                                {CONTRACT_TYPE_LABELS[value]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {termErrors?.contract_type?.message ? (
                          <p className="text-xs text-destructive">
                            {termErrors.contract_type.message}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-1 flex-col gap-0.5">
                        <Input
                          placeholder="Default"
                          inputMode="decimal"
                          className="h-9 rounded-[10px] border-line shadow-none"
                          {...form.register(`terms.${index}.amount`)}
                          disabled={isSaving}
                        />
                        {termErrors?.amount?.message ? (
                          <p className="text-xs text-destructive">{termErrors.amount.message}</p>
                        ) : null}
                      </div>
                      <div className="flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-line px-2">
                        <Switch
                          checked={form.watch(`terms.${index}.driver_bears`)}
                          onCheckedChange={(checked) =>
                            form.setValue(`terms.${index}.driver_bears`, checked, {
                              shouldValidate: true,
                            })
                          }
                          disabled={isSaving}
                        />
                        <span className="text-xs whitespace-nowrap text-label-tertiary">
                          Driver pays
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeTerm(index)}
                        disabled={termRows.length <= 1 || isSaving}
                        aria-label="Remove term"
                        className="mt-2 shrink-0 cursor-pointer text-label-tertiary hover:text-status-red disabled:pointer-events-none disabled:opacity-40"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  );
                })}
                {form.formState.errors.terms?.message ? (
                  <p className="text-xs text-destructive">{form.formState.errors.terms.message}</p>
                ) : null}
              </div>
            </div>

            <DialogFooter className="border-t border-line px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Spinner className="me-2 size-4" aria-hidden />
                    Saving…
                  </>
                ) : isEdit ? (
                  "Save changes"
                ) : (
                  "Create tariff"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
