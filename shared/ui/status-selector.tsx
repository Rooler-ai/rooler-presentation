/**
 * Status Selector with Color Dots
 */

import React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { cn } from "@/shared/lib/cn";
import { outlineStatusBadgeWideClass } from "@/shared/ui/outline-status-badge";

function StatusDot({ color }: { color?: string }) {
  // Supports a hex color (filled directly) or a Tailwind text-color class.
  const isHex = !!color && color.startsWith("#");
  return (
    <svg
      width="8"
      height="8"
      fill={isHex ? color : "currentColor"}
      viewBox="0 0 8 8"
      xmlns="http://www.w3.org/2000/svg"
      className={isHex ? undefined : color}
      aria-hidden="true"
    >
      <circle cx="4" cy="4" r="4" />
    </svg>
  );
}

export interface StatusOption {
  value: string;
  label: string;
  /** Dot colour: a hex (filled directly) or a Tailwind text-colour class (`text-accent-green`). */
  color: string;
  /** Text-colour class for the `pill` trigger (e.g. `text-accent-green`); `color` still paints the dropdown dot. */
  textClass?: string;
  disabled?: boolean;
}

export interface StatusSelectorProps {
  value: string;
  onChange: (value: string) => void;
  options: StatusOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /**
   * `dot` (default) — borderless dot + text, the live-board canon.
   * `pill` — the trigger IS the outline status pill (`OutlineStatusBadge wide`
   * look: white, `line` border, radius 10, 12px medium label in the option's
   * `textClass`, no chevron); the dropdown keeps dot + label.
   */
  variant?: "dot" | "pill";
}

export function StatusSelector({
  value,
  onChange,
  options,
  placeholder = "Select status",
  disabled = false,
  className,
  variant = "dot",
}: StatusSelectorProps) {
  const selected = options.find((option) => option.value === value);

  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        className={cn(
          variant === "pill"
            ? cn(
                "h-6 w-fit gap-1 rounded-lg border border-line bg-surface px-1.5 py-0 text-xs font-medium whitespace-nowrap shadow-none focus:ring-0 focus-visible:ring-0 [&>svg]:hidden",
                outlineStatusBadgeWideClass,
                selected?.textClass,
              )
            : // Borderless dot+text, matching the live board (app-wide canon).
              "h-8 w-fit gap-2 rounded-md border-none bg-transparent px-2 shadow-none focus:ring-0 focus-visible:ring-0 data-[state=open]:bg-accent/50",
          "[&>span]:flex [&>span]:items-center [&>span]:gap-2 [&>span_svg]:shrink-0",
          className,
        )}
      >
        {variant === "pill" ? (
          <span>{selected?.label ?? placeholder}</span>
        ) : (
          <SelectValue placeholder={placeholder} />
        )}
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            <span className="flex items-center gap-2">
              <StatusDot color={option.color} />
              <span className="truncate">{option.label}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
