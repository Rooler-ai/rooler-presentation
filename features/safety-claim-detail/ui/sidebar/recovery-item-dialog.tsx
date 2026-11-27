"use client";

import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";

import type {
  ClaimDetailRead,
  DemandItemRead,
  RecoveryItemCreate,
} from "@/shared/api/generated/models";
import {
  EditDateField,
  EditEntityField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { formatMoney } from "@/shared/lib/format";

import { useLostLoadSuggestionQuery, useSaveRecoveryItem } from "../../hooks/use-recovery-demand";
import { useUploadClaimFiles } from "../../hooks/use-upload-claim-files";
import { FileInput, FormErrors, RadioChips } from "../primitives";
import {
  checkDemandItem,
  DAY_KINDS,
  DEDUCTIBLE_COVERAGES,
  DEMAND_ITEM_KINDS,
  demandInlineError,
  demandItemBody,
  emptyItemValues,
  ITEM_ERRORS,
  itemAmount,
  itemPreview,
  itemToValues,
  LOST_LOAD_OUTCOMES,
  type DemandItemKind,
  type DemandItemValues,
} from "./recovery-rules";

/** What opens the dialog: a new item (optionally prefilled) or a correction. */
export interface RecoveryItemDialogState {
  open: boolean;
  /** The item being corrected; null adds one. */
  item: DemandItemRead | null;
  /** A new item's starting values ("Add loss of use" from the hint). */
  preset?: Partial<DemandItemValues>;
}

const KIND_LABEL: Record<string, string> = Object.fromEntries(
  DEMAND_ITEM_KINDS.map((k) => [k.value, k.label.toLowerCase()]),
);

/** The claim's own units, the only ones a day item can name. */
const unitOptions = (claim: ClaimDetailRead) => {
  const options: { value: string; label: string }[] = [];
  if (claim.truck)
    options.push({
      value: `truck:${claim.truck.uuid}`,
      label: `Truck ${claim.truck.truck_number}`,
    });
  if (claim.trailer)
    options.push({
      value: `trailer:${claim.trailer.uuid}`,
      label: `Trailer ${claim.trailer.trailer_number}`,
    });
  return options;
};

/**
 * "Add an item" (Part 3 S4): Loss of use, Rental, Towing, Lost load,
 * Deductible or Other, each with its fields and a preview, checked with the
 * board's sentences before it posts. The backend regenerates the demand
 * letter on every change.
 */
export function RecoveryItemDialog({
  claim,
  items,
  state,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  /** The demand's items, for the "already in the demand" / overlap checks. */
  items: readonly DemandItemRead[];
  state: RecoveryItemDialogState;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const { item, preset, open } = state;
  const form = useForm<DemandItemValues>({ defaultValues: emptyItemValues() });
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<File | null>(null);
  const save = useSaveRecoveryItem(claim.uuid);
  const { upload, isUploading } = useUploadClaimFiles(claim.uuid);
  const units = unitOptions(claim);

  useEffect(() => {
    if (!open) return;
    const start = item ? itemToValues(item) : { ...emptyItemValues(), ...preset };
    // One unit on the claim: it's the one.
    if (!start.unit && units.length === 1) start.unit = units[0]!.value;
    form.reset(start);
    setError(null);
    setEvidence(null);
    // `units` is derived from the claim; reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item, preset, form]);

  useEffect(() => {
    const sub = form.watch(() => setError(null));
    return () => sub.unsubscribe();
  }, [form]);

  const values = form.watch();
  const kind = values.kind;
  const preview = itemPreview(values);

  // Lost load: the backend's suggested figures, prefilled once per load picked.
  const suggestion = useLostLoadSuggestionQuery(
    claim.uuid,
    kind === "lost_load" ? values.loadUuid : "",
  );
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  useEffect(() => {
    const s = suggestion.data;
    if (!s || prefilledFor === s.load_uuid || item?.load_uuid === s.load_uuid) return;
    const fill = (name: keyof DemandItemValues, v: number | null | undefined) => {
      if (v != null) form.setValue(name, String(v));
    };
    fill("revenueLost", s.revenue_lost);
    fill("avoidedDriverPay", s.avoided_driver_pay);
    fill("avoidedFuel", s.avoided_fuel);
    setPrefilledFor(s.load_uuid);
  }, [suggestion.data, prefilledFor, item, form]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const v = form.getValues();
    const problem = checkDemandItem(v, {
      items: items.filter((i) => i.uuid !== item?.uuid),
      insurerFiled: Boolean(claim.insurance?.filed_at),
    });
    if (problem) {
      setError(problem);
      return;
    }
    // The backend needs the proof of a lost load (rate confirmation, cancellation or TONU).
    if (v.kind === "lost_load" && !evidence && !item?.evidence_file) {
      setError(ITEM_ERRORS.lostLoadProof);
      return;
    }
    void (async () => {
      const uuids = await upload([evidence]);
      if (uuids === null) return;
      const { kind: _kind, ...fields } = demandItemBody(v);
      // A correction never changes what the item is.
      const body: RecoveryItemCreate = item ? fields : { kind: _kind, ...fields };
      if (uuids[0]) body.evidence_file_uuid = uuids[0];
      save.mutate(
        { itemUuid: item?.uuid ?? null, body },
        {
          onSuccess: () => {
            showSuccessToast(
              item
                ? "Demand item saved. Rooler drafted the updated demand letter."
                : `Added ${formatMoney(itemAmount(v))} ${KIND_LABEL[v.kind] ?? v.kind}. Rooler drafted the updated demand letter.`,
            );
            onOpenChange(false);
          },
          onError: (e) => {
            const inline = demandInlineError(e);
            if (inline) setError(inline);
            else showApiErrorToast(e, "Couldn't save the item");
          },
        },
      );
    })();
  };

  const pending = save.isPending || isUploading;
  const companyUuid = claim.company?.uuid;

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title={item ? "Correct the item" : "Add an item"}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          submitLabel={item ? "Save" : "Add to the demand"}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          {item ? null : (
            <RadioChips
              label="What it is"
              options={DEMAND_ITEM_KINDS}
              value={kind}
              onChange={(next: DemandItemKind) => form.setValue("kind", next)}
            />
          )}

          {DAY_KINDS.includes(kind) ? (
            <>
              {units.length > 0 ? (
                <EditSelectField
                  control={form.control}
                  name="unit"
                  label="Truck or trailer"
                  options={units}
                  required
                />
              ) : (
                <p className="text-sm/5 font-medium text-accent-orange">
                  Link the truck or trailer on the claim first.
                </p>
              )}
              <EditFieldRow>
                <EditDateField
                  control={form.control}
                  name="startsOn"
                  label="First day it couldn’t work"
                  required
                />
                <EditTextField control={form.control} name="days" label="Days (1 to 60)" required />
              </EditFieldRow>
              <EditTextField
                control={form.control}
                name="rate"
                label={kind === "rental" ? "Rental rate per day ($)" : "Rate per day ($)"}
                required
              />
              {kind === "rental" ? (
                <EditTextField control={form.control} name="vendor" label="Rental company" />
              ) : (
                <p className="text-xs/4 font-medium text-label-tertiary">
                  Use what a replacement unit would have cost you, or the rate the other insurer
                  accepts.
                </p>
              )}
            </>
          ) : null}

          {kind === "lost_load" ? (
            <>
              <EditEntityField
                control={form.control}
                name="loadUuid"
                label="Load"
                entityType="load"
                params={companyUuid ? { companyUuid } : undefined}
                required
              />
              <EditSelectField
                control={form.control}
                name="outcome"
                label="What happened to it"
                options={LOST_LOAD_OUTCOMES}
                required
              />
              {values.outcome && values.outcome !== "cancelled" ? (
                <EditDateField
                  control={form.control}
                  name="lostOn"
                  label="Reassigned on"
                  required
                />
              ) : null}
              {values.outcome === "own_truck" ? (
                <EditEntityField
                  control={form.control}
                  name="bumpedLoadUuid"
                  label="The load it bumped"
                  entityType="load"
                  params={companyUuid ? { companyUuid } : undefined}
                  required
                />
              ) : null}
              <EditFieldRow>
                <EditTextField control={form.control} name="revenueLost" label="Rate lost ($)" />
                <EditTextField
                  control={form.control}
                  name="extraCost"
                  label="Paid another carrier ($)"
                />
              </EditFieldRow>
              <EditFieldRow>
                <EditTextField
                  control={form.control}
                  name="avoidedFuel"
                  label="Fuel not spent ($)"
                />
                <EditTextField
                  control={form.control}
                  name="avoidedDriverPay"
                  label="Driver pay not spent ($)"
                />
              </EditFieldRow>
              <EditTextField
                control={form.control}
                name="feeReceived"
                label="TONU or cancellation fee received ($)"
              />
              {suggestion.data?.note ? (
                <p className="text-xs/4 font-medium text-label-tertiary">{suggestion.data.note}</p>
              ) : null}
            </>
          ) : null}

          {kind === "deductible" ? (
            <EditSelectField
              control={form.control}
              name="coverageKind"
              label="Coverage it was paid under"
              options={DEDUCTIBLE_COVERAGES}
              required
            />
          ) : null}

          {kind === "towing" || kind === "deductible" || kind === "other" ? (
            <>
              <EditTextField control={form.control} name="amount" label="Amount ($)" required />
              <EditTextField
                control={form.control}
                name="description"
                label={kind === "towing" ? "Who towed it (optional)" : "What it is (optional)"}
              />
            </>
          ) : null}

          {preview ? (
            <p className="text-sm/5 font-medium text-label-secondary tabular-nums">{preview}</p>
          ) : null}
          <FileInput label="Proof (optional)" file={evidence} onChange={setEvidence} />
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}
