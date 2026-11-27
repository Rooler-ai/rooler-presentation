"use client";

import { useMemo } from "react";
import { useFormContext } from "react-hook-form";

import { DateField } from "@/shared/ui/date-field";
import { TimePicker } from "@/shared/ui/components/time-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { SegmentedControl, type SegmentedControlOption } from "@/shared/ui";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { cn } from "@/shared/lib/cn";
import { toIsoDate } from "@/shared/lib/format";

import {
  SCHEDULE_WEEKDAYS,
  browserTimezone,
  type CallScheduleFieldsValues,
  type RunMode,
} from "../model/call-schedule-form-schema";
import { CallSettingCard, callControlClass } from "./call-setting-card";

export interface CallScheduleFieldsProps {
  /** Hide the "Now" option — an edit form of an existing schedule has no "run now". */
  cadenceOnly?: boolean;
  className?: string;
}

/**
 * The "Run" block of a call form (BAC-371): Now / Daily / Weekly, then — for a
 * cadence — weekday chips, local time, timezone and an optional date window.
 * Reads the host form through `useFormContext`, so the host's schema must
 * spread `callScheduleFieldsSchema` and call `refineCallScheduleFields`.
 */
export function CallScheduleFields({ cadenceOnly = false, className }: CallScheduleFieldsProps) {
  const form = useFormContext<CallScheduleFieldsValues>();
  const runMode = form.watch("run_mode");
  const startDate = form.watch("start_date");
  const timezones = useTimezoneOptions(form.watch("timezone"));
  const today = useMemo(() => toIsoDate(new Date()), []);
  const runOptions = useMemo<SegmentedControlOption<RunMode>[]>(
    () => [
      ...(cadenceOnly ? [] : [{ value: "now" as const, label: "Now" }]),
      { value: "daily", label: "Daily" },
      { value: "weekly", label: "Weekly" },
    ],
    [cadenceOnly],
  );

  return (
    <CallSettingCard
      title="Run"
      description={
        cadenceOnly
          ? "How often the calls go out."
          : "Place the call now, or repeat it on a cadence — recipients are re-resolved on every run."
      }
      className={className}
    >
      <FormField
        control={form.control}
        name="run_mode"
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <SegmentedControl
                value={field.value}
                onValueChange={field.onChange}
                options={runOptions}
                size="md"
                ariaLabel="Run"
                /* md's segments are a fixed 100px — let them share the card's
                   width instead, so the track spans the field column. */
                className="flex w-full rounded-xl [&>button]:w-auto [&>button]:flex-1"
              />
            </FormControl>
          </FormItem>
        )}
      />

      {runMode === "now" ? null : (
        <>
          {runMode === "weekly" ? (
            <FormField
              control={form.control}
              name="days_of_week"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Days <span className="text-accent-red">*</span>
                  </FormLabel>
                  <div className="flex gap-1">
                    {SCHEDULE_WEEKDAYS.map((day) => {
                      const active = field.value.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            field.onChange(
                              active
                                ? field.value.filter((v) => v !== day.value)
                                : [...field.value, day.value].sort((a, b) => a - b),
                            )
                          }
                          className={cn(
                            "min-w-0 flex-1 cursor-pointer rounded-[10px] border px-2 py-1.5 text-sm/5 font-medium transition-colors",
                            active
                              ? "border-primary bg-primary text-white"
                              : "border-line bg-surface-card text-label hover:border-label-tertiary",
                          )}
                        >
                          {day.short}
                        </button>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          <div className="grid grid-cols-2 items-start gap-3">
            <FormField
              control={form.control}
              name="run_at"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Time <span className="text-accent-red">*</span>
                  </FormLabel>
                  <FormControl>
                    <TimePicker
                      value={field.value || null}
                      onChange={field.onChange}
                      className={callControlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="timezone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Timezone</FormLabel>
                  <Select value={field.value || ""} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className={callControlClass}>
                        <SelectValue placeholder="Pick a timezone" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {timezones.map((tz) => (
                        <SelectItem key={tz} value={tz}>
                          {tz}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 items-start gap-3">
            <FormField
              control={form.control}
              name="start_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Start date</FormLabel>
                  <FormControl>
                    <DateField
                      value={field.value}
                      onChange={field.onChange}
                      min={today}
                      className={callControlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="end_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>End date</FormLabel>
                  <FormControl>
                    <DateField
                      value={field.value}
                      onChange={field.onChange}
                      min={startDate || today}
                      className={callControlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {/* Under the row, not inside one cell — a hint in one column would
                push its input out of line with its neighbour's. */}
            <p className="col-span-2 -mt-1 text-xs text-label-tertiary">
              Leave the dates empty to run indefinitely.
            </p>
          </div>
        </>
      )}
    </CallSettingCard>
  );
}

/**
 * US zones first (the fleet's), then the rest of the Americas, plus whatever
 * the browser or the schedule already uses so a foreign value never renders
 * as an empty select.
 */
function useTimezoneOptions(current: string): string[] {
  return useMemo(() => {
    let all: string[] = [];
    try {
      all = Intl.supportedValuesOf("timeZone");
    } catch {
      all = [];
    }
    const us = US_TIMEZONES.filter((z) => all.length === 0 || all.includes(z));
    const americas = all.filter((z) => z.startsWith("America/") && !us.includes(z));
    const extra = [current, browserTimezone()].filter(
      (z): z is string => Boolean(z) && !us.includes(z) && !americas.includes(z),
    );
    return Array.from(new Set([...extra, ...us, ...americas]));
  }, [current]);
}

const US_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Phoenix",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
];
