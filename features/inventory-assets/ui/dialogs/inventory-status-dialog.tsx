"use client";

import { useEffect, useId, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { InventoryAssetRead } from "@/shared/api/generated/models";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { EditSelectField } from "@/shared/ui/edit-fields";
import { FormModal, FormModalFooter } from "@/shared/ui/form-modal";

import { useSetInventoryAssetStatusMutation } from "../../hooks/use-inventory-asset-actions";
import { inventoryAssetStatusPresentation, SETTABLE_STATUSES } from "../../model/status";

const schema = z.object({ status: z.string().min(1, "Pick a status") });
type Values = z.infer<typeof schema>;

export interface InventoryStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: InventoryAssetRead | null;
  /** The status the picker opens on (a damaged report presets In repair); none by default. */
  defaultStatus?: string;
}

/**
 * Set status by hand (`POST …/status`): in stock, in repair or retired — never
 * "in use", that is a give-out, and never while the asset is out (the
 * backend's 409).
 */
export function InventoryStatusDialog({
  open,
  onOpenChange,
  asset,
  defaultStatus = "",
}: InventoryStatusDialogProps) {
  const formId = useId();
  const mutation = useSetInventoryAssetStatusMutation();
  const options = useMemo(
    () =>
      SETTABLE_STATUSES.filter((status) => status !== asset?.status).map((status) => ({
        value: status,
        label: inventoryAssetStatusPresentation(status).label,
      })),
    [asset?.status],
  );

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { status: "" } });
  const assetUuid = asset?.uuid ?? null;
  useEffect(() => {
    if (open) form.reset({ status: defaultStatus });
  }, [open, assetUuid, form, defaultStatus]);

  const submit = (values: Values) => {
    if (!asset) return;
    mutation.mutate(
      { uuid: asset.uuid, body: { status: values.status } },
      {
        onSuccess: () => {
          showSuccessToast(
            `${asset.name} is now ${inventoryAssetStatusPresentation(values.status).label.toLowerCase()}`,
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't change the status."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) onOpenChange(next);
      }}
      title={`Status of ${asset?.name ?? "the asset"}`}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={mutation.isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={formId}
          onSubmit={(event) => {
            event.stopPropagation();
            void form.handleSubmit(submit)(event);
          }}
          noValidate
          className="flex flex-col gap-3"
        >
          <EditSelectField
            control={form.control}
            name="status"
            label="New status"
            options={options}
            required
          />
        </form>
      </Form>
    </FormModal>
  );
}
