"use client";

import { useState, type MouseEvent } from "react";
import { format, startOfWeek, endOfWeek } from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { DateRange } from "react-day-picker";

import { Button } from "@/shared/ui/components/button";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { cn } from "@/shared/lib/cn";
import { IconChevronLeft, IconChevronRight } from "@/shared/ui/icons";

interface WeekRangePickerProps {
  date: Date;
  onDateChange: (date: Date) => void;
  onPrevious: () => void;
  onNext: () => void;
  /**
   * `default` — legacy ghost-arrow + outline-date trigger.
   * `bordered` — design-refresh single bordered box `‹ date ›` (Figma
   * `Date-calendar`, 4994:79683): a 36px-high rounded control, 20px arrows
   * either side of the range, no dividers.
   */
  variant?: "default" | "bordered";
  /**
   * Greys the whole control out and ignores clicks — for states where the
   * week genuinely has no effect (e.g. a global search is active), so the
   * picker cannot pretend to navigate.
   */
  disabled?: boolean;
}

export function WeekRangePicker({
  date,
  onDateChange,
  onPrevious,
  onNext,
  variant = "default",
  disabled = false,
}: WeekRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState<DateRange | undefined>();
  const [displayMonth, setDisplayMonth] = useState<Date>(date);

  const weekStart = startOfWeek(date, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(date, { weekStartsOn: 1 });

  const weekRangeText = `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d, yyyy")}`;

  const handleDayClick = (clickedDate: Date | undefined) => {
    if (clickedDate) {
      // Get the week range for the clicked date
      const weekStart = startOfWeek(clickedDate, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(clickedDate, { weekStartsOn: 1 });

      // Set the range to highlight the full week
      setSelectedRange({ from: weekStart, to: weekEnd });

      // Update the parent with the clicked date (will show that week)
      onDateChange(clickedDate);
      setOpen(false);
    }
  };

  const handlePrev = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onPrevious();
  };
  const handleNext = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onNext();
  };

  const bordered = variant === "bordered";

  return (
    <div
      className={cn(
        bordered
          ? "flex h-9 items-center gap-2 overflow-hidden rounded-[10px] border border-line bg-surface px-2"
          : "flex items-center gap-2",
        disabled && "opacity-50",
      )}
    >
      {bordered ? (
        <button
          type="button"
          onClick={handlePrev}
          disabled={disabled}
          aria-label="Previous week"
          className="flex size-6 shrink-0 items-center justify-center rounded-md text-label transition-colors hover:bg-surface-secondary disabled:pointer-events-none"
        >
          <IconChevronLeft className="size-5" />
        </button>
      ) : (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handlePrev}
          disabled={disabled}
          aria-label="Previous week"
        >
          <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          {bordered ? (
            <button
              type="button"
              disabled={disabled}
              className="flex h-full items-center text-sm leading-[22px] font-medium whitespace-nowrap text-label disabled:pointer-events-none"
            >
              {weekRangeText}
            </button>
          ) : (
            <Button
              variant="outline"
              disabled={disabled}
              className={cn(
                "h-8 justify-center text-sm font-medium",
                !date && "text-muted-foreground",
              )}
            >
              {weekRangeText}
            </Button>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2" align="center">
          <div className="flex flex-col">
            {/* Centered Month/Year Selector */}
            <div className="flex items-center justify-center gap-2 mb-4">
              <Select
                value={String(displayMonth.getMonth())}
                onValueChange={(value) => {
                  const newDate = new Date(displayMonth);
                  newDate.setMonth(parseInt(value));
                  setDisplayMonth(newDate);
                }}
              >
                <SelectTrigger className="h-8 w-32 font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-[min(26rem,var(--radix-select-content-available-height))]">
                  {Array.from({ length: 12 }, (_, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {format(new Date(2000, i, 1), "MMMM")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={String(displayMonth.getFullYear())}
                onValueChange={(value) => {
                  const newDate = new Date(displayMonth);
                  newDate.setFullYear(parseInt(value));
                  setDisplayMonth(newDate);
                }}
              >
                <SelectTrigger className="h-8 w-24 font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-[min(26rem,var(--radix-select-content-available-height))]">
                  {Array.from({ length: 11 }, (_, i) => {
                    const year = 2020 + i;
                    return (
                      <SelectItem key={year} value={String(year)}>
                        {year}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Calendar */}
            <Calendar
              mode="range"
              selected={selectedRange}
              onSelect={(range) => {
                if (range?.from) {
                  handleDayClick(range.from);
                }
              }}
              onDayClick={handleDayClick}
              numberOfMonths={2}
              month={displayMonth}
              onMonthChange={setDisplayMonth}
              showOutsideDays={false}
              className="rounded-md border-0"
              classNames={{
                months: "gap-8",
                month:
                  "relative first-of-type:before:hidden before:absolute max-sm:before:inset-x-2 max-sm:before:h-px max-sm:before:-top-2 sm:before:inset-y-2 sm:before:w-px before:bg-border sm:before:-left-4",
              }}
            />
          </div>
        </PopoverContent>
      </Popover>

      {bordered ? (
        <button
          type="button"
          onClick={handleNext}
          disabled={disabled}
          aria-label="Next week"
          className="flex size-6 shrink-0 items-center justify-center rounded-md text-label transition-colors hover:bg-surface-secondary disabled:pointer-events-none"
        >
          <IconChevronRight className="size-5" />
        </button>
      ) : (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleNext}
          disabled={disabled}
          aria-label="Next week"
        >
          <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
