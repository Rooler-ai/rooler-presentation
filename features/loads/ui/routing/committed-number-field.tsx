"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { FloatingLabel, floatingFieldInputClassName } from "@/shared/ui";
import { Input } from "@/shared/ui/components/input";

import { parseFuelNumber } from "../../lib/route-fuel-inputs";

interface CommittedNumberFieldProps {
  label: string;
  value: number | null;
  onCommit: (value: number | null) => void;
  /** Range the backend accepts; anything outside puts the last value back. */
  min?: number;
  max?: number;
  /** A zero MPG divides the plan by nothing; a zero safety margin is fine. */
  allowZero?: boolean;
  disabled?: boolean;
  /** Control drawn inside the field's right edge (the `%` / `#` toggle). */
  trailing?: ReactNode;
  /** One line under the box — where a pre-filled value came from. */
  hint?: string | null;
  className?: string;
}

/**
 * A float-label number box that sends its value on blur or Enter, never per
 * keystroke: every change re-prices every route option server-side (a corridor
 * query each), and "6" on the way to "6.5" is a different, wrong plan nobody
 * asked for. A value the backend would refuse puts the last accepted one back.
 */
export function CommittedNumberField({
  label,
  value,
  onCommit,
  min,
  max,
  allowZero = false,
  disabled,
  trailing,
  hint,
  className,
}: CommittedNumberFieldProps) {
  const [draft, setDraft] = useState(value === null ? "" : String(value));

  const commit = () => {
    const parsed = parseFuelNumber(draft, { min, max, allowZero });
    if (parsed === undefined) {
      setDraft(value === null ? "" : String(value));
      return;
    }
    setDraft(parsed === null ? "" : String(parsed));
    if (parsed !== value) onCommit(parsed);
  };

  const field = (
    <div className={cn("group relative", !hint && className)}>
      <FloatingLabel standalone floated={draft !== ""}>
        {label}
      </FloatingLabel>
      <Input
        inputMode="decimal"
        aria-label={label}
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        className={cn(floatingFieldInputClassName, trailing && "pr-26")}
      />
      {trailing ? (
        <div className="absolute inset-y-0 right-2 flex items-center">{trailing}</div>
      ) : null}
    </div>
  );
  if (!hint) return field;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {field}
      <span className="px-1 text-xs leading-4.5 text-label-tertiary">{hint}</span>
    </div>
  );
}
