"use client";

import { useState, type ReactNode, type Ref } from "react";

import { cn } from "@/shared/lib/cn";

export type SettingsNumberInputProps = {
  /** `NaN` = empty (the form schema rejects it with the field's message). */
  value: number;
  onChange: (value: number) => void;
  onBlur?: () => void;
  name?: string;
  id?: string;
  ref?: Ref<HTMLInputElement>;
  /** Grey cell before the value — "years:", "Block if:", "%:", "crashes:". */
  prefix?: ReactNode;
  /** Grey cell after the value — "%", "days". */
  suffix?: ReactNode;
  /** Allow a decimal point (e.g. an out-of-service %). Whole numbers otherwise. */
  decimal?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  "aria-label"?: string;
  className?: string;
};

const format = (value: number) => (Number.isFinite(value) ? String(value) : "");

const parse = (raw: string): number => {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "-" || trimmed === ".") return Number.NaN;
  return Number(trimmed);
};

const sameNumber = (a: number, b: number) => a === b || (Number.isNaN(a) && Number.isNaN(b));

/**
 * The compact number box of a settings page (Hiring pipeline, Figma 5764:91726 —
 * "years: | 2", "Block if: | 0"): a 32px bordered pill, optional grey prefix /
 * suffix cells, the value centred. Bind it with a `Controller`
 * (`value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref}`).
 * Typing keeps its own text so "1." or "" survive until the value is a number.
 */
export const SettingsNumberInput = ({
  value,
  onChange,
  onBlur,
  name,
  id,
  ref,
  prefix,
  suffix,
  decimal = false,
  disabled,
  invalid,
  "aria-label": ariaLabel,
  className,
}: SettingsNumberInputProps) => {
  const [draft, setDraft] = useState(() => format(value));
  const [shown, setShown] = useState(value);
  // A value set from outside (reset, Discard, a sibling control) replaces the text.
  if (!sameNumber(shown, value)) {
    setShown(value);
    if (!sameNumber(parse(draft), value)) setDraft(format(value));
  }

  const pattern = decimal ? /^-?\d*\.?\d*$/ : /^-?\d*$/;

  return (
    <div
      className={cn(
        "inline-flex h-8 items-stretch overflow-hidden rounded-[10px] border border-line bg-surface text-sm",
        invalid && "border-accent-red",
        disabled && "opacity-60",
        className,
      )}
    >
      {prefix ? (
        <span className="flex items-center border-r border-line bg-surface-secondary px-2 text-label-tertiary">
          {prefix}
        </span>
      ) : null}
      <input
        ref={ref}
        id={id}
        name={name}
        type="text"
        inputMode={decimal ? "decimal" : "numeric"}
        autoComplete="off"
        value={draft}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          const raw = event.target.value;
          if (!pattern.test(raw)) return;
          setDraft(raw);
          const next = parse(raw);
          setShown(next);
          onChange(next);
        }}
        onBlur={() => {
          setDraft(format(parse(draft)));
          onBlur?.();
        }}
        className="w-12 min-w-0 bg-transparent px-2 text-center font-medium text-label outline-none disabled:cursor-not-allowed"
      />
      {suffix ? (
        <span className="flex items-center border-l border-line bg-surface-secondary px-2 text-label-tertiary">
          {suffix}
        </span>
      ) : null}
    </div>
  );
};
