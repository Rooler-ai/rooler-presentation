"use client";

import { useMemo } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconCalendar } from "@/shared/ui/icons";

import { recentMonths } from "../../model/period";

/**
 * The header's month picker (Figma 3579:64693). A month list rather than a day
 * calendar: the page reports whole months, and picking a day would suggest the
 * figures below change with it.
 *
 * Only months up to this one are offered — a future month has nothing in it.
 */
export function DispatcherPeriodSelect({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  const months = useMemo(() => recentMonths(), []);
  // A link into an older month than the list covers keeps its own option, or
  // the trigger would show an empty value.
  const options = useMemo(
    () =>
      months.some((m) => m.value === month) ? months : [{ value: month, label: month }, ...months],
    [months, month],
  );

  return (
    <Select value={month} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-[220px] rounded-[10px]" aria-label="Reporting month">
        <IconCalendar className="size-4 text-label-secondary" aria-hidden="true" />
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
