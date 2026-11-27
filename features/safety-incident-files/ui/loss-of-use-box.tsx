"use client";

import { useId, useState } from "react";
import { isAxiosError } from "axios";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  lossOfUseItemLine,
  lossOfUseItems,
  lossOfUsePreview,
  lossOfUseTotal,
  parseRate,
} from "@/entities/safety";
import type {
  AppSafetyIncidentFilesSchemasIncidentFilesCheckRead as CheckRead,
  ClaimDetailRead,
  MatterRead,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { formatMoney } from "@/shared/lib/format";
import { DateField } from "@/shared/ui/date-field";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { EntitySelect } from "@/shared/ui/entity-select";
import { IconPlus } from "@/shared/ui/icons";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useMatterClaimQuery } from "../hooks/use-incident-file-query";
import { useAddLossOfUseMutation } from "../hooks/use-incident-file-mutations";
import { LOSS_OF_USE_MISSING_TITLE, lossOfUseMissingLine } from "../lib/incident-file-display";
import {
  type LossOfUseFormValues,
  type LossOfUsePrefill,
  lossOfUseBody,
  lossOfUseBoxMode,
  lossOfUseCheckFor,
  lossOfUseErrorField,
  lossOfUseFormDefaults,
  lossOfUseFormSchema,
  lossOfUsePrefill,
} from "../lib/loss-of-use-form";
import { FormError, insetInputClass } from "./parts";

interface LossOfUseBoxProps {
  matter: MatterRead;
  /** The file's checks — the `loss_of_use` line names the claim, the unit, the dates and the days. */
  checks: CheckRead[];
  /** How many Recovery matters the file has (for a check line without `claim_uuid`). */
  recoveryMatterCount: number;
  /** claim:update — the "Add loss of use" form. */
  canUpdate: boolean;
}

/**
 * The loss-of-use box of a recovery claim matter (answer 13; Figma
 * 6184:100874): a grey box — while the claim has none, "isn't in the demand
 * yet" over what the file's check knows (the unit and the days) with + Add
 * loss of use, which opens the form in the box, prefilled from that check;
 * once added, the total over each item. Reads the claim's detail lazily
 * (claim:read); renders nothing until it has it, and nothing on a claim that
 * isn't a physical damage recovery (`lossOfUseBoxMode`).
 */
export function LossOfUseBox({
  matter,
  checks,
  recoveryMatterCount,
  canUpdate,
}: LossOfUseBoxProps) {
  const claim = useMatterClaimQuery(matter.uuid);
  const [open, setOpen] = useState(false);
  const formId = useId();

  if (!claim.data) return null;

  const items = lossOfUseItems(claim.data.recovery_items);
  const mode = lossOfUseBoxMode(matter, claim.data, items.length);
  if (!mode) return null;

  const check = lossOfUseCheckFor(matter, checks, recoveryMatterCount);
  const canAdd = canUpdate && matter.status !== "closed" && mode === "missing";

  const title =
    mode === "items"
      ? `Loss of use in the demand: ${formatMoney(lossOfUseTotal(items))}`
      : LOSS_OF_USE_MISSING_TITLE;
  const lines =
    mode === "items"
      ? items.map((item) => ({ key: item.uuid, text: lossOfUseItemLine(item) }))
      : [{ key: "missing", text: check ? lossOfUseMissingLine(check.text) : null }];
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-card px-3 py-2 text-sm/5 font-medium">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
          <p className="text-label">{title}</p>
          {lines.map((line) =>
            line.text ? (
              <p key={line.key} className="text-xs/4 text-label-tertiary">
                {line.text}
              </p>
            ) : null,
          )}
        </div>
        {canAdd ? (
          <button
            type="button"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            aria-expanded={open}
            aria-controls={formId}
            onClick={() => setOpen((value) => !value)}
          >
            <IconPlus className="size-4" aria-hidden />
            Add loss of use
          </button>
        ) : null}
      </div>

      {canAdd && open ? (
        <LossOfUseForm
          id={formId}
          claimUuid={matter.uuid}
          previous={claim.data}
          prefill={lossOfUsePrefill(check)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

/** A 422's sentence as the backend wrote it, else null. */
const inlineErrorOf = (error: unknown): string | null =>
  isAxiosError(error) && error.response?.status === 422
    ? getApiErrorMessage(error, "Check the days and the rate.")
    : null;

/** The amount the server put on the new item; days × rate when it can't be found, else null. */
const addedAmount = (
  before: ClaimDetailRead,
  after: ClaimDetailRead,
  values: LossOfUseFormValues,
): number | null => {
  const known = new Set((before.recovery_items ?? []).map((item) => item.uuid));
  const added = lossOfUseItems(after.recovery_items).find((item) => !known.has(item.uuid));
  if (added) return Number(added.amount);
  const guess = Number(values.days) * parseRate(values.rate);
  return values.days.trim() && Number.isFinite(guess) ? guess : null;
};

const UNIT_KINDS = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
] as const;

function LossOfUseForm({
  id,
  claimUuid,
  previous,
  prefill,
  onClose,
}: {
  id: string;
  claimUuid: string;
  previous: ClaimDetailRead;
  prefill: LossOfUsePrefill;
  onClose: () => void;
}) {
  const add = useAddLossOfUseMutation(claimUuid);
  const [serverError, setServerError] = useState<string | null>(null);
  // The picker shows while the file knows no unit, and after a 422 asks for one.
  const [pickUnit, setPickUnit] = useState(!prefill.unitUuid);
  const form = useForm<LossOfUseFormValues>({
    resolver: zodResolver(lossOfUseFormSchema),
    defaultValues: lossOfUseFormDefaults(prefill),
  });
  const unitId = `${id}-unit`;
  const startsId = `${id}-starts`;
  const endsId = `${id}-ends`;
  const daysId = `${id}-days`;
  const rateId = `${id}-rate`;
  const [unitKind, days, rate] = form.watch(["unitKind", "days", "rate"]);
  const errors = form.formState.errors;

  const submit = form.handleSubmit((values) => {
    setServerError(null);
    add.mutate(lossOfUseBody(values), {
      onSuccess: (detail) => {
        const amount = addedAmount(previous, detail, values);
        showSuccessToast(
          amount != null
            ? `Added ${formatMoney(amount)} loss of use. Rooler drafted the updated demand letter.`
            : "Added the loss of use. Rooler drafted the updated demand letter.",
        );
        onClose();
      },
      onError: (error) => {
        const inline = inlineErrorOf(error);
        if (!inline) {
          showApiErrorToast(error, "Couldn't add the loss of use.");
          return;
        }
        const field = lossOfUseErrorField(inline);
        if (field === "unitUuid") {
          setPickUnit(true);
          form.setValue("unitUuid", "");
        }
        if (field) form.setError(field, { message: inline }, { shouldFocus: field === "startsOn" });
        else setServerError(inline);
      },
    });
  });

  const fieldError =
    errors.unitUuid?.message ??
    errors.startsOn?.message ??
    errors.endsOn?.message ??
    errors.days?.message ??
    errors.rate?.message;

  return (
    <form id={id} aria-label="Add loss of use" className="flex flex-col gap-2.5" onSubmit={submit}>
      {pickUnit ? (
        <div className="flex flex-wrap items-end gap-2.5">
          <div
            role="group"
            aria-label="Truck or trailer"
            className="flex flex-col gap-1 text-label-secondary"
          >
            <span>Unit</span>
            <div className="flex gap-1.5">
              {UNIT_KINDS.map((kind) => (
                <Button
                  key={kind.value}
                  type="button"
                  variant="outline"
                  aria-pressed={unitKind === kind.value}
                  className={cn(
                    "h-10 rounded-lg border-line bg-surface px-3 shadow-none",
                    unitKind === kind.value && "border-primary text-primary",
                  )}
                  onClick={() => {
                    if (unitKind === kind.value) return;
                    form.setValue("unitKind", kind.value);
                    form.setValue("unitUuid", "");
                    form.clearErrors("unitUuid");
                  }}
                >
                  {kind.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
            <label htmlFor={unitId} className="text-label-secondary">
              {unitKind === "trailer" ? "Trailer" : "Truck"} that couldn&rsquo;t work
            </label>
            <Controller
              control={form.control}
              name="unitUuid"
              render={({ field }) => (
                <EntitySelect
                  key={unitKind}
                  triggerId={unitId}
                  entityType={unitKind}
                  value={field.value || null}
                  onChange={(uuid) => {
                    field.onChange(uuid ?? "");
                    form.clearErrors("unitUuid");
                  }}
                  placeholder={unitKind === "trailer" ? "Choose the trailer" : "Choose the truck"}
                  params={{ companyUuid: previous.company.uuid, allowUnavailable: true }}
                  className={cn(errors.unitUuid && "border-destructive")}
                />
              )}
            />
          </div>
        </div>
      ) : prefill.unitLabel ? (
        <p className="text-label-secondary">
          Unit: <span className="text-label">{prefill.unitLabel}</span>
        </p>
      ) : null}
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="flex flex-[0_1_180px] flex-col gap-1">
          <label htmlFor={startsId} className="text-label-secondary">
            First day out of service
          </label>
          <Controller
            control={form.control}
            name="startsOn"
            render={({ field }) => (
              <DateField
                id={startsId}
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  form.clearErrors("startsOn");
                }}
                aria-invalid={Boolean(errors.startsOn)}
                className={cn(insetInputClass, "bg-surface")}
              />
            )}
          />
        </div>
        <div className="flex flex-[0_1_180px] flex-col gap-1">
          <label htmlFor={endsId} className="text-label-secondary">
            Back in service
          </label>
          <Controller
            control={form.control}
            name="endsOn"
            render={({ field }) => (
              <DateField
                id={endsId}
                value={field.value}
                onChange={field.onChange}
                aria-invalid={Boolean(errors.endsOn)}
                className={cn(insetInputClass, "bg-surface")}
              />
            )}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="flex flex-[0_1_140px] flex-col gap-1">
          <label htmlFor={daysId} className="text-label-secondary">
            Days out of service
          </label>
          <Input
            id={daysId}
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            step={1}
            aria-invalid={Boolean(errors.days)}
            className={cn(insetInputClass, "bg-surface")}
            {...form.register("days")}
          />
        </div>
        <div className="flex flex-[0_1_180px] flex-col gap-1">
          <label htmlFor={rateId} className="text-label-secondary">
            Rate per day ($)
          </label>
          <Input
            id={rateId}
            inputMode="decimal"
            placeholder="For example 85"
            aria-invalid={Boolean(errors.rate)}
            className={cn(insetInputClass, "bg-surface")}
            {...form.register("rate")}
          />
        </div>
        <p aria-live="polite" className="flex-[1_1_200px] pb-2.5 text-label-secondary">
          {lossOfUsePreview(days ?? "", rate ?? "")}
        </p>
      </div>
      <p className="text-xs text-label-secondary">
        Use what a replacement trailer would have cost you, or the rate the other insurer accepts.
        Ask the adjuster which proof they want.
      </p>
      <FormError>{fieldError ?? serverError}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-9 rounded-xl px-4 shadow-none" disabled={add.isPending}>
          {add.isPending ? "Adding…" : "Add to the demand"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-xl border-line bg-surface shadow-none"
          onClick={onClose}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
