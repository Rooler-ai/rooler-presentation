"use client";

import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import type { ComplianceSettingsFormValues } from "@/shared/schemas";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { IconAlertTriangle, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import {
  decimalOnly,
  digitsOnly,
  FormFieldset,
  SettingRow,
  SettingsPillInput,
  SettingsSection,
  SettingsSectionNotice,
  useSettingsFormLocked,
} from "@/shared/ui/settings-page";

import { COMPLIANCE_OPERATION_TYPES } from "../../model/board";
import { FEDERAL_INSURANCE_MINIMUMS, formatUsd, nextRateRow } from "../../model/settings-form";

type Values = ComplianceSettingsFormValues;

const operationLabel = (value: string) =>
  COMPLIANCE_OPERATION_TYPES.find((option) => option.value === value)?.label ?? value;

const BEHAVIOUR = [
  {
    on: false,
    title: "Off — warn only",
    text: "The assignment is saved with a compliance warning naming what’s wrong, and the attempt is logged. Liability insurance problems are still refused.",
  },
  {
    on: true,
    title: "On — refuse",
    text: "The assignment is refused and nothing is saved. The message says what to fix on Safety › Compliance first.",
  },
] as const;

/** `enforce_dispatch_blocks`: refuse (409) vs warn (`X-Compliance-Warnings`) on an assignment. */
export function DispatchBlocksSection() {
  const { control } = useFormContext<Values>();
  const enforce = useWatch({ control, name: "enforce_dispatch_blocks" });

  return (
    <SettingsSection
      id="compliance-dispatch-blocks"
      title="Dispatch blocks"
      description="What happens when a load is assigned to a driver, truck or trailer with an open item under “Can’t drive or be dispatched”, such as an expired CDL."
      notice={
        <SettingsSectionNotice
          icon={<IconAlertTriangle className="text-accent-orange" aria-hidden />}
        >
          Liability insurance problems stop every dispatch whether this is on or off: a cancelled,
          expired or missing liability policy, or a limit below your minimum. Operating without the
          required coverage is illegal (49 CFR 387.7).
        </SettingsSectionNotice>
      }
    >
      <FormFieldset>
        <Controller
          control={control}
          name="enforce_dispatch_blocks"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Enforce compliance blocks"
              htmlFor="compliance-enforce-dispatch-blocks"
              description={
                field.value
                  ? "Assignments with a blocking item are refused."
                  : "Assignments with a blocking item go through with a warning, except liability insurance problems."
              }
              error={fieldState.error?.message}
              control={
                <Switch
                  id="compliance-enforce-dispatch-blocks"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              }
            >
              <div className="grid gap-2 sm:grid-cols-2">
                {BEHAVIOUR.map((option) => (
                  <div
                    key={option.title}
                    className={cn(
                      "flex flex-col gap-0.5 rounded-xl border px-3 py-2",
                      option.on === enforce
                        ? "border-primary/40 bg-primary/5"
                        : "border-line bg-surface-secondary",
                    )}
                  >
                    <span className="text-sm font-medium text-label">{option.title}</span>
                    <span className="text-xs leading-[18px] text-label-secondary">
                      {option.text}
                    </span>
                  </div>
                ))}
              </div>
            </SettingRow>
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

/** `operation_type` and `insurance_minimum` (empty = the 387.9 minimum for the type). */
export function OperationInsuranceSection() {
  const { control } = useFormContext<Values>();
  const locked = useSettingsFormLocked();
  const operationType = useWatch({ control, name: "operation_type" });
  const federal =
    FEDERAL_INSURANCE_MINIMUMS[operationType] ?? FEDERAL_INSURANCE_MINIMUMS.general_freight;

  return (
    <SettingsSection
      id="compliance-operation-insurance"
      title="Operation and insurance"
      description="The liability coverage FMCSA has on file for your USDOT number is checked against this minimum."
    >
      <FormFieldset>
        <Controller
          control={control}
          name="operation_type"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Operation type"
              description="What you haul sets the federal insurance minimum."
              error={fieldState.error?.message}
              control={
                <Select value={field.value} onValueChange={field.onChange} disabled={locked}>
                  <SelectTrigger
                    ref={field.ref}
                    onBlur={field.onBlur}
                    aria-label="Operation type"
                    className="h-8 w-64 rounded-[10px] border-line"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COMPLIANCE_OPERATION_TYPES.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          )}
        />
        <Controller
          control={control}
          name="insurance_minimum"
          render={({ field, fieldState }) => (
            <SettingRow
              label="Insurance minimum"
              htmlFor="compliance-insurance-minimum"
              description={
                field.value.trim() === ""
                  ? `Using the federal minimum for ${operationLabel(operationType).toLowerCase()}: ${formatUsd(federal)} (49 CFR 387.9).`
                  : `Your own minimum. Clear it to use the federal ${formatUsd(federal)} for ${operationLabel(operationType).toLowerCase()}.`
              }
              error={fieldState.error?.message}
              control={
                <SettingsPillInput
                  id="compliance-insurance-minimum"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  sanitize={decimalOnly}
                  inputMode="decimal"
                  prefix="$"
                  placeholder={String(federal)}
                  invalid={Boolean(fieldState.error)}
                  inputClassName="w-28 text-right"
                />
              }
            />
          )}
        />
      </FormFieldset>
    </SettingsSection>
  );
}

const RATE_GRID = "grid grid-cols-[minmax(0,1fr)_auto_auto_2.25rem] items-center gap-3 px-3";

/** `random_rates`: one row per year — the drug and alcohol random testing rates (382.305). */
export function RandomRatesSection() {
  const { control, getValues, formState } = useFormContext<Values>();
  const locked = useSettingsFormLocked();
  const rates = useFieldArray({ control, name: "random_rates" });
  const listError =
    formState.errors.random_rates?.root?.message ?? formState.errors.random_rates?.message;

  return (
    <SettingsSection
      id="compliance-random-rates"
      title="Random testing rates"
      description="The share of your average driver pool to test at random each year (49 CFR 382.305). FMCSA publishes the minimums — 50% drug and 10% alcohol for 2026."
      action={
        <Button
          type="button"
          variant="outline"
          className="h-8 gap-1 px-3"
          disabled={locked}
          onClick={() =>
            rates.append(nextRateRow(getValues("random_rates"), new Date().getFullYear()), {
              shouldFocus: true,
            })
          }
        >
          <IconPlus className="size-4" aria-hidden />
          Add a year
        </Button>
      }
    >
      <FormFieldset>
        {rates.fields.length === 0 ? (
          <p className="px-3 py-2.5 text-sm text-label-secondary">
            No rates set — add the current year.
          </p>
        ) : (
          <>
            <div className={cn(RATE_GRID, "py-2 text-xs font-medium text-label-tertiary")}>
              <span>Year</span>
              <span className="w-28">Drug</span>
              <span className="w-28">Alcohol</span>
              <span className="sr-only">Remove</span>
            </div>
            {rates.fields.map((row, index) => (
              <RateRow key={row.id} index={index} onRemove={() => rates.remove(index)} />
            ))}
          </>
        )}
        {listError ? <p className="px-3 py-2 text-xs text-accent-red">{listError}</p> : null}
      </FormFieldset>
    </SettingsSection>
  );
}

function RateRow({ index, onRemove }: { index: number; onRemove: () => void }) {
  const { control, formState } = useFormContext<Values>();
  const year = useWatch({ control, name: `random_rates.${index}.year` });
  const rowErrors = formState.errors.random_rates?.[index];
  const message =
    rowErrors?.year?.message ?? rowErrors?.drug?.message ?? rowErrors?.alcohol?.message;

  return (
    <div className="flex flex-col gap-1 py-2">
      <div className={RATE_GRID}>
        <Controller
          control={control}
          name={`random_rates.${index}.year`}
          render={({ field, fieldState }) => (
            <SettingsPillInput
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              sanitize={(raw) => digitsOnly(raw).slice(0, 4)}
              inputMode="numeric"
              aria-label="Year"
              invalid={Boolean(fieldState.error)}
              className="w-fit"
            />
          )}
        />
        {(["drug", "alcohol"] as const).map((kind) => (
          <Controller
            key={kind}
            control={control}
            name={`random_rates.${index}.${kind}`}
            render={({ field, fieldState }) => (
              <SettingsPillInput
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                sanitize={decimalOnly}
                inputMode="decimal"
                aria-label={`${kind === "drug" ? "Drug" : "Alcohol"} rate for ${year || "this year"}`}
                suffix="%"
                invalid={Boolean(fieldState.error)}
                className="w-28"
                inputClassName="flex-1"
              />
            )}
          />
        ))}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9 text-label-secondary"
          aria-label={`Remove the ${year || "new"} rates`}
          onClick={onRemove}
        >
          <IconTrash01 className="size-4" aria-hidden />
        </Button>
      </div>
      {message ? <p className="px-3 text-xs leading-[18px] text-accent-red">{message}</p> : null}
    </div>
  );
}
