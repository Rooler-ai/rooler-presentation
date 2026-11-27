"use client";

import { useDriverVehicleHistoryQuery } from "@/features/drivers";
import type { VehicleAssignmentRead } from "@/shared/api/generated/models";
import { assignmentMiles, formatAssignmentMile } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

const EMPTY = "—";

/** `2026-07-28` / an ISO timestamp → `7/28/26`, as in the design. */
const formatEpisodeDate = (value: string | null | undefined) => {
  if (!value) return EMPTY;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "numeric",
    day: "numeric",
    year: "2-digit",
  });
};

const formatMile = (value: number | null | undefined) => formatAssignmentMile(value) ?? EMPTY;

/** Exactly one of `truck` / `trailer` is set on a driver-scoped episode. */
const episodeVehicle = (episode: VehicleAssignmentRead) =>
  episode.truck?.truck_number || episode.trailer?.trailer_number || EMPTY;

/** One cell of the card's metric row; cells overlap borders into one hairline. */
function HistoryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="-mr-px flex min-w-0 flex-col justify-center gap-0.5 border border-line px-3 py-2">
      <span className="truncate text-sm font-medium text-label-tertiary">{label}</span>
      <span className="truncate text-sm font-semibold tabular-nums text-label">{value}</span>
    </div>
  );
}

export type DriverAssignmentHistoryProps = {
  driverUuid: string;
};

/**
 * Assignment history as a timeline of cards (Figma 1440:107932): a dot-and-rule
 * rail on the left, one card per assignment episode carrying the vehicle, the
 * pickup → drop-off dates and the odometer at each end.
 *
 * Covers every vehicle the driver has been on, not just their current one —
 * `GET /drivers/{uuid}/vehicle-history` names the vehicle on each episode.
 */
export function DriverAssignmentHistory({ driverUuid }: DriverAssignmentHistoryProps) {
  const { rows, isLoading } = useDriverVehicleHistoryQuery(driverUuid);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[124px] w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return <p className="py-4 text-sm text-label-secondary">No assignment history yet.</p>;
  }

  return (
    // No gap between items — the rail must run unbroken from one card to the
    // next, so the 8px spacing lives on the card itself, not between the rows.
    <ol className="flex flex-col">
      {rows.map((episode, index) => (
        <li key={episode.uuid} className="flex gap-2">
          {/* The rail is drawn in `primary`, dots included — a green ring around
              the surface colour. The line runs above every dot and stops at the
              last one, so the timeline reads as ending with the newest episode. */}
          <div className="flex w-4 shrink-0 flex-col items-center" aria-hidden="true">
            <span className="w-0.5 flex-1 bg-primary" />
            <span className="size-4 shrink-0 rounded-full border-2 border-primary bg-surface" />
            <span
              className={cn(
                "w-0.5 flex-1",
                index < rows.length - 1 ? "bg-primary" : "bg-transparent",
              )}
            />
          </div>

          <div
            className={cn(
              "min-w-0 flex-1 overflow-clip rounded-xl border border-line bg-surface-secondary",
              index < rows.length - 1 && "mb-2",
            )}
          >
            <div className="flex flex-col gap-0.5 p-3">
              <span className="truncate text-base font-medium text-label">
                {episodeVehicle(episode)}
              </span>
              <span className="truncate text-sm text-label-secondary">
                {formatEpisodeDate(episode.pickup_date)} &rarr;{" "}
                {episode.is_active ? "Present" : formatEpisodeDate(episode.drop_off_date)}
              </span>
            </div>
            <div className="-mb-px grid grid-cols-3">
              <HistoryMetric label="Pickup mile" value={formatMile(episode.pickup_mile)} />
              <HistoryMetric label="Drop off mile" value={formatMile(episode.drop_off_mile)} />
              <HistoryMetric label="Total miles" value={formatMile(assignmentMiles(episode))} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
