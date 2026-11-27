"use client";

import { useMemo } from "react";

import { RoadAlertList, roadAlertSummaryParts, type RoadAlertHazard } from "@/entities/road-alert";
import { OutlineStatusBadge } from "@/shared/ui";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconAlertTriangle } from "@/shared/ui/icons";

import type { LoadTrip } from "../../model/types";
import { SectionHeading } from "./section-heading";

/**
 * The load's Road alerts tab: what the driver app's navigator warned the
 * driver about while carrying this load — a low bridge, a weight or axle
 * limit, a road closed to trucks, a rail crossing — one row per hazard at its
 * current stage (Ahead → Reached → Passed), critical ones still ahead on top.
 *
 * Presentational over the page's one `useRoadAlertHazards` call: the pill's
 * badge, the map's pins and this list share its hazards, its clock and its
 * `isActive`, so they cannot disagree about what is still ahead. The header
 * counts a hazard as "passed" only when the phone said so — one that is no
 * longer ahead without a PASSED row (it went quiet, or its trip ended) is
 * "not confirmed". The page renders the tab only with `tracking_position:read`.
 */
export function LoadRoadAlertsTab({
  hazards,
  now,
  isActive,
  isLoading,
  isError,
  onRetry,
  trips,
  fallbackTruckUuid,
}: {
  /** `useRoadAlertHazards(...)` of the page: the hazards in display order… */
  hazards: readonly RoadAlertHazard[];
  /** …the clock they were sorted with… */
  now: number;
  /** …and the predicate that says which are still ahead. */
  isActive: (hazard: RoadAlertHazard) => boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /** The load's trips, oldest first — a split load's rows say which trip they are from. */
  trips: readonly LoadTrip[];
  /** The truck to send the office to when a flagged row names none. */
  fallbackTruckUuid: string | null;
}) {
  /* Same numbering as the trip pills: the trip's position on this load. */
  const tripNumbers = useMemo(
    () => new Map(trips.map((trip, index) => [trip.uuid, index + 1])),
    [trips],
  );
  const renderBadge =
    trips.length > 1
      ? (hazard: RoadAlertHazard) => {
          const number = tripNumbers.get(hazard.tripUuid);
          return number ? (
            <OutlineStatusBadge
              label={`Trip ${number}`}
              className="shrink-0 text-label-secondary"
            />
          ) : null;
        }
      : undefined;

  return (
    <section className="flex flex-1 flex-col gap-3 bg-surface p-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <SectionHeading>Road alerts</SectionHeading>
        {hazards.length ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            {roadAlertSummaryParts(hazards, isActive).join(" · ")}
          </p>
        ) : null}
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Spinner className="size-6 text-label-tertiary" />
        </div>
      ) : isError && hazards.length === 0 ? (
        <CompactErrorFallback message="Could not load the road alerts." onRetry={onRetry} />
      ) : hazards.length === 0 ? (
        <Empty className="flex-1 border border-dashed border-line">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconAlertTriangle className="size-5" aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No road alerts on this load</EmptyTitle>
            <EmptyDescription>
              When the driver app warns the driver about a low bridge, a weight limit or another
              hazard ahead, it shows up here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <RoadAlertList
          hazards={hazards}
          now={now}
          isActive={isActive}
          fallbackTruckUuid={fallbackTruckUuid}
          renderBadge={renderBadge}
        />
      )}
    </section>
  );
}
