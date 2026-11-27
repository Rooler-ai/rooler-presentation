"use client";

import type { ReactNode } from "react";
import { Controller, useFormContext, useFormState, useWatch } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import { SettingRow, SettingsNumberInput } from "@/shared/ui/settings-page";

import {
  weightsTotalLabel,
  type HiringScoresValues,
  type HiringWeightKey,
  type SafetyWeightKey,
} from "../../model/hiring-scores";
import { sumWeights, weightsTotalError } from "../../model/weights";
import { useFieldWarning } from "./warnings-context";

type Values = HiringScoresValues;

export type PercentFieldName =
  `safety_weights.${SafetyWeightKey}` | `hiring_weights.${HiringWeightKey}` | "hiring_pass_mark";

type PercentRowProps = {
  name: PercentFieldName;
  label: string;
  description?: ReactNode;
  children?: ReactNode;
};

/** A label + the "%: | 30" cell bound to one 0–100 score field. */
export const PercentRow = ({ name, label, description, children }: PercentRowProps) => {
  const { control } = useFormContext<Values>();
  const inputId = `hiring-scores-${name.replaceAll(".", "-")}`;
  const warning = useFieldWarning(name);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <SettingRow
          label={label}
          description={description}
          htmlFor={inputId}
          error={fieldState.error?.message}
          warning={warning}
          control={
            <SettingsNumberInput
              id={inputId}
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              prefix="%:"
              invalid={Boolean(fieldState.error)}
            />
          }
        >
          {children}
        </SettingRow>
      )}
    />
  );
};

type WeightsTotalRowProps = {
  name: "safety_weights" | "hiring_weights";
  children?: ReactNode;
};

/**
 * The live total of a weight group. Below 100 / above it shows the schema's
 * message computed live (the resolver only sets the group error on Save); at 100
 * it still shows a server error on the group (a 422 on `…safety_weights`).
 */
export const WeightsTotalRow = ({ name, children }: WeightsTotalRowProps) => {
  const { control } = useFormContext<Values>();
  const weights = useWatch({ control, name });
  const { errors } = useFormState({ control, name });
  const total = sumWeights(weights);
  const groupError = errors[name];
  const serverError = groupError?.type === "server" ? groupError.message : undefined;
  const error = weightsTotalError(total) ?? serverError;
  const warning = useFieldWarning(name);

  return (
    <div className="flex flex-col gap-1 px-3 py-2.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm leading-5 font-medium text-label-secondary">Total</span>
        <span
          className={cn(
            "text-sm leading-5 font-medium",
            weightsTotalError(total) ? "text-accent-red" : "text-label",
          )}
          aria-live="polite"
        >
          {weightsTotalLabel(total)}
        </span>
      </div>
      {error ? (
        <p role="alert" className="text-xs leading-[18px] text-accent-red">
          {error}
        </p>
      ) : warning ? (
        <p className="text-xs leading-[18px] text-accent-orange">{warning}</p>
      ) : null}
      {children}
    </div>
  );
};
