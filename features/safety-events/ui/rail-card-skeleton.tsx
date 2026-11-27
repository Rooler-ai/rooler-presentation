import { Skeleton } from "@/shared/ui/components/skeleton";

/** A driver Events rail card's body while it loads — three bars, as the Inspections tab's score card. */
export function RailCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-5 w-3/4" />
    </div>
  );
}
