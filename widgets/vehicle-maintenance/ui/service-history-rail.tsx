"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/format";
import { IconDownload01, IconMarkerPin01 } from "@/shared/ui/icons";

import { Skeleton } from "@/shared/ui/components/skeleton";

import type { ServiceHistoryEntry } from "../model/vehicle-maintenance-mocks";
import { ServiceMap } from "./service-map.lazy";

function ServiceCard({
  entry,
  selected,
  onSelect,
}: {
  entry: ServiceHistoryEntry;
  selected: boolean;
  onSelect: () => void;
}) {
  const heading = cn("text-base/5 font-semibold", selected ? "text-accent-red" : "text-label");

  return (
    // Selected card wears a 2px soft-red frame (Figma `color/reddisabled`).
    // The 2px ring is an inset outline so selection never shifts content —
    // `border-2` re-flows the card (the selected-card outline trick).
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full flex-col gap-2 rounded-2xl border bg-surface-card p-3 text-left transition-colors outline-2 -outline-offset-2",
        selected
          ? "border-accent-red-disabled outline-accent-red-disabled"
          : "border-line outline-transparent",
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className={heading}>{entry.title}</span>
        {/* A maintenance completion carries no cost — only work orders do. */}
        {entry.cost != null ? (
          <span className={heading}>${entry.cost.toLocaleString("en-US")}</span>
        ) : null}
      </div>
      <div className="h-px w-full bg-line" />
      <div className="flex flex-col gap-2 text-sm/5 font-medium text-label-secondary">
        {entry.location ? (
          <span className="flex items-center gap-2">
            <IconMarkerPin01 className="size-4 shrink-0" aria-hidden="true" />
            {entry.location}
          </span>
        ) : null}
        {/* download-01 rotated: arrow-into-tray → check-in, mirrored → check-out. */}
        <span className="flex items-center gap-2">
          <IconDownload01 className="size-4 shrink-0 -rotate-90" aria-hidden="true" />
          {formatDateTime(entry.checkIn)}
        </span>
        {entry.checkOut ? (
          <span className="flex items-center gap-2">
            <IconDownload01 className="size-4 shrink-0 rotate-90" aria-hidden="true" />
            {formatDateTime(entry.checkOut)}
          </span>
        ) : null}
      </div>
    </button>
  );
}

export type ServiceHistoryRailProps = {
  entries: ServiceHistoryEntry[];
  isLoading?: boolean;
  /**
   * The read failed. Kept apart from an empty list on purpose: "no history"
   * and "we could not fetch the history" are different claims, and the
   * endpoint needs `work_order:read` + `maintenance:read`, so a 403 is a
   * realistic way to land here.
   */
  isError?: boolean;
};

/**
 * "Service & repair history" rail (Figma 1877:149653): the shops on a map,
 * then a card per service — selecting a card highlights it and its pin.
 *
 * The map only appears when the entries carry coordinates. Real entries (from
 * `/fleet/maintenance-analytics`) do not: that endpoint reports no shop
 * location, so the trailer's rail is cards only until it does. The truck's
 * still passes the mock, which has them.
 */
export function ServiceHistoryRail({
  entries,
  isLoading = false,
  isError = false,
}: ServiceHistoryRailProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Derived, not effect-synced: defaults to the newest visit and self-heals
  // when a refetch drops the selected one (stale ids never linger).
  const selected = (selectedId && entries.find((entry) => entry.id === selectedId)) || entries[0];
  const effectiveSelectedId = selected?.id ?? null;

  const pins = entries.flatMap((entry) =>
    entry.coordinates
      ? [
          {
            id: entry.id,
            coordinates: entry.coordinates,
            selected: entry.id === effectiveSelectedId,
          },
        ]
      : [],
  );

  return (
    <section className="flex min-h-full flex-col gap-3 bg-surface px-4 pt-3 pb-4">
      <h3 className="text-lg/6 font-semibold text-label">Service &amp; repair history</h3>

      {pins.length > 0 ? (
        <ServiceMap
          pins={pins}
          onSelect={setSelectedId}
          className="h-[223px] w-full shrink-0 overflow-hidden rounded-2xl"
        />
      ) : null}

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[132px] w-full rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="py-6 text-center text-sm/5 font-medium text-label-tertiary">
          Could not load the service history.
        </p>
      ) : entries.length === 0 ? (
        <p className="py-6 text-center text-sm/5 font-medium text-label-tertiary">
          No service or repair history in the last 12 months.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {entries.map((entry) => (
            <ServiceCard
              key={entry.id}
              entry={entry}
              selected={entry.id === effectiveSelectedId}
              onSelect={() => setSelectedId(entry.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
