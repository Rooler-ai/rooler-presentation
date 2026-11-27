"use client";

import { useState } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import {
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconCalendar } from "@/shared/ui/icons";

import {
  formatPevDatesWorked,
  type PevDatesWorkedInput,
} from "../../../../lib/pev-add-employer.schema";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** The 3-year PEV window and the 10-year work history both fit; older jobs are rare. */
const YEARS_BACK = 40;

const splitMonth = (value: string) => {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  return { year: match?.[1] ?? "", month: match?.[2] ?? "" };
};

/**
 * A `YYYY-MM` month as a month and a year select (the application page's
 * month field pattern). Half a pick stays local until both halves are set.
 */
function MonthYearSelects({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const stored = splitMonth(value);
  const [half, setHalf] = useState({ year: "", month: "" });
  const month = stored.month || half.month;
  const year = stored.year || half.year;
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: YEARS_BACK + 1 }, (_, index) => String(thisYear - index));

  const pick = (next: { year: string; month: string }) => {
    if (next.year && next.month) {
      setHalf({ year: "", month: "" });
      onChange(`${next.year}-${next.month}`);
    } else {
      setHalf(next);
    }
  };

  const triggerClass = "h-9 w-full rounded-xl border-line bg-surface text-sm shadow-none";

  return (
    <fieldset className="flex flex-col gap-1" disabled={disabled}>
      <legend className="pb-1 text-xs/4.5 font-medium text-label-secondary">{label}</legend>
      <div className="grid grid-cols-[3fr_2fr] gap-1.5">
        <Select
          value={month}
          onValueChange={(next) => pick({ year, month: next })}
          disabled={disabled}
        >
          <SelectTrigger aria-label={`${label} month`} className={triggerClass}>
            <SelectValue placeholder="Month" />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((name, index) => {
              const number = String(index + 1).padStart(2, "0");
              return (
                <SelectItem key={number} value={number}>
                  {name}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        <Select
          value={year}
          onValueChange={(next) => pick({ year: next, month })}
          disabled={disabled}
        >
          <SelectTrigger aria-label={`${label} year`} className={triggerClass}>
            <SelectValue placeholder="Year" />
          </SelectTrigger>
          <SelectContent>
            {years.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </fieldset>
  );
}

/**
 * "Dates worked" as a month range: the form's 50px float-label field showing
 * "Jan 2024 – Mar 2024", opening a popover with a start and an end month
 * (month + year selects) and "Still works there" for an open end ("… –
 * present"). Employment dates are month-level, so there is no day to pick.
 * The value is `{ from, to, present }` with `YYYY-MM` months; the schema
 * checks the range; `formatPevDatesWorked` writes the backend's `dates_text`.
 */
export function PevDatesWorkedField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  disabled,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  /** The empty field's hint — the label stays floated over it, like its text siblings. */
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const value = field.value as PevDatesWorkedInput;
        const text = formatPevDatesWorked(value);
        const set = (patch: Partial<PevDatesWorkedInput>) => field.onChange({ ...value, ...patch });
        return (
          <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
            <FloatingLabel
              floated={Boolean(text) || Boolean(placeholder)}
              floatOnFocus={false}
              trailingIcon
            >
              {label}
            </FloatingLabel>
            <Popover
              open={open}
              onOpenChange={(next) => {
                setOpen(next);
                if (!next) field.onBlur();
              }}
            >
              <PopoverTrigger asChild>
                <FormControl>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    className={cn(
                      floatingFieldSelectClassName,
                      "justify-between text-left hover:bg-surface",
                      "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
                      (text || placeholder) && floatingFieldFloatedPadding,
                    )}
                  >
                    <span
                      className={cn(
                        "min-w-0 truncate",
                        !text && "font-normal text-label-quaternary",
                      )}
                    >
                      {text || placeholder}
                    </span>
                    <IconCalendar
                      className="ml-2 shrink-0 text-label-secondary"
                      aria-hidden="true"
                    />
                  </Button>
                </FormControl>
              </PopoverTrigger>
              <PopoverContent align="start" className="flex w-72 flex-col gap-3 p-3">
                <MonthYearSelects
                  label="Started"
                  value={value.from}
                  onChange={(from) => set({ from })}
                />
                <MonthYearSelects
                  label="Left"
                  value={value.present ? "" : value.to}
                  onChange={(to) => set({ to, present: false })}
                  disabled={value.present}
                />
                <label className="flex cursor-pointer items-center gap-2 text-sm/5 font-medium text-label">
                  <Checkbox
                    checked={value.present}
                    onCheckedChange={(checked) =>
                      set({ present: checked === true, to: checked === true ? "" : value.to })
                    }
                  />
                  Still works there
                </label>
                <Button
                  type="button"
                  className="h-9 self-end rounded-xl px-4 shadow-none"
                  onClick={() => setOpen(false)}
                >
                  Done
                </Button>
              </PopoverContent>
            </Popover>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
