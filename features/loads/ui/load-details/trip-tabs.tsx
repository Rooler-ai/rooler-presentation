import { cn } from "@/shared/lib/cn";
import { IconAlertTriangle, IconClipboard, IconContainer } from "@/shared/ui/icons";

import type { LoadTrip } from "../../model/types";

export interface TripTabsProps {
  trips: LoadTrip[];
  selectedUuid: string | null;
  onSelect: (uuid: string) => void;
  /** Omit both to leave the Load info pill out — edit mode does. */
  infoSelected?: boolean;
  onSelectInfo?: () => void;
  /** Omit both to leave the Tasks pill out — edit mode does. */
  tasksSelected?: boolean;
  onSelectTasks?: () => void;
  /** The load's task count for the Tasks pill's badge; no badge until it is known. */
  tasksCount?: number;
  /** Omit both to leave the Road alerts pill out — edit mode does, and so does a member without `tracking_position:read`. */
  alertsSelected?: boolean;
  onSelectAlerts?: () => void;
  /** Critical hazards still ahead of the truck; the pill's red badge, shown only above zero. */
  alertsCount?: number;
}

/**
 * Shared pill shell: only the palette differs between selected and not. The
 * border is on both — a selected pill without one is 2px narrower, and every
 * pill after it jumps on each switch.
 */
const pillClass = (selected: boolean) =>
  cn(
    "flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium",
    selected
      ? "border-primary bg-primary text-white"
      : "border-line bg-surface text-label shadow-[0px_0px_4px_0px_rgba(181,181,181,0.25)] hover:bg-surface-secondary",
  );

const Divider = () => <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line" />;

/**
 * The Load info pill first (Figma 2920:74189) — the whole load's facts, stops,
 * trips and invoice — then, past a divider, one pill per trip, oldest first
 * (Figma 2920:73987); a split appends a pill. The load's Tasks pill, with its
 * task count, follows past another divider (Figma 4890:70075), and the Road
 * alerts pill closes the row — its red badge counts the critical hazards still
 * ahead of the truck.
 *
 * The number lives in its own badge and the word stays "Trip" — the badge is
 * the trip's position on this load, NOT its `internal_id`, which is a global
 * sequence and would read as a random five-digit number here. The real id is on
 * the hover title and in the Trip Details strip below.
 *
 * A single-trip load still gets its one pill: it states which trip everything
 * below belongs to, and the row stays put instead of appearing out of nowhere
 * the first time somebody splits.
 */
export function TripTabs({
  trips,
  selectedUuid,
  onSelect,
  infoSelected = false,
  onSelectInfo,
  tasksSelected = false,
  onSelectTasks,
  tasksCount,
  alertsSelected = false,
  onSelectAlerts,
  alertsCount = 0,
}: TripTabsProps) {
  // A load with no trip yet still has its Load info pill; without it there is
  // nothing to switch between.
  if (!trips.length && !onSelectInfo && !onSelectTasks && !onSelectAlerts) return null;
  return (
    <div
      role="tablist"
      aria-label="Trips"
      className="flex items-center gap-2 overflow-x-auto px-4 py-3"
    >
      {onSelectInfo ? (
        <>
          <button
            type="button"
            role="tab"
            aria-selected={infoSelected}
            onClick={onSelectInfo}
            className={pillClass(infoSelected)}
          >
            <IconContainer className="size-4 shrink-0" aria-hidden />
            Load info
          </button>
          {trips.length ? <Divider /> : null}
        </>
      ) : null}

      {trips.map((trip, index) => {
        const selected =
          !infoSelected && !tasksSelected && !alertsSelected && trip.uuid === selectedUuid;
        return (
          <button
            key={trip.uuid}
            type="button"
            role="tab"
            aria-selected={selected}
            title={trip.internal_id ? `Trip ${trip.internal_id}` : undefined}
            onClick={() => onSelect(trip.uuid)}
            className={pillClass(selected)}
          >
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                selected ? "bg-white/20 text-white" : "bg-surface-tertiary text-label",
              )}
            >
              {index + 1}
            </span>
            Trip
          </button>
        );
      })}

      {onSelectTasks ? (
        <>
          {onSelectInfo || trips.length ? <Divider /> : null}
          <button
            type="button"
            role="tab"
            aria-selected={tasksSelected}
            aria-label={tasksCount === undefined ? undefined : `Tasks, ${tasksCount}`}
            onClick={onSelectTasks}
            className={cn(pillClass(tasksSelected), tasksCount !== undefined && "gap-2 pr-2")}
          >
            <span className="flex items-center gap-1.5">
              <IconClipboard className="size-4 shrink-0" aria-hidden />
              Tasks
            </span>
            {/* The count past a full-height rule (Figma 4890:70075). */}
            {tasksCount !== undefined ? (
              <>
                <span
                  aria-hidden
                  className={cn("w-px self-stretch", tasksSelected ? "bg-white/10" : "bg-line")}
                />
                <span
                  aria-hidden
                  className={cn(
                    "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums",
                    tasksSelected ? "bg-white/20 text-white" : "bg-surface-tertiary text-label",
                  )}
                >
                  {tasksCount}
                </span>
              </>
            ) : null}
          </button>
        </>
      ) : null}

      {onSelectAlerts ? (
        <>
          {!onSelectTasks && (onSelectInfo || trips.length) ? <Divider /> : null}
          <button
            type="button"
            role="tab"
            aria-selected={alertsSelected}
            aria-label={alertsCount > 0 ? `Road alerts, ${alertsCount} critical ahead` : undefined}
            onClick={onSelectAlerts}
            className={cn(pillClass(alertsSelected), alertsCount > 0 && "gap-2 pr-2")}
          >
            <span className="flex items-center gap-1.5">
              <IconAlertTriangle className="size-4 shrink-0" aria-hidden />
              Road alerts
            </span>
            {alertsCount > 0 ? (
              <>
                <span
                  aria-hidden
                  className={cn("w-px self-stretch", alertsSelected ? "bg-white/10" : "bg-line")}
                />
                <span
                  aria-hidden
                  className={cn(
                    "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums",
                    alertsSelected ? "bg-white text-accent-red" : "bg-accent-red text-white",
                  )}
                >
                  {alertsCount}
                </span>
              </>
            ) : null}
          </button>
        </>
      ) : null}
    </div>
  );
}
