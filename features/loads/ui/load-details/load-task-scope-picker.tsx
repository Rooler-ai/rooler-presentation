"use client";

import { useState, type ReactNode } from "react";

import type { LoadTaskRead } from "@/shared/api/generated/models";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconCheck } from "@/shared/ui/icons";

/** The stops and trips of the load a task can be pinned to, as the page shows them. */
export interface LoadTaskScopeOptions {
  /** In the trip pills' order, so "Trip 2" here is the pill "2 Trip". */
  trips: { uuid: string; internalId?: string | null }[];
  /** By `order`, each with its trip (an unstamped stop is the current trip's). */
  stops: {
    uuid: string;
    type: string;
    order: number;
    tripUuid: string | null;
    /** "Walmart DC · Dallas, TX" — tells two pickups apart. */
    place: string | null;
  }[];
}

/**
 * What a task hangs off. At most one is set — the API rejects both: a stop
 * task's trip is derived from its stop. Neither → the whole load.
 */
export interface TaskScopeValue {
  waypointUuid: string | null;
  tripUuid: string | null;
}

export const LOAD_WIDE: TaskScopeValue = { waypointUuid: null, tripUuid: null };

/** A task's own scope. Its `trip` on a stop task is only derived, so it doesn't count. */
export function taskScopeValue(task: LoadTaskRead): TaskScopeValue {
  if (task.waypoint) return { waypointUuid: task.waypoint.uuid, tripUuid: null };
  if (task.trip && !task.trip.derived) return { waypointUuid: null, tripUuid: task.trip.uuid };
  return LOAD_WIDE;
}

/** A stop named the way the stop cards name it: "Pickup 1", "Dropoff 3". */
const stopLabel = (type: string | undefined, order: number | undefined) => {
  const kind = !type ? "Stop" : type === "pickup" ? "Pickup" : "Dropoff";
  return order ? `${kind} ${order}` : kind;
};

const tripLabel = (index: number) => (index >= 0 ? `Trip ${index + 1}` : "Trip");

/** The chip text and its hover title; `null` for the whole load. */
export function scopeLabel(
  value: TaskScopeValue,
  options: LoadTaskScopeOptions,
): { label: string; title: string } | null {
  if (value.waypointUuid) {
    const stop = options.stops.find((s) => s.uuid === value.waypointUuid);
    const label = stopLabel(stop?.type, stop?.order);
    return { label, title: stop?.place ? `${label} · ${stop.place}` : label };
  }
  if (value.tripUuid) {
    const index = options.trips.findIndex((t) => t.uuid === value.tripUuid);
    const internalId = options.trips[index]?.internalId;
    return { label: tripLabel(index), title: internalId ? `Trip ${internalId}` : tripLabel(index) };
  }
  return null;
}

const sameScope = (a: TaskScopeValue, b: TaskScopeValue) =>
  a.waypointUuid === b.waypointUuid && a.tripUuid === b.tripUuid;

/* Search the words a row shows (its keywords), never the uuid in its value. */
const filterByKeywords = (_value: string, search: string, keywords?: string[]) =>
  (keywords ?? []).join(" ").toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0;

export interface LoadTaskScopePickerProps {
  value: TaskScopeValue;
  options: LoadTaskScopeOptions;
  /** Called on a pick that changes the scope; the picker closes either way. */
  onChange: (value: TaskScopeValue) => void;
  /** The trigger — a button that opens the picker. */
  children: ReactNode;
}

/**
 * Pins a task to a stop, to a trip, or to the whole load. Stops are listed
 * under their trip when the load has been split; a trip is offered as a scope
 * of its own only then — on a one-trip load it would mean the whole load.
 */
export function LoadTaskScopePicker({
  value,
  options,
  onChange,
  children,
}: LoadTaskScopePickerProps) {
  const [open, setOpen] = useState(false);
  const pick = (next: TaskScopeValue) => {
    setOpen(false);
    if (!sameScope(next, value)) onChange(next);
  };

  const isSplit = options.trips.length > 1;
  const groups = isSplit
    ? options.trips.map((trip, index) => ({
        key: trip.uuid,
        heading: tripLabel(index),
        trip,
        stops: options.stops.filter((stop) => stop.tripUuid === trip.uuid),
      }))
    : [{ key: "stops", heading: "Stops", trip: null, stops: options.stops }];

  const check = (selected: boolean) =>
    selected ? <IconCheck className="size-4 shrink-0 text-primary" aria-hidden /> : null;
  const itemClass = "cursor-pointer justify-between gap-2 px-3 py-2 text-sm";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-72 overflow-hidden border-line p-0 shadow-lg">
        <Command filter={filterByKeywords} className="h-auto">
          <CommandInput placeholder="Search stops" />
          <CommandList className="max-h-80 overscroll-contain">
            <CommandEmpty>No such stop</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="load"
                keywords={["whole load"]}
                onSelect={() => pick(LOAD_WIDE)}
                className={itemClass}
              >
                <span>Whole load</span>
                {check(sameScope(value, LOAD_WIDE))}
              </CommandItem>
            </CommandGroup>
            {groups.map(({ key, heading, trip, stops }) => (
              <CommandGroup key={key} heading={heading}>
                {trip ? (
                  <CommandItem
                    value={`trip:${trip.uuid}`}
                    keywords={[heading, "whole trip"]}
                    onSelect={() => pick({ waypointUuid: null, tripUuid: trip.uuid })}
                    className={itemClass}
                  >
                    <span>Whole {heading.toLowerCase()}</span>
                    {check(value.tripUuid === trip.uuid)}
                  </CommandItem>
                ) : null}
                {stops.map((stop) => {
                  const label = stopLabel(stop.type, stop.order);
                  return (
                    <CommandItem
                      key={stop.uuid}
                      value={`stop:${stop.uuid}`}
                      keywords={[label, stop.place ?? ""]}
                      onSelect={() => pick({ waypointUuid: stop.uuid, tripUuid: null })}
                      className={itemClass}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span>{label}</span>
                        {stop.place ? (
                          <span className="truncate text-xs text-label-tertiary">{stop.place}</span>
                        ) : null}
                      </span>
                      {check(value.waypointUuid === stop.uuid)}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
