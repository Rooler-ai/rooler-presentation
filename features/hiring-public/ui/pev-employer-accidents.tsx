"use client";

import { useId } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";

import { formatDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateField } from "@/shared/ui/date-field";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { EMPTY_ACCIDENT, type PevAnswerValues } from "../model/pev-employer";
import { INPUT_CLASS } from "./application-field";
import { ConsentCheckRow } from "./consent-check-row";
import { PevChoiceField, PevField, PevFieldError, YES_NO_OPTIONS } from "./pev-employer-fields";

/**
 * 391.23(d)(2): DOT-recordable accidents in the window — 3 years before the
 * application date up to the end of the employment (it follows a corrected end
 * month). Each accident, or "None".
 */
export function PevEmployerAccidents({
  window,
  disabled,
}: {
  window: { start: string | null; end: string | null };
  disabled?: boolean;
}) {
  const { control, formState, clearErrors } = useFormContext<PevAnswerValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "accidents" });
  const none = useWatch({ control, name: "accidents_none" });
  const listError =
    formState.errors.accidents?.message ?? formState.errors.accidents?.root?.message;
  const windowText =
    window.start && window.end
      ? `${formatDate(window.start)} to ${formatDate(window.end)}`
      : "the 3 years before the driver applied";

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-card p-3">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-semibold text-label">Accidents</h3>
        <p className="text-sm font-medium text-label-tertiary">
          List every accident the driver had in a vehicle you operated from {windowText}.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line">
        <Controller
          control={control}
          name="accidents_none"
          render={({ field }) => (
            <ConsentCheckRow
              checked={field.value}
              disabled={disabled || fields.length > 0}
              hint={fields.length > 0 ? "Remove the accidents listed below first." : undefined}
              onCheckedChange={(checked) => {
                field.onChange(checked);
                clearErrors("accidents");
              }}
              className="bg-surface"
            >
              None
            </ConsentCheckRow>
          )}
        />
      </div>

      {fields.map((item, index) => (
        <AccidentEntry
          key={item.id}
          index={index}
          window={window}
          disabled={disabled}
          onRemove={() => remove(index)}
        />
      ))}

      <PevFieldError message={listError} />

      {none ? null : (
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => {
              append({ ...EMPTY_ACCIDENT });
              clearErrors("accidents");
            }}
            className="h-11 rounded-xl px-3 md:h-9"
          >
            <IconPlus className="size-5" />
            {fields.length === 0 ? "Add an accident" : "Add another accident"}
          </Button>
        </div>
      )}
    </section>
  );
}

function AccidentEntry({
  index,
  window,
  disabled,
  onRemove,
}: {
  index: number;
  window: { start: string | null; end: string | null };
  disabled?: boolean;
  onRemove: () => void;
}) {
  const { control, register, formState } = useFormContext<PevAnswerValues>();
  const errors = formState.errors.accidents?.[index];
  const id = useId();

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <legend className="text-sm font-semibold text-label">Accident {index + 1}</legend>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Remove accident ${index + 1}`}
          disabled={disabled}
          onClick={onRemove}
          className="rounded-xl text-label-tertiary"
        >
          <IconTrash01 className="size-5" />
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-6">
        <PevField
          label="Date"
          htmlFor={`${id}-date`}
          error={errors?.occurred_on?.message}
          className="sm:col-span-2"
        >
          <Controller
            control={control}
            name={`accidents.${index}.occurred_on`}
            render={({ field, fieldState }) => (
              <DateField
                id={`${id}-date`}
                value={field.value}
                onChange={field.onChange}
                min={window.start ?? undefined}
                max={window.end ?? undefined}
                iconPosition="end"
                placeholder="Pick a date"
                disabled={disabled}
                aria-invalid={fieldState.invalid || undefined}
                className={cn(INPUT_CLASS, "w-full")}
              />
            )}
          />
        </PevField>
        <PevField
          label="City"
          htmlFor={`${id}-city`}
          error={errors?.city?.message}
          className="sm:col-span-3"
        >
          <Input
            id={`${id}-city`}
            disabled={disabled}
            aria-invalid={Boolean(errors?.city) || undefined}
            {...register(`accidents.${index}.city`)}
            className={INPUT_CLASS}
          />
        </PevField>
        <PevField label="State" htmlFor={`${id}-state`} error={errors?.state?.message}>
          <Input
            id={`${id}-state`}
            maxLength={2}
            placeholder="TX"
            autoCapitalize="characters"
            disabled={disabled}
            aria-invalid={Boolean(errors?.state) || undefined}
            {...register(`accidents.${index}.state`)}
            className={cn(INPUT_CLASS, "uppercase")}
          />
        </PevField>
        <PevField
          label="People injured"
          htmlFor={`${id}-injuries`}
          error={errors?.injuries?.message}
          className="sm:col-span-3"
        >
          <Input
            id={`${id}-injuries`}
            inputMode="numeric"
            placeholder="0"
            disabled={disabled}
            aria-invalid={Boolean(errors?.injuries) || undefined}
            {...register(`accidents.${index}.injuries`)}
            className={INPUT_CLASS}
          />
        </PevField>
        <PevField
          label="Deaths"
          htmlFor={`${id}-fatalities`}
          error={errors?.fatalities?.message}
          className="sm:col-span-3"
        >
          <Input
            id={`${id}-fatalities`}
            inputMode="numeric"
            placeholder="0"
            disabled={disabled}
            aria-invalid={Boolean(errors?.fatalities) || undefined}
            {...register(`accidents.${index}.fatalities`)}
            className={INPUT_CLASS}
          />
        </PevField>
      </div>
      <Controller
        control={control}
        name={`accidents.${index}.hazmat_release`}
        render={({ field, fieldState }) => (
          <PevChoiceField
            label="Were hazardous materials released?"
            options={YES_NO_OPTIONS}
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
            disabled={disabled}
          />
        )}
      />
      <PevField label="What happened" htmlFor={`${id}-note`} optional error={errors?.note?.message}>
        <Textarea
          id={`${id}-note`}
          rows={3}
          disabled={disabled}
          {...register(`accidents.${index}.note`)}
          className="rounded-xl border-line bg-surface text-base text-label shadow-none md:text-sm"
        />
      </PevField>
    </fieldset>
  );
}
