"use client";

import { formatDistanceToNow } from "date-fns";
import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineHeader,
  TimelineIndicator,
  TimelineItem,
  TimelineSeparator,
  TimelineTitle,
} from "@/shared/ui/components/timeline";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ActivitySquare, ArrowUpRight } from "lucide-react";
import { useInfiniteTimelineQuery } from "../hooks";

export interface TimelineSectionProps {
  ownerUuid: string;
  ownerType: string;
}

const formatActionText = (action: string): string => {
  return action
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
};

export function TimelineSection({ ownerUuid, ownerType }: TimelineSectionProps) {
  const limit = 25;
  const query = useInfiniteTimelineQuery({ ownerUuid, ownerType, limit });
  const eventLogs = query.data?.items ?? [];
  const isLoading = query.isLoading;
  const isLoadingMore = query.isFetchingNextPage;
  const hasMore = Boolean(query.hasNextPage);

  const handleLoadMore = () => {
    if (!hasMore || isLoadingMore) return;
    void query.fetchNextPage();
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (eventLogs.length === 0) {
    return (
      <Empty className="border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ActivitySquare />
          </EmptyMedia>
          <EmptyTitle>No Activity Yet</EmptyTitle>
          <EmptyDescription>
            Activity history will appear here once actions are performed.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            variant="link"
            asChild
            className="text-muted-foreground"
            size="sm"
          >
            <a href="#" tabIndex={0} aria-label="Learn more about activity history">
              Learn More <ArrowUpRight className="ml-1 h-3 w-3" />
            </a>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="space-y-4">
      <Timeline defaultValue={eventLogs.length}>
        {eventLogs.map((log, index) => (
          <TimelineItem key={log.uuid} step={index + 1}>
            <TimelineHeader>
              <TimelineSeparator />
              <TimelineTitle className="-mt-0.5">
                {formatActionText(log.action)}
              </TimelineTitle>
              <TimelineIndicator />
            </TimelineHeader>
            <TimelineContent>
              {log.description}
              <TimelineDate className="mt-2 mb-0">
                {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
              </TimelineDate>
            </TimelineContent>
          </TimelineItem>
        ))}
      </Timeline>

      {hasMore ? (
        <div className="flex justify-center pt-4">
          <Button variant="outline" onClick={handleLoadMore} disabled={isLoadingMore}>
            {isLoadingMore ? "Loading..." : "Load More"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

