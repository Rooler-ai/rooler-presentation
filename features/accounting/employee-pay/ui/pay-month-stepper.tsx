"use client";

import { toolbarIconButtonClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconChevronLeft, IconChevronRight } from "@/shared/ui/icons";

import { payMonthLabel, shiftPayMonth } from "../lib/month";

/** Previous month / the month's name / next month — `month` is `YYYY-MM`. */
export function PayMonthStepper({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Previous month"
        className={toolbarIconButtonClass}
        onClick={() => onChange(shiftPayMonth(month, -1))}
      >
        <IconChevronLeft className="size-5" aria-hidden />
      </Button>
      <span
        aria-live="polite"
        className="min-w-[150px] text-center text-base font-medium text-label"
      >
        {payMonthLabel(month)}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Next month"
        className={toolbarIconButtonClass}
        onClick={() => onChange(shiftPayMonth(month, 1))}
      >
        <IconChevronRight className="size-5" aria-hidden />
      </Button>
    </div>
  );
}
