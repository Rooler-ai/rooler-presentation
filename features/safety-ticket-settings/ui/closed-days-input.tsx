"use client";

import { formatDate } from "@/shared/lib/format";
import { CITATION_CLOSED_DAYS_MAX_COUNT } from "@/shared/schemas";
import { DateField } from "@/shared/ui";
import { IconXClose } from "@/shared/ui/icons";

import { normalizeClosedDays } from "../model/settings";

/**
 * The extra days the office is closed (`closed_days`): picking a date adds it,
 * each chip's × removes it. Kept unique and earliest first, the way the backend
 * stores them; at most 60.
 */
export function ClosedDaysInput({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (days: string[]) => void;
  disabled?: boolean;
}) {
  const full = value.length >= CITATION_CLOSED_DAYS_MAX_COUNT;
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Closed days">
          {value.map((day) => (
            <li
              key={day}
              className="flex items-center gap-1 rounded-full border border-line bg-surface-secondary py-0.5 pr-1 pl-2.5 text-xs text-label"
            >
              {formatDate(day)}
              <button
                type="button"
                aria-label={`Remove ${formatDate(day)}`}
                disabled={disabled}
                onClick={() => onChange(value.filter((d) => d !== day))}
                className="rounded-full p-0.5 text-label-tertiary hover:text-label disabled:cursor-not-allowed"
              >
                <IconXClose className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-label-tertiary">No extra closed days.</p>
      )}
      <DateField
        value=""
        onChange={(day) => {
          if (day) onChange(normalizeClosedDays([...value, day]));
        }}
        placeholder={full ? "That's the most closed days" : "Add a closed day"}
        disabled={disabled || full}
        className="w-56"
      />
    </div>
  );
}
