"use client";

import { useEffect, useId, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { AssetReturn, InventoryAssetRead } from "@/shared/api/generated/models";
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

import { useReturnInventoryAssetMutation } from "../../hooks/use-inventory-asset-actions";
import { CONDITION_OPTIONS, toCondition } from "../../model/condition";

const OUTCOMES = [
  { value: "returned", label: "Returned" },
  { value: "lost", label: "Lost" },
] as const;
type Outcome = (typeof OUTCOMES)[number]["value"];

const schema = z
  .object({
    outcome: z.enum(["returned", "lost"]),
    siteUuid: z.string().nullable(),
    on: z.string().min(1, "Pick a day"),
    /** As it comes back; "" / "Not recorded" = nothing sent. Not asked of a lost asset. */
    condition: z.string(),
    note: z.string().trim().max(500, "Keep it under 500 characters"),
  })
  .superRefine((values, ctx) => {
    if (values.outcome === "lost" && !values.note) {
      ctx.addIssue({ code: "custom", path: ["note"], message: "Say what happened to it" });
    }
  });
type Values = z.infer<typeof schema>;

export interface InventoryReturnDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: InventoryAssetRead | null;
  /** After a return (not a loss): the page offers the return form for signature when the type asks. */
  onReturned?: (asset: InventoryAssetRead) => void;
  /**
   * How the form opens — a driver's report presets it: Lost with the report's
   * note, or Returned in a damaged state. Defaults: Returned, nothing recorded.
   */
  defaults?: { outcome?: Outcome; condition?: string; note?: string };
}

/**
 * Return (the backend doc's screen 4; no frame — the app's form modal):
 * **Returned** puts the asset back in stock at the warehouse picked (an active
 * yard or shop of the asset's company) in the state it came back in
 * (`condition_in`), **Lost** retires it with a required note — the backend
 * marks it "not back" itself; nothing is charged to anyone. The day; a note.
 * Only an asset that is out can come back (the backend's 409 otherwise).
 */
export function InventoryReturnDialog({
  open,
  onOpenChange,
  asset,
  onReturned,
  defaults,
}: InventoryReturnDialogProps) {
  const formId = useId();
  const mutation = useReturnInventoryAssetMutation();

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      outcome: "returned",
      siteUuid: null,
      on: toIsoDate(new Date()),
      condition: "",
      note: "",
    },
  });
  const assetUuid = asset?.uuid ?? null;
  const defaultOutcome = defaults?.outcome ?? "returned";
  const defaultCondition = defaults?.condition ?? "";
  const defaultNote = defaults?.note ?? "";
  useEffect(() => {
    if (!open) return;
    form.reset({
      outcome: defaultOutcome,
      siteUuid: null,
      on: toIsoDate(new Date()),
      condition: defaultCondition,
      note: defaultNote,
    });
  }, [open, assetUuid, form, defaultOutcome, defaultCondition, defaultNote]);

  const outcome = form.watch("outcome");
  const siteParams = useMemo(
    () => ({
      role: ["parking", "shop"] as const,
      active: true,
      companyUuid: asset?.company?.uuid ?? undefined,
    }),
    [asset?.company?.uuid],
  );

  const submit = (values: Values) => {
    if (!asset) return;
    const lost = values.outcome === "lost";
    const body: AssetReturn = {
      lost,
      note: values.note || null,
      on: values.on,
      // A cleared picker leaves "" behind; empty = no warehouse named.
      site_uuid: lost ? null : values.siteUuid || null,
      // A lost asset is the backend's "not back"; nothing to say here.
      ...(lost ? {} : { condition_in: toCondition(values.condition) }),
    };
    mutation.mutate(
      { uuid: asset.uuid, body },
      {
        onSuccess: (updated) => {
          showSuccessToast(lost ? `${asset.name} marked as lost` : `${asset.name} returned`);
          onOpenChange(false);
          if (!lost) onReturned?.(updated);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't take the asset back."),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!mutation.isPending) onOpenChange(next);
      }}
      title={`Return ${asset?.name ?? "the asset"}`}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={outcome === "lost" ? "Mark as lost" : "Return"}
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
          <SegmentedControl
            className="self-start"
            ariaLabel="How the stint ended"
            value={outcome}
            onValueChange={(value: Outcome) => form.setValue("outcome", value)}
            options={OUTCOMES}
          />
          {outcome === "returned" ? (
            <EditEntityField
              control={form.control}
              name="siteUuid"
              label="Warehouse it goes back to"
              entityType="site"
              params={siteParams}
            />
          ) : null}
          <EditDateField control={form.control} name="on" label="On" required />
          {outcome === "returned" ? (
            <EditSelectField
              control={form.control}
              name="condition"
              label="Condition"
              options={CONDITION_OPTIONS}
            />
          ) : null}
          <EditTextareaField
            control={form.control}
            name="note"
            label={outcome === "lost" ? "What happened" : "Note"}
            placeholder={outcome === "lost" ? "Required for a lost asset" : "Optional"}
          />
        </form>
      </Form>
    </FormModal>
  );
}
