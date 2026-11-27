"use client";

import { useMemo } from "react";

import { DateField } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import type { UrlDateRange } from "@/shared/hooks";

import { iftaQuarters, quarterOfRange } from "../lib/ifta-period";

const CUSTOM = "custom";

/**
 * The filing period: a quarter from the list (IFTA is filed per calendar
 * quarter) or any two dates. The dates always show the live range, so a
 * quarter can be nudged into a custom range without leaving the control,
 * and the list reads "Custom range" as soon as the dates stop being a quarter.
 */
export function IftaPeriodPicker({
  value,
  onChange,
}: {
  value: UrlDateRange;
  onChange: (next: UrlDateRange) => void;
}) {
  const quarters = useMemo(() => iftaQuarters(), []);
  const current = quarterOfRange(value);
  const start = toIsoDate(value.start);
  const end = toIsoDate(value.end);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={current?.key ?? CUSTOM}
        onValueChange={(key) => {
          const quarter = quarters.find((q) => q.key === key);
          if (quarter) onChange({ start: quarter.start, end: quarter.end });
        }}
      >
        <SelectTrigger className="h-9 w-[200px]" aria-label="Filing period">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {quarters.map((q) => (
            <SelectItem key={q.key} value={q.key}>
              <span className="flex items-baseline gap-2">
                {q.label}
                <span className="text-xs text-label-tertiary">{q.days}</span>
              </span>
            </SelectItem>
          ))}
          <SelectSeparator />
          {/* Not pickable on its own — it names the state the dates put the period in. */}
          <SelectItem value={CUSTOM} disabled>
            Custom range
          </SelectItem>
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2">
        <div className="w-[164px]">
          <DateField
            value={start}
            onChange={(iso) => {
              const start = parseIsoDate(iso);
              if (start) onChange({ ...value, start });
            }}
            placeholder="Start date"
            max={end}
          />
        </div>
        <span className="text-label-tertiary">–</span>
        <div className="w-[164px]">
          <DateField
            value={end}
            onChange={(iso) => {
              const end = parseIsoDate(iso);
              if (end) onChange({ ...value, end });
            }}
            placeholder="End date"
            min={start}
          />
        </div>
      </div>
    </div>
  );
}
