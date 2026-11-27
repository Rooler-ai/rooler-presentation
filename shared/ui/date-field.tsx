"use client";

import { useState } from "react";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import type { Matcher } from "react-day-picker";

import { cn } from "@/shared/lib/cn";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";

export interface DateFieldProps {
  /** ISO `yyyy-mm-dd` (empty string = unset). */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** ISO `yyyy-mm-dd` — earliest selectable date (inclusive). */
  min?: string;
  /** ISO `yyyy-mm-dd` — latest selectable date (inclusive). */
  max?: string;
  /**
   * Which edge the calendar glyph sits on. `end` matches the design-refresh
   * 50px field, whose affordance is trailing (like the selects' chevron) and
   * whose float-label occupies the leading edge; `none` drops the glyph
   * (fields the design draws bare, e.g. the Add PTI modal).
   */
  iconPosition?: "start" | "end" | "none";
  /**
   * Invalid-state flag. `FormControl` sets this on its child from the field's
   * error, so a `DateField` inside a `FormField` reddens with the text inputs
   * around it — but only because the trigger below takes it explicitly: this is
   * a component, not a DOM node, so nothing forwards it on its own.
   */
  "aria-invalid"?: boolean | "true" | "false";
  /** Ties the trigger to its `FormMessage` — also handed down by `FormControl`. */
  "aria-describedby"?: string;
}

const clampToRange = (date: Date, min?: Date, max?: Date): Date => {
  if (min && date < min) return min;
  if (max && date > max) return max;
  return date;
};

/** shadcn calendar date picker — yields an ISO `yyyy-mm-dd` string. */
export function DateField({
  value,
  onChange,
  id,
  placeholder = "Pick a date",
  disabled,
  className,
  min,
  max,
  iconPosition = "start",
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const selected = parseIsoDate(value);
  const minDate = parseIsoDate(min ?? "");
  const maxDate = parseIsoDate(max ?? "");

  const disabledMatchers: Matcher[] = [];
  if (minDate) disabledMatchers.push({ before: minDate });
  if (maxDate) disabledMatchers.push({ after: maxDate });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          className={cn(
            "w-full text-left font-normal",
            // `Button` carries no invalid state of its own, unlike `Input` and
            // `SelectTrigger` — spelled out here so all three redden alike.
            "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
            iconPosition === "end" ? "justify-between" : "justify-start",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          {iconPosition === "start" ? <CalendarIcon className="mr-2 h-4 w-4" /> : null}
          <span className="min-w-0 truncate">
            {selected ? format(selected, "PP") : placeholder}
          </span>
          {iconPosition === "end" ? (
            <CalendarIcon className="ml-2 h-4 w-4 shrink-0 opacity-60" />
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            onChange(date ? toIsoDate(date) : "");
            setOpen(false);
          }}
          disabled={disabledMatchers.length ? disabledMatchers : undefined}
          captionLayout="dropdown"
          // Open on the current month, pulled inside the allowed range — a
          // field bounded at 1900 (a birth date) should still land on today
          // rather than a century ago.
          defaultMonth={selected ?? clampToRange(new Date(), minDate, maxDate)}
          startMonth={minDate ?? new Date(2000, 0)}
          endMonth={maxDate ?? new Date(2100, 11)}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
