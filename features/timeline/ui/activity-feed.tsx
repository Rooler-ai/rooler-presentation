"use client";

import { formatDistanceToNow } from "date-fns";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useInfiniteTimelineQuery } from "../hooks";

export interface ActivityFeedProps {
  ownerUuid: string;
  ownerType: string;
}

const formatActionText = (action: string): string =>
  action
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

/**
 * Design-refresh activity feed (Figma Notes&Activity, 219:10404): a green
 * dot-and-line rail on the left, event cards on the right. Same data source as
 * `TimelineSection`, different presentation.
 */
export function ActivityFeed({ ownerUuid, ownerType }: ActivityFeedProps) {
  const query = useInfiniteTimelineQuery({ ownerUuid, ownerType, limit: 25 });
  const eventLogs = query.data?.items ?? [];

  if (query.isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-2">
            <Skeleton className="size-4 shrink-0 rounded-full" />
            <Skeleton className="h-16 flex-1 rounded-xl" />
          </div>
        ))}
      </div>
    );
  }

  if (!eventLogs.length) {
    return <p className="text-sm text-label-tertiary">No activity yet.</p>;
  }

  return (
    <div>
      <ol>
        {eventLogs.map((log, index) => (
          <li key={log.uuid} className="flex gap-2">
            <div className="flex flex-col items-center gap-0.5 self-stretch">
              <span className={cn("w-0.5 flex-1 bg-primary", index === 0 && "invisible")} />
              <span className="size-4 shrink-0 rounded-full border-2 border-primary bg-surface" />
              <span
                className={cn(
                  "w-0.5 flex-1 bg-primary",
                  index === eventLogs.length - 1 && "invisible",
                )}
              />
            </div>
            <div
              className={cn(
                "flex flex-1 flex-col gap-1 rounded-xl border border-line bg-surface-secondary p-2 leading-5",
                index < eventLogs.length - 1 && "mb-2",
              )}
            >
              <div>
                <p className="text-base font-medium text-label">{formatActionText(log.action)}</p>
                {log.description ? (
                  <p className="text-sm text-label-secondary">{log.description}</p>
                ) : null}
              </div>
              <p className="text-sm text-label-tertiary">
                {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {query.hasNextPage ? (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
          >
            {query.isFetchingNextPage ? "Loading..." : "Load More"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
