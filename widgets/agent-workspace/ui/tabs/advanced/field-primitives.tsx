"use client";

import type { ReactNode } from "react";
import type { Control } from "react-hook-form";

import type { AssistantFormValues } from "@/features/voice-assistants";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Slider } from "@/shared/ui/components/slider";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { cn } from "@/shared/lib/cn";

export const controlClass = "h-9 rounded-[10px] border-line bg-surface shadow-none";
export const labelClass = "text-xs font-medium text-label-secondary";

/** Form keys whose value is a string (incl. validated numeric strings / enums). */
type StringFieldName = {
  [K in keyof AssistantFormValues]: AssistantFormValues[K] extends string ? K : never;
}[keyof AssistantFormValues];

type BooleanFieldName = {
  [K in keyof AssistantFormValues]: AssistantFormValues[K] extends boolean ? K : never;
}[keyof AssistantFormValues];

export function TextField({
  control,
  name,
  label,
  placeholder,
  hint,
  type,
  inputMode,
  containerClassName,
  controlClassName,
}: {
  control: Control<AssistantFormValues>;
  name: StringFieldName;
  label: string;
  placeholder?: string;
  hint?: ReactNode;
  /** Numerics live in the schema as validated strings — pass type="number". */
  type?: "text" | "number" | "url";
  inputMode?: "numeric" | "decimal";
  containerClassName?: string;
  /** Merged over `controlClass` — drawers use a taller field than the tabs. */
  controlClassName?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={containerClassName}>
          <FormLabel className={labelClass}>{label}</FormLabel>
          <FormControl>
            <Input
              {...field}
              type={type}
              inputMode={inputMode}
              placeholder={placeholder}
              autoComplete="off"
              className={cn(controlClass, controlClassName)}
            />
          </FormControl>
          {hint ? <p className="text-xs text-label-tertiary">{hint}</p> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function SelectField({
  control,
  name,
  label,
  options,
  hint,
  containerClassName,
  controlClassName,
}: {
  control: Control<AssistantFormValues>;
  name: StringFieldName;
  label: string;
  options: readonly { value: string; label: string }[];
  hint?: ReactNode;
  containerClassName?: string;
  /** Merged over `controlClass` — drawers use a taller field than the tabs. */
  controlClassName?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={containerClassName}>
          <FormLabel className={labelClass}>{label}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className={cn(controlClass, controlClassName)}>
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hint ? <p className="text-xs text-label-tertiary">{hint}</p> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Bordered switch row — same idiom as the original "Store call audio" control. */
export function SwitchRow({
  control,
  name,
  label,
  description,
}: {
  control: Control<AssistantFormValues>;
  name: BooleanFieldName;
  label: string;
  description?: ReactNode;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-row items-center justify-between gap-4 rounded-[10px] border border-line px-3 py-2.5">
          <div className="min-w-0">
            <FormLabel className="text-sm text-label">{label}</FormLabel>
            {description ? <p className="text-xs text-label-tertiary">{description}</p> : null}
          </div>
          <FormControl>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

export function JsonField({
  control,
  name,
  label,
  placeholder,
  hint,
  rows = 5,
  containerClassName,
}: {
  control: Control<AssistantFormValues>;
  name: StringFieldName;
  label: string;
  placeholder?: string;
  hint?: ReactNode;
  rows?: number;
  containerClassName?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={containerClassName}>
          <FormLabel className={labelClass}>{label}</FormLabel>
          <FormControl>
            <Textarea
              {...field}
              rows={rows}
              spellCheck={false}
              placeholder={placeholder ?? '{ "key": "value" }'}
              className="resize-y rounded-[10px] border-line bg-surface-secondary font-mono text-[13px] leading-relaxed shadow-none"
            />
          </FormControl>
          {hint ? <p className="text-xs text-label-tertiary">{hint}</p> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/**
 * One settings row in a drawer: leading icon, bold title, muted description,
 * then the control underneath. Not a `FormItem` — it wraps whatever field the
 * caller renders (often a `FormField` of its own), so it never fights the
 * form context the way a nested FormItem would.
 */
export function SettingRow({
  icon,
  title,
  description,
  children,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-3", className)}>
      {icon ? (
        <span
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-secondary text-label-secondary [&_svg]:size-4"
          aria-hidden
        >
          {icon}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-label">{title}</p>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-label-tertiary">{description}</p>
        ) : null}
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

/**
 * A slider over one of the schema's validated numeric STRINGS, with the exact
 * value in a box beside it and the two ends captioned ("Precise"/"Creative").
 *
 * An empty string means "unset" and rides at `min` without being written back
 * — the field only becomes dirty once the thumb actually moves, so opening a
 * drawer never fabricates a value the assistant didn't have. A stored value
 * outside [min,max] is shown as-is rather than silently clamped.
 */
export function SliderField({
  control,
  name,
  min,
  max,
  step,
  minLabel,
  maxLabel,
}: {
  control: Control<AssistantFormValues>;
  name: StringFieldName;
  min: number;
  max: number;
  step: number;
  minLabel?: string;
  maxLabel?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const parsed = Number.parseFloat(field.value);
        const hasValue = Number.isFinite(parsed);
        const thumb = hasValue ? Math.min(Math.max(parsed, min), max) : min;

        return (
          <FormItem className="space-y-1.5">
            <div className="flex items-stretch gap-1.5">
              {/* Captions flank the track inside the box rather than sitting on
                  a line below it, so the two ends read as this slider's ends
                  and not as loose text under the card. */}
              <div className="flex h-[50px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3">
                {minLabel ? (
                  <span className="shrink-0 text-xs text-label-tertiary">{minLabel}</span>
                ) : null}
                <FormControl>
                  <Slider
                    className="min-w-0 flex-1"
                    min={min}
                    max={max}
                    step={step}
                    value={[thumb]}
                    onValueChange={([next]) => field.onChange(String(next ?? min))}
                  />
                </FormControl>
                {maxLabel ? (
                  <span className="shrink-0 text-xs text-label-tertiary">{maxLabel}</span>
                ) : null}
              </div>
              <Input
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                inputMode="decimal"
                aria-label="Exact value"
                className="h-[50px] w-15 shrink-0 rounded-xl border-line bg-surface text-center tabular-nums shadow-none"
              />
            </div>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
