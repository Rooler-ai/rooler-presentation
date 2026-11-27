"use client";

import { useMemo } from "react";

import {
  RoadAlertList,
  countRoadAlertHazards,
  useRoadAlertHazards,
  useRoadAlertsLive,
  type RoadAlertOwner,
} from "@/entities/road-alert";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { OverviewCard } from "../overview/overview-card";

/** Rows the card shows; the rest of the truck's history is on its loads' pages. */
const MAX_HAZARDS = 5;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * The truck's latest road alerts on its Main tab: what the driver app's
 * navigator warned about on the road ahead (a low bridge, a weight limit, a
 * rail crossing…), critical ones still ahead on top, kept live through the
 * truck's own channel. A pool truck's channel is refused — the card then shows
 * the list without live updates.
 *
 * A hazard counts as ahead until it is passed or has been quiet for three
 * hours: the card knows the truck, not its trips, so it cannot tell that a
 * trip ended sooner (the load page can, and does).
 *
 * The caller renders it only with `tracking_position:read`.
 */
export function TruckRoadAlertsCard({
  truckUuid,
  className,
}: {
  truckUuid: string;
  className?: string;
}) {
  const owner = useMemo<RoadAlertOwner>(() => ({ type: "truck", uuid: truckUuid }), [truckUuid]);
  useRoadAlertsLive(owner);
  const { hazards, isActive, now, isLoading, isError, refetch } = useRoadAlertHazards(owner);

  const shown = hazards.slice(0, MAX_HAZARDS);
  const counts = countRoadAlertHazards(hazards, isActive);
  const subtitle = hazards.length
    ? [
        counts.criticalAhead ? `${counts.criticalAhead} critical ahead` : null,
        counts.ahead ? `${counts.ahead} ahead` : null,
        hazards.length > shown.length
          ? `latest ${shown.length} of ${hazards.length}`
          : `${plural(hazards.length, "recent hazard")}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : undefined;

  return (
    <OverviewCard
      icon={IconAlertTriangle}
      title="Road alerts"
      subtitle={subtitle}
      className={className}
    >
      {isLoading ? (
        <div className="flex justify-center py-4">
          <Spinner className="size-5 text-label-tertiary" />
        </div>
      ) : isError && hazards.length === 0 ? (
        <CompactErrorFallback
          message="Could not load the road alerts."
          onRetry={() => void refetch()}
        />
      ) : hazards.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">
          No road alerts from this truck yet.
        </p>
      ) : (
        <RoadAlertList
          hazards={shown}
          now={now}
          isActive={isActive}
          compact
          // This is the truck's own page: the note says what to fill in, with no link.
          linkToTruck={false}
        />
      )}
    </OverviewCard>
  );
}
