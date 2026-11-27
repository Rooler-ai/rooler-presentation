"use client";

import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";

export interface KanbanLoadMoreProps {
  /** Cards of the column still on the server (total − loaded). */
  remaining: number;
  onLoadMore: () => void;
  /** The next page is on its way: a spinner, and the button is disabled. */
  loading?: boolean;
  className?: string;
}

/**
 * A paged `KanbanView` column's "Load more (N left)" row — render it from
 * `renderColumnFooter` while the column has more cards on the server.
 */
export function KanbanLoadMore({
  remaining,
  onLoadMore,
  loading = false,
  className,
}: KanbanLoadMoreProps) {
  return (
    <button
      type="button"
      onClick={onLoadMore}
      disabled={loading}
      className={cn(
        "flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-1 text-sm font-medium text-primary hover:bg-surface-tertiary disabled:cursor-default",
        className,
      )}
    >
      {loading ? <Spinner className="size-4" /> : null}
      Load more ({remaining} left)
    </button>
  );
}
