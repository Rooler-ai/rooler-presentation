import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

/**
 * The summary-card strip above a board: auto-fit 200px columns, and the same
 * grid of 106px skeletons while the summary loads. Children are
 * `SafetySummaryCard`s.
 */
export function SafetySummaryStrip({
  loading = false,
  skeletonCount = 5,
  className,
  children,
}: {
  loading?: boolean;
  /** How many cards the loaded strip will show. */
  skeletonCount?: number;
  className?: string;
  children?: ReactNode;
}) {
  const grid = cn("grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3", className);
  if (loading) {
    return (
      <div className={grid} aria-busy="true">
        {Array.from({ length: skeletonCount }, (_, i) => (
          <Skeleton key={i} className="h-[106px] rounded-xl" />
        ))}
      </div>
    );
  }
  return <div className={grid}>{children}</div>;
}
