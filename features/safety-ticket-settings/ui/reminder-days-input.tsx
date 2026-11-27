"use client";

import { ChipsInput } from "@/shared/ui/chips-input";
import { CITATION_REMINDER_DAYS_MAX_COUNT } from "@/shared/schemas";

import { normalizeReminderDays, parseReminderDay } from "../model/settings";

/**
 * A list of reminder days as number chips (the shared `ChipsInput`, numbers
 * only): type a day and press Enter or leave the box. Kept largest first and
 * without repeats, the way the backend stores them.
 */
export function ReminderDaysInput({
  value,
  onChange,
  disabled,
  invalid,
  "aria-label": ariaLabel,
}: {
  value: number[];
  onChange: (days: number[]) => void;
  disabled?: boolean;
  invalid?: boolean;
  "aria-label": string;
}) {
  return (
    <ChipsInput
      tags={value.map((day) => ({ id: String(day), text: String(day) }))}
      onChange={(tags) =>
        onChange(
          normalizeReminderDays(
            tags
              .map((tag) => parseReminderDay(tag.text))
              .filter((day): day is number => day !== null),
          ),
        )
      }
      validateTag={(text) => parseReminderDay(text) !== null}
      addOnBlur
      maxTags={CITATION_REMINDER_DAYS_MAX_COUNT}
      placeholder="Add a day"
      placeholderWhenFull="That's the most reminders"
      disabled={disabled}
      inputProps={{ inputMode: "numeric", "aria-label": ariaLabel, "aria-invalid": invalid }}
      className={invalid ? "border-accent-red" : undefined}
    />
  );
}
