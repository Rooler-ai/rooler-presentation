"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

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

/** Work and address history reach back 10 years; a graduation date further. */
const YEARS_BACK = 60;

const parse = (value: string): { year: string; month: string } => {
  const match = /^(\d{4})-(\d{2})/.exec(value);
  return match ? { year: match[1] ?? "", month: match[2] ?? "" } : { year: "", month: "" };
};

/**
 * A `YYYY-MM` answer (address and work history, graduation) as a month and a
 * year select — native `type="month"` is missing on desktop Safari and Firefox.
 * Half a pick stays local until both halves are set.
 */
export function ApplicationMonthField({
  id,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const stored = parse(value);
  // Only a half pick lives here; a full one is the field's value (so Clear empties both selects).
  const [half, setHalf] = useState({ year: "", month: "" });
  const month = stored.month || half.month;
  const year = stored.year || half.year;
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: YEARS_BACK + 2 }, (_, index) => String(thisYear + 1 - index));

  const pick = (next: { year: string; month: string }) => {
    if (next.year && next.month) {
      setHalf({ year: "", month: "" });
      onChange(`${next.year}-${next.month}`);
    } else {
      setHalf(next);
    }
  };

  const triggerClass = cn(
    "h-11 rounded-xl border-line bg-surface text-base shadow-none md:h-10 md:text-sm",
  );

  return (
    <div className="grid grid-cols-[3fr_2fr] gap-2" aria-describedby={describedBy}>
      <Select value={month} onValueChange={(next) => pick({ year, month: next })}>
        <SelectTrigger id={id} aria-label="Month" aria-invalid={invalid} className={triggerClass}>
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
      <Select value={year} onValueChange={(next) => pick({ year: next, month })}>
        <SelectTrigger aria-label="Year" aria-invalid={invalid} className={triggerClass}>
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
  );
}
