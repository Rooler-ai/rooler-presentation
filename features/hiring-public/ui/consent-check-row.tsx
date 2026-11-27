"use client";

import { useId, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Checkbox } from "@/shared/ui/components/checkbox";

/**
 * One tick row under a consent document (or the signature box): 16px box held to
 * the label's first line, 14px label — medium on a phone, semibold from md (Figma
 * 5687:82543 / 5678:82243). A one-line row sits centred in its 44px.
 */
export function ConsentCheckRow({
  checked,
  disabled,
  hint,
  onCheckedChange,
  className,
  children,
}: {
  checked: boolean;
  disabled?: boolean;
  /** Muted line under the label — why the box is locked. */
  hint?: string;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <div
      className={cn("flex min-h-11 flex-col justify-center bg-surface-card px-3 py-2", className)}
    >
      <div className="flex items-start gap-2">
        <div className="flex h-5 shrink-0 items-center">
          <Checkbox
            id={id}
            checked={checked}
            disabled={disabled}
            onCheckedChange={(value) => onCheckedChange(value === true)}
            className="border-label-quaternary bg-surface shadow-none"
          />
        </div>
        <div className="flex min-w-0 flex-col">
          <label
            htmlFor={id}
            className={cn(
              "cursor-pointer text-sm font-medium text-label md:font-semibold",
              disabled && "cursor-not-allowed text-label-tertiary",
            )}
          >
            {children}
          </label>
          {hint ? <p className="text-xs font-medium text-label-tertiary">{hint}</p> : null}
        </div>
      </div>
    </div>
  );
}
