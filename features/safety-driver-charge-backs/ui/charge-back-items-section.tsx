"use client";

import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, Controller, type Resolver } from "react-hook-form";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { DetailPageSection } from "@/shared/ui/detail";
import { EntitySelect, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconPlus } from "@/shared/ui/icons";

import { useChargeBackItemsQuery, useSaveChargeBackItemsMutation } from "../hooks";
import {
  chargeBackItemsFormSchema,
  chargeBackItemsFormValuesToSave,
  chargeBackSettlesAsBusiness,
  chargeBackItemsToFormValues,
  emptyChargeBackItemFormValues,
  type ChargeBackItemsFormValues,
} from "../lib";
import { ChargeBackItemRow } from "./charge-back-item-row";

export interface ChargeBackItemsSectionProps {
  driverUuid: string;
}

/**
 * "Lease charge-backs" (handoff safety 12 §8) — the driver detail page's
 * section over `GET/PUT /safety/drivers/{uuid}/charge-back-items`. Only
 * meaningful for lease / owner-operator drivers (`applies` on the response);
 * a company driver, a driver with no permission to read it, or one still
 * loading renders nothing rather than an empty shell. "Settling business"
 * shows only for an owner-operator contract.
 */
export function ChargeBackItemsSection({ driverUuid }: ChargeBackItemsSectionProps) {
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  const canEdit = useCan(PERMISSIONS.PAY_RULE_MANAGE);
  const { data, isLoading } = useChargeBackItemsQuery(driverUuid);
  const save = useSaveChargeBackItemsMutation(driverUuid);

  const form = useForm<ChargeBackItemsFormValues>({
    resolver: zodResolver(
      chargeBackItemsFormSchema,
    ) as unknown as Resolver<ChargeBackItemsFormValues>,
    defaultValues: { business_vendor_uuid: null, items: [] },
    mode: "onSubmit",
  });
  const { control, formState } = form;
  const items = useFieldArray({ control, name: "items" });

  const loaded = useRef<typeof data>(undefined);
  useEffect(() => {
    if (!data || data === loaded.current || formState.isDirty) return;
    loaded.current = data;
    form.reset(chargeBackItemsToFormValues(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, formState.isDirty]);

  if (!canRead) return null;
  if (isLoading) {
    return (
      <DetailPageSection title="Lease charge-backs">
        <DetailSkeleton rows={4} />
      </DetailPageSection>
    );
  }
  if (!data || !data.applies) return null;

  // "Can edit" decides what renders (the Add / Save / Discard bar, the remove
  // buttons); "is saving" only locks the inputs, so the bar stays mounted and
  // shows its spinner while the save is in flight.
  const isSaving = save.isPending;
  const inputsDisabled = !canEdit || isSaving;
  const settlesAsBusiness = chargeBackSettlesAsBusiness(data.contract_type);

  // Back to the server's latest list (a refetch while editing may have moved it).
  const onDiscard = () => {
    loaded.current = data;
    form.reset(chargeBackItemsToFormValues(data));
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const read = await save.mutateAsync(
        chargeBackItemsFormValuesToSave(values, { settlesAsBusiness }),
      );
      loaded.current = read;
      form.reset(chargeBackItemsToFormValues(read));
      showSuccessToast("Lease charge-backs saved.");
    } catch (error) {
      showApiErrorToast(error, "Couldn't save the lease charge-backs.");
    }
  });

  return (
    <DetailPageSection title="Lease charge-backs">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
        {!data.loaded ? (
          <p className="text-xs text-label-secondary">
            Until the lease&rsquo;s charge-back list is saved here, approving a charge asks the
            approver to confirm the signed lease lists it.
          </p>
        ) : null}

        {settlesAsBusiness ? (
          <div className="flex flex-col gap-1 sm:max-w-sm">
            <label className="text-xs font-medium text-label-secondary">Settling business</label>
            <Controller
              control={control}
              name="business_vendor_uuid"
              render={({ field }) => (
                <EntitySelect
                  entityType="vendor"
                  value={field.value}
                  onChange={field.onChange}
                  allowNone
                  disabled={inputsDisabled}
                  placeholder="No settling business"
                />
              )}
            />
            <p className="text-xs text-label-tertiary">
              The owner-operator&rsquo;s charges and bonuses are preselected to this vendor.
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          {items.fields.map((row, index) => (
            <ChargeBackItemRow
              key={row.id}
              driverUuid={driverUuid}
              control={control}
              errors={formState.errors}
              index={index}
              disabled={inputsDisabled}
              canRemove={canEdit}
              onRemove={() => items.remove(index)}
            />
          ))}
        </div>

        {canEdit ? (
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 w-fit gap-1.5 px-3"
              disabled={isSaving}
              onClick={() => items.append(emptyChargeBackItemFormValues())}
            >
              <IconPlus className="size-4" aria-hidden />
              Add charge-back
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-9 w-fit px-4"
                disabled={!formState.isDirty || isSaving}
                onClick={onDiscard}
              >
                Discard
              </Button>
              <Button
                type="submit"
                className="h-9 w-fit px-4"
                disabled={!formState.isDirty || isSaving}
              >
                {isSaving ? <Spinner className="me-2 size-4" aria-hidden /> : null}
                Save
              </Button>
            </div>
          </div>
        ) : null}
      </form>
    </DetailPageSection>
  );
}
