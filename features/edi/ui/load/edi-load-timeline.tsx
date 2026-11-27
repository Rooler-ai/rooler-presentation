"use client";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatDateTime } from "@/shared/lib/format";

import { useLoadEdiTimelineQuery } from "../../hooks/use-load-edi-timeline-query";

export interface EdiLoadTimelineProps {
  loadUuid: string;
}

/**
 * Every EDI event for this load, oldest first. One document produces many
 * events — a single 214 can emit both a delivery and an acknowledgment
 * transition, so this is intentionally granular rather than one row per
 * document.
 */
export function EdiLoadTimeline({ loadUuid }: EdiLoadTimelineProps) {
  const { data, isLoading, isError } = useLoadEdiTimelineQuery(loadUuid);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="space-y-2 rounded-lg border border-line p-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return <p className="text-sm text-label-secondary">Couldn&apos;t load the EDI timeline.</p>;
  }

  const events = data.events ?? [];

  if (!events.length) {
    return <p className="text-sm text-label-secondary">No EDI activity for this load yet.</p>;
  }

  return (
    <ol className="flex flex-col gap-3">
      {events.map((event) => (
        <li key={event.uuid} className="rounded-lg border border-line p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-label">{event.event_type}</span>
            <span className="text-xs text-label-tertiary">{formatDateTime(event.occurred_at)}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-label-secondary">
            {event.transaction_type ? <span>{event.transaction_type}</span> : null}
            {event.status_track ? <span>· {event.status_track}</span> : null}
            {event.from_status || event.to_status ? (
              <span>
                · {event.from_status ?? "?"} → {event.to_status ?? "?"}
              </span>
            ) : null}
          </div>
          {event.message ? <p className="mt-1.5 text-sm text-label">{event.message}</p> : null}
        </li>
      ))}
    </ol>
  );
}
