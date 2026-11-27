"use client";

import { Input } from "@/shared/ui/components/input";
import { IconSearchLg } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Accessible name — the field carries no visible label. */
  "aria-label": string;
  /** Width lives here (`w-[240px]`); the field fills its container without it. */
  className?: string;
}

/**
 * The design-refresh search box (Figma 3435:42624): 36px tall, 10px radius, a
 * hairline `border-line` on `surface`, with the 20px search glyph inset left.
 *
 * Distinct from {@link ExpandableSearch}, which is the *toolbar* affordance —
 * an icon that expands on focus and debounces before it calls back. This one is
 * always visible and uncontrolled by any timer: every consumer so far filters
 * an already-loaded list as you type, where a debounce would only add lag.
 */
export function SearchField({
  value,
  onChange,
  placeholder = "Search...",
  "aria-label": ariaLabel,
  className,
}: SearchFieldProps) {
  return (
    <div className={cn("relative", className)}>
      <IconSearchLg
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-label-tertiary"
        aria-hidden
      />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-9 rounded-[10px] border-line bg-surface pl-8 shadow-none"
      />
    </div>
  );
}
