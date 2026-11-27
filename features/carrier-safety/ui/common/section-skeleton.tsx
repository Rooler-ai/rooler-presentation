import { Skeleton } from "@/shared/ui/components/skeleton";
import { cn } from "@/shared/lib/cn";

/** Loading placeholder for a section body — a few stacked rows. */
export function SectionSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)} aria-busy>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  );
}
