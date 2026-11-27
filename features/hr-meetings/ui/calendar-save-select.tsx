"use client";

import Image from "next/image";

import { Checkbox } from "@/shared/ui/components/checkbox";
import { cn } from "@/shared/lib/cn";

import {
  useCalendarProvidersQuery,
  type CalendarOption,
} from "../hooks/use-calendar-providers-query";
import { IntegrationConnectLink } from "./integration-connect-link";

export interface CalendarSaveSelectProps {
  /** Selected calendar ids, e.g. ["google-calendar", "outlook"]. */
  value: string[];
  onChange: (value: string[]) => void;
  /** Only fetch providers while the dialog is open. */
  enabled?: boolean;
  disabled?: boolean;
}

function CalendarIcon({ calendar }: { calendar: CalendarOption }) {
  return (
    <Image
      src={calendar.logo}
      alt=""
      width={16}
      height={16}
      className={cn(
        "size-4 shrink-0 object-contain",
        !calendar.available && "opacity-40 grayscale",
      )}
    />
  );
}

/**
 * Multi-select of calendars a meeting is saved to. Offers Google Calendar and
 * Outlook; each is disabled unless `/api/v1/integrations/providers` reports its
 * provider as connectable, with a "Not connected" hint plus a shortcut to set the
 * integration up. Selecting none simply saves the meeting to no calendar.
 */
export function CalendarSaveSelect({
  value,
  onChange,
  enabled = true,
  disabled,
}: CalendarSaveSelectProps) {
  const { calendars, isLoading } = useCalendarProvidersQuery(enabled);

  const toggle = (id: string, checked: boolean) => {
    onChange(checked ? [...value, id] : value.filter((v) => v !== id));
  };

  return (
    <div className="flex flex-col rounded-[14px] border border-line p-1">
      {calendars.map((calendar) => {
        const selectable = calendar.available && !isLoading && !disabled;
        const checked = value.includes(calendar.id);
        return (
          <label
            key={calendar.id}
            className={cn(
              "flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm font-medium text-label",
              selectable ? "cursor-pointer hover:bg-surface-secondary" : "cursor-not-allowed",
            )}
          >
            <Checkbox
              checked={checked}
              disabled={!selectable}
              onCheckedChange={(c) => toggle(calendar.id, c === true)}
              className="rounded-full"
            />
            <CalendarIcon calendar={calendar} />
            <span className={cn(!calendar.available && "text-label-tertiary")}>
              {calendar.label}
            </span>
            {!calendar.available && !isLoading ? (
              <>
                <span className="text-xs font-medium text-label-tertiary">Not connected</span>
                <IntegrationConnectLink className="ml-auto" />
              </>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}
