"use client";

import { useMemo, useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { CRASH_ZONE_OPTIONS, zoneAbbr } from "../lib/crash-time-zone";
import { reportCrashZone, toOccurredAt } from "../lib/report-crash-form";

/** Radix forbids an empty item value: the "from the place" choice's stand-in. */
const FROM_PLACE = "__place";

/**
 * Report a crash: the clock the typed time is read on (FRONTEND-322 #4,
 * handoff 40) — "CST, from Shreveport, LA" — with "Change" to pick a zone on
 * purpose (sent with `timezone_picked`). Until a state can be read from the
 * place box it says where the zone comes from.
 */
export function CrashTimeZoneRow({
  values,
  onPick,
  disabled,
}: {
  values: { timezone: string; location_text: string; occurred_date: string; occurred_time: string };
  /** The picked IANA zone, or `""` to go back to the place's. */
  onPick: (zone: string) => void;
  disabled?: boolean;
}) {
  const [changing, setChanging] = useState(false);
  const { zone, picked, place } = reportCrashZone(values);
  const wall = toOccurredAt(values.occurred_date, values.occurred_time);
  const abbr = useMemo(() => (zone ? zoneAbbr(zone, wall, new Date()) : null), [zone, wall]);
  const placeText = place ? (place.city ? `${place.city}, ${place.state}` : place.state) : null;

  const line = !abbr
    ? "The time zone comes from the city and state."
    : picked
      ? `${abbr}, picked by you`
      : `${abbr}, from ${placeText}`;

  return (
    <div className="flex flex-col gap-2 px-1">
      <div className="flex items-center justify-between gap-3 text-[13px]/5">
        <p className="min-w-0 text-label-secondary">
          <span className="font-medium text-label">Time zone:</span> {line}
        </p>
        {!changing ? (
          <button
            type="button"
            className="shrink-0 font-medium text-accent-blue hover:underline disabled:opacity-50"
            onClick={() => setChanging(true)}
            disabled={disabled}
          >
            Change
          </button>
        ) : null}
      </div>
      {changing ? (
        <Select
          value={values.timezone || FROM_PLACE}
          onValueChange={(next) => onPick(next === FROM_PLACE ? "" : next)}
          disabled={disabled}
        >
          <SelectTrigger aria-label="Time zone" className="h-10 w-full rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={FROM_PLACE}>From the city and state</SelectItem>
            {CRASH_ZONE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
    </div>
  );
}
