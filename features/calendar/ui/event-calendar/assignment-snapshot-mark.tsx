"use client";

import { RiHistoryLine } from "@remixicon/react";

import { cn } from "@/shared/lib/cn";

import type { CalendarEvent } from "../../model/types";

/**
 * Marks an event whose truck/trailer stamp (BAC-385) differs from the driver's
 * current assignment: the driver row's Truck/Trailer columns say "now", this
 * says "then". Renders nothing while the two agree — the common case — so the
 * mark only ever appears where the history actually diverged.
 *
 * A native `title` rather than the Tooltip primitive: these sit inside
 * jspreadsheet cells rendered through portals, where a provider per cell would
 * cost more than the hint is worth.
 */
export function AssignmentSnapshotMark({
  snapshot,
  size = 9,
  className,
}: {
  snapshot: CalendarEvent["assignmentSnapshot"];
  size?: number;
  className?: string;
}) {
  if (!snapshot) return null;

  const parts = [
    snapshot.truckNumber ? `truck ${snapshot.truckNumber}` : null,
    snapshot.trailerNumber ? `trailer ${snapshot.trailerNumber}` : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;

  const label = `At the time: ${parts.join(" · ")}`;
  return (
    <span
      title={label}
      aria-label={label}
      className={cn("inline-flex shrink-0 align-middle opacity-70", className)}
    >
      <RiHistoryLine size={size} aria-hidden />
    </span>
  );
}
