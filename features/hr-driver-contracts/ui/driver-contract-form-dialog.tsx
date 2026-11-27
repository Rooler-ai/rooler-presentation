"use client";

import { useEffect, type ChangeEvent } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { RateType } from "@/shared/api/generated/models";
import type { DriverContractRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { DateField, EntitySelect, showErrorToast, showSuccessToast } from "@/shared/ui";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";

import {
  useCreateDriverContractMutation,
  useUpdateDriverContractMutation,
} from "../hooks/use-driver-contracts-mutations";
import {
  CONTRACT_TYPE_LABELS,
  CONTRACT_TYPE_VALUES,
  deriveRateTypeFromContractType,
  driverContractFormSchema,
  driverContractFormValuesToCreate,
  driverContractFormValuesToUpdate,
  driverContractToFormValues,
  type DriverContractFormValues,
} from "../lib/driver-contract-form.schema";

export interface DriverContractFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this contract; otherwise it creates one. */
  contract?: DriverContractRead | null;
}

const filterDecimal = (onChange: (value: string) => void) => (e: ChangeEvent<HTMLInputElement>) =>
  onChange(e.target.value.replace(/[^\d.]/g, ""));

const filterInteger = (onChange: (value: string) => void) => (e: ChangeEvent<HTMLInputElement>) =>
  onChange(e.target.value.replace(/[^\d]/g, ""));

/**
 * Create/edit a driver contract — same design-refresh modal chrome as
 * `OwnerContractFormDialog` beside it. The driver is create-only, like the
 * owner contract's vendor/vehicle: fix a mis-pick by deleting and recreating.
 */
export function DriverContractFormDialog({
  open,
  onOpenChange,
  contract = null,
}: DriverContractFormDialogProps) {
  const isEdit = Boolean(contract);
  const createMutation = useCreateDriverContractMutation();
  const updateMutation = useUpdateDriverContractMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<DriverContractFormValues>({
    resolver: zodResolver(
      driverContractFormSchema,
    ) as unknown as Resolver<DriverContractFormValues>,
    defaultValues: driverContractToFormValues(null),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useEffect(() => {
    if (open) form.reset(driverContractToFormValues(contract));
  }, [open, contract, form]);

  const contractType = form.watch("contract_type");
  // Rate type is not asked in the form — it follows from the contract type
  // (Company CPM -> cpm, everything else -> percentage). Keep the form value in
  // sync so the shared contract-terms validation still applies.
  const rateType = deriveRateTypeFromContractType(contractType);
  useEffect(() => {
    form.setValue("rate_type", rateType);
  }, [form, rateType]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (contract) {
        await updateMutation.mutateAsync({
          contractUuid: contract.uuid,
          data: driverContractFormValuesToUpdate(values),
        });
        showSuccessToast("Contract updated.");
      } else {
        await createMutation.mutateAsync(driverContractFormValuesToCreate(values));
        showSuccessToast("Contract created.");
      }
      onOpenChange(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  });

  const startDate = form.watch("contract_start_date");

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
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            {isEdit ? "Edit driver contract" : "New driver contract"}
          </DialogTitle>
          <DialogClose
            disabled={isSaving}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="driver_uuid"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Driver</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="driver"
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        disabled={isSaving || isEdit}
                        placeholder="Select a driver"
                        /* Every driver is listed (server-side search by name /
                           email / phone); the contract indicator after the
                           name shows who already holds one. */
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contract_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contract type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={isSaving}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a contract type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CONTRACT_TYPE_VALUES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {CONTRACT_TYPE_LABELS[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contract_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contract #</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. DC-1024" disabled={isSaving} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="hold_weeks"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hold weeks</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="numeric"
                        placeholder="e.g. 1"
                        disabled={isSaving}
                        onChange={filterInteger(field.onChange)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="termination_notice_days"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Termination notice (days)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        inputMode="numeric"
                        placeholder="e.g. 30"
                        disabled={isSaving}
                        onChange={filterInteger(field.onChange)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {rateType === RateType.cpm ? (
                <>
                  <FormField
                    control={form.control}
                    name="loaded_cpm"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Loaded CPM</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            inputMode="decimal"
                            placeholder="e.g. 0.55"
                            disabled={isSaving}
                            onChange={filterDecimal(field.onChange)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="empty_cpm"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Empty CPM</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            inputMode="decimal"
                            placeholder="e.g. 0.40"
                            disabled={isSaving}
                            onChange={filterDecimal(field.onChange)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : null}

              {rateType === RateType.percentage ? (
                <FormField
                  control={form.control}
                  name="rate_value"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Percentage</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="decimal"
                          placeholder="e.g. 85"
                          disabled={isSaving}
                          onChange={filterDecimal(field.onChange)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}

              <FormField
                control={form.control}
                name="contract_start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start date</FormLabel>
                    <FormControl>
                      <DateField
                        value={field.value}
                        onChange={field.onChange}
                        disabled={isSaving}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contract_end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End date</FormLabel>
                    <FormControl>
                      <DateField
                        value={field.value}
                        onChange={field.onChange}
                        min={startDate || undefined}
                        disabled={isSaving}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="submit" disabled={isSaving}>
                {isSaving ? <Spinner className="me-2 size-4" aria-hidden /> : null}
                {isEdit ? "Save changes" : "Create contract"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
