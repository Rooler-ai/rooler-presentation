"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ContractStatus, DriverPayBase } from "@/shared/api/generated/models";
import type { OwnerContractRead } from "@/shared/api/generated/models";
import {
  COMPANY_REQUIRED_MESSAGE,
  useResetOnCompanyChange,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import {
  CompanyField,
  DateField,
  EntitySelect,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  useCreateOwnerContractMutation,
  useUpdateOwnerContractMutation,
} from "../hooks/use-owner-contracts-mutations";
import {
  emptyOwnerContractFormValues,
  ownerContractFormSchema,
  ownerContractFormValuesToCreate,
  ownerContractFormValuesToUpdate,
  ownerContractToFormValues,
  type OwnerContractFormValues,
} from "../lib/owner-contract-form.schema";
import { OWNER_CONTRACT_STATUS_LABELS, PAY_BASE_LABELS } from "../model/labels";

export type OwnerContractFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this contract; otherwise it creates one. */
  contract?: OwnerContractRead | null;
};

/**
 * Create/edit an owner contract: the vendor who owns the vehicle, the truck OR
 * trailer (exactly one), their share of the vehicle's gross, and what a
 * percentage driver's cut is calculated on. The owner and vehicle identify the
 * contract, so they are create-only — fix a mis-pick by deleting and
 * recreating, the same rule driver contracts follow for the driver.
 */
export function OwnerContractFormDialog({
  open,
  onOpenChange,
  contract = null,
}: OwnerContractFormDialogProps) {
  const isEdit = Boolean(contract);
  const createMutation = useCreateOwnerContractMutation();
  const updateMutation = useUpdateOwnerContractMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  const form = useForm<OwnerContractFormValues>({
    resolver: zodResolver(ownerContractFormSchema),
    defaultValues: emptyOwnerContractFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const singleCompanyId = useSingleCompanyId();
  // The vehicles must be the contract's company's — the pickers list that
  // company only and wait for it under several; a company change empties them.
  const vehicleCompanyUuid = useTargetCompanyUuid(form.watch("company_uuid") || null);
  useResetOnCompanyChange(form, ["truck_uuids", "trailer_uuids"], []);
  const vehicleParams = { allowUnavailable: true, companyUuid: vehicleCompanyUuid };

  useEffect(() => {
    if (open) {
      form.reset(contract ? ownerContractToFormValues(contract) : emptyOwnerContractFormValues());
    }
  }, [open, contract, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      if (contract) {
        await updateMutation.mutateAsync({
          uuid: contract.uuid,
          data: ownerContractFormValuesToUpdate(values),
        });
        showSuccessToast("Owner contract updated.");
      } else {
        if (!values.company_uuid) {
          form.setError("company_uuid", { type: "required", message: COMPANY_REQUIRED_MESSAGE });
          return;
        }
        await createMutation.mutateAsync(
          withCompanyUuid(
            ownerContractFormValuesToCreate(values),
            values.company_uuid,
            singleCompanyId,
          ),
        );
        showSuccessToast("Owner contract created.");
      }
      onOpenChange(false);
    } catch (error: unknown) {
      if (!setCompanyChoiceError(error, form.setError)) showApiErrorToast(error);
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
            {isEdit ? "Edit owner contract" : "New owner contract"}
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
            {isEdit ? null : <CompanyField disabled={isSaving} />}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="vendor_uuid"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Owner (vendor)</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="vendor"
                        value={field.value || null}
                        onChange={(uuid) => field.onChange(uuid ?? "")}
                        disabled={isSaving || isEdit}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="truck_uuids"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Trucks</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="truck"
                        multiple
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Select trucks"
                        disabled={isSaving || isEdit || !vehicleCompanyUuid}
                        // This records which trucks the contract is about, not
                        // handing them out to a driver — a truck already
                        // assigned to one is the normal case, not a reason to
                        // block it.
                        params={vehicleParams}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="trailer_uuids"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Trailers</FormLabel>
                    <FormControl>
                      <EntitySelect
                        entityType="trailer"
                        multiple
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Select trailers"
                        disabled={isSaving || isEdit || !vehicleCompanyUuid}
                        params={vehicleParams}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="share_percentage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Owner share, %</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="decimal" disabled={isSaving} placeholder="88" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="driver_pay_base"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Driver pay base</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={isSaving}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(DriverPayBase).map((value) => (
                          <SelectItem key={value} value={value}>
                            {PAY_BASE_LABELS[value]}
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
                      <Input {...field} disabled={isSaving} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={isSaving}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.values(ContractStatus).map((value) => (
                          <SelectItem key={value} value={value}>
                            {OWNER_CONTRACT_STATUS_LABELS[value]}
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

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={3} disabled={isSaving} />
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
