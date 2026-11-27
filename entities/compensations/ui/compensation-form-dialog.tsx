"use client";

import { useEffect, useMemo } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  CompensationDirection,
  CompensationMode,
  type CompensationCreate,
  type CompensationRead,
  type CompensationUpdate,
} from "@/shared/api/generated/models";
import { getApiErrorMessage, sanitizeArPaidAmountInput } from "@/shared/lib";
import { createCompensationFormSchema, type CreateCompensationFormValues } from "@/shared/schemas";
import {
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FormModal,
  FormModalFooter,
  SegmentedControl,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import {
  useCreateCompensationMutation,
  useUpdateCompensationMutation,
} from "../hooks/use-compensation-mutations";
import {
  COMPENSATION_DIRECTION_OPTIONS,
  COMPENSATION_MODE_OPTIONS,
  COMPENSATION_PARTY_OPTIONS,
} from "../model/status-config";
import type { CompensationSource } from "../model/types";

export type CompensationFormMode = "create" | "edit";

/** A source record's driver, as its read carries it. */
export type CompensationDefaultDriver = { uuid: string; name?: string | null };

const FORM_ID = "compensation-form";

const DEFAULT_VALUES: CreateCompensationFormValues = {
  direction: CompensationDirection.charge,
  mode: CompensationMode.one_time,
  party_type: "driver",
  driver_uuid: null,
  vendor_uuid: null,
  financial_type_uuid: null,
  amount: "",
  total_installments: "",
  installment_amount: "",
  description: "",
};

/** Digits only, for the installments count. */
const digitsOnly = (raw: string): string => raw.replace(/\D/g, "");

/**
 * The financial type's category must agree with direction/mode: a one-time
 * charge is a `deduction`, an installment plan is a `balance`, a reimbursement
 * is `pay`. The picker scopes its list so a mis-pick is impossible.
 */
const financialTypeCategory = (v: {
  direction: CompensationDirection;
  mode: CompensationMode;
}): string => {
  if (v.direction === CompensationDirection.pay) return "pay";
  return v.mode === CompensationMode.installments ? "balance" : "deduction";
};

function compensationToFormValues(c: CompensationRead): CreateCompensationFormValues {
  return {
    direction: c.direction,
    mode: c.mode,
    party_type: c.vendor ? "vendor" : "driver",
    driver_uuid: c.driver?.uuid ?? null,
    vendor_uuid: c.vendor?.uuid ?? null,
    financial_type_uuid: c.financial_type?.uuid ?? null,
    amount: c.amount ?? "",
    total_installments: c.installments_total != null ? String(c.installments_total) : "",
    installment_amount: "",
    description: c.description ?? "",
  };
}

const orNull = (s: string | undefined) => (s?.trim() ? s.trim() : null);

function toCreatePayload(v: CreateCompensationFormValues): CompensationCreate {
  const installments = v.mode === CompensationMode.installments;
  const isVendor = v.party_type === "vendor";
  return {
    driver_uuid: isVendor ? null : v.driver_uuid || "",
    vendor_uuid: isVendor ? v.vendor_uuid || "" : null,
    amount: Number(v.amount),
    financial_type_uuid: v.financial_type_uuid || "",
    direction: v.direction,
    mode: v.mode,
    description: orNull(v.description),
    total_installments: installments ? Number(v.total_installments) : null,
    installment_amount:
      installments && v.installment_amount?.trim() ? Number(v.installment_amount) : null,
  };
}

/** Direction/mode/party are create-only server-side — only the rest is sent. */
function toUpdatePayload(v: CreateCompensationFormValues): CompensationUpdate {
  const installments = v.mode === CompensationMode.installments;
  return {
    amount: Number(v.amount),
    financial_type_uuid: v.financial_type_uuid || null,
    description: orNull(v.description),
    total_installments: installments ? Number(v.total_installments) : null,
    installment_amount:
      installments && v.installment_amount?.trim() ? Number(v.installment_amount) : null,
  };
}

interface CompensationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: CompensationFormMode;
  source: CompensationSource;
  sourceUuid: string;
  /** The compensation being edited — required in "edit" mode. */
  compensation?: CompensationRead | null;
  /**
   * The driver a new compensation starts on — the source record's driver
   * (the ticket's, the inspection's first, the work order's), with the name
   * the record already carries so the picker never flashes its placeholder.
   * Still a pick: the person can change it or switch the party to a vendor.
   */
  defaultDriver?: CompensationDefaultDriver | null;
}

/**
 * Shared create/edit dialog for compensations, on the app's form-modal canon
 * (`FormModal` + `FormModalFooter`, the float-label `Edit*Field`s, the
 * Charge / Pay toggle a `SegmentedControl`). Used identically by work orders,
 * inspections and tickets. Direction, party and mode are create-only
 * server-side, so Edit shows them disabled.
 */
export function CompensationFormDialog({
  open,
  onOpenChange,
  mode,
  source,
  sourceUuid,
  compensation = null,
  defaultDriver = null,
}: CompensationFormDialogProps) {
  const isEdit = mode === "edit";
  const createCompensation = useCreateCompensationMutation(source, sourceUuid);
  const updateCompensation = useUpdateCompensationMutation(source, sourceUuid);
  const createDefaults = useMemo<CreateCompensationFormValues>(
    () => ({ ...DEFAULT_VALUES, driver_uuid: defaultDriver?.uuid || null }),
    [defaultDriver?.uuid],
  );

  const form = useForm<CreateCompensationFormValues>({
    resolver: zodResolver(
      createCompensationFormSchema,
    ) as unknown as Resolver<CreateCompensationFormValues>,
    defaultValues: createDefaults,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { control, setValue, clearErrors } = form;

  useEffect(() => {
    if (!open) return;
    form.reset(isEdit && compensation ? compensationToFormValues(compensation) : createDefaults);
  }, [open, isEdit, compensation, createDefaults, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(createDefaults);
    onOpenChange(value);
  };

  const direction = useWatch({ control, name: "direction" });
  const partyType = useWatch({ control, name: "party_type" });
  const compensationMode = useWatch({ control, name: "mode" });
  const driverUuid = useWatch({ control, name: "driver_uuid" });
  const isInstallments = compensationMode === CompensationMode.installments;
  const isVendor = partyType === "vendor";
  const isPending = createCompensation.isPending || updateCompensation.isPending;
  const fieldsLocked = isPending;

  // A pick in one field re-scopes another: the money direction and the mode
  // move the financial type between categories (a kept pick would be a 400),
  // and the party decides which of driver / vendor is asked for. Only a
  // person's change does this — `reset` on open leaves the loaded row alone.
  useEffect(() => {
    const subscription = form.watch((values, { name, type }) => {
      if (type !== "change") return;
      if (name === "direction") {
        if (values.direction === CompensationDirection.pay) {
          setValue("mode", CompensationMode.one_time);
        }
        setValue("financial_type_uuid", null);
        clearErrors("financial_type_uuid");
      } else if (name === "mode") {
        setValue("financial_type_uuid", null);
        clearErrors("financial_type_uuid");
      } else if (name === "party_type") {
        // Back on "Driver" the source's driver is offered again.
        setValue("driver_uuid", values.party_type === "driver" ? createDefaults.driver_uuid : null);
        setValue("vendor_uuid", null);
        clearErrors(["driver_uuid", "vendor_uuid"]);
      }
    });
    return () => subscription.unsubscribe();
  }, [form, setValue, clearErrors, createDefaults.driver_uuid]);

  const handleSubmit = async (values: CreateCompensationFormValues) => {
    try {
      if (isEdit && compensation) {
        await updateCompensation.mutateAsync({
          uuid: compensation.uuid,
          body: toUpdatePayload(values),
        });
        showSuccessToast("Compensation updated.");
      } else {
        await createCompensation.mutateAsync(toCreatePayload(values));
        showSuccessToast("Compensation created.");
      }
      handleOpenChange(false);
    } catch (error) {
      showErrorToast(
        getApiErrorMessage(error, `Failed to ${isEdit ? "update" : "create"} compensation`),
      );
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isPending) handleOpenChange(next);
      }}
      title={isEdit ? "Edit compensation" : "Create compensation"}
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => handleOpenChange(false)}
          submitLabel={isEdit ? "Save" : "Create"}
          pendingLabel={isEdit ? "Saving…" : "Creating…"}
          isPending={isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-col gap-2"
          noValidate
        >
          {/* Create-only: Edit shows the saved direction, not a toggle. */}
          {isEdit ? null : (
            <SegmentedControl
              ariaLabel="Money direction"
              options={COMPENSATION_DIRECTION_OPTIONS}
              value={direction}
              onValueChange={(picked) => {
                const next = picked as CompensationDirection;
                setValue("direction", next, { shouldDirty: true });
                if (next === CompensationDirection.pay) {
                  setValue("mode", CompensationMode.one_time);
                }
                setValue("financial_type_uuid", null);
                clearErrors("financial_type_uuid");
              }}
              className="w-full [&_[role=tab]]:flex-1"
            />
          )}

          <EditFieldRow>
            <EditSelectField
              control={control}
              name="party_type"
              label="Party"
              options={COMPENSATION_PARTY_OPTIONS}
              required
              disabled={isEdit || fieldsLocked}
            />
            {direction === CompensationDirection.charge ? (
              <EditSelectField
                control={control}
                name="mode"
                label="Mode"
                options={COMPENSATION_MODE_OPTIONS}
                required
                disabled={isEdit || fieldsLocked}
              />
            ) : null}
          </EditFieldRow>

          {isVendor ? (
            <EditEntityField
              control={control}
              name="vendor_uuid"
              label="Vendor"
              entityType="vendor"
              required
              disabled={isEdit || fieldsLocked}
            />
          ) : (
            <EditEntityField
              control={control}
              name="driver_uuid"
              label="Driver"
              entityType="driver"
              required
              disabled={isEdit || fieldsLocked}
              selectedLabel={
                driverUuid && driverUuid === defaultDriver?.uuid ? defaultDriver.name : undefined
              }
            />
          )}

          <EditEntityField
            control={control}
            name="financial_type_uuid"
            label="Financial type"
            entityType="financial_type"
            params={{ category: financialTypeCategory({ direction, mode: compensationMode }) }}
            required
            disabled={fieldsLocked}
          />

          <EditTextField
            control={control}
            name="amount"
            label={isInstallments ? "Total amount" : "Amount"}
            inputMode="decimal"
            sanitize={sanitizeArPaidAmountInput}
            required
            disabled={fieldsLocked}
          />

          {isInstallments ? (
            <EditFieldRow>
              <EditTextField
                control={control}
                name="total_installments"
                label="Installments"
                inputMode="numeric"
                sanitize={digitsOnly}
                required
                disabled={fieldsLocked}
              />
              <EditTextField
                control={control}
                name="installment_amount"
                label="Per installment"
                inputMode="decimal"
                sanitize={sanitizeArPaidAmountInput}
                placeholder="Auto"
                disabled={fieldsLocked}
              />
            </EditFieldRow>
          ) : null}

          <EditTextareaField
            control={control}
            name="description"
            label="Description"
            disabled={fieldsLocked}
          />
        </form>
      </Form>
    </FormModal>
  );
}
