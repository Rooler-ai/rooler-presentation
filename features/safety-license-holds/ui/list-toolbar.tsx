"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { EntitySelect, toolbarDropdownTriggerClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconChevronDown } from "@/shared/ui/icons";

/** "All" in a filter dropdown — Radix Select can't hold an empty value. */
export const ALL_OPTION = "all";

/** A toolbar dropdown filter over one URL param (`ALL_OPTION` = not filtered). */
export function ToolbarSelect({
  ariaLabel,
  value,
  options,
  onChange,
}: {
  ariaLabel: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={ariaLabel}
        icon={IconChevronDown}
        className={toolbarDropdownTriggerClass}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** An on/off filter chip (`unsigned`, `holding`). */
export function ToolbarToggle({
  pressed,
  onToggle,
  children,
}: {
  pressed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={pressed}
      onClick={onToggle}
      className={cn(
        "h-9 rounded-[10px] border-line font-medium shadow-none",
        pressed && "bg-surface-secondary text-label",
        !pressed && "text-label-secondary",
      )}
    >
      {children}
    </Button>
  );
}

/** The driver filter (`driver_uuid`). */
export function DriverFilter({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (uuid: string | null) => void;
}) {
  return (
    <EntitySelect
      entityType="driver"
      value={value}
      onChange={onChange}
      allowNone
      placeholder="All drivers"
      className="h-9 w-56 rounded-[10px] border-line shadow-none"
    />
  );
}
