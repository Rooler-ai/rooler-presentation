"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  ConfirmDialog,
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  FloatingLabel,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Textarea } from "@/shared/ui/components/textarea";
import { FinanceType, OwnershipType } from "@/shared/api/generated/models";
import type { VehicleFinanceRead, VehicleOwnershipRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { OWNERSHIP_TYPE_LABELS } from "@/shared/lib/vehicle-ownership";
import { titleCase } from "@/shared/lib/format";

import {
  useCreateFinanceMutation,
  useCreateOwnershipMutation,
  useDeleteFinanceMutation,
  useGenerateFinancePaymentsMutation,
  useUpdateFinanceMutation,
  useUpdateOwnershipMutation,
} from "../hooks/use-ownership-finance-mutations";
import type { FinanceVehicleKind } from "../hooks/use-vehicle-recurring-charges-query";
import {
  diffFinancePatch,
  diffOwnershipPatch,
  editVehicleFinancingFormSchema,
  emptyEditVehicleFinancingFormValues,
  formValuesToFinanceCreate,
  formValuesToOwnershipCreate,
  isEmptyFinancingPatch,
  toEditVehicleFinancingFormValues,
  type EditVehicleFinancingFormValues,
} from "../lib/edit-vehicle-financing.schema";

const OWNERSHIP_TYPE_OPTIONS = Object.entries(OWNERSHIP_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

const FINANCE_TYPE_OPTIONS = Object.values(FinanceType).map((value) => ({
  value,
  label: titleCase(value),
}));

/** A form-wide textarea — none of the shared edit fields support multi-line. */
function NotesField({
  control,
  name,
  label,
}: {
  control: ReturnType<typeof useForm<EditVehicleFinancingFormValues>>["control"];
  name: "ownership_notes" | "finance_notes";
  label: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="group relative">
          <FloatingLabel floated={Boolean(field.value)}>{label}</FloatingLabel>
          <FormControl>
            <Textarea
              {...field}
              className="h-[72px] resize-none rounded-[14px] border-line px-3 pt-6 pb-2 text-sm font-medium text-label shadow-none"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The only way a financed vehicle goes back to "not financed" — there is no `none` type. */
function RemoveFinancingAction({
  vehicle,
  vehicleUuid,
  finance,
  disabled,
  onRemoved,
}: {
  vehicle: FinanceVehicleKind;
  vehicleUuid: string;
  finance: VehicleFinanceRead;
  disabled?: boolean;
  onRemoved: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteFinance = useDeleteFinanceMutation(vehicle, vehicleUuid);

  const handleRemove = async () => {
    try {
      await deleteFinance.mutateAsync(finance.uuid);
      showSuccessToast("Financing removed.");
      setConfirmOpen(false);
      onRemoved();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setConfirmOpen(true)}
        className="text-xs font-medium text-status-red hover:underline disabled:opacity-60"
      >
        Remove financing
      </button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Remove financing?"
        description="Clears the loan/lease terms and its pending payment schedule. This vehicle goes back to not financed. Ownership is unaffected."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={deleteFinance.isPending}
        onConfirm={() => void handleRemove()}
      />
    </>
  );
}

export type EditFinancingDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: FinanceVehicleKind;
  vehicleUuid: string;
  ownership: VehicleOwnershipRead | null | undefined;
  finance: VehicleFinanceRead | null | undefined;
};

/**
 * Edit-financing dialog for the Finances tab's summary card (Figma 1749:125912
 * / 2044:165030): who holds title plus how the vehicle is being paid for, in
 * one save. Ownership is upserted through the tab's own
 * `/{trucks|trailers}/{uuid}/ownership` endpoints; the truck Main tab also has
 * an Ownership card, but it writes through a different upsert
 * (`TruckUpdate.ownership`) and covers a narrower field set — the two can
 * overlap on `ownership_type` for a truck. That's accepted: both diff-patch
 * against the same record and refetch on save, so the only real conflict is
 * two tabs open on the same truck at once.
 *
 * Finance is a separate record (`finance_type` required to create it) with a
 * "Remove financing" action — there is no `none` finance type, so deleting
 * the record is how a vehicle goes back to "not financed."
 */
export function EditFinancingDialog({
  open,
  onOpenChange,
  vehicle,
  vehicleUuid,
  ownership,
  finance,
}: EditFinancingDialogProps) {
  const createOwnership = useCreateOwnershipMutation(vehicle, vehicleUuid);
  const updateOwnership = useUpdateOwnershipMutation(vehicle, vehicleUuid);
  const createFinance = useCreateFinanceMutation(vehicle, vehicleUuid);
  const updateFinance = useUpdateFinanceMutation(vehicle, vehicleUuid);
  const generatePayments = useGenerateFinancePaymentsMutation();
  const isSaving =
    createOwnership.isPending ||
    updateOwnership.isPending ||
    createFinance.isPending ||
    updateFinance.isPending ||
    generatePayments.isPending;

  const form = useForm<EditVehicleFinancingFormValues>({
    resolver: zodResolver(editVehicleFinancingFormSchema),
    defaultValues: emptyEditVehicleFinancingFormValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Reset only on the closed→open transition, not on every render where
  // `ownership`/`finance` change identity — saving invalidates those queries,
  // and a background refetch while the dialog is still open must not blow
  // away whatever the operator is mid-typing.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(toEditVehicleFinancingFormValues(ownership, finance));
    }
    wasOpen.current = open;
  }, [open, ownership, finance, form]);

  const ownershipType = form.watch("ownership_type");
  const financeType = form.watch("finance_type");
  const isLoanMode = financeType === FinanceType.loan;
  const isLeaseMode = financeType === FinanceType.lease || financeType === FinanceType.rental;

  const submit = form.handleSubmit(async (values) => {
    try {
      if (ownership) {
        const patch = diffOwnershipPatch(ownership, values);
        if (!isEmptyFinancingPatch(patch)) {
          await updateOwnership.mutateAsync({ ownershipUuid: ownership.uuid, data: patch });
        }
      } else {
        await createOwnership.mutateAsync(formValuesToOwnershipCreate(values));
      }

      // Finance is only touched once the operator has picked a type — an
      // untouched dropdown on a not-yet-financed vehicle leaves it alone.
      if (values.finance_type !== "") {
        if (finance) {
          const patch = diffFinancePatch(finance, values);
          if (!isEmptyFinancingPatch(patch)) {
            await updateFinance.mutateAsync({ financeUuid: finance.uuid, data: patch });
            // The record's own docs call this "normally unnecessary," but
            // that isn't reliable in practice — rebuild the pending schedule
            // explicitly rather than hope the PATCH did it. Safe to call
            // repeatedly: only pending rows are rebuilt.
            await generatePayments.mutateAsync(finance.uuid);
          }
        } else {
          const created = await createFinance.mutateAsync(formValuesToFinanceCreate(values));
          await generatePayments.mutateAsync(created.uuid);
        }
      }

      showSuccessToast("Financing saved.");
      onOpenChange(false);
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void submit(event);
  };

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
        className="flex max-h-[90vh] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-[720px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            Edit financing
          </DialogTitle>
          <DialogClose
            disabled={isSaving}
            className="text-base leading-5 font-medium text-status-red outline-none disabled:opacity-60"
          >
            Close
          </DialogClose>
        </div>

        <Form {...form}>
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-col gap-4 overflow-y-auto border-b border-line p-4">
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-label-secondary">Ownership</h3>

                <EditFieldRow>
                  <EditSelectField
                    control={form.control}
                    name="ownership_type"
                    label="Ownership type"
                    options={OWNERSHIP_TYPE_OPTIONS}
                    disabled={isSaving}
                    required
                  />
                  {ownershipType === OwnershipType.driver ? (
                    <EditEntityField
                      control={form.control}
                      name="owner_driver_uuid"
                      label="Owning driver"
                      entityType="driver"
                      disabled={isSaving}
                      required
                    />
                  ) : ownershipType === OwnershipType.vendor ? (
                    <EditEntityField
                      control={form.control}
                      name="owner_vendor_uuid"
                      label="Owning vendor"
                      entityType="vendor"
                      disabled={isSaving}
                      required
                    />
                  ) : (
                    <EditTextField
                      control={form.control}
                      name="owner_company_name"
                      label="Company name"
                      disabled={isSaving}
                    />
                  )}
                </EditFieldRow>

                <EditFieldRow>
                  <EditDateField
                    control={form.control}
                    name="purchase_date"
                    label="Purchase date"
                    disabled={isSaving}
                  />
                  <EditTextField
                    control={form.control}
                    name="purchase_price"
                    label="Equipment price"
                    inputMode="decimal"
                    disabled={isSaving}
                  />
                </EditFieldRow>

                <EditFieldRow>
                  <EditTextField
                    control={form.control}
                    name="acquisition_odometer"
                    label="Odometer at purchase, mi"
                    inputMode="numeric"
                    disabled={isSaving}
                  />
                  <EditTextField
                    control={form.control}
                    name="depreciation_amount"
                    label="Depreciated value"
                    inputMode="decimal"
                    disabled={isSaving}
                  />
                </EditFieldRow>

                <NotesField control={form.control} name="ownership_notes" label="Ownership note" />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-label-secondary">Financing</h3>
                  {finance ? (
                    <RemoveFinancingAction
                      vehicle={vehicle}
                      vehicleUuid={vehicleUuid}
                      finance={finance}
                      disabled={isSaving}
                      onRemoved={() => onOpenChange(false)}
                    />
                  ) : null}
                </div>

                <EditFieldRow>
                  <EditSelectField
                    control={form.control}
                    name="finance_type"
                    label="Purchase type"
                    options={FINANCE_TYPE_OPTIONS}
                    disabled={isSaving}
                  />
                  <EditEntityField
                    control={form.control}
                    name="finance_vendor_uuid"
                    label="Lender / payee"
                    entityType="vendor"
                    disabled={isSaving}
                  />
                </EditFieldRow>

                <EditFieldRow>
                  <EditDateField
                    control={form.control}
                    name="start_date"
                    label="Start date"
                    disabled={isSaving}
                  />
                  <EditDateField
                    control={form.control}
                    name="first_payment_date"
                    label="First payment date"
                    disabled={isSaving}
                  />
                </EditFieldRow>

                <EditFieldRow>
                  <EditTextField
                    control={form.control}
                    name="monthly_payment"
                    label="Monthly payment"
                    inputMode="decimal"
                    disabled={isSaving}
                  />
                  <EditTextField
                    control={form.control}
                    name="down_payment"
                    label="Down payment"
                    inputMode="decimal"
                    disabled={isSaving}
                  />
                </EditFieldRow>

                <EditFieldRow>
                  <EditDateField
                    control={form.control}
                    name="end_date"
                    label="Finance end date"
                    disabled={isSaving}
                  />
                  <EditTextField
                    control={form.control}
                    name="reference_number"
                    label="Reference number"
                    disabled={isSaving}
                  />
                </EditFieldRow>

                {isLoanMode ? (
                  <EditFieldRow>
                    <EditTextField
                      control={form.control}
                      name="loan_amount"
                      label="Loan amount"
                      inputMode="decimal"
                      disabled={isSaving}
                    />
                    <EditTextField
                      control={form.control}
                      name="apr"
                      label="APR %"
                      inputMode="decimal"
                      disabled={isSaving}
                    />
                  </EditFieldRow>
                ) : null}
                {isLoanMode ? (
                  <EditFieldRow>
                    <EditTextField
                      control={form.control}
                      name="number_of_payments"
                      label="Number of payments"
                      inputMode="numeric"
                      disabled={isSaving}
                    />
                    <div className="flex-1" />
                  </EditFieldRow>
                ) : null}

                {isLeaseMode ? (
                  <EditFieldRow>
                    <EditTextField
                      control={form.control}
                      name="capitalized_cost"
                      label="Capitalized cost"
                      inputMode="decimal"
                      disabled={isSaving}
                    />
                    <EditTextField
                      control={form.control}
                      name="residual_value"
                      label="Residual value"
                      inputMode="decimal"
                      disabled={isSaving}
                    />
                  </EditFieldRow>
                ) : null}
                {isLeaseMode ? (
                  <EditFieldRow>
                    <EditTextField
                      control={form.control}
                      name="term_months"
                      label="Term, months"
                      inputMode="numeric"
                      disabled={isSaving}
                    />
                    <EditTextField
                      control={form.control}
                      name="mileage_cap"
                      label="Mileage cap"
                      inputMode="numeric"
                      disabled={isSaving}
                    />
                  </EditFieldRow>
                ) : null}
                {isLeaseMode ? (
                  <EditFieldRow>
                    <EditTextField
                      control={form.control}
                      name="excess_mileage_charge"
                      label="Excess mileage charge"
                      inputMode="decimal"
                      disabled={isSaving}
                    />
                    <div className="flex-1" />
                  </EditFieldRow>
                ) : null}

                <NotesField control={form.control} name="finance_notes" label="Financing note" />
              </div>
            </div>

            <div className="flex shrink-0 justify-end gap-2 p-4">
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
                {isSaving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
