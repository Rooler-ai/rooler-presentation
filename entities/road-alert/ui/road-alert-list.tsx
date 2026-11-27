"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import { trucksCheckedAsDefault, type RoadAlertHazard } from "../model/hazard";
import { RoadAlertDefaultTruckNote } from "./road-alert-default-truck-note";
import { RoadAlertHazardRow } from "./road-alert-hazard-row";

/**
 * Road alerts as a bordered list, one row per hazard, in the order given
 * (`useRoadAlertHazards` sorts: critical and still ahead first). Above it, the
 * default-truck note when the newest alerts were judged against a stand-in
 * truck. Presentational: loading, empty and error states are the caller's.
 */
export function RoadAlertList({
  hazards,
  now,
  isActive,
  compact = false,
  linkToTruck = true,
  fallbackTruckUuid,
  renderBadge,
  className,
  listClassName,
  label = "Road alerts",
}: {
  hazards: readonly RoadAlertHazard[];
  /** The clock `hazards` was sorted with (`useRoadAlertHazards().now`). */
  now: number;
  /** Still ahead? `useRoadAlertHazards().isActive` — the predicate the order was made with. */
  isActive: (hazard: RoadAlertHazard) => boolean;
  /** One-line rows with a stage chip — the truck page's card. */
  compact?: boolean;
  /** False on the truck's own page: the note keeps its sentence, drops the link. */
  linkToTruck?: boolean;
  /** The truck to link when the flagged rows name none (the trip's truck). */
  fallbackTruckUuid?: string | null;
  /** An extra chip per row, after the title. */
  renderBadge?: (hazard: RoadAlertHazard) => ReactNode;
  className?: string;
  /** Sizes / scrolls the list itself (`max-h-… overflow-y-auto`). */
  listClassName?: string;
  /** The list's accessible name. */
  label?: string;
}) {
  const defaults = trucksCheckedAsDefault(hazards);
  const noteTrucks = !linkToTruck
    ? []
    : defaults.truckUuids.length
      ? defaults.truckUuids
      : fallbackTruckUuid
        ? [fallbackTruckUuid]
        : [];

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", className)}>
      {defaults.flagged ? <RoadAlertDefaultTruckNote truckUuids={noteTrucks} /> : null}
      <ul
        aria-label={label}
        className={cn(
          "flex min-h-0 flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface",
          listClassName,
        )}
      >
        {hazards.map((hazard) => (
          <RoadAlertHazardRow
            key={hazard.key}
            hazard={hazard}
            active={isActive(hazard)}
            now={now}
            compact={compact}
            badge={renderBadge?.(hazard)}
          />
        ))}
      </ul>
    </div>
  );
}
