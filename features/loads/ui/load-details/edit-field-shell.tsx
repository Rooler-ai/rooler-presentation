"use client";

import { useState, type ReactNode } from "react";
import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import { DateTimePanel } from "@/shared/ui/datetime-picker";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";

/**
 * Figma edit-mode field (489:18210): 50px shell, 12px label pinned to the top,
 * 14px value under it. Unlike the payment dialog's float-label, the label here
 * never travels — edit fields always render pre-filled.
 */
export const editFieldShellClassName =
  "h-[50px] w-full rounded-[10px] border border-line bg-surface";

export const editFieldLabelClassName =
  "pointer-events-none absolute top-1 left-3 z-10 text-xs leading-[18px] font-medium text-label-secondary";

/** Input styled for the shell — border comes from the Input itself. */
export const editInputClassName =
  "h-[50px] rounded-[10px] border-line px-3 pt-[22px] pb-1 text-sm leading-5 font-medium text-label shadow-none";

/** EntitySelect / Select trigger styled for the shell. */
export const editSelectClassName =
  "h-[50px] w-full rounded-[10px] border-line px-3 pt-[22px] pb-1 text-sm leading-5 font-medium text-label shadow-none hover:bg-surface";

interface EditTextFieldProps<TValues extends FieldValues> {
  form: UseFormReturn<TValues>;
  name: FieldPath<TValues>;
  label: string;
  inputMode?: "decimal";
  disabled?: boolean;
}

export function EditTextField<TValues extends FieldValues>({
  form,
  name,
  label,
  inputMode,
  disabled,
}: EditTextFieldProps<TValues>) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="relative min-w-0 flex-1 space-y-0">
          <FormLabel className={editFieldLabelClassName}>{label}</FormLabel>
          <FormControl>
            <input
              {...field}
              inputMode={inputMode}
              disabled={disabled}
              className={cn(
                editFieldShellClassName,
                "px-3 pt-[22px] pb-1 text-sm leading-5 font-medium text-label outline-none focus:border-primary disabled:opacity-50",
              )}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface EditReadOnlyFieldProps {
  label: string;
  value: string;
  /** Address-style preview fields — quaternary label + tertiary value. */
  muted?: boolean;
  className?: string;
}

export function EditReadOnlyField({ label, value, muted, className }: EditReadOnlyFieldProps) {
  return (
    <div
      className={cn(
        editFieldShellClassName,
        "flex flex-col justify-center overflow-hidden px-3",
        className,
      )}
    >
      <span
        className={cn(
          "truncate text-xs leading-[18px] font-medium",
          muted ? "text-label-quaternary" : "text-label-secondary",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "truncate text-sm leading-5 font-medium",
          muted ? "text-label-tertiary" : "text-label",
        )}
      >
        {value}
      </span>
    </div>
  );
}

interface EditSelectShellProps {
  label: string;
  children: ReactNode;
  className?: string;
}

/** Wraps a select/combobox so the pinned label overlays its trigger. */
export function EditSelectShell({ label, children, className }: EditSelectShellProps) {
  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <span className={editFieldLabelClassName}>{label}</span>
      {children}
    </div>
  );
}

interface EditDateTimeFieldProps {
  dateLabel: string;
  timeLabel: string;
  date: string;
  time: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  disabled?: boolean;
  /** Days before this `YYYY-MM-DD` are unpickable in the calendar. */
  minDate?: string;
  /** Schema violation on this cell — paints the shell's border destructive. */
  error?: boolean;
  className?: string;
}

/**
 * Split date|time cell (Figma 512:21122): the cell keeps showing both halves
 * side by side, but it is ONE trigger over the shared {@link DateTimePanel} —
 * the calendar with the "Enter time" row under it, the same panel the create-load
 * stops and every other date+time field in the app open — because the two halves
 * are two ends of a single value and picking them used to mean two popovers.
 *
 * Runs on the 24-hour cycle to match the read-only stop cards and the API,
 * which both speak `HH:MM`. The panel does not close on a date click: the time
 * is usually the next thing set.
 */
export function EditDateTimeField({
  dateLabel,
  timeLabel,
  date,
  time,
  onDateChange,
  onTimeChange,
  disabled,
  minDate,
  error,
  className,
}: EditDateTimeFieldProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`${dateLabel} and ${timeLabel.toLowerCase()}`}
          className={cn(
            editFieldShellClassName,
            "flex min-w-0 items-stretch overflow-hidden text-left outline-none disabled:opacity-50",
            error && "border-destructive",
            className,
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col justify-center px-3">
            <span className="truncate text-xs leading-[18px] font-medium text-label-secondary">
              {dateLabel}
            </span>
            <span
              className={cn(
                "truncate text-sm leading-5 font-medium",
                date ? "text-label" : "text-label-quaternary",
              )}
            >
              {date || "Not set"}
            </span>
          </span>
          <span className="flex shrink-0 flex-col justify-center border-l border-line px-3">
            <span className="text-xs leading-[18px] font-medium whitespace-nowrap text-label-secondary">
              {timeLabel}
            </span>
            <span
              className={cn(
                "text-sm leading-5 font-medium whitespace-nowrap",
                time ? "text-label" : "text-label-quaternary",
              )}
            >
              {time || "Not set"}
            </span>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <DateTimePanel
          date={date}
          time={time}
          onDateChange={onDateChange}
          onTimeChange={onTimeChange}
          minDate={minDate}
          hourCycle={24}
        />
      </PopoverContent>
    </Popover>
  );
}
