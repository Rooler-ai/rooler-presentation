"use client";

import { useEffect, useState } from "react";
import type { DateRange } from "react-day-picker";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Label } from "@/shared/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Separator } from "@/shared/ui/components/separator";
import { Calendar } from "@/shared/ui/components/calendar";
import { TimePicker } from "@/shared/ui/components/time-picker";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import {
  useLoadWaypointsQuery,
  useMarkWaypointArrivedMutation,
  useSetManualEtaMutation,
} from "../../hooks";
import { pickDefaultWaypoint, type LoadWaypointOption } from "../../model/load-waypoint-options";
import { stopKind } from "../../model/waypoint-label";
import { APPOINTMENT_META_KEY } from "../../model/driver-meta";
import type { Dispatch } from "../../model/dispatch";
import { DriverMetaNoteCell } from "./driver-meta-note-cell";

/** Split a stop-local naive `YYYY-MM-DDTHH:MM:SS` into the picker's two halves. */
const splitNaive = (value: string | null): { date: string; time: string } => ({
  date: value ? value.slice(0, 10) : "",
  time: value ? value.slice(11, 16) : "",
});

/**
 * Back to the wire format. A date with no time yet means midnight — the same
 * default `DateTimeField` applies — and no date at all means the half is unset,
 * which the backend clears with an explicit `null`.
 */
const joinNaive = (date: string, time: string): string | null =>
  date ? `${date}T${time || "00:00"}:00` : null;

/** `YYYY-MM-DD` ⇄ the calendar's `Date`, both anchored at local noon so a
    timezone offset can never roll the day over. */
const dayOf = (date: string): Date | undefined => (date ? new Date(`${date}T12:00:00`) : undefined);

const isoDay = (date: Date | undefined): string => {
  if (!date) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/**
 * "The driver is at the stop": the one click that turns the column from
 * `PU 06:00-14:00 THU` into `AT PU 06:00-14:00 THU`. The updater sets it by
 * eye, for the drivers who never press check-in in the mobile app.
 *
 * It writes to the row's CURRENT stop and no other — that is the stop the
 * Appointment column is about, and `AT PU` / `AT DEL` is not a field but a
 * label the mapper prints while that stop reads `arrived`. Writing to any
 * other stop of the load would succeed and change nothing on screen.
 *
 * The row already carries the stop, so the button never waits on the load
 * detail the window editor needs — it is live the moment the popover opens.
 *
 * Lives in the footer opposite Cancel/Save: one action among the editor's
 * others, not a section of its own. When the stop cannot be arrived at, the
 * slot says why rather than going empty — a dispatcher who finds nothing there
 * cannot tell an empty state from a broken feature.
 */
function ArrivalAction({ dispatch, onDone }: { dispatch: Dispatch; onDone: () => void }) {
  const { mutateAsync, isPending } = useMarkWaypointArrivedMutation();
  const status = dispatch.currentWaypointStatus?.toLowerCase();
  const kind = stopKind(dispatch.currentWaypointType);
  const atLabel = kind ? `AT ${kind}` : "arrived";

  /* Only the two cases the backend's state machine refuses outright — a stop
     the truck is already past, or no current stop at all. Everything else is
     offered and answered by the server. */
  const blocked = !dispatch.currentWaypointUuid
    ? "No current stop to mark."
    : status === "completed" || status === "skipped"
      ? `Stop already ${status}.`
      : null;

  /* An already-marked stop — reachable on AT PU, whose cell keeps opening for
     the delivery window still ahead. */
  const isArrived = status === "arrived";

  const mark = async () => {
    if (!dispatch.currentWaypointUuid) return;
    try {
      await mutateAsync({
        loadUuid: dispatch.loadId,
        waypointUuid: dispatch.currentWaypointUuid,
      });
      onDone();
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to mark the stop as arrived"));
    }
  };

  if (blocked) return <span className="text-xs text-label-tertiary">{blocked}</span>;

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending || isArrived}
      onClick={() => void mark()}
    >
      {isArrived ? `Marked as ${atLabel}` : isPending ? "Saving…" : `Mark as ${atLabel}`}
    </Button>
  );
}

/**
 * The manual ETA window editor (BAC-386): one open two-month calendar for the
 * window's days, a time under each end. The stop it writes to is resolved, not
 * asked for — the one being worked toward, else the first still ahead — and
 * named above the calendar so it is never a guess.
 */
function ManualEtaEditor({ dispatch, onDone }: { dispatch: Dispatch; onDone: () => void }) {
  const { data: waypoints, isLoading } = useLoadWaypointsQuery(dispatch.loadId, true);
  const selected: LoadWaypointOption | undefined = waypoints
    ? pickDefaultWaypoint(waypoints)
    : undefined;

  const [range, setRange] = useState<DateRange | undefined>();
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  /* Seeded from the stop itself, so an existing window opens as it stands
     instead of as an empty form whose Save would wipe it. Re-seeded on the stop
     CHANGING and nothing else: a background refetch must not overwrite
     half-entered dates. */
  const [seededFor, setSeededFor] = useState<string | null>(null);
  if (selected && seededFor !== selected.uuid) {
    const start = splitNaive(selected.manualEtaStart);
    const end = splitNaive(selected.manualEtaEnd);
    setSeededFor(selected.uuid);
    setRange(
      start.date || end.date
        ? { from: dayOf(start.date || end.date), to: dayOf(end.date || start.date) }
        : undefined,
    );
    setStartTime(start.time);
    setEndTime(end.time);
  }

  const { mutateAsync, isPending } = useSetManualEtaMutation();

  const save = async (start: string | null, end: string | null) => {
    if (!selected) return;
    try {
      await mutateAsync({
        loadUuid: dispatch.loadId,
        waypointUuid: selected.uuid,
        waypointType: selected.type ?? "",
        start,
        end,
      });
      onDone();
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to save the manual ETA"));
    }
  };

  /* One day picked is a window inside that day, not a half-set one: the end
     falls back to the start, so 09:00-11:30 on a single date works with one
     click — the common case by far. */
  const fromDate = isoDay(range?.from);
  const toDate = isoDay(range?.to) || fromDate;
  const hasWindow = Boolean(selected?.manualEtaStart || selected?.manualEtaEnd);

  return (
    <div className="w-fit p-3">
      <p className="text-sm font-medium text-label">Manual ETA</p>
      {/* Only the states that would otherwise leave the editor unexplained —
          a resolved stop speaks for itself through the fields below. */}
      {selected ? null : (
        <p className="mt-0.5 text-xs text-label-tertiary">
          {isLoading ? "Loading stops…" : "This load has no stops to set a window on."}
        </p>
      )}

      <Calendar
        mode="range"
        numberOfMonths={2}
        selected={range}
        onSelect={setRange}
        defaultMonth={range?.from ?? undefined}
        captionLayout="dropdown"
        startMonth={new Date(2000, 0)}
        endMonth={new Date(2100, 11)}
        showOutsideDays={false}
        className="mt-3 p-0"
      />

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs">Start time</Label>
          <TimePicker value={startTime || null} onChange={setStartTime} hourCycle={24} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">End time</Label>
          <TimePicker value={endTime || null} onChange={setEndTime} hourCycle={24} />
        </div>
      </div>

      <Separator className="my-3" />

      <div className="flex items-center justify-between gap-2">
        {/* The arrival mark answers "the driver is there"; the window on the
            right is planning. Opposite ends of the same row because they are
            opposite kinds of statement about the same stop. */}
        <div className="flex items-center gap-1">
          <ArrivalAction dispatch={dispatch} onDone={onDone} />
          {hasWindow ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={isPending || !selected}
              onClick={() => void save(null, null)}
            >
              Clear
            </Button>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={isPending} onClick={onDone}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={isPending || !selected || !fromDate}
            onClick={() => void save(joinNaive(fromDate, startTime), joinNaive(toDate, endTime))}
          >
            {isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Appointment — the current stop's window: the dispatcher's manual ETA when
 * set, else the schedule the mapper derives (`PU 08:00-12:00 MON`). Clicking
 * opens the manual editor, so the cell that displays the anchor is also the
 * one that moves it.
 *
 * A row with no load has no window to derive, so the cell becomes free text
 * stored in the primary driver's `meta` — the same arrangement the
 * Origin/Delivery cell uses one column over.
 */
export const AppointmentCell = ({ row }: { row: { original: Dispatch } }) => {
  const dispatch = row.original;
  const canUpdate = useCan(PERMISSIONS.LOAD_UPDATE);
  const [open, setOpen] = useState(false);

  // A row whose load moves on (or is unassigned) must not keep a stale editor
  // open over a waypoint that is no longer the current one.
  useEffect(() => {
    setOpen(false);
  }, [dispatch.currentWaypointUuid]);

  // A COVERED row's load is assigned but not yet dispatched — the manual ETA
  // window is a tracking tool for a moving truck, so here the cell stays the
  // dispatcher's inline note, exactly like a row with no load (QA: covered
  // rows must show the edit, not the manual ETA dialog).
  const isCovered = dispatch.status.toUpperCase() === "COVERED";

  if (!dispatch.loadId || isCovered) {
    return (
      <DriverMetaNoteCell
        dispatch={dispatch}
        metaKey={APPOINTMENT_META_KEY}
        placeholder="Add appointment…"
        ariaLabel="Appointment"
        errorMessage="Failed to save the appointment"
      />
    );
  }

  const isManual = Boolean(dispatch.manualEtaStart || dispatch.manualEtaEnd);
  const text = (
    <span className={cn("truncate text-sm", isManual && "font-medium")}>
      {dispatch.appointment}
    </span>
  );

  // The editor resolves which stop to write to from the load itself, so it
  // opens for any load — including one not yet enroute, which has no current
  // stop but does have stops to plan.
  if (!canUpdate) return text;

  // AT DEL is the end of the line: the truck is at the last stop, so there is
  // no arrival left to expect and nothing to plan — the cell stops being a
  // control and goes back to being a label. AT PU keeps opening, because the
  // delivery still lies ahead and its window is still the dispatcher's to move.
  const isArrived = dispatch.currentWaypointStatus?.toLowerCase() === "arrived";
  if (isArrived && stopKind(dispatch.currentWaypointType) === "DEL") return text;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={isManual ? "Edit manual ETA" : "Set manual ETA"}
          title={isManual ? "Manual ETA — set by a dispatcher" : undefined}
          className="flex h-8 w-full items-center rounded-none px-1 text-left hover:bg-accent/50 data-[state=open]:bg-accent/50"
        >
          {text}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto p-0"
        /* The time pickers open popovers of their own, portalled outside this
           one — without this, picking an hour would dismiss the editor. */
        onInteractOutside={(event) => {
          if ((event.target as HTMLElement).closest('[role="dialog"]')) event.preventDefault();
        }}
      >
        <ManualEtaEditor dispatch={dispatch} onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
};
