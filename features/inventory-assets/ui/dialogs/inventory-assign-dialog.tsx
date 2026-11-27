"use client";

import { useEffect, useId, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { InventoryAssetRead } from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";
import { SegmentedControl, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import {
  EditDateField,
  EditEntityField,
  EditSelectField,
  EditTextareaField,
} from "@/shared/ui/edit-fields";
import { FormModal, FormModalFooter } from "@/shared/ui/form-modal";

import {
  useAssignInventoryAssetMutation,
  useMoveInventoryAssetMutation,
} from "../../hooks/use-inventory-asset-actions";
import { CONDITION_OPTIONS, toCondition } from "../../model/condition";

const UNIT_KINDS = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const;
type UnitKind = (typeof UNIT_KINDS)[number]["value"];

const schema = z.object({
  unitKind: z.enum(["truck", "trailer"]),
  unitUuid: z.string().min(1, "Pick the unit"),
  driverUuid: z.string().nullable(),
  on: z.string().min(1, "Pick a day"),
  /** "" / "Not recorded" = nothing sent; the backend keeps it optional. */
  condition: z.string(),
  note: z.string().trim().max(500, "Keep it under 500 characters"),
});
type Values = z.infer<typeof schema>;

export interface InventoryAssignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: InventoryAssetRead | null;
  /** `assign` gives an in-stock asset out; `move` takes an out asset to another unit in one step. */
  mode: "assign" | "move";
  /** After the write: the page offers the receipt for signature when the type asks for one. */
  onDone?: (asset: InventoryAssetRead) => void;
}

/**
 * Assign / Move (the backend doc's screen 3; no frame — the app's form modal):
 * a truck *or* a trailer, the kinds the type allows (`applies_to`); the
 * responsible driver, empty for the one seated on the unit (the backend's
 * default); the day; the state the piece is in — as it goes out
 * (`condition_out`) for Assign, as it leaves the old unit (`condition_in`,
 * which the backend carries on to the new one) for Move; a note. The asset
 * takes the unit's company and loses its warehouse. A unit of the wrong kind
 * is the backend's 400, an asset that isn't in stock (or, for Move, isn't out)
 * its 409 — both shown as they come.
 */
export function InventoryAssignDialog({
  open,
  onOpenChange,
  asset,
  mode,
  onDone,
}: InventoryAssignDialogProps) {
  const formId = useId();
  const assign = useAssignInventoryAssetMutation();
  const move = useMoveInventoryAssetMutation();
  const isPending = mode === "assign" ? assign.isPending : move.isPending;

  const appliesTo = asset?.asset_type.applies_to ?? "both";
  const kinds = useMemo(
    () => UNIT_KINDS.filter((kind) => appliesTo === "both" || kind.value === appliesTo),
    [appliesTo],
  );

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      unitKind: "truck",
      unitUuid: "",
      driverUuid: null,
      on: toIsoDate(new Date()),
      condition: "",
      note: "",
    },
  });
  const assetUuid = asset?.uuid ?? null;
  useEffect(() => {
    if (!open) return;
    form.reset({
      unitKind: kinds[0]?.value ?? "truck",
      unitUuid: "",
      driverUuid: null,
      on: toIsoDate(new Date()),
      condition: "",
      note: "",
    });
  }, [open, assetUuid, kinds, form]);

  const unitKind = form.watch("unitKind");
  // A company's asset goes to that company's units; organization stock to any
  // unit in the selection (the asset takes the unit's company).
  const unitParams = useMemo(
    () => ({ companyUuid: asset?.company?.uuid ?? undefined, allowUnavailable: true }),
    [asset?.company?.uuid],
  );

  const submit = (values: Values) => {
    if (!asset) return;
    const where = {
      truck_uuid: values.unitKind === "truck" ? values.unitUuid : null,
      trailer_uuid: values.unitKind === "trailer" ? values.unitUuid : null,
      // A cleared picker leaves "" behind; the backend wants the field empty to default to the seated driver.
      responsible_driver_uuid: values.driverUuid || null,
      on: values.on,
      note: values.note || null,
    };
    const condition = toCondition(values.condition);
    const handlers = {
      onSuccess: (updated: InventoryAssetRead) => {
        showSuccessToast(mode === "assign" ? `${asset.name} given out` : `${asset.name} moved`);
        onOpenChange(false);
        onDone?.(updated);
      },
      onError: (error: unknown) =>
        showApiErrorToast(
          error,
          mode === "assign" ? "Couldn't give the asset out." : "Couldn't move the asset.",
        ),
    };
    if (mode === "assign") {
      assign.mutate({ uuid: asset.uuid, body: { ...where, condition_out: condition } }, handlers);
    } else {
      // As it leaves the old unit; the new stint starts in the same state (the backend's default).
      move.mutate({ uuid: asset.uuid, body: { ...where, condition_in: condition } }, handlers);
    }
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!isPending) onOpenChange(next);
      }}
      title={
        mode === "assign"
          ? `Give out ${asset?.name ?? "the asset"}`
          : `Move ${asset?.name ?? "the asset"}`
      }
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={mode === "assign" ? "Give out" : "Move"}
          isPending={isPending}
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
          {kinds.length > 1 ? (
            <SegmentedControl
              className="self-start"
              ariaLabel="Unit kind"
              value={unitKind}
              onValueChange={(value: UnitKind) => {
                form.setValue("unitKind", value);
                form.setValue("unitUuid", "");
              }}
              options={kinds}
            />
          ) : null}
          <EditEntityField
            key={unitKind}
            control={form.control}
            name="unitUuid"
            label={unitKind === "truck" ? "Truck" : "Trailer"}
            entityType={unitKind}
            params={unitParams}
            required
          />
          <EditEntityField
            control={form.control}
            name="driverUuid"
            label="Responsible driver (empty = the driver on the unit)"
            entityType="driver"
          />
          <EditDateField control={form.control} name="on" label="On" required />
          <EditSelectField
            control={form.control}
            name="condition"
            label="Condition"
            options={CONDITION_OPTIONS}
          />
          <EditTextareaField
            control={form.control}
            name="note"
            label="Note"
            placeholder="Optional"
          />
        </form>
      </Form>
    </FormModal>
  );
}
