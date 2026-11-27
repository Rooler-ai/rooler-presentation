"use client";

import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export type SettingsPillInputProps = Omit<ComponentProps<"input">, "prefix" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  /** Keeps only the characters this field accepts (digits, a decimal point). */
  sanitize?: (raw: string) => string;
  prefix?: ReactNode;
  suffix?: ReactNode;
  invalid?: boolean;
  /** Width of the text box itself. */
  inputClassName?: string;
};

export const decimalOnly = (raw: string) => {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  return rest.length > 0 ? `${whole}.${rest.join("")}` : (whole ?? "");
};

export const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

/**
 * A text box styled like `SettingsNumberInput` (32px bordered pill with grey
 * prefix / suffix cells) for values the form keeps as text — a dollar amount,
 * a year, a percentage. Disabled by a surrounding `FormFieldset`.
 */
export function SettingsPillInput({
  value,
  onChange,
  sanitize,
  prefix,
  suffix,
  invalid,
  className,
  inputClassName,
  ...props
}: SettingsPillInputProps) {
  return (
    <div
      className={cn(
        "inline-flex h-8 items-stretch overflow-hidden rounded-[10px] border border-line bg-surface text-sm has-[:disabled]:opacity-60",
        invalid && "border-accent-red",
        className,
      )}
    >
      {prefix ? (
        <span className="flex items-center border-r border-line bg-surface-secondary px-2 text-label-tertiary">
          {prefix}
        </span>
      ) : null}
      <input
        type="text"
        autoComplete="off"
        {...props}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(sanitize ? sanitize(event.target.value) : event.target.value)}
        className={cn(
          "w-16 min-w-0 bg-transparent px-2 text-center font-medium text-label outline-none placeholder:font-normal placeholder:text-label-tertiary disabled:cursor-not-allowed",
          inputClassName,
        )}
      />
      {suffix ? (
        <span className="flex items-center border-l border-line bg-surface-secondary px-2 text-label-tertiary">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
